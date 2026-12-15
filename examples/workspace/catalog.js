// Catalog for a work home. The same menu is a small tile, a wide tile, the opened panel on top,
// or a card pulled into another task, depending on what this visitor is doing right now.
import { h } from '../../packages/core/src/index.js';
import { parts, skeletonFor } from '../shared/parts.js';

const head = (props) => h('span', { class: 'ws-head' }, [
  h('span', { class: 'ws-label' }, props.label),
  props.badge && h('span', { class: 'ws-badge' }, props.badge),
]);

export const catalog = {
  ...parts,

  Tiles: {
    render: ({ children }, ctx) => h('div', { class: 'ws-tiles' }, children.map((c) => ctx.render(c))),
  },

  // text() is the label only: the summary and badge change with the visitor, the label is what makes it the same menu.
  Tile: {
    render: ({ props }, ctx) =>
      h('button', { type: 'button', class: `ws-tile ${props.size === 'm' ? 'is-m' : 'is-s'}`, 'data-pressable': '', 'data-say': props.say, onclick: (e) => props.say && ctx.say(props.say, e.currentTarget) }, [
        head(props),
        h('span', { class: 'ws-summary' }, props.summary),
      ]),
    text: (p) => p.label || '',
  },

  Focus: {
    render: ({ props }) =>
      h('section', { class: 'ws-focus' }, [
        head(props),
        h('span', { class: 'ws-summary' }, props.summary),
        (props.items || []).length > 0 && h('ul', {}, props.items.map((it) => h('li', {}, it))),
      ]),
    text: (p) => p.label || '',
  },

  // A result of something just done.
  Notice: {
    render: ({ props }) => h('p', { class: 'ws-notice', role: 'status' }, props.text),
    text: (p) => p.text || '',
  },

  Checklist: {
    render: ({ props }) =>
      h('fieldset', { class: 'ws-check' }, [
        h('legend', {}, props.title),
        ...(props.items || []).map((it) => h('label', {}, [h('input', { type: 'checkbox', checked: it.done ? '' : false }), h('span', {}, it.text)])),
      ]),
    text: (p) => p.title || '',
  },

  // A form the AI filled in. Only fields marked editable become inputs; values go in as attribute text.
  Fields: {
    render: ({ props }) =>
      h('dl', { class: 'ws-fields' }, (props.items || []).map((it) => h('div', {}, [
        h('dt', {}, it.label),
        h('dd', {}, it.editable ? h('input', { class: 'sm-field', type: 'text', value: it.value || '', 'aria-label': it.label }) : it.value),
      ]))),
    text: (p) => (p.items || []).map((i) => i.label).join(' '),
    slot: true,
  },

  // How much of an allowance is used.
  Meter: {
    render: ({ props }) =>
      h('div', { class: 'ws-meter' }, [
        h('div', {}, [h('strong', {}, props.label), h('span', {}, props.caption)]),
        h('i', {}, [h('b', { style: `width:${Math.max(0, Math.min(100, Math.round((props.value / props.max) * 100)))}%` })]),
      ]),
    text: (p) => p.label || '',
  },

  // Blocks of the previous screen that the arriving answer has not replaced yet (see shared/stream.js).
  Stale: {
    render: ({ children }, ctx) => h('div', { class: 'ws-stale', 'aria-hidden': 'true' }, children.map((c) => ctx.render(c))),
  },

  Cards: {
    render: ({ children }, ctx) => h('div', { class: 'ws-cards' }, children.map((c) => ctx.render(c))),
  },

  // Something the task needs: a document to decide on, or another menu brought into this task.
  Card: {
    render: ({ props }, ctx) =>
      h('article', { class: 'ws-card' }, [
        h('strong', {}, props.title),
        props.meta && h('span', { class: 'ws-meta' }, props.meta),
        props.body && h('p', {}, props.body),
        (props.actions || []).length > 0 && h('div', { class: 'ws-card-actions' }, props.actions.map((a, i) =>
          h('button', { type: 'button', class: i === 0 ? 'sm-btn is-primary' : 'sm-btn', onclick: (e) => ctx.say(a, e.currentTarget) }, a.split(':')[0]))),
      ]),
    text: (p) => p.title || '',
  },

  Actions: {
    render: ({ props }, ctx) =>
      h('div', { class: 'ws-actions' }, (props.items || []).map((a, i, all) =>
        h('button', { type: 'button', class: i === 0 && all.length > 1 ? 'sm-btn is-primary' : 'sm-btn', onclick: (e) => ctx.say(a, e.currentTarget) }, a))),
    text: (p) => (p.items || []).join(' '),
    slot: true,
  },
};

// A menu can be a tile, the opened panel, or a card inside another task.
export const typePairs = { 'Tile>Focus': 0.7, 'Tile>Card': 0.7, 'Card>Focus': 0.7 };

export const skeleton = skeletonFor('Tile');
