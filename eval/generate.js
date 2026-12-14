// Collect the eval set: have a real model build screens per scenario and save each two consecutive screens as a pair.
// Run:   npm run eval:generate            (everything. Costs API fees)
//        npm run eval:generate -- --dry   (print the plan only, no calls)
//        npm run eval:generate -- --only support-ko,shop-en
//        npm run eval:generate -- --variant noroles  (prompt without role guidance. Saved to pairs.noroles.json)
//        npm run eval:generate -- --mock  (try the tooling with the mock agent, no API. Saved to pairs.mock.json)
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIOS } from './scenarios.js';
import { pressables } from './score.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const mock = args.includes('--mock');
const variant = args.includes('--variant') ? args[args.indexOf('--variant') + 1] : null;
if (variant && variant !== 'noroles') { console.error(`Unknown variant: ${variant} (allowed: noroles)`); process.exit(1); }
const suffix = mock ? 'mock' : variant;
const MOCK = [{ id: 'mock-ko', domain: 'support', lang: 'ko', brief: '', steps: ['홈', { press: 0 }, { press: 1 }, { press: -1 }, { press: 1 }, { press: -1 }] }];
const scenarios = mock ? MOCK : SCENARIOS.filter((s) => !only || only.includes(s.id));
const calls = scenarios.reduce((n, s) => n + s.steps.length, 0);

console.log(`${scenarios.length} scenarios${variant ? ` (variant: ${variant})` : ''}, ${calls} ${mock ? 'mock agent' : 'API'} calls, up to ${calls - scenarios.length} screen pairs`);
if (dry) {
  for (const s of scenarios) console.log(`- ${s.id}: ${s.steps.map((x) => (typeof x === 'string' ? `"${x}"` : `press[${x.press}]`)).join(' → ')}`);
  process.exit(0);
}

let generateScreen, explainError, MODEL, EFFORT;
if (mock) {
  const { respond } = await import('../examples/vanilla/agent.js');
  generateScreen = async ({ text }) => ({ spec: await respond(text, null, { delay: 0 }), usage: {} });
  explainError = (e) => ({ message: e.message });
  MODEL = 'mock'; EFFORT = '-';
} else {
  ({ generateScreen, explainError, MODEL, EFFORT } = await import('../examples/llm/generate.js'));
}
const pairs = [];
const usage = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0 };

for (const s of scenarios) {
  let current = null;
  for (const [i, step] of s.steps.entries()) {
    let said = step, anchor = null;
    if (typeof step !== 'string') {
      const options = pressables(current);
      const pick = options.at(step.press);
      if (!pick) { console.warn(`  ${s.id} #${i}: nothing to press, stopping this scenario`); break; }
      said = pick.say; anchor = pick.element;
    }
    try {
      const { spec, usage: u } = await generateScreen({ text: said, current, brief: s.brief, variant });
      for (const k of Object.keys(usage)) usage[k] += u[k] ?? 0;
      if (current) pairs.push({ id: `${s.id}-${i}`, scenario: s.id, domain: s.domain, lang: s.lang, said, anchor, prev: current, next: spec });
      console.log(`  ${s.id} #${i} "${said.slice(0, 30)}" → ${spec.id} (${spec.blocks.length} blocks)`);
      current = spec;
    } catch (error) {
      console.error(`  ${s.id} #${i} failed: ${explainError(error).message}. Stopping this scenario`);
      break;
    }
  }
}

await mkdir(path.join(here, 'data'), { recursive: true });
const out = path.join(here, 'data', suffix ? `pairs.${suffix}.json` : 'pairs.json');
await writeFile(out, JSON.stringify({ meta: { model: MODEL, effort: EFFORT, variant: variant ?? 'roles', createdAt: new Date().toISOString(), usage }, pairs }, null, 2));
console.log(`\nSaved ${pairs.length} screen pairs: ${out}`);
console.log(`Tokens: input ${usage.input_tokens}, cache read ${usage.cache_read_input_tokens}, output ${usage.output_tokens}`);
console.log(`Next: run npm run dev, then mark the pairs that should link at http://localhost:5173/eval/label.html${suffix ? `?set=${suffix}` : ''}`);
