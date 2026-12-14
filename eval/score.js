// Eval scoring (pure logic). Compares match results with the human-labeled "pairs that should link".
import { describeBlocks, matchElements, defaultCatalog, defaultTypePairs } from '../packages/core/src/index.js';

const strip = (blocks) => blocks.map(({ role, ...b }) => (b.children ? { ...b, children: strip(b.children) } : b));
const key = (a, b) => `${a}>${b}`;

// What can be pressed on the current screen. element is the index in the describeBlocks list (used as the anchor).
export function pressables(spec, catalog = defaultCatalog) {
  const elems = describeBlocks(spec.blocks, catalog);
  const out = [];
  elems.forEach((e, element) => {
    if (e.type === 'Card' && e.block.props?.say) out.push({ say: e.block.props.say, element });
    if (e.type === 'Chips') (e.block.props?.items || []).forEach((say) => out.push({ say, element }));
  });
  return out;
}

// Run matching on one screen pair and build a set of "prev index>next index".
export function predict(pair, { noRoles = false, explicitOnly = false, options = {} } = {}) {
  const prev = describeBlocks(noRoles ? strip(pair.prev.blocks) : pair.prev.blocks, defaultCatalog);
  const next = describeBlocks(noRoles ? strip(pair.next.blocks) : pair.next.blocks, defaultCatalog);
  const anchor = pair.anchor == null ? undefined : prev[pair.anchor];
  const { pairs } = matchElements(prev, next, { anchor, typePairs: defaultTypePairs, ...options });
  return new Set(pairs.filter((p) => !explicitOnly || p.how === 'explicit').map((p) => key(prev.indexOf(p.prev), next.indexOf(p.next))));
}

export const CONDITIONS = [
  { id: 'explicit', label: 'model roles only', opts: { explicitOnly: true } },
  { id: 'full', label: 'roles+inference (default)', opts: {} },
  { id: 'inferred', label: 'no roles, inference only', opts: { noRoles: true } },
];

const ratio = (a, b) => (b ? a / b : null);

export function score(pairs, labels, options = {}) {
  const reviewed = pairs.filter((p) => labels[p.id]?.reviewed);
  const results = {};
  const mistakes = [];
  for (const c of CONDITIONS) {
    let hit = 0, predicted = 0, gold = 0;
    for (const p of reviewed) {
      const g = new Set(labels[p.id].links.map(([a, b]) => key(a, b)));
      const pred = predict(p, { ...c.opts, options });
      gold += g.size; predicted += pred.size;
      for (const k of pred) {
        if (g.has(k)) hit++;
        else if (c.id === 'full') mistakes.push({ pair: p.id, kind: 'wrong link', link: k });
      }
      if (c.id === 'full') for (const k of g) if (!pred.has(k)) mistakes.push({ pair: p.id, kind: 'missed', link: k });
    }
    const precision = ratio(hit, predicted), recall = ratio(hit, gold);
    results[c.id] = { label: c.label, hit, predicted, gold, precision, recall, f1: precision && recall ? (2 * precision * recall) / (precision + recall) : null };
  }
  return { reviewedPairs: reviewed.length, results, mistakes };
}

// How many roles the model assigned (computable without human labels)
export function roleStats(pairs) {
  let elements = 0, withRole = 0;
  const started = new Set();
  const count = (spec) => { for (const e of describeBlocks(spec.blocks, defaultCatalog)) { elements++; if (e.role) withRole++; } };
  for (const p of pairs) {
    // A pair's next is the same screen as the following pair's prev, so prev is counted only in a scenario's first pair.
    if (!started.has(p.scenario)) { started.add(p.scenario); count(p.prev); }
    count(p.next);
  }
  return { elements, withRole, coverage: ratio(withRole, elements) };
}

// Countable without human labels: number of links, and whether the pressed element linked to something on the next screen.
// That means "linked", not "linked correctly".
export function autoStats(pairs) {
  let explicit = 0, inferred = 0, stripped = 0, anchors = 0, anchorLinked = 0, anchorLinkedStripped = 0;
  const from = (set) => new Set([...set].map((k) => +k.split('>')[0]));
  for (const p of pairs) {
    const ex = predict(p, { explicitOnly: true }), full = predict(p), st = predict(p, { noRoles: true });
    explicit += ex.size; inferred += full.size - ex.size; stripped += st.size;
    if (p.anchor != null) {
      anchors++;
      if (from(full).has(p.anchor)) anchorLinked++;
      if (from(st).has(p.anchor)) anchorLinkedStripped++;
    }
  }
  const n = pairs.length || 1;
  return { explicitPerPair: explicit / n, inferredPerPair: inferred / n, strippedPerPair: stripped / n, anchors, anchorLinked: ratio(anchorLinked, anchors), anchorLinkedStripped: ratio(anchorLinkedStripped, anchors) };
}
