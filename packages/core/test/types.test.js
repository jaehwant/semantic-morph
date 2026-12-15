// The .d.ts files are written by hand. This keeps them from drifting: every value a module exports must be declared,
// every declared value must exist, and every option the functions read must be in the declared option types.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (rel) => readFile(rel.startsWith('file:') ? new URL(rel) : new URL(rel, import.meta.url), 'utf8');

// Names a .d.ts file declares as values (not types), including `export { a, b } from` and `export * from`.
async function declared(rel) {
  const src = await read(rel);
  const names = new Set();
  for (const m of src.matchAll(/^export (?:declare )?(?:function|const|class) (\w+)/gm)) names.add(m[1]);
  for (const m of src.matchAll(/^export \{([^}]+)\} from/gm)) for (const n of m[1].split(',')) names.add(n.trim().split(/\s+as\s+/).pop());
  for (const m of src.matchAll(/^export \* from '(.+)\.js'/gm)) for (const n of await declared(new URL(`${m[1]}.d.ts`, new URL(rel, import.meta.url)).href)) names.add(n);
  return names;
}

const MODULES = [
  ['../src/index.js', '../src/index.d.ts'],
  ['../src/match.js', '../src/match.d.ts'],
  ['../src/prompt.js', '../src/prompt.d.ts'],
  ['../../react/src/index.js', '../../react/src/index.d.ts'],
];

for (const [js, dts] of MODULES) {
  test(`${dts.replace(/^(\.\.\/)+/, '')} declares exactly what ${js.replace(/^(\.\.\/)+/, '')} exports`, async () => {
    const actual = Object.keys(await import(js)).sort();
    const types = [...await declared(dts)].sort();
    assert.deepEqual(types.filter((n) => !actual.includes(n)), [], 'declared in the types but not exported');
    assert.deepEqual(actual.filter((n) => !types.includes(n)), [], 'exported but missing from the types');
  });
}

// Options are read by destructuring in the source. Each name must appear in the matching interface.
const optionNames = (src, re) => {
  const m = src.match(re);
  assert.ok(m, `pattern not found: ${re}`);
  return m[1].split(',').map((s) => s.trim().split(/[=:\s]/)[0].replace(/^\.\.\./, '')).filter(Boolean);
};
const interfaceBody = (src, name) => {
  const m = src.match(new RegExp(`export interface ${name}[^{]*\\{([\\s\\S]*?)\\n\\}`));
  assert.ok(m, `interface ${name} not found`);
  return m[1];
};

test('every option the core functions read is in the declared option types', async () => {
  const types = await read('../src/index.d.ts');
  const cases = [
    [await read('../src/match.js'), /export function matchElements\(prev, next, \{([^}]*)\}/, 'MatchOptions'],
    [await read('../src/runtime.js'), /export function createRuntime\(stage, \{([^}]*)\}/, 'RuntimeOptions'],
  ];
  for (const [src, re, name] of cases) {
    const body = interfaceBody(types, name);
    for (const option of optionNames(src, re)) assert.match(body, new RegExp(`\\b${option}\\??:`), `${name} is missing "${option}"`);
  }
});

test('every prop MorphStage reads is in MorphStageProps', async () => {
  const src = await read('../../react/src/index.js');
  const body = interfaceBody(await read('../../react/src/index.d.ts'), 'MorphStageProps');
  for (const prop of optionNames(src, /function MorphStage\(\s*\{([^}]*)\}/).filter((p) => p !== 'rest')) {
    assert.match(body, new RegExp(`\\b${prop}\\??:`), `MorphStageProps is missing "${prop}"`);
  }
});
