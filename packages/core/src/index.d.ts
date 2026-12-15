/** One block of a screen description. `role` is an optional semantic id that links elements across screens. */
export interface Block {
  type: string;
  role?: string;
  props?: Record<string, unknown>;
  children?: Block[];
}

/** A screen description produced by an agent. */
export interface ScreenSpec {
  id: string;
  /** Transition intent. The runtime sets it on `<html data-vt>` during the transition so CSS can pick an animation. */
  transition?: 'drill' | 'back' | 'expand' | 'swap' | (string & {});
  blocks: Block[];
}

/** A matchable element: one block flattened out of a screen description. */
export interface Element {
  type: string;
  /** Representative text used for similarity. */
  text: string;
  /** Relative position on the screen, 0..1. */
  order: number;
  role?: string;
  /** Copied from the catalog entry by `describeBlocks`. */
  slot?: boolean;
  block?: Block;
}

export interface Weights {
  type: number;
  text: number;
  order: number;
  /** Bonus for the element the person just pressed. */
  anchor: number;
  /** Bonus when the type appears exactly once on both screens. */
  unique: number;
  /** Minimum score for an inferred pair. */
  threshold: number;
  /** Minimum text similarity for an inferred pair (0 = off; default 0.6). The pressed element, skeletons, and catalog entries marked `slot: true` are exempt. */
  minText?: number;
  /** Treat a compatible cross-type target as a same-type one for the pressed element (Card → Hero). On by default. */
  anchorPromote?: boolean;
}

/** Cross-type compatibility, e.g. `{ 'Card>Hero': 0.7 }`. Direction does not matter. */
export type TypePairs = Record<string, number>;

export interface Pair<E extends Element = Element> {
  prev: E;
  next: E;
  /** `explicit`: same role on both screens. `inferred`: paired by score. */
  how: 'explicit' | 'inferred';
  score: number;
}

export interface MatchOptions<E extends Element = Element> {
  /** The previous-screen element the person just pressed. */
  anchor?: E;
  weights?: Weights;
  typePairs?: TypePairs;
  /**
   * Text similarity of two elements' texts, 0..1. Replaces the built-in character-based `textSim`, for example with one
   * that compares meaning. It is called synchronously for every candidate pair, so look up values you computed beforehand.
   */
  similarity?: (a: string, b: string) => number;
}

export interface MatchResult<E extends Element = Element> {
  pairs: Pair<E>[];
  /** pairs / min(prev, next). A reference figure, not a quality score: wrong pairs raise it too. */
  continuity: number;
}

/** Pairs elements of two consecutive screens: explicit roles first, then one-to-one by score. Pure. */
export function matchElements<E extends Element>(prev: E[], next: E[], options?: MatchOptions<E>): MatchResult<E>;

/** Flattens a screen description into matchable elements. Blocks whose catalog entry has no `text` are containers: their children are flattened instead. */
export function describeBlocks(blocks: Block[], catalog: Record<string, { text?: (props: any) => string }>): Element[];

/** Character-bigram Dice coefficient combined with containment, 0..1. */
export function textSim(a: string, b: string): number;
export function typeSim(a: string, b: string, typePairs?: TypePairs): number;

/** Turns a role into a valid `view-transition-name`. */
export function roleName(role: string | number): string;
/** True when the value is usable as a block: an object with a string `type`. Anything else is skipped. */
export function isBlock(value: unknown): value is Block;

export const WEIGHTS: Weights;
/** Type name of placeholder blocks. Compatible with every type. */
export const SKELETON: 'Skeleton';

export interface SkeletonOptions {
  /** Number of placeholder blocks. Default 2. */
  slots?: number;
  /** How the pressed block stays at the top of the skeleton screen. Return null to drop it. */
  keep?: (anchorBlock: Block) => Block | null;
  /** Block that echoes what the person said when nothing is kept. */
  echo?: (text: string) => Block;
  /** Blocks appended after the placeholders, e.g. an input. */
  tail?: Block[];
}

/** Builds the screen shown while the agent is still responding. Pure. */
export function skeletonSpec(text: string, anchorBlock?: Block | null, options?: SkeletonOptions): ScreenSpec;

export interface RenderContext {
  /** Sends what the person said or pressed. `source` is the element it came from. */
  say: (text: string, source?: HTMLElement) => void;
  /** Runs after the transition finishes (focus, typing effects). */
  after: (fn: () => void) => void;
  /** Renders a child block (for container components). */
  render: (block: Block) => HTMLElement | null;
  labels: Labels;
}

export interface CatalogEntry {
  render: (block: { props: any; children: Block[] }, ctx: RenderContext) => HTMLElement;
  /** Representative text for matching. Omit for containers. */
  text?: (props: any) => string;
  /** The same place on every screen even when its content changes (input, chips). Exempt from `minText`. */
  slot?: boolean;
}
export type Catalog = Record<string, CatalogEntry>;

export interface Labels {
  send: string;
  input: string;
}

export interface RenderReport {
  continuity: number;
  pairs: { from: string; to: string; how: 'explicit' | 'inferred'; score: number }[];
}

export interface RuntimeOptions {
  catalog?: Catalog;
  typePairs?: TypePairs;
  weights?: Weights;
  labels?: Partial<Labels>;
  onSay?: (text: string, source?: HTMLElement) => void;
  onRender?: (spec: ScreenSpec, report: RenderReport) => void;
  /**
   * Text similarity of two elements' texts, 0..1. Replaces the built-in character-based `textSim`, for example with one
   * that compares meaning. It is called synchronously for every candidate pair, so look up values you computed beforehand.
   */
  similarity?: (a: string, b: string) => number;
  /**
   * When focus is inside the stage as the screen changes, move it to the element the focused one was paired with
   * (or to the stage) instead of letting it fall back to `<body>`. Focus outside the stage is never moved. Default `true`.
   */
  keepFocus?: boolean;
}

export interface Runtime {
  /** Renders the screen and morphs matched elements with the View Transitions API. `source` is the pressed element. */
  show(spec: ScreenSpec, options?: { intent?: string; source?: HTMLElement }): Promise<void>;
  /** The block a rendered element (or one of its descendants) came from. */
  blockOf(element: HTMLElement | null | undefined): Block | undefined;
}

/** Browser runtime. Requires a DOM. */
export function createRuntime(stage: HTMLElement, options?: RuntimeOptions): Runtime;

export const defaultCatalog: Catalog;
export const defaultTypePairs: TypePairs;
export const defaultSkeleton: Required<Pick<SkeletonOptions, 'keep' | 'echo' | 'tail'>>;
export const defaultLabels: Labels;
export function h(tag: string, attrs?: Record<string, unknown>, children?: unknown): HTMLElement;

export * from './prompt.js';
