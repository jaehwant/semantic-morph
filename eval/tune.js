// Compare matching-rule candidates: for each weight candidate, show the "roles stripped, inference only" result side by side.
// Run: npm run eval:tune [-- --variant noroles]     Makes no API calls.
// With human labels it reports precision and recall; without, only the numbers that need no labels.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeBlocks, defaultCatalog, WEIGHTS } from '../packages/core/src/index.js';
import { textSim } from '../packages/core/src/match.js';
import { predict, score } from './score.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const suffix = argv.includes('--mock') ? 'mock' : argv.includes('--variant') ? argv[argv.indexOf('--variant') + 1] : null;
const file = (name) => (suffix ? name.replace('.json', `.${suffix}.json`) : name);
const load = async (name) => JSON.parse(await readFile(path.join(here, 'data', file(name)), 'utf8'));

export const CANDIDATES = [
  { label: 'old (no condition)', weights: { minText: 0, anchorPromote: false } },
  { label: 'promote only', weights: { minText: 0 } },
  { label: 'text 0.3 + promote', weights: { minText: 0.3 } },
  { label: 'text 0.4 + promote', weights: { minText: 0.4 } },
  { label: 'text 0.5 + promote', weights: { minText: 0.5 } },
  { label: 'default (text 0.6)', weights: {} },
  { label: 'text 0.7 + promote', weights: { minText: 0.7 } },
];

// Run one candidate over all screen pairs. Model-assigned role links count only as "part of the answer" (links the model did not assign can be right too).
export function evaluate(pairs, weights, labels = {}) {
  const options = { weights: { ...WEIGHTS, ...weights } };
  let links = 0, unlike = 0, roleLinks = 0, roleHit = 0, anchors = 0, anchorLinked = 0, roleAnchors = 0, roleAnchorHit = 0;
  for (const p of pairs) {
    const prev = describeBlocks(p.prev.blocks, defaultCatalog), next = describeBlocks(p.next.blocks, defaultCatalog);
    const pred = predict(p, { noRoles: true, options });
    const byRole = predict(p, { explicitOnly: true });
    links += pred.size; roleLinks += byRole.size;
    for (const k of pred) { const [a, b] = k.split('>'); if (textSim(prev[a].text, next[b].text) < 0.1) unlike++; }
    for (const k of byRole) if (pred.has(k)) roleHit++;
    if (p.anchor != null) {
      anchors++;
      if ([...pred].some((k) => +k.split('>')[0] === p.anchor)) anchorLinked++;
      const want = [...byRole].find((k) => +k.split('>')[0] === p.anchor);
      if (want) { roleAnchors++; if (pred.has(want)) roleAnchorHit++; }
    }
  }
  const s = score(pairs, labels, options);
  return { perPair: links / (pairs.length || 1), links, unlike, roleLinks, roleHit, anchors, anchorLinked, roleAnchors, roleAnchorHit, labeled: s.reviewedPairs ? s.results.inferred : null };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let data;
  try { data = await load('pairs.json'); } catch { console.error(`eval/data/${file('pairs.json')} not found.`); process.exit(1); }
  // --labels <file>: score against another label file (e.g. AI-made eval/data/labels.ai.json)
  const labelsPath = argv.includes('--labels') ? argv[argv.indexOf('--labels') + 1] : null;
  const labels = labelsPath ? JSON.parse(await readFile(path.resolve(labelsPath), 'utf8')) : await load('labels.json').catch(() => ({}));
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)}%`.padStart(4) : '   –');
  console.log(`${data.pairs.length} screen pairs · roles stripped, inference only`);
  console.log('candidate           links/pair  unlike-text links  model role links kept  pressed: linked / as model intended   prec.  recall');
  for (const c of CANDIDATES) {
    const r = evaluate(data.pairs, c.weights, labels);
    const l = r.labeled;
    console.log(`${c.label.padEnd(18, ' ')}  ${r.perPair.toFixed(2).padStart(6)}  ${String(r.unlike).padStart(5)} (${pct(r.unlike, r.links)})   ${r.roleLinks ? `${String(r.roleHit).padStart(4)}/${r.roleLinks} (${pct(r.roleHit, r.roleLinks)})` : '        –      '}   ${String(r.anchorLinked).padStart(3)}/${r.anchors} · ${r.roleAnchors ? `${r.roleAnchorHit}/${r.roleAnchors}` : '–'}`.padEnd(100, ' ') + (l ? `  ${pct(l.hit, l.predicted)}  ${pct(l.hit, l.gold)}` : '     –     –'));
  }
  if (!Object.keys(labels).length) console.log('\nNo human labels, so precision and recall are empty. "model role links kept" is for reference only (links the model gave no role can be right too).');
}
