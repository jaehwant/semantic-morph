// Semantic element matching (pure functions, no DOM)
//
// Pairing happens in two steps.
//  1) Explicit match: elements with the same role on the previous and next screen are linked as is.
//  2) Role inference: the remaining elements are scored on [component type compatibility, text
//     similarity, order on the screen, whether it is the element the user just pressed] and linked
//     one-to-one, highest score first. This keeps screens continuous even when the AI omits a role
//     or assigns a different one.

// unique: small bonus when the type appears exactly once on both screens (e.g. an input), since it is likely the same role
// minText: minimum text similarity required for an inferred pair. 0 turns it off. It stops elements from being linked
//   only because their type and position agree. It does not apply to the pressed element, to placeholders, or to types
//   the catalog marks slot: true (the same slot even when the content changes, like an input).
//   In the evaluation (eval/), 0.6 gave the best precision and recall together.
// anchorPromote: for the pressed element, a compatible different type counts the same as the same type (card → title).
export const WEIGHTS = { type: 0.45, text: 0.35, order: 0.2, anchor: 0.3, unique: 0.05, threshold: 0.5, minText: 0.6, anchorPromote: true };

// Turns a role into a name that is valid as a view-transition-name.
export const roleName = (role) => 'r-' + String(role).toLowerCase().replace(/[^a-z0-9-]/g, '-');

// Type name of placeholder blocks. They can link to any type.
export const SKELETON = 'Skeleton';

// typePairs: cross-type pairs that may be linked, with their score. E.g. { 'Card>Hero': 0.7 } (direction does not matter)
// It depends on the catalog, so the core has no default. The table for the default catalog is defaultTypePairs in catalog.js.
export function typeSim(a, b, typePairs = {}) {
  if (a === b) return 1;
  if (a === SKELETON || b === SKELETON) return 0.8; // a placeholder can turn into anything (decided by order)
  return typePairs[`${a}>${b}`] ?? typePairs[`${b}>${a}`] ?? 0;
}

const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const bigrams = (s) => { const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };

// Character-bigram Dice coefficient plus containment. A real product could swap in sentence embeddings.
export function textSim(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  const contain = long.includes(short) ? 0.6 + 0.4 * (short.length / long.length) : 0;
  const A = bigrams(x), B = bigrams(y);
  if (!A.size || !B.size) return contain;
  let both = 0;
  for (const g of A) if (B.has(g)) both++;
  return Math.max(contain, (2 * both) / (A.size + B.size));
}

// Flattens a screen description into the list of matchable elements.
// Only types whose catalog entry has text() are matchable; containers without text() but with children (Grid, etc.) are flattened.
export function describeBlocks(blocks, catalog) {
  const out = [];
  const walk = (list) => list.forEach((b) => {
    const entry = catalog[b.type];
    if (entry?.text) out.push({ block: b, type: b.type, text: entry.text(b.props || {}), role: b.role, slot: !!entry.slot });
    else if (b.children) walk(b.children);
  });
  walk(blocks);
  out.forEach((d, i) => { d.order = out.length > 1 ? i / (out.length - 1) : 0; });
  return out;
}

// Takes the previous and next element lists and returns the pairs and the continuity (0..1).
export function matchElements(prev, next, { anchor, weights = WEIGHTS, typePairs = {} } = {}) {
  const pairs = [];
  const usedPrev = new Set(), usedNext = new Set();

  // 1) Explicit match
  for (const n of next) {
    if (!n.role) continue;
    const p = prev.find((p) => p.role === n.role && !usedPrev.has(p));
    if (p) { pairs.push({ prev: p, next: n, how: 'explicit', score: 1 }); usedPrev.add(p); usedNext.add(n); }
  }

  // 2) Score the remaining elements and assign one-to-one, highest score first
  const count = (list) => list.reduce((m, x) => m.set(x.type, (m.get(x.type) || 0) + 1), new Map());
  const prevCount = count(prev), nextCount = count(next);
  const cands = [];
  for (const p of prev) {
    if (usedPrev.has(p)) continue;
    for (const n of next) {
      if (usedNext.has(n)) continue;
      const isAnchor = anchor && p === anchor;
      const t0 = typeSim(p.type, n.type, typePairs);
      if (!t0) continue;
      const t = isAnchor && weights.anchorPromote ? 1 : t0; // the pressed element often turns into a different type (card → title)
      const txt = textSim(p.text, n.text);
      const unique = p.type === n.type && prevCount.get(p.type) === 1 && nextCount.get(n.type) === 1;
      const slot = p.type === n.type && p.slot && n.slot;
      if (weights.minText && txt < weights.minText && !isAnchor && !slot && p.type !== SKELETON && n.type !== SKELETON) continue;
      const score = weights.type * t
        + weights.text * txt
        + weights.order * (1 - Math.abs(p.order - n.order))
        + (isAnchor ? weights.anchor : 0)
        + (unique ? weights.unique : 0);
      if (score >= weights.threshold) cands.push({ prev: p, next: n, score });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  for (const c of cands) {
    if (usedPrev.has(c.prev) || usedNext.has(c.next)) continue;
    pairs.push({ ...c, how: 'inferred' });
    usedPrev.add(c.prev); usedNext.add(c.next);
  }

  const continuity = Math.min(prev.length, next.length) ? pairs.length / Math.min(prev.length, next.length) : 1;
  return { pairs, continuity };
}
