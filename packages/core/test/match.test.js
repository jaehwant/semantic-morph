// Core unit tests: matching rules, text similarity, flattening the screen spec, skeleton screen.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { textSim, matchElements, describeBlocks, skeletonSpec, WEIGHTS, defaultCatalog, defaultTypePairs, defaultSkeleton } from '../src/index.js';

const el = (type, text, order, role) => ({ type, text, order, role });
const show = (pairs) => pairs.map((p) => `${p.prev.type}"${p.prev.text}" → ${p.next.type}"${p.next.text}" (${p.how} ${p.score.toFixed(2)})`).join('\n');

describe('textSim: text similarity', () => {
  test('1 for identical text, 0 for empty text', () => {
    assert.equal(textSim('환불하고 싶어요', '환불하고 싶어요'), 1);
    assert.equal(textSim('', '무엇이든'), 0);
  });

  test('ignores emoji, symbols and case', () => {
    assert.equal(textSim('Q&A', '💬 q&a'), 1);
  });

  test('scores high when one text contains the other', () => {
    assert.ok(textSim('Q&A', '💬 Q&A 자주 묻는 질문') >= 0.6);
  });

  test('scores low for unrelated text', () => {
    assert.ok(textSim('환불하고 싶어요', '비밀번호를 잊어버렸어요') < 0.3);
  });
});

describe('describeBlocks: flattening the screen spec', () => {
  test('flattens blocks inside a group (Grid) and orders them 0 to 1', () => {
    const list = describeBlocks([
      { type: 'Hero', props: { title: 'A' } },
      { type: 'Grid', children: [{ type: 'Card', props: { title: 'B' } }, { type: 'Card', props: { title: 'C' } }] },
    ], defaultCatalog);
    assert.deepEqual(list.map((d) => [d.type, d.text.trim(), d.order]), [['Hero', 'A', 0], ['Card', 'B', 0.5], ['Card', 'C', 1]]);
  });

  test('leaves out types missing from the catalog', () => {
    const list = describeBlocks([{ type: 'Script', props: {} }, { type: 'Bubble', props: { text: 'x' } }], defaultCatalog);
    assert.deepEqual(list.map((d) => d.type), ['Bubble']);
  });
});

describe('matchElements: rules', () => {
  test('never links incompatible types', () => {
    const { pairs } = matchElements([el('Answer', '같은 글', 0)], [el('Card', '같은 글', 0)]);
    assert.equal(pairs.length, 0);
  });

  test('does not link pairs below the threshold (same type but different text and position)', () => {
    // The new screen has two cards, so no 'only one' bonus either → type score alone, 0.45
    const { pairs } = matchElements([el('Card', '가나다', 0)], [el('Card', '라마바', 1), el('Card', '차카타', 1)]);
    assert.equal(pairs.length, 0, `score ${WEIGHTS.type} should be < threshold ${WEIGHTS.threshold}`);
  });

  test('slot types (e.g. the input) link even when text differs', () => {
    const slot = (type, text, order) => ({ ...el(type, text, order), slot: true });
    const prev = [el('Hero', '머리', 0), slot('Input', 'AI가 화면을 구성하는 중…', 1)];
    const next = [el('Hero', '머리', 0), el('Card', 'a', 0.33), slot('Input', '질문을 입력하세요', 0.33), el('Card', 'b', 1)];
    const { pairs } = matchElements(prev, next);
    assert.ok(pairs.some((p) => p.prev.type === 'Input' && p.next.type === 'Input'), show(pairs));
  });

  test('explicit roles come before inference', () => {
    const prev = [el('Card', '배송', 0, 'a'), el('Card', '환불', 1)];
    const next = [el('Card', '환불', 0, 'a')]; // text matches the second, role matches the first
    const { pairs } = matchElements(prev, next);
    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].how, 'explicit');
    assert.equal(pairs[0].prev, prev[0]);
  });

  test('the pressed element (anchor) wins its pair through a bonus', () => {
    const prev = [el('Card', '하나', 0.5), el('Card', '둘', 0.5)];
    const next = [el('Hero', '셋', 0)];
    const typePairs = defaultTypePairs;
    assert.equal(matchElements(prev, next, { typePairs }).pairs.length, 0, 'without an anchor there is not enough evidence to link');
    const { pairs } = matchElements(prev, next, { anchor: prev[1], typePairs });
    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].prev, prev[1]);
  });

  test('always 1:1 (no element is used twice)', () => {
    const prev = [el('Card', '같음', 0), el('Card', '같음', 0.5), el('Card', '같음', 1)];
    const next = [el('Card', '같음', 0), el('Card', '같음', 1)];
    const { pairs } = matchElements(prev, next);
    assert.equal(pairs.length, 2);
    assert.equal(new Set(pairs.map((p) => p.prev)).size, 2);
    assert.equal(new Set(pairs.map((p) => p.next)).size, 2);
  });

  test('type pairs and weights can be overridden', () => {
    const prev = [el('Tile', '주문', 0)];
    const next = [el('Header', '주문', 0)];
    assert.equal(matchElements(prev, next).pairs.length, 0, 'without typePairs, different types are not linked');
    assert.equal(matchElements(prev, next, { typePairs: { 'Tile>Header': 0.7 } }).pairs.length, 1);
    assert.equal(matchElements(prev, next, { typePairs: { 'Tile>Header': 0.7 }, weights: { ...WEIGHTS, threshold: 2 } }).pairs.length, 0);
  });

  test('anchorPromote: the pressed card goes to the heading with similar text', () => {
    const prev = [el('Card', 'Income', 0), el('Card', 'Spending this month', 0.8)];
    const next = [el('Hero', 'Spending this month $2,140 across 38 purchases, up 12% from last month', 0), el('Card', 'Dining out', 0.8)];
    const typePairs = { 'Card>Hero': 0.7 };
    const target = (weights) => matchElements(prev, next, { anchor: prev[0], typePairs, weights }).pairs.find((p) => p.prev === prev[0]).next.type;
    assert.equal(target({ ...WEIGHTS, anchorPromote: false }), 'Card');
    assert.equal(target(WEIGHTS), 'Hero', 'promotion is on by default');
  });

  test('minText: unlike text is not linked by type and position alone (except the pressed element and slot types)', () => {
    const prev = [el('Card', '계정 관리', 0), el('Card', '배송 추적', 0.5), { ...el('Input', '무엇이든 물어보세요', 1), slot: true }];
    const next = [el('Card', '#1029 텀블러', 0), el('Card', '배송 추적 상세', 0.5), { ...el('Input', '주문 번호 입력', 1), slot: true }];
    const strict = { ...WEIGHTS, minText: 0.2 };
    const off = { ...WEIGHTS, minText: 0 };
    const names = (r) => r.pairs.map((p) => p.prev.text).sort();
    assert.equal(matchElements(prev, next, { weights: off }).pairs.length, 3, '0 turns the condition off');
    assert.deepEqual(names(matchElements(prev, next, { weights: strict })), ['무엇이든 물어보세요', '배송 추적']);
    assert.equal(matchElements(prev, next, { weights: strict, anchor: prev[0] }).pairs.length, 3, 'the pressed element links even when text differs');
  });
});

