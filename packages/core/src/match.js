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

// Turns a role into a name that is valid as a view-transition-name (a CSS identifier).
// Letters and digits of any script are kept, so roles written in Korean, Japanese, etc. stay distinct.
// Two roles are the same role exactly when they give the same name: matching and the browser agree.
export const roleName = (role) => 'r-' + String(role).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}_-]/gu, '-');

// Marks an element as semantic-morph's own in a view transition, so the CSS can leave everything else on the page alone.
// PAIR_CLASS goes with every name set on a block's node, STAGE_CLASS on the stage while it is changing screens.
export const PAIR_CLASS = 'sm';
export const STAGE_CLASS = 'sm-stage';
export function nameNode(node, name) {
  node.style.viewTransitionName = name;
  node.style.viewTransitionClass = name ? PAIR_CLASS : '';
}
// Names the stage for one transition and returns the function that takes the name off again.
// A stage the host page has already named keeps its own name.
let stageId = 0;
export function nameStage(stage) {
  if (!stage?.style || stage.style.viewTransitionName) return () => {};
  stage.style.viewTransitionName = `sm-stage-${++stageId}`;
  stage.style.viewTransitionClass = STAGE_CLASS;
  return () => { stage.style.viewTransitionName = ''; stage.style.viewTransitionClass = ''; };
}

// Focus. A screen change replaces the DOM, so the element that held focus is gone and the browser drops focus to <body>:
// a keyboard or screen-reader user is sent back to the top of the page. These two helpers keep focus in the stage.
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
// Before the change: the on-screen element that holds focus, the stage itself when focus is in the stage but in no
// matchable element, or null when focus is outside the stage (then nothing is moved).
export function focusHolder(stage, elements) {
  const active = stage?.ownerDocument?.activeElement;
  if (!active || !stage.contains(active)) return null;
  return elements.find((p) => p.node === active || p.node.contains(active)) || stage;
}
// After the change: focus `node` (the element the holder was paired with) or, inside it, its first focusable element.
// Without a node, focus the stage. An element that cannot take focus by itself gets tabindex="-1".
export function moveFocus(stage, node) {
  const inside = node && (node.matches(FOCUSABLE) ? node : node.querySelector(FOCUSABLE));
  const target = inside || node || stage;
  if (!target) return;
  if (target !== inside && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}

// Type name of placeholder blocks. They can link to any type.
export const SKELETON = 'Skeleton';

// typePairs: cross-type pairs that may be linked, with their score. E.g. { 'Card>Hero': 0.7 } (direction does not matter)
// It depends on the catalog, so the core has no default. The table for the default catalog is defaultTypePairs in catalog.js.
export function typeSim(a, b, typePairs = {}) {
  if (a === b) return 1;
  if (a === SKELETON || b === SKELETON) return 0.8; // a placeholder can turn into anything (decided by order)
  return typePairs[`${a}>${b}`] ?? typePairs[`${b}>${a}`] ?? 0;
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const bigrams = (s) => { const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };

// Character-bigram Dice coefficient plus containment. It sees characters, not meaning: pass your own function as the
// `similarity` option of matchElements (for example one backed by embeddings you computed beforehand) to replace it.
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
// A screen description comes from a model, so malformed parts are skipped instead of throwing:
// a list that is not an array, a block that is not an object, props that are not an object, text that is not a string.
export const isBlock = (b) => b !== null && typeof b === 'object' && typeof b.type === 'string';
export const propsOf = (b) => (b.props !== null && typeof b.props === 'object' ? b.props : {});
export const hasRole = (b) => (typeof b.role === 'string' && b.role !== '') || typeof b.role === 'number';

export function describeBlocks(blocks, catalog) {
  const out = [];
  const walk = (list) => {
    if (!Array.isArray(list)) return;
    for (const b of list) {
      if (!isBlock(b)) continue;
      const entry = Object.hasOwn(catalog, b.type) ? catalog[b.type] : undefined;
      if (entry?.text) {
        let text = '';
        try { text = entry.text(propsOf(b)); } catch { /* props of an unexpected shape: match on type and order only */ }
        out.push({ block: b, type: b.type, text: String(text ?? ''), role: hasRole(b) ? b.role : undefined, slot: !!entry.slot });
      } else walk(b.children);
    }
  };
  walk(blocks);
  out.forEach((d, i) => { d.order = out.length > 1 ? i / (out.length - 1) : 0; });
  return out;
}

// Takes the previous and next element lists and returns the pairs and the continuity (0..1).
// similarity(a, b): text similarity of two elements' texts, 0..1. Synchronous. Default: textSim.
export function matchElements(prev, next, { anchor, weights = WEIGHTS, typePairs = {}, similarity = textSim } = {}) {
  // A value outside 0..1, or not a number, from a custom function must not break the scores.
  const sim = (a, b) => { const v = Number(similarity(a, b)); return v >= 0 ? Math.min(v, 1) : 0; };
  const pairs = [];
  const usedPrev = new Set(), usedNext = new Set();

  // 1) Explicit match
  // Roles are compared by the name the browser will see, and only the first element with a role on each
  // screen can be linked: that is the one the runtime names.
  const firstByRole = (list) => {
    const m = new Map();
    for (const x of list) if (x.role != null && x.role !== '' && !m.has(roleName(x.role))) m.set(roleName(x.role), x);
    return m;
  };
  const prevRoles = firstByRole(prev);
  for (const [name, n] of firstByRole(next)) {
    const p = prevRoles.get(name);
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
      const txt = sim(p.text, n.text);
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
