// Regression tests for the samples: the links each sample is built to show must hold
// with roles from the agent, and with every role stripped (inference only).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { matchElements, describeBlocks, skeletonSpec } from '../../packages/core/src/index.js';
import * as panel from '../review-panel/catalog.js';
import { respond as panelAgent } from '../review-panel/agent.js';
import * as shop from '../shop/catalog.js';
import { respond as shopAgent, reset as resetCart } from '../shop/agent.js';
import * as dash from '../dashboard/catalog.js';
import { respond as dashAgent } from '../dashboard/agent.js';
import * as project from '../project/catalog.js';
import { respond as projectAgent, reset as resetProject } from '../project/agent.js';
import * as analytics from '../analytics/catalog.js';
import { respond as analyticsAgent, reset as resetAnalytics } from '../analytics/agent.js';

const find = (list, [type, text]) => list.find((x) => x.type === type && x.text.includes(text));
const linked = (pairs, a, b) => pairs.some((p) => p.prev.type === a[0] && p.prev.text.includes(a[1]) && p.next.type === b[0] && p.next.text.includes(b[1]));
const show = (pairs) => pairs.map((p) => `${p.prev.type}"${p.prev.text}" → ${p.next.type}"${p.next.text}" (${p.how} ${p.score.toFixed(2)})`).join('\n');

// steps: what the user says, in order. The last two screens are compared. anchor: the pressed element on the earlier one.
const CASES = [
  { sample: 'review-panel', kit: panel, agent: panelAgent, name: 'a pressed finding becomes the heading',
    steps: ['Review submitted rows', 'Row 7 · Purchase cost: details'], anchor: ['Issue', 'Row 7'],
    expect: [[['Issue', 'Row 7'], ['Focus', 'Row 7']], [['Input', ''], ['Input', '']], [['Chips', ''], ['Chips', '']]],
    never: [[['Answer', ''], ['Answer', '']], [['Issue', 'Row 3'], ['Focus', '']]] },
  { sample: 'review-panel', kit: panel, agent: panelAgent, name: 'the heading goes back to its finding',
    steps: ['Row 3 · Laptop count: details', 'Other findings'], anchor: ['Chips', 'Other findings'],
    expect: [[['Focus', 'Row 3'], ['Issue', 'Row 3']]] },
  { sample: 'shop', kit: shop, agent: shopAgent, name: 'cards that survive a filter stay linked',
    steps: ['', 'Under $100'], anchor: ['Chips', 'Under $100'],
    expect: [[['Product', 'Pebble Buds'], ['Product', 'Pebble Buds']], [['Product', 'Echo Mini'], ['Product', 'Echo Mini']]],
    never: [[['Product', 'Aria Studio'], ['Product', '']], [['Product', 'Nimbus Pro'], ['Product', '']]] },
  { sample: 'shop', kit: shop, agent: shopAgent, name: 'a pressed card becomes the detail heading',
    steps: ['', 'Tell me about Trail Open'], anchor: ['Product', 'Trail Open'],
    expect: [[['Product', 'Trail Open'], ['Detail', 'Trail Open']]] },
  { sample: 'shop', kit: shop, agent: shopAgent, name: 'the detail heading becomes one of the compared cards',
    steps: ['Tell me about Aria Studio', 'Compare Aria Studio with Nimbus Pro'], anchor: ['Chips', 'Compare'],
    expect: [[['Detail', 'Aria Studio'], ['Product', 'Aria Studio']]] },
  { sample: 'shop', kit: shop, agent: shopAgent, name: 'the detail heading becomes a cart line',
    steps: ['Tell me about Loop Lite', 'Add Loop Lite to cart'], anchor: ['Chips', 'Add Loop Lite'],
    expect: [[['Detail', 'Loop Lite'], ['CartLine', 'Loop Lite']]] },
  { sample: 'dashboard', kit: dash, agent: dashAgent, name: 'tiles keep their identity when the numbers change',
    steps: ['', 'Last 30 days'], anchor: ['Chips', 'Last 30 days'],
    expect: ['Revenue', 'Orders', 'Conversion', 'Refunds'].map((l) => [['Metric', l], ['Metric', l]]) },
  { sample: 'dashboard', kit: dash, agent: dashAgent, name: 'a pressed tile becomes the heading',
    steps: ['', 'Refunds details'], anchor: ['Metric', 'Refunds'],
    expect: [[['Metric', 'Refunds'], ['Focus', 'Refunds']]] },
  { sample: 'dashboard', kit: dash, agent: dashAgent, name: 'the chart area stays put while its content changes',
    steps: ['Revenue details', 'Revenue by region'], anchor: ['Chips', 'by region'],
    expect: [[['Focus', 'Revenue'], ['Focus', 'Revenue']], [['Bars', 'by day'], ['Bars', 'by region']]],
    never: [[['Answer', ''], ['Answer', '']]] },
  { sample: 'project', kit: project, agent: projectAgent, name: 'a card on the board becomes a bar on the timeline',
    steps: ['', 'Show as a timeline'], anchor: ['Head', 'Board'],
    expect: ['Billing API v2', 'Launch illustrations', 'Regression test pass', 'Upgrade banner in app'].map((x) => [['TaskCard', x], ['TaskBar', x]]) },
  { sample: 'project', kit: project, agent: projectAgent, name: 'a filter keeps the tasks that survive it',
    steps: ['Show as a table', 'What is at risk?'], anchor: ['Head', 'Table'],
    expect: [[['TaskRow', 'Billing API v2'], ['TaskRow', 'Billing API v2']], [['TaskRow', 'Usage metering'], ['TaskRow', 'Usage metering']]],
    never: [[['TaskRow', 'Press kit'], ['TaskRow', '']]] },
  { sample: 'project', kit: project, agent: projectAgent, name: 'a pressed card becomes the heading of its page',
    steps: ['', 'Open "Landing page build"'], anchor: ['TaskCard', 'Landing page build'],
    expect: [[['TaskCard', 'Landing page build'], ['TaskPage', 'Landing page build']], [['TaskCard', 'Docs site migration'], ['TaskRow', 'Docs site migration']]] },
  { sample: 'analytics', kit: analytics, agent: analyticsAgent, name: 'a question turns tiles into a heading and chips, and rows into findings',
    steps: ['', 'Why did revenue drop?'], anchor: ['Head', 'Overview'],
    expect: [[['Kpi', 'Revenue'], ['KpiFocus', 'Revenue']], [['Kpi', 'Orders'], ['KpiChip', 'Orders']], [['Row', 'Paid search'], ['Finding', 'Paid search']],
      [['Row', 'West'], ['Finding', 'West']], [['Row', 'Email'], ['Row', 'Email']], [['Chart', 'Revenue'], ['Chart', 'Revenue']]] },
  { sample: 'analytics', kit: analytics, agent: analyticsAgent, name: 'a pressed finding becomes the heading, and products keep their rows',
    steps: ['Why did revenue drop?', 'Paid search details'], anchor: ['Finding', 'Paid search'],
    expect: [[['Finding', 'Paid search'], ['RowFocus', 'Paid search']], [['KpiFocus', 'Revenue'], ['KpiChip', 'Revenue']], [['Finding', 'Starter plan'], ['Row', 'Starter plan']]] },
];

