// Example-specific parts of talking to a real model: checking what came back.
// The system prompt, the reply schema and the user message come from the package (semantic-morph/prompt).
import { TRANSITIONS, screenPrompt, screenSchema, userMessage } from '../../packages/core/src/prompt.js';

export { TRANSITIONS, screenSchema, userMessage };
// roles: false is for comparison runs: the model is never told about roles.
export const systemPrompt = screenPrompt;
export const SYSTEM_PROMPT = screenPrompt();
export const SCREEN_SCHEMA = screenSchema();

// ── Checking the reply: even with a schema, the client filters once more ──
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
  if (role && !seenRoles.has(role)) { seenRoles.add(role); out.role = role; } // a role is kept once per screen
  if (b.type === 'Grid') {
    out.children = (Array.isArray(b.children) ? b.children : []).map((c) => sanitizeBlock(c, seenRoles, ['Card'], roles)).filter(Boolean).slice(0, 8);
    return out.children.length ? out : null;
  }
  out.props = clean(PROPS[b.type](b.props && typeof b.props === 'object' ? b.props : {}));
  return out;
}

export function sanitizeSpec(raw, { roles = true } = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.blocks)) throw new Error('not a screen description');
  const seen = new Set();
  const blocks = raw.blocks.map((b) => sanitizeBlock(b, seen, Object.keys(PROPS).concat('Grid'), roles)).filter(Boolean).slice(0, 12);
  if (!blocks.length) throw new Error('no block that can be rendered');
  return {
    id: (text(raw.id, 40) || 'screen').replace(/[^a-zA-Z0-9-]/g, '-'),
    transition: TRANSITIONS.includes(raw.transition) ? raw.transition : 'expand',
    blocks,
  };
}
