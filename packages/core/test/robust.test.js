// Robustness: roles in any script, malformed model output, overlapping show() calls, render errors.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { matchElements, describeBlocks, roleName, textSim, defaultCatalog, defaultTypePairs, createRuntime } from '../src/index.js';

const el = (blocks) => describeBlocks(blocks, defaultCatalog);

describe('roleName: roles in any script', () => {
  test('Korean roles stay distinct', () => {
    assert.notEqual(roleName('공지'), roleName('휴가'));
    assert.equal(roleName('공지'), 'r-공지');
  });
  test('the result is a valid CSS identifier', () => {
    for (const role of ['공지 사항', 'nav qna', 'a.b/c', '日本語', 42, 'x"y']) assert.match(roleName(role), /^r-[\p{L}\p{N}_-]+$/u);
  });
  test('case and separators do not make a different role', () => {
    assert.equal(roleName('Nav-QnA'), roleName('nav qna'));
  });
});

describe('matchElements: explicit roles', () => {
  test('a Korean role links only to the same role', () => {
    const prev = el([{ type: 'Card', role: '공지', props: { title: 'A' } }, { type: 'Card', role: '휴가', props: { title: 'B' } }]);
    const next = el([{ type: 'Hero', role: '휴가', props: { title: 'Z' } }]);
    const { pairs } = matchElements(prev, next, { typePairs: defaultTypePairs });
    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].how, 'explicit');
    assert.equal(pairs[0].prev.role, '휴가');
  });
  test('roles that give the same name are the same role', () => {
    const { pairs } = matchElements(el([{ type: 'Card', role: 'nav qna', props: { title: 'A' } }]), el([{ type: 'Hero', role: 'Nav-QnA', props: { title: 'Z' } }]));
    assert.equal(pairs[0]?.how, 'explicit');
  });
  test('with a duplicate role on one screen only the first is linked by role', () => {
    const prev = el([{ type: 'Card', role: 'x', props: { title: 'one' } }, { type: 'Card', role: 'x', props: { title: 'two' } }]);
    const next = el([{ type: 'Card', role: 'x', props: { title: 'uno' } }, { type: 'Card', role: 'x', props: { title: 'dos' } }]);
    const explicit = matchElements(prev, next).pairs.filter((p) => p.how === 'explicit');
    assert.equal(explicit.length, 1);
    assert.equal(explicit[0].prev.text.trim(), 'one');
    assert.equal(explicit[0].next.text.trim(), 'uno');
  });
});

describe('malformed model output does not throw', () => {
  test('describeBlocks skips what it cannot read', () => {
    assert.deepEqual(describeBlocks(undefined, defaultCatalog), []);
    assert.deepEqual(describeBlocks({}, defaultCatalog), []);
    assert.equal(describeBlocks([null, 'x', 3, { props: {} }, { type: 7 }, { type: 'Nope' }, { type: 'Card', props: { title: 'ok' } }], defaultCatalog).length, 1);
    assert.equal(describeBlocks([{ type: 'Grid', children: {} }, { type: 'Grid', children: [null, { type: 'Card' }] }], defaultCatalog).length, 1);
    assert.equal(describeBlocks([{ type: 'constructor' }, { type: '__proto__' }, { type: 'toString' }], defaultCatalog).length, 0);
  });
  test('text that is not a string is matched as text', () => {
    const prev = el([{ type: 'Card', props: { title: 2026 } }, { type: 'List', props: { items: 'not a list' } }, { type: 'Card', props: 'oops' }]);
    const next = el([{ type: 'Card', props: { title: '2026' } }, { type: 'Chips', props: { items: [null, 3] } }]);
    assert.doesNotThrow(() => matchElements(prev, next, { typePairs: defaultTypePairs }));
    assert.equal(textSim(2026, '2026'), 1);
    assert.equal(textSim(null, undefined), 0);
  });
  test('a role that is not text is ignored', () => {
    const [d] = el([{ type: 'Card', role: { a: 1 }, props: { title: 'x' } }]);
    assert.equal(d.role, undefined);
  });
});

