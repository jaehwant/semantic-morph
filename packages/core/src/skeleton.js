// Skeleton screen for optimistic transitions (pure function).
// Lays out the next screen before the AI responds, using only what is already known (the pressed block, what the user said).
//
// The catalog decides which blocks to use:
//   keep(anchorBlock) → how the pressed block looks when kept at the top of the skeleton screen. Return null to drop it
//   echo(text)        → block that shows what the user said when no block is kept
//   tail              → blocks appended at the end of the skeleton screen (e.g. an input)
//   slots             → number of placeholder (Skeleton) blocks
import { SKELETON } from './match.js';

export function skeletonSpec(text, anchorBlock, { slots = 2, keep, echo, tail = [] } = {}) {
  const lead = (anchorBlock && keep?.(anchorBlock)) || echo?.(text);
  const blocks = lead ? [lead] : [];
  for (let i = 0; i < slots; i++) blocks.push({ type: SKELETON });
  blocks.push(...tail);
  return { id: 'pending', transition: 'expand', blocks };
}
