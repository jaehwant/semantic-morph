// Catalog for a shopping assistant. One product shows up as three different components
// (a card in the grid, the heading of its detail screen, a line in the cart) and morphs between them.
import { h } from '../../packages/core/src/index.js';
import { parts, skeletonFor } from '../shared/parts.js';

// A product has no photo here, so a hue stands in for it. The hue is coerced to a number before it reaches CSS.
const swatch = (hue) => h('span', { class: 'sh-swatch', style: `--hue:${Number(hue) || 0}`, 'aria-hidden': 'true' });

export const catalog = {
  ...parts,

  Products: {
    render: ({ children }, ctx) => h('div', { class: 'sh-grid' }, children.map((c) => ctx.render(c))),
  },

  Product: {
    render: ({ props }, ctx) =>
      h('button', { type: 'button', class: 'sh-card', 'data-pressable': '', 'data-say': props.say, onclick: (e) => props.say && ctx.say(props.say, e.currentTarget) }, [
        swatch(props.hue),
        h('span', { class: 'sh-name' }, props.name),
        h('span', { class: 'sh-meta' }, props.kind),
        h('span', { class: 'sh-price' }, props.price),
      ]),
    text: (p) => p.name || '',
  },

  Detail: {
    render: ({ props }) =>
      h('header', { class: 'sh-detail' }, [
        swatch(props.hue),
        h('div', {}, [h('strong', {}, props.name), h('span', { class: 'sh-meta' }, props.kind)]),
        h('span', { class: 'sh-price' }, props.price),
      ]),
    text: (p) => p.name || '',
  },

  Compare: {
    render: ({ props }) =>
      h('table', { class: 'sh-compare' }, [
        h('thead', {}, h('tr', {}, [h('th', {}, ''), ...(props.columns || []).map((c) => h('th', { scope: 'col' }, c))])),
        h('tbody', {}, (props.rows || []).map((r) => h('tr', {}, [h('th', { scope: 'row' }, r.label), ...(r.values || []).map((v) => h('td', {}, v))]))),
      ]),
    text: (p) => (p.columns || []).join(' vs '),
  },

  CartLines: {
    render: ({ children }, ctx) => h('div', { class: 'sh-lines' }, children.map((c) => ctx.render(c))),
  },

  CartLine: {
    render: ({ props }) =>
      h('div', { class: 'sh-line' }, [swatch(props.hue), h('span', { class: 'sh-name' }, props.name), h('span', { class: 'sh-price' }, props.price)]),
    text: (p) => p.name || '',
  },
};

export const typePairs = { 'Product>Detail': 0.7, 'Product>CartLine': 0.7, 'Detail>CartLine': 0.7 };

export const skeleton = skeletonFor('Product');
