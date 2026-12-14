// Run the eval: score eval/data/pairs.json (model-made screen pairs) against eval/data/labels.json (human labels).
// Run: npm run eval     Makes no API calls.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { score, roleStats, autoStats } from './score.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// --mock reads pairs.mock.json, --variant noroles reads pairs.noroles.json (labels and results follow the same naming)
const argv = process.argv.slice(2);
const suffix = argv.includes('--mock') ? 'mock' : argv.includes('--variant') ? argv[argv.indexOf('--variant') + 1] : null;
const file = (name) => (suffix ? name.replace('.json', `.${suffix}.json`) : name);
const load = async (name) => JSON.parse(await readFile(path.join(here, 'data', file(name)), 'utf8'));
const pct = (v) => (v == null ? '  –  ' : `${(v * 100).toFixed(1)}%`.padStart(6));

let data;
try { data = await load('pairs.json'); } catch { console.error(`eval/data/${file('pairs.json')} not found. Run npm run eval:generate first.`); process.exit(1); }
// --labels <file>: score against another label file (e.g. AI-made eval/data/labels.ai.json)
const labelsPath = argv.includes('--labels') ? argv[argv.indexOf('--labels') + 1] : null;
const labels = labelsPath ? JSON.parse(await readFile(path.resolve(labelsPath), 'utf8')) : await load('labels.json').catch(() => ({}));

const rs = roleStats(data.pairs);
console.log(`Model ${data.meta?.model ?? '?'} (effort ${data.meta?.effort ?? '?'}) · ${data.pairs.length} screen pairs`);
console.log(`Role coverage: ${rs.withRole} of ${rs.elements} elements (${pct(rs.coverage).trim()})`);
const as = autoStats(data.pairs);
console.log(`Links per pair: ${as.explicitPerPair.toFixed(2)} by role + ${as.inferredPerPair.toFixed(2)} inferred · ${as.strippedPerPair.toFixed(2)} inferred with roles stripped`);
console.log(`Pressed element linked into the next screen: default ${pct(as.anchorLinked).trim()}, roles stripped ${pct(as.anchorLinkedStripped).trim()} (${as.anchors} presses. Whether the link is right needs human labels)`);

const s = score(data.pairs, labels);
if (!s.reviewedPairs) {
  console.log(`\nNo human-labeled pairs. Label them at http://localhost:5173/eval/label.html${suffix ? `?set=${suffix}` : ''} and save as eval/data/${file('labels.json')}.`);
  process.exit(0);
}

console.log(`\nOver ${s.reviewedPairs} labeled screen pairs (${s.results.full.gold} links expected)`);
console.log('condition                 prec.  recall      F1   (hit/linked)');
for (const r of Object.values(s.results)) {
  console.log(`${r.label.padEnd(24, ' ')} ${pct(r.precision)}  ${pct(r.recall)}  ${pct(r.f1)}   (${r.hit}/${r.predicted})`);
}
if (s.mistakes.length) {
  console.log(`\n${s.mistakes.length} mistakes in default behavior (first 15):`);
  for (const m of s.mistakes.slice(0, 15)) console.log(`  ${m.kind}  ${m.pair}  ${m.link}`);
}
await writeFile(path.join(here, 'data', file('results.json')), JSON.stringify({ meta: data.meta, roleStats: rs, autoStats: as, ...s }, null, 2));
console.log(`\nResults saved: eval/data/${file('results.json')}`);
