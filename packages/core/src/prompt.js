// What to tell the model: the system prompt, the JSON schema of its reply, and the user message.
// Pure strings and objects. No SDK, no DOM. Works with any model that can return JSON.

export const TRANSITIONS = ['drill', 'back', 'expand', 'swap'];

// The paragraph that teaches a model to mark continuing elements with `role`.
// Add it to your own system prompt if you do not use screenPrompt().
export const ROLE_GUIDE = `role (optional on every block and card): a short stable name for what the element is to the person, such as "primaryInput" or "order-1042". The client morphs an element on the previous screen into the element with the same role on the new screen. When something on the new screen is the same thing as, or the continuation of, something on the current screen, give it the same role that element has there. A card the person pressed usually continues as the Hero or the Bubble of the next screen. Do not reuse a role for an unrelated element, and never repeat a role within one screen.`;

// Describes the default catalog to the model. For your own catalog, write the same shape:
//   props:    name → 'string' | 'string?' | 'string[]' | 'string[]?' | a JSON schema
//             (a trailing ? marks the prop optional; a JSON schema prop is required)
//   children: names of the components allowed inside (containers only)
//   shape:    how the component is written in the prompt; derived from props when omitted
//   nested:   true = only allowed inside a container, not at the top level
export const defaultComponents = {
  Hero: { props: { title: 'string', subtitle: 'string?' }, description: 'the screen heading. At most one, first.' },
  Input: { props: { placeholder: 'string', button: 'string?' }, description: 'free-text entry. At most one per screen.' },
  Grid: { children: ['Card'], description: 'a group of 2 to 6 cards.' },
  Card: {
    props: { title: 'string', body: 'string?', icon: 'string?', say: 'string' },
    description: 'a choice the person can press. "say" is the text sent back to you when it is pressed, phrased as the person would say it. An icon is a single emoji.',
  },
  Chips: { props: { items: 'string[]' }, description: 'short follow-up suggestions. Each item is sent back verbatim when pressed. Include a way back when the screen is deep.' },
  Bubble: { props: { text: 'string' }, description: 'something the person said, echoed back.' },
  Answer: { props: { text: 'string' }, description: 'your answer in plain text, a few sentences. No markdown.' },
  List: {
    props: {
      items: {
        type: 'array',
        items: { type: 'object', properties: { label: { type: 'string' }, meta: { type: 'string' } }, required: ['label', 'meta'], additionalProperties: false },
      },
    },
    shape: '{ items: [{ label, meta }] }',
    description: 'rows of records.',
  },
};

const short = (v) => typeof v === 'string';
const optional = (v) => short(v) && v.endsWith('?');
function propSchema(v, name) {
  if (!short(v)) return v;
  const kind = v.replace(/\?$/, '');
  if (kind === 'string' || kind === 'number' || kind === 'boolean') return { type: kind };
  if (kind === 'string[]' || kind === 'number[]') return { type: 'array', items: { type: kind.slice(0, -2) } };
  throw new TypeError(`[semantic-morph] unknown prop type "${v}" for "${name}". Use 'string', 'number', 'boolean', 'string[]', 'number[]' (add ? for optional) or a JSON schema.`);
}

function shapeOf(c) {
  if (c.shape) return c.shape;
  const parts = Object.entries(c.props || {}).map(([k, v]) => {
    if (!short(v)) return k;
    const kind = v.replace(/\?$/, '');
    return `${k}${optional(v) ? '?' : ''}${kind.endsWith('[]') ? `: ${kind}` : ''}`;
  });
  if (c.children) parts.push(`children: ${c.children.join(' | ')}[]`);
  return `{ ${parts.join(', ')} }`;
}

/**
 * The system prompt: what a screen is, which components exist, and how to use `role`.
 * `roles: false` leaves the role guide out (for comparison runs).
 */
export function screenPrompt({ components = defaultComponents, roles = true } = {}) {
  const lines = Object.entries(components).map(([name, c]) => `- ${name} ${shapeOf(c)}: ${c.description || ''}`.trimEnd());
  return `You compose the next screen of an app as data. The client renders it with a fixed component catalog and animates from the previous screen to the new one, so the person feels one continuous surface instead of page loads.

Each request gives you an optional app brief, the current screen (JSON, or none on the first request), and what the person just said or pressed. Reply with the next screen.

Components (use only these; anything else is dropped by the client):
${lines.join('\n')}

Screen fields:
- id: a short kebab-case name for this kind of screen.
- transition: "drill" when going deeper into something, "back" when returning, "expand" when answering in place, "swap" for an unrelated screen.
- blocks: 2 to 8 blocks, in reading order.

${roles ? `${ROLE_GUIDE}\n\n` : ''}Write all visible text in the language the person uses. Invent plausible sample data when the brief gives none, and keep it consistent with the current screen.`;
}

/** JSON schema of one screen, for a model's structured-output (JSON schema) option. */
export function screenSchema({ components = defaultComponents, roles = true, transitions = TRANSITIONS } = {}) {
  const str = { type: 'string' };
  const built = {};
  const build = (name) => {
    if (built[name]) return built[name];
    const c = components[name];
    if (!c) throw new TypeError(`[semantic-morph] component "${name}" is listed as a child but is not defined`);
    const props = c.props && Object.keys(c.props).length ? c.props : null;
    const schema = { type: 'object', properties: { type: { type: 'string', enum: [name] }, ...(roles ? { role: str } : {}) }, required: ['type'], additionalProperties: false };
    built[name] = schema;
    if (props) {
      schema.properties.props = {
        type: 'object',
        properties: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, propSchema(v, `${name}.${k}`)])),
        required: Object.keys(props).filter((k) => !optional(props[k])),
        additionalProperties: false,
      };
      schema.required.push('props');
    }
    if (c.children) {
      const kids = c.children.map(build);
      schema.properties.children = { type: 'array', items: kids.length === 1 ? kids[0] : { anyOf: kids } };
      schema.required.push('children');
    }
    return schema;
  };
  const top = Object.keys(components).filter((name) => !components[name].nested).map(build);
  return {
    type: 'object',
    properties: { id: str, transition: { type: 'string', enum: [...transitions] }, blocks: { type: 'array', items: { anyOf: top } } },
    required: ['id', 'transition', 'blocks'],
    additionalProperties: false,
  };
}

/**
 * The user message for one turn. Put the app brief here rather than in the system prompt,
 * so the system prompt stays identical across requests and can be cached.
 */
export function userMessage({ text, current, brief } = {}) {
  return [
    brief ? `App brief: ${brief}` : null,
    `Current screen: ${current ? JSON.stringify(current) : 'none (this is the first screen)'}`,
    `The person said or pressed: ${text}`,
  ].filter(Boolean).join('\n\n');
}
