// Catalog entries the full-screen samples share.
import { h } from '../../packages/core/src/index.js';

export const appParts = {
  Head: {
    render: ({ props }) => h('header', { class: 'ap-head' }, [h('strong', {}, props.title), props.subtitle && h('span', {}, props.subtitle)]),
    text: (p) => `${p.title || ''} ${p.subtitle || ''}`,
    slot: true,
  },
  // What the assistant has to say about this screen.
  Note: { render: ({ props }) => h('p', { class: 'ap-note' }, props.text), text: (p) => p.text || '', slot: true },
};

export const stack = (cls) => ({ render: ({ children }, ctx) => h('div', { class: cls }, children.map((c) => ctx.render(c))) });