for (const c of CASES) {
  describe(`${c.sample}: ${c.name}`, () => {
    for (const roles of [true, false]) {
      test(roles ? 'with roles' : 'roles stripped, inference only', async () => {
        resetCart(); resetProject(); resetAnalytics();
        let spec;
        const screens = [];
        for (const said of c.steps) { spec = await c.agent(said, { delay: 0, roles }); screens.push(spec); }
        const [a, b] = screens.slice(-2).map((s) => describeBlocks(s.blocks, c.kit.catalog));
        const anchor = find(a, c.anchor);
        assert.ok(anchor, `anchor ${c.anchor} is on the screen`);
        const { pairs } = matchElements(a, b, { anchor, typePairs: c.kit.typePairs });
        assert.equal(new Set(pairs.map((p) => p.next)).size, pairs.length, 'links are one to one');
        for (const [from, to] of c.expect) assert.ok(linked(pairs, from, to), `${from} → ${to} should be linked\n${show(pairs)}`);
        for (const [from, to] of c.never || []) assert.ok(!linked(pairs, from, to), `${from} → ${to} should not be linked\n${show(pairs)}`);
      });
    }
  });
}

describe('skeleton screen: the pressed element holds its place until the answer arrives', () => {
  const PRESS = [
    { sample: 'review-panel', kit: panel, agent: panelAgent, from: 'Review submitted rows', press: ['Issue', 'Row 9'], to: ['Focus', 'Row 9'] },
    { sample: 'shop', kit: shop, agent: shopAgent, from: '', press: ['Product', 'Nimbus Pro'], to: ['Detail', 'Nimbus Pro'] },
    { sample: 'dashboard', kit: dash, agent: dashAgent, from: '', press: ['Metric', 'Orders'], to: ['Focus', 'Orders'] },
  ];
  for (const p of PRESS) {
    for (const roles of [true, false]) {
      test(`${p.sample} ${roles ? 'with roles' : 'roles stripped'}`, async () => {
        const opts = { typePairs: p.kit.typePairs };
        const home = describeBlocks((await p.agent(p.from, { delay: 0, roles })).blocks, p.kit.catalog);
        const anchor = find(home, p.press);
        const pending = describeBlocks(skeletonSpec(anchor.block.props.say, anchor.block, p.kit.skeleton).blocks, p.kit.catalog);
        const real = describeBlocks((await p.agent(anchor.block.props.say, { delay: 0, roles })).blocks, p.kit.catalog);
        const first = matchElements(home, pending, { anchor, ...opts }).pairs;
        assert.ok(linked(first, p.press, p.press), `pressed element stays on the skeleton screen\n${show(first)}`);
        const second = matchElements(pending, real, opts).pairs; // no anchor: nothing is pressed on the skeleton screen
        assert.ok(linked(second, p.press, p.to), `skeleton → real heading\n${show(second)}`);
        assert.ok(second.some((x) => x.prev.type === 'Skeleton'), 'placeholders turn into real blocks');
      });
    }
  }
});

