// 실제 LLM에 주는 규칙(시스템 프롬프트), 출력 스키마, 그리고 받은 출력의 검증.
// 이 파일은 순수 로직이라 SDK 없이도 테스트할 수 있다.

export const TRANSITIONS = ['drill', 'back', 'expand', 'swap'];

const ROLE_PARAGRAPH = `role (optional on every block and card): a short stable name for what the element is to the person, such as "primaryInput" or "order-1042". The client morphs an element on the previous screen into the element with the same role on the new screen. When something on the new screen is the same thing as, or the continuation of, something on the current screen, give it the same role that element has there. A card the person pressed usually continues as the Hero or the Bubble of the next screen. Do not reuse a role for an unrelated element, and never repeat a role within one screen.

`;

// roles: false 는 비교 실험용이다. role 개념을 아예 알려 주지 않는다.
export const systemPrompt = ({ roles = true } = {}) => { const ROLE_GUIDE = roles ? ROLE_PARAGRAPH : ''; return `You compose the next screen of an app as data. The client renders it with a fixed component catalog and animates from the previous screen to the new one, so the person feels one continuous surface instead of page loads.

Each request gives you an optional app brief, the current screen (JSON, or none on the first request), and what the person just said or pressed. Reply with the next screen.

Components (use only these; anything else is dropped by the client):
- Hero { title, subtitle? }: the screen heading. At most one, first.
- Input { placeholder, button? }: free-text entry. At most one per screen.
- Grid { children: Card[] }: a group of 2 to 6 cards.
- Card { title, body?, icon?, say }: a choice the person can press. "say" is the text sent back to you when it is pressed, phrased as the person would say it. An icon is a single emoji.
- Chips { items: string[] }: short follow-up suggestions. Each item is sent back verbatim when pressed. Include a way back when the screen is deep.
- Bubble { text }: something the person said, echoed back.
- Answer { text }: your answer in plain text, a few sentences. No markdown.
- List { items: [{ label, meta }] }: rows of records.

Screen fields:
- id: a short kebab-case name for this kind of screen.
- transition: "drill" when going deeper into something, "back" when returning, "expand" when answering in place, "swap" for an unrelated screen.
- blocks: 2 to 8 blocks, in reading order.

${ROLE_GUIDE}Write all visible text in the language the person uses. Invent plausible sample data when the brief gives none, and keep it consistent with the current screen.`; };
export const SYSTEM_PROMPT = systemPrompt();

const str = { type: 'string' };
const itemSchema = { type: 'object', properties: { label: str, meta: str }, required: ['label', 'meta'], additionalProperties: false };

export function screenSchema({ roles = true } = {}) {
  const block = (type, props, required, extra = {}) => ({
    type: 'object',
    properties: { type: { type: 'string', enum: [type] }, ...(roles ? { role: str } : {}), ...(props ? { props: { type: 'object', properties: props, required, additionalProperties: false } } : {}), ...extra },
    required: ['type', ...(props ? ['props'] : []), ...Object.keys(extra)],
    additionalProperties: false,
  });
  const card = block('Card', { title: str, body: str, icon: str, say: str }, ['title', 'say']);
  return {
    type: 'object',
    properties: {
      id: str,
      transition: { type: 'string', enum: TRANSITIONS },
      blocks: {
        type: 'array',
        items: {
          anyOf: [
            block('Hero', { title: str, subtitle: str }, ['title']),
            block('Input', { placeholder: str, button: str }, ['placeholder']),
            block('Grid', null, [], { children: { type: 'array', items: card } }),
            card,
            block('Chips', { items: { type: 'array', items: str } }, ['items']),
            block('Bubble', { text: str }, ['text']),
            block('Answer', { text: str }, ['text']),
            block('List', { items: { type: 'array', items: itemSchema } }, ['items']),
          ],
        },
      },
    },
    required: ['id', 'transition', 'blocks'],
    additionalProperties: false,
  };
}
export const SCREEN_SCHEMA = screenSchema();

// ── 받은 출력 검증: 스키마로 제한해도 클라이언트 쪽에서 한 번 더 걸러 낸다 ──
const text = (v, max = 600) => (typeof v === 'string' ? v.slice(0, max) : undefined);
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const PROPS = {
  Hero: (p) => ({ title: text(p.title, 120) ?? '', subtitle: text(p.subtitle, 240) }),
  Input: (p) => ({ placeholder: text(p.placeholder, 120) ?? '', button: text(p.button, 20) }),
  Card: (p) => ({ title: text(p.title, 120) ?? '', body: text(p.body, 240), icon: text(p.icon, 8), say: text(p.say, 200) }),
  Chips: (p) => ({ items: (Array.isArray(p.items) ? p.items : []).map((i) => text(i, 60)).filter(Boolean).slice(0, 8) }),
  Bubble: (p) => ({ text: text(p.text, 400) ?? '' }),
  Answer: (p) => ({ text: text(p.text, 2000) ?? '' }),
  List: (p) => ({
    items: (Array.isArray(p.items) ? p.items : []).slice(0, 20)
      .map((i) => ({ label: text(i?.label, 120) ?? '', meta: text(i?.meta, 120) ?? '' })),
  }),
};

function sanitizeBlock(b, seenRoles, allowed, roles) {
  if (!b || typeof b !== 'object' || !allowed.includes(b.type)) return null;
  const out = { type: b.type };
  const role = roles ? text(b.role, 60)?.trim() : undefined;
  if (role && !seenRoles.has(role)) { seenRoles.add(role); out.role = role; } // 한 화면에 같은 role은 한 번만
  if (b.type === 'Grid') {
    out.children = (Array.isArray(b.children) ? b.children : []).map((c) => sanitizeBlock(c, seenRoles, ['Card'], roles)).filter(Boolean).slice(0, 8);
    return out.children.length ? out : null;
  }
  out.props = clean(PROPS[b.type](b.props && typeof b.props === 'object' ? b.props : {}));
  return out;
}

export function sanitizeSpec(raw, { roles = true } = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.blocks)) throw new Error('화면 기술 형식이 아님');
  const seen = new Set();
  const blocks = raw.blocks.map((b) => sanitizeBlock(b, seen, Object.keys(PROPS).concat('Grid'), roles)).filter(Boolean).slice(0, 12);
  if (!blocks.length) throw new Error('그릴 수 있는 블록이 없음');
  return {
    id: (text(raw.id, 40) || 'screen').replace(/[^a-zA-Z0-9-]/g, '-'),
    transition: TRANSITIONS.includes(raw.transition) ? raw.transition : 'expand',
    blocks,
  };
}

// 모델에 보낼 사용자 메시지. 앱 설명은 시스템 프롬프트가 아니라 여기에 넣어 캐시된 앞부분을 바꾸지 않는다.
export function userMessage({ text: said, current, brief }) {
  return [
    brief ? `App brief: ${brief}` : null,
    `Current screen: ${current ? JSON.stringify(current) : 'none (this is the first screen)'}`,
    `The person said or pressed: ${said}`,
  ].filter(Boolean).join('\n\n');
}
