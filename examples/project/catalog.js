// Catalog for a project workspace. One task is drawn four ways: a card on a board, a bar on a timeline,
// a row in a table, and the heading of its own page. Whichever view the AI composes, it is the same task.
import { h } from '../../packages/core/src/index.js';
import { appParts, stack } from '../shared/app-parts.js';

// The AI names a person; the component picks the color. Six fixed tones, chosen by the name.
const tone = (name = '') => [...name].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 6, 0);
const avatar = (name) => h('span', { class: `pm-avatar pm-tone-${tone(name)}`, title: name }, [...(name || '?')][0]);
const PRIORITIES = ['high', 'medium', 'low'];
const dot = (p) => h('span', { class: `pm-dot pm-${PRIORITIES.includes(p) ? p : 'low'}`, 'aria-hidden': 'true' });
const press = (cls, props, ctx, kids) =>
  h('button', { type: 'button', class: cls, 'data-late': props.late ? '' : null, 'data-done': props.done ? '' : null, onclick: (e) => props.say && ctx.say(props.say, e.currentTarget) }, kids);
const int = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0));
const title = (p) => p.title || '';

export const catalog = {
  ...appParts,

  Board: stack('pm-board'),
  Column: {
    render: ({ props, children }, ctx) => h('section', { class: 'pm-col' }, [
      h('h3', {}, [props.person && avatar(props.title), props.title, h('span', {}, String(children.length))]),
      ...children.map((c) => ctx.render(c)),
    ]),
  },
  TaskCard: {
    render: ({ props }, ctx) => press('pm-card', props, ctx, [
      h('span', { class: 'pm-tag' }, props.tag),
      h('strong', {}, props.title),
      h('span', { class: 'pm-meta' }, [avatar(props.person), h('span', {}, props.status || props.person), h('span', { class: 'pm-due' }, props.due), dot(props.priority)]),
    ]),
    text: title,
  },

  Timeline: {
    render: ({ props, children }, ctx) => h('div', { class: 'pm-time', style: `--today:${int(props.today, 14)}` }, [
      h('div', { class: 'pm-days' }, [h('span'), h('div', {}, (props.days || []).slice(0, 15).map((d, i) => h('span', { class: i === int(props.today, 14) ? 'is-today' : null }, d)))]),
      ...children.map((c) => ctx.render(c)),
    ]),
  },
  Lane: {
    render: ({ props, children }, ctx) => h('section', { class: 'pm-lane' }, [
      h('h3', {}, [avatar(props.title), props.title]),
      h('div', { class: 'pm-track' }, children.map((c) => ctx.render(c))),
    ]),
  },
  // start and end are working-day numbers (0 to 14). The component turns them into a position.
  TaskBar: {
    render: ({ props }, ctx) => {
      const bar = press('pm-bar', props, ctx, [dot(props.priority), h('strong', {}, props.title)]);
      const start = int(props.start, 14), end = Math.max(start, int(props.end, 14));
      bar.style.gridColumn = `${start + 1} / ${end + 2}`;
      return bar;
    },
    text: title,
  },

  Table: {
    render: ({ props, children }, ctx) => h('div', { class: 'pm-table' }, [
      h('div', { class: 'pm-row pm-th' }, (props.columns || []).slice(0, 5).map((c) => h('span', {}, c))),
      ...children.map((c) => ctx.render(c)),
    ]),
  },
  TaskRow: {
    render: ({ props }, ctx) => press('pm-row', props, ctx, [
      h('strong', {}, [dot(props.priority), props.title]),
      h('span', { class: 'pm-who' }, [avatar(props.person), props.person]),
      h('span', {}, h('em', { class: 'pm-pill' }, props.status)),
      h('span', { class: 'pm-due' }, props.due),
      h('span', { class: 'pm-tag' }, props.tag),
    ]),
    text: title,
  },

  // The task's own page.
  TaskPage: {
    render: ({ props }) => h('header', { class: 'pm-page', 'data-late': props.late ? '' : null }, [
      h('span', { class: 'pm-tag' }, props.tag),
      h('strong', {}, props.title),
      h('div', { class: 'pm-facts' }, [
        h('span', {}, [avatar(props.person), props.person]),
        h('span', {}, h('em', { class: 'pm-pill' }, props.status)),
        h('span', { class: 'pm-due' }, props.due),
        h('span', {}, [dot(props.priority), props.priorityLabel]),
      ]),
      h('div', { class: 'pm-progress', role: 'img', 'aria-label': `${int(props.progress, 100)}%` }, h('i', { style: `width:${int(props.progress, 100)}%` })),
    ]),
    text: title,
  },
  Section: {
    render: ({ props, children }, ctx) => h('section', { class: 'pm-section' }, [h('h3', {}, props.title), ...children.map((c) => ctx.render(c))]),
  },
};

// The four drawings of a task may be linked to each other when there is no role.
const TASKS = ['TaskCard', 'TaskBar', 'TaskRow', 'TaskPage'];
export const typePairs = Object.fromEntries(TASKS.flatMap((a) => TASKS.filter((b) => b !== a).map((b) => [`${a}>${b}`, 0.8])));
