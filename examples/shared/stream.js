// Drawing a screen while its description is still arriving.
//
// A streamed answer comes block by block. Waiting for the last block wastes the time the first ones were ready,
// and replacing the screen with a placeholder throws away the elements the next screen is about to reuse.
// So each step shows: the blocks that have arrived, a placeholder for the rest, and under it whatever is left of
// the previous screen that no arrived block has taken over yet. A tile stays where it is until the card it turns
// into arrives, and then it morphs into that card.
//
// This is sample code, not part of the package. The arrival times below are made up; a real app would call
// draw() from its stream handler each time a block is complete.
import { describeBlocks, matchElements } from '../../packages/core/src/index.js';

// The blocks of a screen in the order a model writes them. A container counts through its children.
export const leaves = (blocks) => blocks.flatMap((b) => (b.children?.length ? leaves(b.children) : [b]));

// The first n leaves of a list of blocks, keeping their containers.
export function firstLeaves(blocks, n) {
  let left = n;
  const take = (list) => list.flatMap((b) => {
    if (left <= 0) return [];
    if (!b.children?.length) { left--; return [b]; }
    const children = take(b.children);
    return children.length ? [{ ...b, children }] : [];
  });
  return take(blocks);
}

const without = (blocks, gone) => blocks.flatMap((b) => {
  if (gone.has(b)) return [];
  if (!b.children) return [b];
  const children = without(b.children, gone);
  return children.length ? [{ ...b, children }] : [];
});

// The screen to show when n leaves of `next` have arrived. `stale` names the catalog type that wraps what is left
// of `prev`; leave it out to drop the previous screen at once.
export function partialScreen(prev, next, n, { catalog, typePairs, lead = [], stale } = {}) {
  const arrived = firstLeaves(next.blocks, n);
  let rest = [];
  if (stale && prev) {
    const { pairs } = matchElements(describeBlocks(prev.blocks, catalog), describeBlocks(arrived, catalog), { typePairs });
    rest = without(prev.blocks, new Set(pairs.map((p) => p.prev.block)));
  }
  return { id: 'pending', transition: next.transition, blocks: [...lead, ...arrived, { type: 'Skeleton' }, ...(rest.length ? [{ type: stale, children: rest }] : [])] };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Plays `next` as if it were streamed: draw(screen) is awaited for every step, so a morph is never cut short and
// blocks that arrive during one are drawn together in the next. Resolves when the last block has arrived; the
// caller then shows `next` itself. alive() lets the caller abandon the run.
export async function playStream(prev, next, draw, { first = 350, charsPerSecond = 900, alive = () => true, onProgress, ...options } = {}) {
  const units = leaves(next.blocks);
  let sum = 0;
  const arrives = units.map((u) => first + ((sum += JSON.stringify(u).length) / charsPerSecond) * 1000);
  const start = performance.now();
  await draw(partialScreen(prev, next, 0, options));
  for (let shown = 0; alive();) {
    const now = performance.now() - start;
    const n = arrives.filter((ms) => ms <= now).length;
    if (n >= units.length) break;
    if (n > shown) { shown = n; onProgress?.(n, units.length); await draw(partialScreen(prev, next, n, options)); } else await sleep(Math.max(16, arrives[shown] - now));
  }
}
