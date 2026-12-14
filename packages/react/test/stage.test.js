// React 어댑터 테스트 (Node에서 실행: 서버 렌더링과 순수 계획 함수).
// 브라우저에서의 실제 전환은 examples/react 로 확인한다.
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

test('화면 기술을 그리고, role을 view-transition-name으로 붙인다', async () => {
  const html = renderToStaticMarkup(h(MorphStage, { spec: await screen('홈'), catalog, id: 'stage' }));
  assert.match(html, /^<main id="stage" data-screen="home">/);
  assert.match(html, /<header class="hero" style="view-transition-name:r-header;view-transition-class:sm" data-role="header">/);
  assert.match(html, /class="card"[^>]*data-say="Q&amp;A"[^>]*style="view-transition-name:r-nav-qna;view-transition-class:sm"/);
  assert.equal((html.match(/class="card"/g) || []).length, 3);
});

test('카탈로그에 없는 종류는 그리지 않고, 같은 role은 처음 것만 이름을 받는다', () => {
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

test('AI가 만든 속성 이름이 say, children과 겹쳐도 컴포넌트가 깨지지 않는다', () => {
  const spec = { id: 'x', blocks: [{ type: 'Card', props: { title: 'T', say: '보낼 말', children: 'x', morph: 'y' } }] };
  const html = renderToStaticMarkup(h(MorphStage, { spec, catalog }));
  assert.match(html, /data-say="보낼 말"/);
  assert.match(html, /<strong>T<\/strong>/);
});

test('planTransition: role이 없어도 추론한 쌍에 새 이름을 양쪽에 준다', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const prev = describeBlocks(strip(home.blocks), catalog);
  const next = { ...qna, blocks: strip(qna.blocks) };
  const anchor = prev.find((e) => e.type === 'Card' && e.text === 'Q&A');
  const plan = planTransition(prev, next, catalog, { anchor, typePairs: defaultTypePairs, nextId: counter() });
  const hero = plan.next.find((e) => e.type === 'Hero');
  const name = plan.names.get(hero.block);
  assert.match(name, /^auto-\d+$/);
  assert.deepEqual(plan.prevNames.find(([, n]) => n === name)[0], anchor, '누른 카드와 새 머리말이 같은 이름을 받아야 함');
  assert.equal(new Set(plan.prevNames.map(([, n]) => n)).size, plan.prevNames.length, '이름은 서로 달라야 함');
  assert.equal(plan.continuity, 0.4); // 누른 카드 → 머리말, 입력창 → 입력창
});

test('planTransition: 명시 role로 이어진 쌍에는 추론 이름을 주지 않는다', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const plan = planTransition(describeBlocks(home.blocks, catalog), qna, catalog, { typePairs: defaultTypePairs, nextId: counter() });
  const explicit = plan.pairs.filter((p) => p.how === 'explicit');
  assert.ok(explicit.length >= 2);
  for (const p of explicit) assert.equal(plan.names.has(p.next.block), false);
});

test('골격 화면도 같은 방식으로 그린다', async () => {
  const home = await screen('홈');
  const card = home.blocks.find((b) => b.type === 'Grid').children[0];
  const html = renderToStaticMarkup(h(MorphStage, { spec: skeletonSpec('Q&A', card, defaultSkeleton), catalog }));
  assert.equal((html.match(/class="skeleton"/g) || []).length, 2);
  assert.match(html, /data-screen="pending"/);
  assert.doesNotMatch(html, /data-say=/, '골격 속 카드는 다시 눌리지 않아야 함');
});
