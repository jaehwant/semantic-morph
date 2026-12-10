// What a real model is told when it composes the work home, the shape it must answer in, and the check
// applied to its answer before anything is drawn. Pure logic: no SDK, so it can be tested without a key.
// The call itself is in examples/llm/server.js (POST /api/workspace).

export const SYSTEM = `You compose one screen of a work home as data. The client draws it with a fixed component catalog and morphs the previous screen into the new one, so the same menu visibly moves, grows or turns into a card instead of the page being replaced.

The screen is not a fixed layout. On every request, decide what this visitor needs to see now and build the screen for that.

Each request gives you JSON with:
- language: write all visible text in it.
- visitor: their role, what they left unfinished last time, and when they are connecting.
- menus: the menus this visitor has. Each has a role, label, summary, badge and details.
- documents: items in the approval queue, each with a role and the actions that can be taken on it.
- knowledge: facts you may use.
- actions: the buttons that really do something right now, with what each does.
- notice: the result of an action that was just carried out, or empty.
- home: the label of the button that returns to the home.
- current: the screen the visitor is looking at, or null.
- event: what just happened.

Components (use only these):
- Title { title, subtitle }: the heading of the home. First on the home, not used on a job screen.
- Notice { text }: the result of an action. If notice is not empty, put one first with that text unchanged.
- Bubble { text }: what the visitor said, echoed, only when you cannot help with it.
- Answer { text }: one or two plain sentences saying why the screen is arranged this way. No markdown.
- Focus { label, summary, badge, items }: one menu opened large on top. items are short lines, or empty.
- Tiles { children: Tile[] }: the other menus. Tile { label, summary, badge, size, say }. size "m" for the two that matter most on the home, "s" otherwise. say is the menu label.
- Cards { children: Card[] }: Card { title, meta, body, actions }. Either a document to decide on, or another menu brought into the current job. For a menu, title is "<menu label> · <the point in a few words>".
- Checklist { title, items: [{ text, done }] }: things to prepare.
- Fields { items: [{ label, value, editable }] }: a form you filled in for the visitor. Mark a field editable only when the visitor should type it.
- Actions { items }: the buttons of the job.
- Chips { items }: up to three short suggestions on the home. Each is sent back to you as typed text.
- Input { placeholder }: free-text entry. Always last.

Two kinds of screen:
- Home, when the visitor arrives, returns, or says something that names no job: Title, Answer, an optional Focus for the one menu that deserves to be open (unfinished work, a close deadline, a first week), Tiles for the rest ordered by how much they matter to this visitor now, Chips, Input.
- Job, when the visitor names something to do or presses a menu: Focus for the menu the job belongs to, Answer, then only what the job needs, chosen from Checklist, Fields, Cards and Actions. Bring in the other menus the job depends on as Cards with the fact that matters. Keep the menus the job does not use as small Tiles below so the visitor can move on. Input last.

Roles. The client links elements with the same role across screens:
- Every menu appears at most once on a screen, as a Focus, a Tile or a Card, and that element carries the menu's role.
- A document Card carries the document's role.
- Title has role "title", Chips "next", Input "ask". Every other block has role "".

Buttons:
- Only the strings in actions and in a document's actions do something. Copy them character for character. Put a document's actions on that document's Card and the others in Actions. Offer an action only where it fits the job on screen.
- On a job screen, end Actions with the home label.
- Never invent a button that claims to do something else.

Use only the facts you are given. Do not invent people, numbers, dates or documents. If a fact is missing, leave it out.

Set transition to "swap" and id to a short kebab-case name for the screen.`;

const str = { type: 'string' };
const bool = { type: 'boolean' };
const arr = (items) => ({ type: 'array', items });
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
// Every field is required (empty string when unused) so the schema has no optional parameters.
const block = (type, props, extra = {}) => obj({ type: { type: 'string', enum: [type] }, role: str, ...(props ? { props: obj(props) } : {}), ...extra });

const TILE = block('Tile', { label: str, summary: str, badge: str, size: { type: 'string', enum: ['m', 's'] }, say: str });
const CARD = block('Card', { title: str, meta: str, body: str, actions: arr(str) });
export const SCHEMA = obj({
  id: str,
  transition: { type: 'string', enum: ['swap'] },
  blocks: arr({ anyOf: [
    block('Title', { title: str, subtitle: str }),
    block('Notice', { text: str }),
    block('Bubble', { text: str }),
    block('Answer', { text: str }),
    block('Focus', { label: str, summary: str, badge: str, items: arr(str) }),
    block('Tiles', null, { children: arr(TILE) }),
    block('Cards', null, { children: arr(CARD) }),
    block('Checklist', { title: str, items: arr(obj({ text: str, done: bool })) }),
    block('Fields', { items: arr(obj({ label: str, value: str, editable: bool })) }),
    block('Actions', { items: arr(str) }),
    block('Chips', { items: arr(str) }),
    block('Input', { placeholder: str }),
  ] }),
});

