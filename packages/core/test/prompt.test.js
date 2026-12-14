import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenPrompt, screenSchema, userMessage, ROLE_GUIDE, defaultComponents, defaultCatalog } from '../src/index.js';

test('the default components describe every type of the default catalog', () => {
  assert.deepEqual(Object.keys(defaultComponents).sort(), Object.keys(defaultCatalog).filter((t) => t !== 'Skeleton').sort());
});

test('the prompt lists each component with its shape and carries the role guide', () => {
  const p = screenPrompt();
  assert.match(p, /^- Hero \{ title, subtitle\? \}: the screen heading/m);
  assert.match(p, /^- Grid \{ children: Card\[\] \}:/m);
  assert.match(p, /^- Chips \{ items: string\[\] \}:/m);
  assert.match(p, /^- List \{ items: \[\{ label, meta \}\] \}:/m);
  assert.ok(p.includes(ROLE_GUIDE));
  assert.doesNotMatch(screenPrompt({ roles: false }), /\brole\b/i);
});

test('the schema marks optional props and nests children', () => {
  const s = screenSchema();
  const byType = Object.fromEntries(s.properties.blocks.items.anyOf.map((b) => [b.properties.type.enum[0], b]));
  assert.deepEqual(byType.Hero.properties.props.required, ['title']);
  assert.deepEqual(byType.Hero.required, ['type', 'props']);
  assert.equal(byType.Grid.properties.children.items, byType.Card);
  assert.deepEqual(byType.Grid.required, ['type', 'children']);
  assert.equal(byType.Hero.properties.role.type, 'string');
  assert.equal(JSON.stringify(screenSchema({ roles: false })).includes('"role"'), false);
});

test('a custom catalog: own components, nested-only children, custom transitions', () => {
  const components = {
    Board: { children: ['Task', 'Note'], description: 'a column of work.' },
    Task: { props: { title: 'string', done: 'boolean?', tags: 'string[]?' }, nested: true },
    Note: { props: { text: 'string' }, nested: true },
  };
  assert.match(screenPrompt({ components }), /^- Board \{ children: Task \| Note\[\] \}: a column of work\.$/m);
  assert.match(screenPrompt({ components }), /^- Task \{ title, done\?, tags\?: string\[\] \}:$/m);
  const s = screenSchema({ components, transitions: ['push', 'pop'] });
  assert.deepEqual(s.properties.transition.enum, ['push', 'pop']);
  assert.deepEqual(s.properties.blocks.items.anyOf.map((b) => b.properties.type.enum[0]), ['Board']);
  const kids = s.properties.blocks.items.anyOf[0].properties.children.items.anyOf;
  assert.deepEqual(kids.map((b) => b.properties.type.enum[0]), ['Task', 'Note']);
  assert.deepEqual(kids[0].properties.props.properties.tags, { type: 'array', items: { type: 'string' } });
  assert.deepEqual(kids[0].properties.props.required, ['title']);
});

test('mistakes in a component description are reported by name', () => {
  assert.throws(() => screenSchema({ components: { A: { props: { x: 'text' } } } }), /unknown prop type "text" for "A\.x"/);
  assert.throws(() => screenSchema({ components: { A: { children: ['B'] } } }), /"B" is listed as a child but is not defined/);
});

test('the user message carries the brief, the current screen and what was said', () => {
  const m = userMessage({ text: 'refund', current: { id: 'home', blocks: [] }, brief: 'a shop' });
  assert.match(m, /^App brief: a shop/);
  assert.match(m, /"id":"home"/);
  assert.match(m, /refund$/);
  assert.match(userMessage({ text: 'hi' }), /none \(this is the first screen\)/);
});
