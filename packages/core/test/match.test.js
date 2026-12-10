// 코어 단위 테스트: 매칭 규칙, 텍스트 유사도, 화면 기술 펼치기, 골격 화면.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { textSim, matchElements, describeBlocks, skeletonSpec, WEIGHTS, defaultCatalog, defaultTypePairs, defaultSkeleton } from '../src/index.js';

const el = (type, text, order, role) => ({ type, text, order, role });
const show = (pairs) => pairs.map((p) => `${p.prev.type}"${p.prev.text}" → ${p.next.type}"${p.next.text}" (${p.how} ${p.score.toFixed(2)})`).join('\n');

describe('textSim: 텍스트 유사도', () => {
  test('같은 글이면 1, 빈 글이면 0', () => {
    assert.equal(textSim('환불하고 싶어요', '환불하고 싶어요'), 1);
    assert.equal(textSim('', '무엇이든'), 0);
  });

  test('이모지·기호·대소문자는 무시한다', () => {
    assert.equal(textSim('Q&A', '💬 q&a'), 1);
  });

  test('한쪽이 다른 쪽에 포함되면 높게 본다', () => {
    assert.ok(textSim('Q&A', '💬 Q&A 자주 묻는 질문') >= 0.6);
  });

  test('관계없는 글은 낮다', () => {
    assert.ok(textSim('환불하고 싶어요', '비밀번호를 잊어버렸어요') < 0.3);
  });
});

describe('describeBlocks: 화면 기술 펼치기', () => {
  test('묶음(Grid) 안쪽 블록을 펴고, 순서를 0~1로 매긴다', () => {
    const list = describeBlocks([
      { type: 'Hero', props: { title: 'A' } },
      { type: 'Grid', children: [{ type: 'Card', props: { title: 'B' } }, { type: 'Card', props: { title: 'C' } }] },
    ], defaultCatalog);
    assert.deepEqual(list.map((d) => [d.type, d.text.trim(), d.order]), [['Hero', 'A', 0], ['Card', 'B', 0.5], ['Card', 'C', 1]]);
  });

  test('카탈로그에 없는 종류는 대상에서 뺀다', () => {
    const list = describeBlocks([{ type: 'Script', props: {} }, { type: 'Bubble', props: { text: 'x' } }], defaultCatalog);
    assert.deepEqual(list.map((d) => d.type), ['Bubble']);
  });
});

