// Default component catalog (plain DOM, no framework).
// The AI can only use types that are in the catalog. Each entry has:
//   render(block, ctx) → HTMLElement
//   text(props) → representative text used for matching. Without it the block is not matchable
//                 (for a container, its children are flattened and matched instead).

export const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function h(tag, attrs = {}, children = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c != null && c !== false) n.append(c);
  return n;
}

function typewrite(node, text) {
  if (reduceMotion()) { node.textContent = text; return; }
  // Driven by elapsed time, so it catches up when timers are throttled in a background tab.
  const start = performance.now();
  const step = () => {
    const i = Math.ceil((performance.now() - start) / 9);
    node.textContent = text.slice(0, i);
    if (i < text.length) setTimeout(step, 18);
  };
  step();
}

export const defaultCatalog = {
  Hero: {
    render: ({ props }) => h('header', { class: 'hero' }, [h('h1', {}, props.title), props.subtitle && h('p', {}, props.subtitle)]),
    text: (p) => `${p.title || ''} ${p.subtitle || ''}`,
  },

  Input: {
    render: ({ props }, ctx) => {
      const input = h('input', { type: 'text', placeholder: props.placeholder || '', 'aria-label': props.placeholder || ctx.labels.input });
      if (props.autofocus) ctx.after(() => input.focus());
      return h('form', {
        class: 'input',
        onsubmit: (e) => {
          e.preventDefault();
          const v = input.value.trim();
          if (v) ctx.say(v, e.currentTarget);
        },
      }, [input, h('button', { type: 'submit' }, props.button || ctx.labels.send)]);
    },
    text: (p) => p.placeholder || '',
    slot: true, // same slot even when the content changes: linked even if the text differs
  },

  Card: {
    render: ({ props }, ctx) =>
      h('button', { type: 'button', class: 'card', 'data-say': props.say, onclick: (e) => props.say && ctx.say(props.say, e.currentTarget) }, [
        props.icon && h('span', { class: 'icon', 'aria-hidden': 'true' }, props.icon),
        h('strong', {}, props.title),
        props.body && h('span', { class: 'body' }, props.body),
      ]),
    text: (p) => p.title || '',
  },

  Grid: {
    render: ({ children }, ctx) => h('div', { class: 'grid' }, children.map((c) => ctx.render(c))),
  },

  Chips: {
    render: ({ props }, ctx) =>
      h('div', { class: 'chips' }, (props.items || []).map((it) =>
        h('button', { type: 'button', class: 'chip', 'data-say': it, onclick: (e) => ctx.say(it, e.currentTarget) }, it))),
    text: (p) => (p.items || []).join(' '),
    slot: true,
  },

  Bubble: {
    render: ({ props }) => h('div', { class: 'bubble' }, props.text),
    text: (p) => p.text || '',
  },

  Answer: {
    render: ({ props }, ctx) => {
      const p = h('div', { class: 'answer', 'aria-label': props.text });
      ctx.after(() => typewrite(p, props.text));
      return p;
    },
    text: (p) => p.text || '',
  },

  List: {
    render: ({ props }) =>
      h('ul', { class: 'list' }, (props.items || []).map((it) =>
        h('li', {}, [h('span', {}, it.label), h('span', { class: 'meta' }, it.meta)]))),
    text: (p) => (p.items || []).map((i) => i.label).join(' '),
  },

  // Placeholder shown before the AI responds. When the response arrives it morphs into the real block closest in order.
  Skeleton: {
    render: () => h('div', { class: 'skeleton', 'aria-hidden': 'true' }, [h('span'), h('span'), h('span')]),
    text: () => '',
  },
};

// Cross-type pairs that link naturally in the default catalog (e.g. the pressed card becomes the next screen's header)
export const defaultTypePairs = { 'Card>Hero': 0.7, 'Card>Bubble': 0.7, 'Hero>Bubble': 0.3, 'Answer>Bubble': 0.3 };

// Skeleton-screen settings for the default catalog (pass as the options of skeletonSpec)
export const defaultSkeleton = {
  keep: (block) => (block.type === 'Card' ? { ...block, props: { ...block.props, say: undefined } } : null), // a card kept in the skeleton must not be pressable again
  echo: (text) => ({ type: 'Bubble', role: 'userQuery', props: { text } }),
  tail: [{ type: 'Input', role: 'primaryInput', props: { placeholder: '…' } }],
};

// Default user-visible strings. Override with createRuntime({ labels }).
export const defaultLabels = { send: 'Send', input: 'Message' };
