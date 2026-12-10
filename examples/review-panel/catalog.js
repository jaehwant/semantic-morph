// Catalog for an assistant panel inside an existing admin page.
// The AI may only use these types. It never writes a URL: it picks link names from LINKS.
import { h } from '../../packages/core/src/index.js';
import { parts, heading, skeletonFor } from '../shared/parts.js';
import { t } from '../shared/i18n.js';

export const LINKS = {
  table: { label: t('표에서 이 행 보기', 'Show this row in the table'), href: '#table' },
  people: { label: t('미제출자 명부 보기', 'See who has not submitted'), href: '#people' },
  reminders: { label: t('리마인드 예정 보기', 'See scheduled reminders'), href: '#reminders' },
  message: { label: t('안내 문구에 가져가기', 'Use this in the reminder message'), href: '#message' },
};

export const catalog = {
  ...parts,

  // The heading of one opened finding. The pressed Issue card morphs into this.
  Focus: heading('sm-focus rp-focus'),

  Issues: {
    render: ({ children }, ctx) => h('div', { class: 'rp-issues' }, children.map((c) => ctx.render(c))),
  },

  Issue: {
    render: ({ props }, ctx) =>
      h('button', { type: 'button', class: 'rp-issue', 'data-pressable': '', 'data-say': props.say, onclick: (e) => props.say && ctx.say(props.say, e.currentTarget) }, [
        h('span', { class: 'rp-issue-where' }, `${props.row} · ${props.field}`),
        h('span', { class: 'rp-issue-note' }, props.note),
      ]),
    text: (p) => `${p.row || ''} ${p.field || ''}`,
  },

  Links: {
    render: ({ props }) =>
      h('div', { class: 'sm-chips' }, (props.items || []).filter((id) => LINKS[id]).map((id) =>
        h('a', { class: 'sm-btn', href: LINKS[id].href }, LINKS[id].label))),
    text: (p) => (p.items || []).map((id) => LINKS[id]?.label || '').join(' '),
    slot: true,
  },
};

// Different types that may still be the same thing: a pressed finding becomes the heading (and back).
export const typePairs = { 'Issue>Focus': 0.7 };

export const skeleton = skeletonFor('Issue');
