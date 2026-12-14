// Tests for checking model output (no SDK, no API calls).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSpec, userMessage, SCREEN_SCHEMA } from '../schema.js';
import { describeBlocks, defaultCatalog } from '../../../packages/core/src/index.js';

test('drops types and props that are not in the catalog', () => {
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

test('keeps only the first of a role repeated within one screen', () => {
  const spec = sanitizeSpec({ id: 'x', transition: 'swap', blocks: [
    { type: 'Bubble', role: 'q', props: { text: '1' } },
    { type: 'Bubble', role: 'q', props: { text: '2' } },
  ] });
  assert.deepEqual(spec.blocks.map((b) => b.role), ['q', undefined]);
});

test('unknown transition becomes expand, odd ids are made safe', () => {
  const spec = sanitizeSpec({ id: 'a b/c', transition: 'explode', blocks: [{ type: 'Answer', props: { text: 'ok' } }] });
  assert.equal(spec.transition, 'expand');
  assert.equal(spec.id, 'a-b-c');
});

test('throws when it is not a screen or nothing can be rendered', () => {
  assert.throws(() => sanitizeSpec(null));
  assert.throws(() => sanitizeSpec({ blocks: [{ type: 'Nope' }] }));
});

test('a checked screen is accepted by the core as is', () => {
  const spec = sanitizeSpec({ id: 'x', transition: 'drill', blocks: [
    { type: 'Hero', role: 'h', props: { title: 'T' } },
    { type: 'Chips', props: { items: ['a', 3, 'b'] } },
    { type: 'List', props: { items: [{ label: 'L', meta: 'M' }, null] } },
  ] });
  assert.deepEqual(describeBlocks(spec.blocks, defaultCatalog).map((d) => d.type), ['Hero', 'Chips', 'List']);
  assert.deepEqual(spec.blocks[1].props.items, ['a', 'b']);
});

test('the schema lists the same block types as the default catalog', () => {
  const types = SCREEN_SCHEMA.properties.blocks.items.anyOf.map((v) => v.properties.type.enum[0]).sort();
  assert.deepEqual(types, Object.keys(defaultCatalog).filter((t) => t !== 'Skeleton').sort());
});

test('the user message carries the current screen and what was said', () => {
  const m = userMessage({ text: '환불', current: { id: 'home', blocks: [] }, brief: '쇼핑몰' });
  assert.match(m, /App brief: 쇼핑몰/);
  assert.match(m, /"id":"home"/);
  assert.match(m, /환불$/);
  assert.match(userMessage({ text: 'hi', current: null }), /none \(this is the first screen\)/);
});

test('noroles variant: no role in the prompt or schema, and dropped from output', async () => {
  const { systemPrompt, screenSchema } = await import('../schema.js');
  assert.doesNotMatch(systemPrompt({ roles: false }), /\brole\b/i);
  assert.match(systemPrompt({ roles: true }), /same role/);
  assert.equal(JSON.stringify(screenSchema({ roles: false })).includes('"role"'), false);
  assert.equal(JSON.stringify(screenSchema()).includes('"role"'), true);
  const spec = sanitizeSpec({ id: 'x', transition: 'drill', blocks: [{ type: 'Bubble', role: 'q', props: { text: 'a' } }] }, { roles: false });
  assert.equal(spec.blocks[0].role, undefined);
});
