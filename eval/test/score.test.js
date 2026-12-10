// 채점 로직 테스트 (API 호출 없음). 모의 에이전트의 화면으로 확인한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score, roleStats, pressables, predict } from '../score.js';
import { WEIGHTS } from '../../packages/core/src/index.js';
import { respond } from '../../examples/vanilla/agent.js';

const screen = (t) => respond(t, null, { delay: 0 });

test('누를 수 있는 것과 그 요소 위치를 찾는다', async () => {
  const home = await screen('홈');
  const list = pressables(home);
  assert.deepEqual(list.map((p) => p.say), ['Q&A', '주문 내역 보여줘', '내 계정']);
  assert.deepEqual(list.map((p) => p.element), [2, 3, 4]); // 머리말(0), 입력창(1) 다음
});

test('사람의 표시와 비교해 정밀도와 재현율을 낸다', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const pair = { id: 'p1', anchor: 2, prev: home, next: qna };
  // 사람의 표시: Q&A 카드(2) → 머리말(0), 입력창(1) → 입력창(1)
  const labels = { p1: { reviewed: true, links: [[2, 0], [1, 1]] } };
  const s = score([pair], labels);
  assert.equal(s.reviewedPairs, 1);
  assert.equal(s.results.explicit.precision, 1);
  assert.equal(s.results.explicit.recall, 1);
  // 나머지 홈 카드는 FAQ 카드와 글이 달라 잇지 않는다
  assert.equal(s.results.full.recall, 1);
  assert.equal(s.results.full.precision, 1);
  assert.equal(s.mistakes.length, 0);
  // 글 조건을 끄면 나머지 카드 2개도 FAQ 카드로 이어 정밀도가 떨어진다
  assert.equal(score([pair], labels, { weights: { ...WEIGHTS, minText: 0 } }).results.full.precision, 0.5);
  assert.equal(s.results.inferred.recall, 1);
});

test('확인하지 않은 쌍은 채점에서 뺀다', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  assert.equal(score([{ id: 'p1', anchor: null, prev: home, next: qna }], {}).reviewedPairs, 0);
});

test('role 부여율을 센다', async () => {
  const [home, qna] = await Promise.all([screen('홈'), screen('Q&A')]);
  const rs = roleStats([{ id: 'p1', prev: home, next: qna }]);
  assert.equal(rs.elements, 11);
  assert.equal(rs.withRole, 11);
  assert.equal(predict({ prev: home, next: qna }, { noRoles: true, explicitOnly: true }).size, 0);
});
