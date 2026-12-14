// React adapter tests (run in Node: server rendering and the pure planning function).
// Real transitions in the browser are checked with examples/react.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MorphStage, planTransition } from '../src/index.js';
import { describeBlocks, defaultTypePairs, skeletonSpec, defaultSkeleton } from 'semantic-morph';
import { catalog } from '../../../examples/react/catalog.js';
import { respond } from '../../../examples/vanilla/agent.js';

const screen = (t) => respond(t, null, { delay: 0 });
const strip = (blocks) => blocks.map(({ role, ...b }) => (b.children ? { ...b, children: strip(b.children) } : b));
const counter = () => { let n = 0; return () => ++n; };

test('renders the screen spec and sets each role as view-transition-name', async () => {
  const html = renderToStaticMarkup(h(MorphStage, { spec: await screen('홈'), catalog, id: 'stage' }));
  assert.match(html, /^<main id="stage" data-screen="home">/);
  assert.match(html, /<header class="hero" style="view-transition-name:r-header;view-transition-class:sm" data-role="header">/);
  assert.match(html, /class="card"[^>]*data-say="Q&amp;A"[^>]*style="view-transition-name:r-nav-qna;view-transition-class:sm"/);
  assert.equal((html.match(/class="card"/g) || []).length, 3);
});

test('skips types missing from the catalog; for a repeated role only the first gets the name', () => {
  const spec = { id: 'x', blocks: [
    { type: 'Script', props: { src: 'evil.js' } },
    { type: 'Bubble', role: 'q', props: { text: '하나' } },
    { type: 'Bubble', role: 'q', props: { text: '둘' } },
  ] };
  const html = renderToStaticMarkup(h(MorphStage, { spec, catalog }));
  assert.doesNotMatch(html, /evil/);
  assert.equal((html.match(/view-transition-name:r-q/g) || []).length, 1);
  assert.equal((html.match(/class="bubble"/g) || []).length, 2);
});

test('components survive AI-made prop names that clash with say and children', () => {
  const spec = { id: 'x', blocks: [{ type: 'Card', props: { title: 'T', say: '보낼 말', children: 'x', morph: 'y' } }] };
  const html = renderToStaticMarkup(h(MorphStage, { spec, catalog }));
  assert.match(html, /data-say="보낼 말"/);
  assert.match(html, /<strong>T<\/strong>/);
});

test('planTransition: without roles, an inferred pair gets a new name on both sides', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const prev = describeBlocks(strip(home.blocks), catalog);
  const next = { ...qna, blocks: strip(qna.blocks) };
  const anchor = prev.find((e) => e.type === 'Card' && e.text === 'Q&A');
  const plan = planTransition(prev, next, catalog, { anchor, typePairs: defaultTypePairs, nextId: counter() });
  const hero = plan.next.find((e) => e.type === 'Hero');
  const name = plan.names.get(hero.block);
  assert.match(name, /^auto-\d+$/);
  assert.deepEqual(plan.prevNames.find(([, n]) => n === name)[0], anchor, 'the pressed card and the new header should get the same name');
  assert.equal(new Set(plan.prevNames.map(([, n]) => n)).size, plan.prevNames.length, 'names should be unique');
  assert.equal(plan.continuity, 0.4); // pressed card → header, input → input
});

test('planTransition: pairs linked by explicit role get no inferred name', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const plan = planTransition(describeBlocks(home.blocks, catalog), qna, catalog, { typePairs: defaultTypePairs, nextId: counter() });
  const explicit = plan.pairs.filter((p) => p.how === 'explicit');
  assert.ok(explicit.length >= 2);
  for (const p of explicit) assert.equal(plan.names.has(p.next.block), false);
});

test('the skeleton screen renders the same way', async () => {
  const home = await screen('홈');
  const card = home.blocks.find((b) => b.type === 'Grid').children[0];
  const html = renderToStaticMarkup(h(MorphStage, { spec: skeletonSpec('Q&A', card, defaultSkeleton), catalog }));
  assert.equal((html.match(/class="skeleton"/g) || []).length, 2);
  assert.match(html, /data-screen="pending"/);
  assert.doesNotMatch(html, /data-say=/, 'cards in the skeleton should not be pressable again');
});
