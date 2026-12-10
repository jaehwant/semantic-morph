// Catalog entries every sample uses. A sample spreads these into its own catalog and adds its domain types.
// All text goes in as text nodes (h() appends strings as text), so AI output can never inject markup.
import { h } from '../../packages/core/src/index.js';
import { t } from './i18n.js';

const heading = (cls) => ({
  render: ({ props }) => h('header', { class: cls }, [h('strong', {}, props.title), props.subtitle && h('span', {}, props.subtitle)]),
  text: (p) => `${p.title || ''} ${p.subtitle || ''}`,
});

export const parts = {
  Title: heading('sm-title'),

  // What the user said.
  Bubble: {
    render: ({ props }) => h('div', { class: 'sm-bubble' }, props.text),
    text: (p) => p.text || '',
  },

  Answer: {
    render: ({ props }) => h('p', { class: 'sm-answer' }, props.text),
    text: (p) => p.text || '',
  },

  Stats: {
    render: ({ props }) =>
      h('dl', { class: 'sm-stats' }, (props.items || []).map((it) => h('div', {}, [h('dt', {}, it.label), h('dd', {}, it.value)]))),
    text: (p) => (p.items || []).map((i) => i.label).join(' '),
  },

  // slot: true → the same place on every screen even when its content changes, so it links without similar text.
  Chips: {
    render: ({ props }, ctx) =>
      h('div', { class: 'sm-chips' }, (props.items || []).map((it) =>
        h('button', { type: 'button', class: 'sm-chip', onclick: (e) => ctx.say(it, e.currentTarget) }, it))),
    text: (p) => (p.items || []).join(' '),
    slot: true,
  },

  Input: {
    render: ({ props }, ctx) => {
      const input = h('input', { class: 'sm-field', type: 'text', placeholder: props.placeholder || '', 'aria-label': t('도우미에게 물어볼 내용', 'Ask the assistant') });
      return h('form', {
        class: 'sm-input',
        onsubmit: (e) => {
          e.preventDefault();
          const v = input.value.trim();
          if (v) ctx.say(v, e.currentTarget);
        },
      }, [input, h('button', { class: 'sm-btn', type: 'submit' }, t('물어보기', 'Ask'))]);
    },
    text: (p) => p.placeholder || '',
    slot: true,
  },

  Skeleton: {
    render: () => h('div', { class: 'sm-skeleton', 'aria-hidden': 'true' }, [h('span'), h('span'), h('span')]),
    text: () => '',
  },
};

export { heading };

// The skeleton screen shown while the AI is answering. `pressable` lists the types that stay on top when pressed.
export const skeletonFor = (...pressable) => ({
  keep: (block) => (pressable.includes(block.type) ? { ...block, props: { ...block.props, say: undefined } } : null),
  echo: (text) => ({ type: 'Bubble', props: { text } }),
  tail: [{ type: 'Input', role: 'ask', props: { placeholder: '…' } }],
});