describe('skeletonSpec: skeleton screen', () => {
  test('a pressed card moves to the top and cannot be pressed again', () => {
    const card = { type: 'Card', role: 'nav-qna', props: { title: 'Q&A', say: 'Q&A' } };
    const sk = skeletonSpec('Q&A', card, defaultSkeleton);
    assert.equal(sk.blocks[0].type, 'Card');
    assert.equal(sk.blocks[0].role, 'nav-qna');
    assert.equal(sk.blocks[0].props.say, undefined);
    assert.equal(card.props.say, 'Q&A', 'the original block is not mutated');
  });

  test('for input or chips, what the user said shows first as a bubble', () => {
    const sk = skeletonSpec('배송 언제 와요?', undefined, defaultSkeleton);
    assert.deepEqual(sk.blocks[0], { type: 'Bubble', role: 'userQuery', props: { text: '배송 언제 와요?' } });
  });

  test('the number of placeholders is configurable', () => {
    assert.equal(skeletonSpec('x', undefined, { slots: 3 }).blocks.filter((b) => b.type === 'Skeleton').length, 3);
  });

  test('without catalog settings it makes placeholders only (core knows no component names)', () => {
    assert.deepEqual(skeletonSpec('x', { type: 'Card', props: {} }).blocks.map((b) => b.type), ['Skeleton', 'Skeleton']);
  });
});

describe('similarity: a replaceable text-similarity function', () => {
  // Same meaning, different words: the built-in character-based similarity cannot link these.
  const prev = [el('Card', 'Refund my order', 0), el('Card', 'Reset my password', 1)];
  const next = [el('Card', 'Get my money back', 0), el('Card', 'I cannot sign in', 1)];
  const meaning = { 'Refund my order|Get my money back': 0.9, 'Reset my password|I cannot sign in': 0.85 };
  const byMeaning = (a, b) => meaning[`${a}|${b}`] ?? 0;

  test('the built-in similarity does not link text that means the same in other words', () => {
    assert.equal(matchElements(prev, next).pairs.length, 0);
  });

  test('a custom function links them, one to one', () => {
    const { pairs } = matchElements(prev, next, { similarity: byMeaning });
    assert.deepEqual(pairs.map((p) => [p.prev.text, p.next.text]), [['Refund my order', 'Get my money back'], ['Reset my password', 'I cannot sign in']], show(pairs));
    assert.ok(pairs.every((p) => p.how === 'inferred'));
  });

  test('explicit roles are linked before the function is asked', () => {
    const calls = [];
    const { pairs } = matchElements([el('Card', 'A', 0, 'x')], [el('Hero', 'B', 0, 'x')], { similarity: (a, b) => { calls.push([a, b]); return 0; } });
    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].how, 'explicit');
    assert.deepEqual(calls, []);
  });

  test('values that are not a number from 0 to 1 are clamped instead of breaking the scores', () => {
    for (const bad of [NaN, -3, undefined, 'x', null]) {
      assert.equal(matchElements(prev, next, { similarity: () => bad }).pairs.length, 0, String(bad));
    }
    const { pairs } = matchElements(prev, next, { similarity: (a, b) => (byMeaning(a, b) ? 50 : 0) });
    assert.equal(pairs.length, 2);
    assert.ok(pairs.every((p) => p.score <= 1.4), show(pairs)); // 50 counted as 1, not as 50
  });
});