// The work home is composed from the visitor's context, not from fixed screens.
// Whatever the composition, a menu must stay the same element: tile → tile, tile → opened panel, and back.
describe('workspace: the same menus are rearranged for each visitor and intent', async () => {
  const ws = await import('../workspace/catalog.js');
  const { respond, setContext, setLang } = await import('../workspace/agent.js');
  const home = async (ctx, said, roles) => { setLang('en'); setContext({ persona: 'member', last: 'none', time: 'morning', ...ctx }); return describeBlocks((await respond(said, { delay: 0, roles })).blocks, ws.catalog); };
  const match = (a, b, anchor) => matchElements(a, b, { anchor, typePairs: ws.typePairs }).pairs;

  for (const roles of [true, false]) {
    const tag = roles ? 'with roles' : 'roles stripped';
    test(`another visitor: every menu both screens share stays linked [${tag}]`, async () => {
      const a = await home({ persona: 'member' }, '', roles), b = await home({ persona: 'lead' }, '', roles);
      const pairs = match(a, b);
      const shared = a.filter((x) => x.type === 'Tile' && b.some((y) => y.text === x.text));
      assert.ok(shared.length >= 6, 'the two homes share most menus');
      for (const s of shared) assert.ok(linked(pairs, ['Tile', s.text], ['Tile', s.text]), `${s.text} should be linked\n${show(pairs)}`);
      assert.notDeepEqual(a.filter((x) => x.type === 'Tile').map((x) => x.text), b.filter((x) => x.type === 'Tile').map((x) => x.text), 'and the order differs');
    });
    test(`unfinished work: its tile opens on top [${tag}]`, async () => {
      const a = await home({}, '', roles), b = await home({ last: 'leave' }, '', roles);
      assert.equal(b.find((x) => x.type === 'Focus')?.text, 'Time off');
      const pairs = match(a, b);
      assert.ok(linked(pairs, ['Tile', 'Time off'], ['Focus', 'Time off']), show(pairs));
      assert.ok(linked(pairs, ['Tile', 'Meetings'], ['Tile', 'Meetings']), show(pairs));
    });
    test(`a typed intent moves that menu to the top, and Home puts it back [${tag}]`, async () => {
      const a = await home({}, '', roles), b = await home({}, 'I need to prepare for the afternoon meeting', roles);
      assert.equal(b.find((x) => x.type === 'Focus')?.text, 'Meetings');
      assert.ok(linked(match(a, b), ['Tile', 'Meetings'], ['Focus', 'Meetings']));
      assert.ok(linked(match(b, a), ['Focus', 'Meetings'], ['Tile', 'Meetings']));
    });
    test(`pressed tile → skeleton → opened panel [${tag}]`, async () => {
      const a = await home({ persona: 'lead' }, '', roles);
      const anchor = find(a, ['Tile', 'Approvals']);
      const pending = describeBlocks(skeletonSpec('Approvals', anchor.block, ws.skeleton).blocks, ws.catalog);
      const real = await home({ persona: 'lead' }, 'Approvals', roles);
      assert.ok(linked(match(a, pending, anchor), ['Tile', 'Approvals'], ['Tile', 'Approvals']));
      assert.ok(linked(match(pending, real), ['Tile', 'Approvals'], ['Focus', 'Approvals']));
    });
  }
  for (const roles of [true, false]) {
    const tag = roles ? 'roles' : 'no roles';
    const at = async (c, ...says) => { setContext({ persona: 'member', last: 'none', time: 'morning', ...c }); let s; for (const said of says) s = await respond(said, { delay: 0, roles }); return describeBlocks(s.blocks, ws.catalog); };
    const m = (a, b) => matchElements(a, b, { typePairs: ws.typePairs }).pairs;
    test(`a task pulls other menus in as cards, and they go back to tiles [${tag}]`, async () => {
      const a = await at({}, ''), b = await at({}, 'I need to prepare for the afternoon meeting');
      const pairs = m(a, b);
      assert.ok(linked(pairs, ['Tile', 'Meetings'], ['Focus', 'Meetings']), show(pairs));
      assert.ok(linked(pairs, ['Tile', 'Weekly report'], ['Card', 'Weekly report']), show(pairs));
      assert.ok(linked(pairs, ['Tile', 'Team status'], ['Card', 'Team status']), show(pairs));
      assert.ok(linked(m(b, a), ['Card', 'Weekly report'], ['Tile', 'Weekly report']), show(m(b, a)));
    });
    test(`submitting time off changes the home afterwards [${tag}]`, async () => {
      const form = await at({}, 'I want Christmas off');
      assert.ok(find(form, ['Fields', 'Dates']));
      const home = await at({}, 'I want Christmas off', 'Submit this request');
      assert.ok(find(home, ['Notice', 'submitted']));
      assert.match(find(home, ['Tile', 'Approvals']).block.props.summary, /time-off request in progress/);
      assert.ok(linked(m(form, home), ['Focus', 'Time off'], ['Tile', 'Time off']), show(m(form, home)));
    });
    test(`deciding a document removes it and keeps the others in place [${tag}]`, async () => {
      const a = await at({ persona: 'lead' }, 'Approvals'), b = await at({ persona: 'lead' }, 'Approvals', 'Approve: Travel request');
      assert.ok(!find(b, ['Card', 'Travel request']));
      const pairs = m(a, b);
      assert.ok(linked(pairs, ['Card', 'Equipment purchase'], ['Card', 'Equipment purchase']), show(pairs));
      assert.ok(linked(pairs, ['Focus', 'Approvals'], ['Focus', 'Approvals']), show(pairs));
      assert.equal(find(b, ['Focus', 'Approvals']).block.props.badge, '2');
    });
  }
  describe('sentences: what is said, and the state it is said in, decide the screen', async () => {
    const { sentences } = await import('../workspace/agent.js');
    const { partialScreen, leaves } = await import('../shared/stream.js');
    const start = (c = {}, l = 'en') => { setLang(l); setContext({ persona: 'member', last: 'none', time: 'morning', ...c }); };
    const screen = async (said) => respond(said, { delay: 0 });
    const types = (spec) => leaves(spec.blocks).map((b) => b.type);

    for (const l of ['en', 'ko']) for (const persona of ['member', 'lead', 'newcomer']) for (const time of ['morning', 'monthend']) {
      test(`every suggested sentence is understood and gets its own screen [${l} · ${persona} · ${time}]`, async () => {
        start({ persona, time }, l);
        const said = sentences(), ids = new Set();
        assert.ok(said.length >= 4, 'at least four sentences are offered');
        for (const s of said) {
          start({ persona, time }, l);
          const spec = await screen(s);
          assert.ok(!types(spec).includes('Bubble'), `"${s}" fell through to the fallback`);
          ids.add(spec.id);
        }
        assert.equal(ids.size, said.length, 'no two sentences give the same screen');
      });
    }
    test('the same sentence gives a different screen to a different visitor', async () => {
      start({ persona: 'member' });
      const a = await screen('What should I do first today?');
      start({ persona: 'lead', time: 'monthend' });
      const b = await screen('What should I do first today?');
      const cards = (spec) => leaves(spec.blocks).filter((x) => x.type === 'Card').map((x) => x.role);
      assert.deepEqual(cards(a), ['w-meeting', 'w-report', 'w-approval']);
      assert.deepEqual(cards(b), ['w-expense', 'w-approval', 'w-team', 'w-report']);
    });
    test('what was done earlier in the visit changes later screens and the sentences offered', async () => {
      start();
      await screen('I want Christmas off');
      await screen('Submit this request');
      const trip = await screen('I have to travel to Busan next week');
      assert.ok(leaves(trip.blocks).some((b) => b.role === 'w-leave' && /day after/.test(b.props.title)), 'the trip screen knows about the time off');
      assert.ok(!sentences().includes('I want Christmas off'));
      await screen('I need to file this month’s expenses');
      const home = await screen('Submit the claim');
      assert.match(leaves(home.blocks).find((b) => b.role === 'w-expense').props.summary, /claim is in/);
      assert.ok(!sentences().some((x) => /expenses/.test(x)));
    });
    for (const roles of [true, false]) {
      test(`a streamed answer: a menu stays on screen until the block that replaces it arrives [${roles ? 'roles' : 'no roles'}]`, async () => {
        start();
        const prev = await respond('', { delay: 0, roles }), next = await respond('I need to prepare for the afternoon meeting', { delay: 0, roles });
        const options = { catalog: ws.catalog, typePairs: ws.typePairs, stale: 'Stale' };
        const total = leaves(next.blocks).length;
        const label = (b) => b.props?.label || (b.props?.title || '').split(' · ')[0];
        for (let n = 0; n <= total; n++) {
          const step = partialScreen(prev, next, n, options);
          const stale = step.blocks.find((b) => b.type === 'Stale');
          const old = stale ? leaves(stale.children) : [], fresh = leaves(step.blocks.filter((b) => b.type !== 'Stale'));
          const menus = [...old, ...fresh].filter((b) => ['Tile', 'Focus', 'Card'].includes(b.type)).map(label);
          assert.equal(new Set(menus).size, menus.length, `step ${n}: a menu is on screen twice (${menus})`);
          for (const m of ['Meetings', 'Weekly report', 'Team status', 'Time off']) assert.ok(menus.includes(m), `step ${n}: ${m} left the screen`);
          const pairs = match(describeBlocks(step.blocks, ws.catalog), describeBlocks(next.blocks, ws.catalog));
          assert.ok(pairs.some((p) => label(p.prev.block) === 'Weekly report' && p.next.type === 'Card'), `step ${n}: Weekly report does not reach its card`);
        }
        const first = partialScreen(prev, next, 1, options);
        assert.equal(first.blocks[0].type, 'Focus');
        assert.ok(!leaves(first.blocks.find((b) => b.type === 'Stale').children).some((b) => label(b) === 'Meetings'), 'the Meetings tile was taken over by the arrived panel');
      });
    }
  });

  describe('with a model as the composer', async () => {
    const { modelAgent, facts, resetState } = await import('../workspace/agent.js');
    const model = await import('../workspace/model.js');
    const reply = (spec, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => (ok ? { spec } : { error: 'no key' }) });
    const start = (c = {}) => { setLang('en'); setContext({ persona: 'member', last: 'none', time: 'morning', ...c }); resetState(); };

    test('the model is given facts, roles and the buttons that work, not a layout', () => {
      start({ persona: 'lead' });
      const f = facts();
      assert.equal(f.menus.find((m) => m.label === 'Approvals').role, 'w-approval');
      assert.deepEqual(f.documents[0].actions, ['Approve: Travel request', 'Return: Travel request']);
      assert.ok(f.actions.some((a) => a.text === 'Submit this request'));
      assert.ok(!JSON.stringify(f).includes('"type"'), 'no blocks in the facts');
    });
    test('an action is carried out by the app before the model is asked', async () => {
      start({ persona: 'lead' });
      let sent;
      const agent = modelAgent({ fetch: async (_, o) => { sent = JSON.parse(o.body); return reply({ id: 'x', transition: 'swap', blocks: [] })(); } });
      await agent('Approve: Travel request');
      assert.equal(sent.documents.length, 2);
      assert.match(sent.notice, /Travel request/);
      assert.match(sent.event, /carried out/);
    });
    test('a failed call falls back to the rules and says so', async () => {
      start();
      const s = await modelAgent({ fetch: reply(null, false) })('I want Christmas off');
      assert.equal(s.blocks[0].type, 'Notice');
      assert.match(s.blocks[0].props.text, /model call failed.*no key/);
      assert.ok(s.blocks.some((b) => b.type === 'Fields'));
    });
    test('the answer is checked: unknown blocks dropped, roles unique, notice enforced, one input last', () => {
      const s = model.sanitize({ id: 'Job Screen!', transition: 'drill', blocks: [
        { type: 'Script', role: '', props: { text: 'x' } },
        { type: 'Notice', role: '', props: { text: 'reworded' } },
        { type: 'Input', role: 'ask', props: { placeholder: 'Ask' } },
        { type: 'Focus', role: 'w-leave', props: { label: 'Time off', summary: '', badge: '', items: [] } },
        { type: 'Cards', role: '', children: [{ type: 'Card', role: 'w-leave', props: { title: 'Dup', meta: '', body: '', actions: ['a', 'b', 'c', 'd'] } }, { type: 'Tile', role: 'w-x', props: {} }] },
        { type: 'Tiles', role: '', children: [{ type: 'Tile', role: 'bad role!', props: { label: 'Notices', summary: '', badge: '', size: 'xl', say: '' } }] },
        { type: 'Actions', role: '', props: { items: [] } },
      ] }, { notice: 'Done.' });
      assert.deepEqual(s.blocks.map((b) => b.type), ['Notice', 'Focus', 'Cards', 'Tiles', 'Input']);
      assert.equal(s.blocks[0].props.text, 'Done.');
      assert.equal(s.id, 'Job-Screen-');
      assert.equal(s.transition, 'swap');
      const card = s.blocks[2].children[0], tile = s.blocks[3].children[0];
      assert.equal(s.blocks[2].children.length, 1);
      assert.equal(card.role, undefined, 'a repeated role is dropped');
      assert.equal(card.props.actions.length, 3);
      assert.deepEqual([tile.role, tile.props.size, tile.props.say], [undefined, 's', 'Notices']);
      assert.equal(s.blocks.at(-1).role, 'ask');
      assert.throws(() => model.sanitize({ blocks: 'x' }));
    });
    test('a checked answer draws with the catalog and links to the home by role', async () => {
      start();
      const home = describeBlocks((await respond('', { delay: 0 })).blocks, ws.catalog);
      const spec = model.sanitize({ id: 'leave', transition: 'swap', blocks: [
        { type: 'Focus', role: 'w-leave', props: { label: 'Time off', summary: '12 days left', badge: '', items: [] } },
        { type: 'Cards', role: '', children: [{ type: 'Card', role: 'w-meeting', props: { title: 'Meetings · 1 overlaps', meta: '', body: 'Monthly review', actions: [] } }] },
        { type: 'Actions', role: '', props: { items: ['Submit this request', 'Home'] } },
        { type: 'Input', role: 'ask', props: { placeholder: '' } },
      ] });
      const next = describeBlocks((await modelAgent({ fetch: reply(spec) })('I want Christmas off')).blocks, ws.catalog);
      const pairs = match(home, next);
      assert.ok(linked(pairs, ['Tile', 'Time off'], ['Focus', 'Time off']), show(pairs));
      assert.ok(linked(pairs, ['Tile', 'Meetings'], ['Card', 'Meetings']), show(pairs));
    });
  });
  test('Korean content composes the same way', async () => {
    setLang('ko'); setContext({ persona: 'newcomer', last: 'none', time: 'morning' });
    const b = describeBlocks((await respond('', { delay: 0 })).blocks, ws.catalog);
    assert.equal(b.find((x) => x.type === 'Focus')?.text, '온보딩');
    setLang('en');
  });
});

// The landing page is written twice by hand: English (examples/index.html) and Korean (ko/index.html).
test('the English and Korean landing pages list the same samples and recordings', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
  const en = await read('../index.html'), ko = await read('../../ko/index.html');
  const samples = (html, re) => [...html.matchAll(re)].map((m) => m[1]);
  assert.deepEqual(samples(ko, /href="\.\.\/examples\/([a-z-]+)\/\?lang=ko"/g), samples(en, /href="([a-z-]+)\/"/g));
  const shots = (html) => samples(html, /src="\.\.\/docs\/images\/([a-z]+)[^"]*"/g);
  assert.deepEqual(shots(ko), shots(en));
  assert.ok(!/[가-힣]/.test(en.replace('한국어', '')), 'the English page has no Korean text besides the language link');
});