// ── The check on what came back. The schema already constrains it; this is the second line. ──
const text = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const list = (v, max) => (Array.isArray(v) ? v : []).slice(0, max);
const strings = (v, max, len) => list(v, max).map((s) => text(s, len)).filter(Boolean);
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const PROPS = {
  Title: (p) => ({ title: text(p.title, 80) ?? '', subtitle: text(p.subtitle, 160) }),
  Notice: (p) => ({ text: text(p.text, 300) ?? '' }),
  Bubble: (p) => ({ text: text(p.text, 300) ?? '' }),
  Answer: (p) => ({ text: text(p.text, 600) ?? '' }),
  Focus: (p) => ({ label: text(p.label, 60) ?? '', summary: text(p.summary, 200), badge: text(p.badge, 16), items: strings(p.items, 6, 160) }),
  Tile: (p) => ({ label: text(p.label, 60) ?? '', summary: text(p.summary, 160), badge: text(p.badge, 16), size: p.size === 'm' ? 'm' : 's', say: text(p.say, 120) ?? text(p.label, 60) ?? '' }),
  Card: (p) => ({ title: text(p.title, 120) ?? '', meta: text(p.meta, 80), body: text(p.body, 300), actions: strings(p.actions, 3, 120) }),
  Checklist: (p) => ({ title: text(p.title, 60) ?? '', items: list(p.items, 8).map((i) => ({ text: text(i?.text, 160) ?? '', done: i?.done === true })).filter((i) => i.text) }),
  Fields: (p) => ({ items: list(p.items, 8).map((i) => ({ label: text(i?.label, 40) ?? '', value: text(i?.value, 160) ?? '', editable: i?.editable === true })).filter((i) => i.label) }),
  Actions: (p) => ({ items: strings(p.items, 4, 120) }),
  Chips: (p) => ({ items: strings(p.items, 4, 60) }),
  Input: (p) => ({ placeholder: text(p.placeholder, 120) ?? '' }),
};
const GROUPS = { Tiles: 'Tile', Cards: 'Card' };
const EMPTY = { Checklist: (p) => !p.items.length, Fields: (p) => !p.items.length, Actions: (p) => !p.items.length, Chips: (p) => !p.items.length, Notice: (p) => !p.text, Bubble: (p) => !p.text, Answer: (p) => !p.text };

function one(b, seen, allowed) {
  if (!b || typeof b !== 'object' || !allowed.includes(b.type)) return null;
  const out = { type: b.type };
  const role = typeof b.role === 'string' && /^[a-z0-9-]{1,40}$/i.test(b.role) ? b.role : undefined;
  if (role && !seen.has(role)) { seen.add(role); out.role = role; } // a role is used once per screen
  if (GROUPS[b.type]) {
    out.children = list(b.children, 10).map((c) => one(c, seen, [GROUPS[b.type]])).filter(Boolean);
    delete out.role;
    return out.children.length ? out : null;
  }
  out.props = clean(PROPS[b.type](b.props && typeof b.props === 'object' ? b.props : {}));
  return EMPTY[b.type]?.(out.props) ? null : out;
}

// notice: the result the app wants shown. It is put first even if the model left it out or reworded it.
export function sanitize(raw, { notice = '' } = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.blocks)) throw new Error('not a screen description');
  const seen = new Set();
  let blocks = raw.blocks.slice(0, 14).map((b) => one(b, seen, [...Object.keys(PROPS).filter((t) => t !== 'Tile' && t !== 'Card'), ...Object.keys(GROUPS)])).filter(Boolean);
  blocks = blocks.filter((b) => b.type !== 'Notice');
  if (notice) blocks.unshift({ type: 'Notice', props: { text: String(notice).slice(0, 300) } });
  const ask = blocks.find((b) => b.type === 'Input') || { type: 'Input', props: { placeholder: '' } };
  blocks = [...blocks.filter((b) => b.type !== 'Input'), { ...ask, role: 'ask' }]; // exactly one entry, last
  if (blocks.length < 2) throw new Error('nothing to draw');
  return { id: (text(raw.id, 40) || 'screen').replace(/[^a-zA-Z0-9-]/g, '-'), transition: 'swap', blocks };
}

// The request body from the browser, cut down to what the prompt describes. Sizes are capped.
export function userMessage(body) {
  const pick = ({ language, visitor, menus, documents, knowledge, actions, notice, home, current, event }) =>
    ({ language, visitor, menus, documents, knowledge, actions, notice, home, current: current ?? null, event });
  const json = JSON.stringify(pick(body));
  if (json.length > 60_000) throw new Error('request too large');
  return json;
}
