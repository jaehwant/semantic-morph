// Catalog for an analytics workspace. A metric is a tile on the overview, the heading of an investigation,
// or a chip in the strip above it. A breakdown row (a channel, a product, a region) can become a finding,
// and a finding can become the heading of its own page.
import { h } from '../../packages/core/src/index.js';
import { appParts, stack } from '../shared/app-parts.js';

const svg = (tag, attrs, kids = []) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
};
const nums = (list, max = 60) => (Array.isArray(list) ? list.slice(0, max).map(Number).filter(Number.isFinite) : []);
// A line (and optional area and comparison line) scaled to a 100 × 40 box. The numbers come from the AI; the drawing does not.
function plot(points, { compare, area } = {}) {
  const a = nums(points), b = nums(compare);
  const all = [...a, ...b];
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const path = (list) => list.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, list.length - 1) * 100).toFixed(2)} ${(36 - ((v - lo) / span) * 32).toFixed(2)}`).join(' ');
  if (a.length < 2) return svg('svg', { viewBox: '0 0 100 40' });
  return svg('svg', { viewBox: '0 0 100 40', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, [
    area && svg('path', { class: 'an-area', d: `${path(a)} L100 40 L0 40 Z` }),
    b.length > 1 && svg('path', { class: 'an-prev', d: path(b) }),
    svg('path', { class: 'an-line', d: path(a) }),
  ].filter(Boolean));
}
const delta = (p) => h('span', { class: `an-delta ${p.good ? 'is-good' : 'is-bad'}` }, p.delta);
const press = (tag, cls, props, ctx, kids) =>
  h(props.say ? 'button' : tag, { type: props.say ? 'button' : null, class: cls, 'data-good': props.good ? '' : null, onclick: props.say ? (e) => ctx.say(props.say, e.currentTarget) : null }, kids);
const label = (p) => p.label || '';
const pct = (v) => Math.max(0, Math.min(100, Math.round(Number(v)) || 0));

export const catalog = {
  ...appParts,

  Kpis: stack('an-kpis'),
  // text() is the label only: the value changes with the date range, the label is what makes it the same metric.
  Kpi: {
    render: ({ props }, ctx) => press('div', 'an-kpi', props, ctx, [
      h('span', { class: 'an-label' }, props.label),
      h('span', { class: 'an-value' }, props.value),
      delta(props),
      plot(props.points),
    ]),
    text: label,
  },
  KpiFocus: {
    render: ({ props }) => h('header', { class: 'an-focus', 'data-good': props.good ? '' : null }, [
      h('span', { class: 'an-label' }, props.label),
      h('span', { class: 'an-value' }, props.value),
      delta(props),
      props.caption && h('span', { class: 'an-caption' }, props.caption),
    ]),
    text: label,
  },
  Strip: stack('an-strip'),
  KpiChip: {
    render: ({ props }, ctx) => press('div', 'an-chip', props, ctx, [h('span', { class: 'an-label' }, props.label), h('strong', {}, props.value), delta(props)]),
    text: label,
  },

  // slot: true → the chart area is the same place whatever it shows.
  Chart: {
    render: ({ props }) => h('figure', { class: 'an-chart' }, [
      h('figcaption', {}, [h('strong', {}, props.title), props.legend && h('span', {}, props.legend)]),
      plot(props.points, { compare: props.compare, area: true }),
      h('div', { class: 'an-axis' }, (props.ticks || []).slice(0, 8).map((x) => h('span', {}, x))),
    ]),
    text: (p) => p.title || '',
    slot: true,
  },

  Panels: stack('an-panels'),
  Panel: {
    render: ({ props, children }, ctx) => h('section', { class: 'an-panel' }, [h('h3', {}, props.title), ...children.map((c) => ctx.render(c))]),
  },
  Row: {
    render: ({ props }, ctx) => press('div', 'an-row', props, ctx, [
      h('strong', {}, props.label),
      h('span', { class: 'an-bar' }, h('i', { style: `width:${pct(props.share)}%` })),
      h('span', { class: 'an-num' }, props.value),
      delta(props),
    ]),
    text: label,
  },
  Findings: stack('an-findings'),
  Finding: {
    render: ({ props }, ctx) => press('div', 'an-finding', props, ctx, [
      h('span', { class: 'an-kind' }, props.kind),
      h('strong', {}, props.label),
      delta(props),
      h('p', {}, props.text),
    ]),
    text: label,
  },
  RowFocus: {
    render: ({ props }) => h('header', { class: 'an-focus an-rowfocus', 'data-good': props.good ? '' : null }, [
      h('span', { class: 'an-label' }, props.kind),
      h('span', { class: 'an-value' }, props.label),
      h('span', { class: 'an-big' }, props.value),
      delta(props),
    ]),
    text: label,
  },
};

const link = (...types) => Object.fromEntries(types.flatMap((a) => types.filter((b) => b !== a).map((b) => [`${a}>${b}`, 0.8])));
export const typePairs = { ...link('Kpi', 'KpiFocus', 'KpiChip'), ...link('Row', 'Finding', 'RowFocus') };
