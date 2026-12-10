// 데모 화면 회귀 테스트: 실제 agent.js가 만든 화면으로, 가중치를 바꿔도 핵심 전환이 유지되는지 확인한다.
// 실행: 저장소 루트에서 npm test  (Node 18+ 내장 테스트 러너, 설치 필요 없음)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { matchElements as coreMatch, describeBlocks, skeletonSpec, defaultCatalog, defaultTypePairs, defaultSkeleton } from '../../../packages/core/src/index.js';

const matchElements = (prev, next, opts) => coreMatch(prev, next, { typePairs: defaultTypePairs, ...opts });
import { respond } from '../agent.js';

const screen = (text) => respond(text, null, { delay: 0 });
const strip = (blocks) => blocks.map(({ role, ...b }) => (b.children ? { ...b, children: strip(b.children) } : b));
const elems = (spec, { noRoles = false } = {}) => describeBlocks(noRoles ? strip(spec.blocks) : spec.blocks, defaultCatalog);
const findEl = (list, type, text) => list.find((x) => x.type === type && x.text.includes(text));
const hasPair = (pairs, [pt, ptext], [nt, ntext]) =>
  pairs.some((p) => p.prev.type === pt && p.prev.text.includes(ptext) && p.next.type === nt && p.next.text.includes(ntext));
const show = (pairs) => pairs.map((p) => `${p.prev.type}"${p.prev.text.trim()}" → ${p.next.type}"${p.next.text.trim()}" (${p.how} ${p.score.toFixed(2)})`).join('\n');

test('데모 화면에서도 항상 1:1이다', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  for (const noRoles of [false, true]) {
    const { pairs } = matchElements(elems(home, { noRoles }), elems(qna, { noRoles }));
    assert.equal(new Set(pairs.map((p) => p.prev)).size, pairs.length);
    assert.equal(new Set(pairs.map((p) => p.next)).size, pairs.length);
  }
});

// 데모 화면의 핵심 연결. role이 있을 때와 모두 지웠을 때 둘 다 성립해야 한다.
// minContinuity는 현재 기준선이다. 이보다 떨어지면 매칭이 나빠진 것으로 본다.
const GOLDEN = [
  {
    name: '홈 → Q&A: 누른 Q&A 카드가 머리말이 된다',
    from: '홈', to: 'Q&A', anchor: ['Card', 'Q&A'],
    expect: [[['Card', 'Q&A'], ['Hero', 'Q&A']], [['Input', ''], ['Input', '']]],
    minContinuity: 0.4, // 나머지 홈 카드는 FAQ 카드와 내용이 달라 잇지 않는다 (minText)
  },
  {
    name: 'Q&A → 답변: 누른 FAQ 카드가 질문 말풍선이 된다',
    from: 'Q&A', to: '환불하고 싶어요', anchor: ['Card', '환불'],
    expect: [[['Card', '환불'], ['Bubble', '환불']], [['Hero', 'Q&A'], ['Hero', 'Q&A']], [['Input', ''], ['Input', '']]],
    minContinuity: 0.75,
  },
  {
    name: '답변 → 홈: 머리말이 다시 Q&A 카드로 돌아간다',
    from: '환불하고 싶어요', to: '홈', anchor: ['Chips', '홈으로'],
    expect: [[['Hero', 'Q&A'], ['Card', 'Q&A']], [['Input', ''], ['Input', '']]],
    minContinuity: 0.4, // 답변 화면과 홈은 내용이 거의 겹치지 않아 연결이 적은 게 정상
  },
  {
    name: '홈 → 주문: 누른 주문 카드가 머리말이 된다',
    from: '홈', to: '주문 내역 보여줘', anchor: ['Card', '주문'],
    expect: [[['Card', '주문'], ['Hero', '주문']]],
    minContinuity: 0.5,
  },
];

describe('데모 화면 핵심 연결 (회귀 방지)', () => {
  for (const g of GOLDEN) {
    for (const noRoles of [false, true]) {
      test(`${g.name} [${noRoles ? 'role 제거, 추론만' : 'role 있음'}]`, async () => {
        const [a, b] = await Promise.all([screen(g.from), screen(g.to)]);
        const prev = elems(a, { noRoles });
        const next = elems(b, { noRoles });
        const anchor = findEl(prev, ...g.anchor);
        assert.ok(anchor, '앵커 요소를 찾을 수 없음');
        const { pairs, continuity } = matchElements(prev, next, { anchor });
        for (const [p, n] of g.expect) assert.ok(hasPair(pairs, p, n), `기대한 연결 ${p.join(':')} → ${n.join(':')} 없음\n${show(pairs)}`);
        assert.ok(continuity >= g.minContinuity, `연속성 ${continuity}가 너무 낮음\n${show(pairs)}`);
      });
    }
  }
});

describe('낙관적 전환: 홈 → 골격 → Q&A', () => {
  for (const noRoles of [false, true]) {
    test(`홈 → 골격 → Q&A 두 단계가 모두 이어진다 [${noRoles ? 'role 제거' : 'role 있음'}]`, async () => {
      const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
      const card = home.blocks.find((b) => b.type === 'Grid').children.find((c) => c.props.title === 'Q&A');
      const sk = skeletonSpec('Q&A', card, defaultSkeleton);

      const homeEls = elems(home, { noRoles });
      const step1 = matchElements(homeEls, elems(sk, { noRoles }), { anchor: findEl(homeEls, 'Card', 'Q&A') });
      assert.ok(hasPair(step1.pairs, ['Card', 'Q&A'], ['Card', 'Q&A']), `1단계: 누른 카드가 골격 맨 위 카드로 가야 함\n${show(step1.pairs)}`);

      const step2 = matchElements(elems(sk, { noRoles }), elems(qna, { noRoles }));
      assert.ok(hasPair(step2.pairs, ['Card', 'Q&A'], ['Hero', 'Q&A']), `2단계: 카드가 머리말이 되어야 함\n${show(step2.pairs)}`);
      assert.equal(step2.pairs.filter((p) => p.prev.type === 'Skeleton').length, 2, `골격 2개가 모두 실제 블록으로 이어져야 함\n${show(step2.pairs)}`);
      assert.equal(step2.continuity, 1);
    });
  }
});
