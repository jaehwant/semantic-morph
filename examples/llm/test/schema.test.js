// LLM 출력 검증 테스트 (SDK와 API 호출 없이 실행된다).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSpec, userMessage, SCREEN_SCHEMA } from '../schema.js';
import { describeBlocks, defaultCatalog } from '../../../packages/core/src/index.js';

test('카탈로그에 없는 종류와 속성은 버린다', () => {
  const spec = sanitizeSpec({
    id: 'home', transition: 'drill',
    blocks: [
      { type: 'Hero', props: { title: '안녕', onclick: 'alert(1)' } },
      { type: 'Script', props: { src: 'x' } },
      { type: 'Grid', children: [{ type: 'Card', props: { title: 'A', say: 'a' } }, { type: 'Answer', props: { text: '카드가 아님' } }] },
    ],
  });
  assert.deepEqual(spec.blocks.map((b) => b.type), ['Hero', 'Grid']);
  assert.deepEqual(spec.blocks[0].props, { title: '안녕' });
  assert.deepEqual(spec.blocks[1].children.map((c) => c.type), ['Card']);
});

test('한 화면에서 반복된 role은 처음 것만 남긴다', () => {
  const spec = sanitizeSpec({ id: 'x', transition: 'swap', blocks: [
    { type: 'Bubble', role: 'q', props: { text: '1' } },
    { type: 'Bubble', role: 'q', props: { text: '2' } },
  ] });
  assert.deepEqual(spec.blocks.map((b) => b.role), ['q', undefined]);
});

test('모르는 전환 의도는 expand로, 이상한 id는 안전한 글자로 바꾼다', () => {
  const spec = sanitizeSpec({ id: 'a b/c', transition: 'explode', blocks: [{ type: 'Answer', props: { text: 'ok' } }] });
  assert.equal(spec.transition, 'expand');
  assert.equal(spec.id, 'a-b-c');
});

test('형식이 아니거나 그릴 것이 없으면 오류를 낸다', () => {
  assert.throws(() => sanitizeSpec(null));
  assert.throws(() => sanitizeSpec({ blocks: [{ type: 'Nope' }] }));
});

test('검증을 통과한 화면은 코어가 그대로 받는다', () => {
  const spec = sanitizeSpec({ id: 'x', transition: 'drill', blocks: [
    { type: 'Hero', role: 'h', props: { title: 'T' } },
    { type: 'Chips', props: { items: ['a', 3, 'b'] } },
    { type: 'List', props: { items: [{ label: 'L', meta: 'M' }, null] } },
  ] });
  assert.deepEqual(describeBlocks(spec.blocks, defaultCatalog).map((d) => d.type), ['Hero', 'Chips', 'List']);
  assert.deepEqual(spec.blocks[1].props.items, ['a', 'b']);
});

test('스키마의 블록 종류가 기본 카탈로그와 같다', () => {
  const types = SCREEN_SCHEMA.properties.blocks.items.anyOf.map((v) => v.properties.type.enum[0]).sort();
  assert.deepEqual(types, Object.keys(defaultCatalog).filter((t) => t !== 'Skeleton').sort());
});

test('사용자 메시지에 현재 화면과 말이 들어간다', () => {
  const m = userMessage({ text: '환불', current: { id: 'home', blocks: [] }, brief: '쇼핑몰' });
  assert.match(m, /App brief: 쇼핑몰/);
  assert.match(m, /"id":"home"/);
  assert.match(m, /환불$/);
  assert.match(userMessage({ text: 'hi', current: null }), /none \(this is the first screen\)/);
});

test('noroles 변형: 프롬프트와 스키마에 role이 없고, 출력에 있어도 버린다', async () => {
  const { systemPrompt, screenSchema } = await import('../schema.js');
  assert.doesNotMatch(systemPrompt({ roles: false }), /\brole\b/i);
  assert.match(systemPrompt({ roles: true }), /same role/);
  assert.equal(JSON.stringify(screenSchema({ roles: false })).includes('"role"'), false);
  assert.equal(JSON.stringify(screenSchema()).includes('"role"'), true);
  const spec = sanitizeSpec({ id: 'x', transition: 'drill', blocks: [{ type: 'Bubble', role: 'q', props: { text: 'a' } }] }, { roles: false });
  assert.equal(spec.blocks[0].role, undefined);
});
