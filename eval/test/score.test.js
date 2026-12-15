// Scoring logic tests (no API calls). Uses the mock agent's screens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score, roleStats, pressables, predict } from '../score.js';
import { WEIGHTS } from '../../packages/core/src/index.js';
import { respond } from '../../examples/vanilla/agent.js';

const screen = (t) => respond(t, null, { delay: 0, lang: 'ko' }); // the Korean screens, whatever language the samples default to

test('finds pressable items and their element indexes', async () => {
  const home = await screen('홈');
  const list = pressables(home);
  assert.deepEqual(list.map((p) => p.say), ['Q&A', '주문 내역 보여줘', '내 계정']);
  assert.deepEqual(list.map((p) => p.element), [2, 3, 4]); // after header (0) and input (1)
});

test('computes precision and recall against human labels', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const pair = { id: 'p1', anchor: 2, prev: home, next: qna };
  // Human labels: Q&A card (2) → header (0), input (1) → input (1)
  const labels = { p1: { reviewed: true, links: [[2, 0], [1, 1]] } };
  const s = score([pair], labels);
  assert.equal(s.reviewedPairs, 1);
  assert.equal(s.results.explicit.precision, 1);
  assert.equal(s.results.explicit.recall, 1);
  // The other home cards differ in text from the FAQ cards, so they are not linked
  assert.equal(s.results.full.recall, 1);
  assert.equal(s.results.full.precision, 1);
  assert.equal(s.mistakes.length, 0);
  // With the text condition off, the other 2 cards also link to FAQ cards and precision drops
  assert.equal(score([pair], labels, { weights: { ...WEIGHTS, minText: 0 } }).results.full.precision, 0.5);
  assert.equal(s.results.inferred.recall, 1);
});

test('unreviewed pairs are left out of scoring', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  assert.equal(score([{ id: 'p1', anchor: null, prev: home, next: qna }], {}).reviewedPairs, 0);
});

test('counts role coverage', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const rs = roleStats([{ id: 'p1', prev: home, next: qna }]);
  assert.equal(rs.elements, 11);
  assert.equal(rs.withRole, 11);
  assert.equal(predict({ prev: home, next: qna }, { noRoles: true, explicitOnly: true }).size, 0);
});
