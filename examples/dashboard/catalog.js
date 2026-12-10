// Catalog for an analytics assistant. A metric tile stays the same tile when its numbers change,
// and becomes the heading when it is opened.
import { h } from '../../packages/core/src/index.js';
import { parts, skeletonFor } from '../shared/parts.js';

const delta = (props) => h('span', { class: `db-delta ${props.good ? 'is-good' : 'is-bad'}` }, props.delta);

export const catalog = {
  ...parts,

  Metrics: {
    render: ({ children }, ctx) => h('div', { class: 'db-metrics' }, children.map((c) => ctx.render(c))),
  },

  // text() is the label only: the value changes with the date range, the label is what makes it the same tile.
  Metric: {
    render: ({ props }, ctx) =>
      h('button', { type: 'button', class: 'db-metric', 'data-pressable': '', 'data-say': props.say, onclick: (e) => props.say && ctx.say(props.say, e.currentTarget) }, [
        h('span', { class: 'db-label' }, props.label),
        h('span', { class: 'db-value' }, props.value),
        delta(props),
      ]),
    text: (p) => p.label || '',
  },

  Focus: {
    render: ({ props }) =>
      h('header', { class: 'db-focus' }, [
        h('span', { class: 'db-label' }, props.label),
        h('span', { class: 'db-value' }, props.value),
        delta(props),
      ]),
    text: (p) => p.label || '',
  },

  // A bar chart. slot: true → the chart area is the same place whatever it shows.
  Bars: {
    render: ({ props }) => {
      const items = props.items || [];
      const max = Math.max(1, ...items.map((i) => Number(i.value) || 0));
      return h('figure', { class: 'db-bars' }, [
        h('figcaption', {}, props.title),
        h('div', { class: 'db-rows' }, items.map((i) => h('div', { class: 'db-row' }, [
          h('span', { class: 'db-row-label' }, i.label),
          h('span', { class: 'db-track' }, h('i', { style: `width:${Math.round(((Number(i.value) || 0) / max) * 100)}%` })),
          h('span', { class: 'db-row-value' }, i.display ?? String(i.value)),
        ]))),
      ]);
    },
    text: (p) => p.title || '',
    slot: true,
  },
};

export const typePairs = { 'Metric>Focus': 0.7 };

export const skeleton = skeletonFor('Metric');
