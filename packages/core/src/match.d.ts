// Types for `semantic-morph/match`: the pure matching functions, without the DOM runtime or the default catalog.
import type { Block } from './index.js';

export { matchElements, describeBlocks, textSim, typeSim, roleName, isBlock, WEIGHTS, SKELETON } from './index.js';
export type { Block, Element, Pair, MatchOptions, MatchResult, TypePairs, Weights } from './index.js';

/** The block's props, or an empty object when they are missing or not an object. */
export function propsOf(block: Block): Record<string, any>;
/** True when the block carries a usable role (a non-empty string or a number). */
export function hasRole(block: Block): boolean;
/** view-transition-class of a paired element. */
export const PAIR_CLASS: 'sm';
/** view-transition-class of the stage while it is changing screens. */
export const STAGE_CLASS: 'sm-stage';
/** Sets a view-transition-name on a node and marks it as semantic-morph's own. An empty name clears both. */
export function nameNode(node: { style: any }, name: string): void;
/** Names the stage for one transition; returns the function that removes the name again. */
export function nameStage(stage: { style: any } | null | undefined): () => void;
/**
 * The on-screen element that holds focus, the stage when focus is in the stage but in no matchable element,
 * or null when focus is outside the stage.
 */
export function focusHolder<E extends { node: any }>(stage: any, elements: E[]): E | typeof stage | null;
/** Focuses `node` or its first focusable descendant; without a node, the stage. */
export function moveFocus(stage: any, node?: any): void;