// A stand-in for the browser: just enough of the DOM and the View Transitions API for the runtime.
function fakeBrowser() {
  const transitions = [];
  globalThis.document = {
    documentElement: { dataset: {} },
    startViewTransition(update) {
      let finish; const t = { skipped: false, vt: document.documentElement.dataset.vt };
      t.finished = new Promise((r) => { finish = r; });
      t.ready = Promise.resolve();
      t.skipTransition = () => { t.skipped = true; t.end(); };
      t.end = () => queueMicrotask(() => { t.callback.then(finish); });
      t.callback = Promise.resolve().then(update); // the browser calls the update callback asynchronously
      transitions.push(t);
      return t;
    },
  };
  const stage = { children: [], dataset: {}, replaceChildren(...nodes) { this.children = nodes; } };
  const node = (label) => ({ label, style: {}, dataset: {}, contains: () => false });
  const catalog = {
    Card: { render: ({ props }) => node(props.title), text: (p) => p.title },
    Boom: { render: () => { throw new Error('component failed'); }, text: () => 'boom' },
  };
  return { transitions, stage, catalog };
}
const screen = (id, ...titles) => ({ id, blocks: titles.map((title) => ({ type: 'Card', props: { title } })) });

describe('runtime: overlapping calls and errors', () => {
  let b, rt, warn;
  beforeEach(() => {
    b = fakeBrowser();
    rt = createRuntime(b.stage, { catalog: b.catalog, typePairs: {} });
    warn = console.warn; console.warn = () => {};
  });
  const settle = async () => { for (let i = 0; i < 20; i++) await null; };

  test('a second show() waits for the first screen, then is matched against it', async () => {
    const seen = [];
    rt = createRuntime(b.stage, { catalog: b.catalog, typePairs: {}, onRender: (spec, r) => seen.push([spec.id, r.pairs.length]) });
    const first = rt.show(screen('a', 'Weekly report'));
    const second = rt.show(screen('b', 'Weekly report'), { intent: 'drill' });
    await first; await settle();
    assert.equal(b.transitions[0].skipped, true, 'the first screen is put in place without animating');
    assert.equal(b.transitions.length, 2);
    assert.equal(b.transitions[1].vt, 'drill', 'the second transition keeps its own intent');
    assert.equal(document.documentElement.dataset.vt, 'drill', 'finishing the first did not clear it');
    b.transitions[1].end(); await second;
    assert.deepEqual(seen, [['a', 0], ['b', 1]], 'the second screen was paired with the first one');
    assert.equal(b.stage.dataset.screen, 'b');
    assert.equal(document.documentElement.dataset.vt, undefined);
    console.warn = warn;
  });

  test('a new show() cuts a running morph short', async () => {
    const first = rt.show(screen('a', 'One'));
    await settle();
    const second = rt.show(screen('b', 'Two'));
    await first; await settle();
    assert.equal(b.transitions[0].skipped, true);
    b.transitions[1].end(); await second;
    assert.equal(b.stage.dataset.screen, 'b');
    console.warn = warn;
  });

  test('an error thrown by a component reaches the caller and leaves the screen as it was', async () => {
    const ok = rt.show(screen('a', 'One')); await settle(); b.transitions[0].end(); await ok;
    const bad = rt.show({ id: 'bad', blocks: [{ type: 'Card', props: { title: 'One' } }, { type: 'Boom' }] });
    await settle(); b.transitions[1].end();
    await assert.rejects(bad, /component failed/);
    assert.equal(b.stage.dataset.screen, 'a');
    assert.equal(b.stage.children.length, 1);
    assert.equal(b.stage.children[0].style.viewTransitionName ?? '', '', 'the name set for the failed call is removed');
    const again = rt.show(screen('c', 'One')); await settle(); b.transitions[2].end(); await again;
    assert.equal(b.stage.dataset.screen, 'c', 'the runtime still works after a failed call');
    console.warn = warn;
  });

  test('a spec without a block list is rejected, malformed blocks are skipped', async () => {
    await assert.rejects(rt.show({ id: 'x' }), /spec.blocks must be an array/);
    const p = rt.show({ id: 'y', blocks: [null, { type: 'Nope' }, { type: 'Card', props: { title: 'ok' } }] });
    await settle(); b.transitions[0].end(); await p;
    assert.equal(b.stage.children.length, 1);
    console.warn = warn;
  });
});