describe('matchElements: 규칙', () => {
  test('호환되지 않는 종류끼리는 절대 잇지 않는다', () => {
    const { pairs } = matchElements([el('Answer', '같은 글', 0)], [el('Card', '같은 글', 0)]);
    assert.equal(pairs.length, 0);
  });

  test('기준값보다 낮은 쌍은 잇지 않는다 (같은 종류라도 글과 위치가 다르면)', () => {
    // 새 화면에 카드가 둘이라 '하나뿐' 가산점도 없다 → 종류 점수만 0.45
    const { pairs } = matchElements([el('Card', '가나다', 0)], [el('Card', '라마바', 1), el('Card', '차카타', 1)]);
    assert.equal(pairs.length, 0, `점수 ${WEIGHTS.type} < 기준 ${WEIGHTS.threshold} 이어야 함`);
  });

  test('자리 종류(slot, 예: 입력창)는 글이 달라도 잇는다', () => {
    const slot = (type, text, order) => ({ ...el(type, text, order), slot: true });
    const prev = [el('Hero', '머리', 0), slot('Input', 'AI가 화면을 구성하는 중…', 1)];
    const next = [el('Hero', '머리', 0), el('Card', 'a', 0.33), slot('Input', '질문을 입력하세요', 0.33), el('Card', 'b', 1)];
    const { pairs } = matchElements(prev, next);
    assert.ok(pairs.some((p) => p.prev.type === 'Input' && p.next.type === 'Input'), show(pairs));
  });

  test('명시 role이 추론보다 먼저다', () => {
    const prev = [el('Card', '배송', 0, 'a'), el('Card', '환불', 1)];
    const next = [el('Card', '환불', 0, 'a')]; // 글은 두 번째와 같지만 role은 첫 번째와 같다
    const { pairs } = matchElements(prev, next);
    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].how, 'explicit');
    assert.equal(pairs[0].prev, prev[0]);
  });

  test('누른 요소(앵커)는 가산점으로 짝을 차지한다', () => {
    const prev = [el('Card', '하나', 0.5), el('Card', '둘', 0.5)];
    const next = [el('Hero', '셋', 0)];
    const typePairs = defaultTypePairs;
    assert.equal(matchElements(prev, next, { typePairs }).pairs.length, 0, '앵커가 없으면 이을 근거가 부족함');
    const { pairs } = matchElements(prev, next, { anchor: prev[1], typePairs });
    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].prev, prev[1]);
  });

  test('항상 1:1이다 (한 요소가 두 번 쓰이지 않음)', () => {
    const prev = [el('Card', '같음', 0), el('Card', '같음', 0.5), el('Card', '같음', 1)];
    const next = [el('Card', '같음', 0), el('Card', '같음', 1)];
    const { pairs } = matchElements(prev, next);
    assert.equal(pairs.length, 2);
    assert.equal(new Set(pairs.map((p) => p.prev)).size, 2);
    assert.equal(new Set(pairs.map((p) => p.next)).size, 2);
  });

  test('종류 조합과 가중치를 바꿔 쓸 수 있다', () => {
    const prev = [el('Tile', '주문', 0)];
    const next = [el('Header', '주문', 0)];
    assert.equal(matchElements(prev, next).pairs.length, 0, '조합표를 주지 않으면 다른 종류끼리 잇지 않음');
    assert.equal(matchElements(prev, next, { typePairs: { 'Tile>Header': 0.7 } }).pairs.length, 1);
    assert.equal(matchElements(prev, next, { typePairs: { 'Tile>Header': 0.7 }, weights: { ...WEIGHTS, threshold: 2 } }).pairs.length, 0);
  });

  test('anchorPromote: 누른 카드는 글이 닮은 제목으로 간다', () => {
    const prev = [el('Card', 'Income', 0), el('Card', 'Spending this month', 0.8)];
    const next = [el('Hero', 'Spending this month $2,140 across 38 purchases, up 12% from last month', 0), el('Card', 'Dining out', 0.8)];
    const typePairs = { 'Card>Hero': 0.7 };
    const target = (weights) => matchElements(prev, next, { anchor: prev[0], typePairs, weights }).pairs.find((p) => p.prev === prev[0]).next.type;
    assert.equal(target({ ...WEIGHTS, anchorPromote: false }), 'Card');
    assert.equal(target(WEIGHTS), 'Hero', '기본값은 승격을 켠다');
  });

  test('minText: 글이 안 닮으면 종류와 위치만으로 잇지 않는다 (누른 요소와 자리 종류는 예외)', () => {
    const prev = [el('Card', '계정 관리', 0), el('Card', '배송 추적', 0.5), { ...el('Input', '무엇이든 물어보세요', 1), slot: true }];
    const next = [el('Card', '#1029 텀블러', 0), el('Card', '배송 추적 상세', 0.5), { ...el('Input', '주문 번호 입력', 1), slot: true }];
    const strict = { ...WEIGHTS, minText: 0.2 };
    const off = { ...WEIGHTS, minText: 0 };
    const names = (r) => r.pairs.map((p) => p.prev.text).sort();
    assert.equal(matchElements(prev, next, { weights: off }).pairs.length, 3, '0이면 조건이 꺼진다');
    assert.deepEqual(names(matchElements(prev, next, { weights: strict })), ['무엇이든 물어보세요', '배송 추적']);
    assert.equal(matchElements(prev, next, { weights: strict, anchor: prev[0] }).pairs.length, 3, '누른 요소는 글이 달라도 잇는다');
  });
});

describe('skeletonSpec: 골격 화면', () => {
  test('카드를 누르면 그 카드가 맨 위에 오고, 다시 눌리지 않는다', () => {
    const card = { type: 'Card', role: 'nav-qna', props: { title: 'Q&A', say: 'Q&A' } };
    const sk = skeletonSpec('Q&A', card, defaultSkeleton);
    assert.equal(sk.blocks[0].type, 'Card');
    assert.equal(sk.blocks[0].role, 'nav-qna');
    assert.equal(sk.blocks[0].props.say, undefined);
    assert.equal(card.props.say, 'Q&A', '원래 블록을 바꾸지 않음');
  });

  test('입력이나 칩이면 사용자 말이 말풍선으로 먼저 뜬다', () => {
    const sk = skeletonSpec('배송 언제 와요?', undefined, defaultSkeleton);
    assert.deepEqual(sk.blocks[0], { type: 'Bubble', role: 'userQuery', props: { text: '배송 언제 와요?' } });
  });

  test('자리 표시 개수를 정할 수 있다', () => {
    assert.equal(skeletonSpec('x', undefined, { slots: 3 }).blocks.filter((b) => b.type === 'Skeleton').length, 3);
  });

  test('카탈로그 설정이 없으면 자리 표시만 만든다 (코어는 컴포넌트 이름을 모른다)', () => {
    assert.deepEqual(skeletonSpec('x', { type: 'Card', props: {} }).blocks.map((b) => b.type), ['Skeleton', 'Skeleton']);
  });
});
