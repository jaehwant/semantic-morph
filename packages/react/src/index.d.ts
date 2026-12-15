import type { ComponentType, ForwardRefExoticComponent, HTMLAttributes, ReactNode, Ref, RefAttributes } from 'react';
import type { Block, Element, MatchResult, RenderReport, ScreenSpec, TypePairs, Weights } from 'semantic-morph';

/** Spread onto the root element of a catalog component: `<div {...morph}>`. Carries the ref and the view-transition-name. */
export interface MorphProps {
  ref: Ref<any>;
  style?: { viewTransitionName: string; viewTransitionClass: string };
  'data-role'?: string;
}

/** What a catalog component receives. */
export interface BlockComponentProps<P = Record<string, unknown>> {
  /** The block's own props, as the agent wrote them. */
  props: P;
  block: Block;
  morph: MorphProps;
  /** Sends what the person said or pressed. Pass the pressed element as `source`. */
  say?: (text: string, source?: HTMLElement) => void;
  children?: ReactNode;
}

export interface ReactCatalogEntry {
  component: ComponentType<any>;
  /** Representative text for matching. Omit for containers. */
  text?: (props: any) => string;
}
export type ReactCatalog = Record<string, ReactCatalogEntry>;

export interface MorphStageProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** The screen to show. A new object triggers a morph from the current screen. */
  spec: ScreenSpec | null;
  catalog: ReactCatalog;
  /** The element the person pressed to get this screen. It gets a matching bonus. */
  source?: HTMLElement | null;
  /** Overrides `spec.transition`. */
  intent?: string;
  typePairs?: TypePairs;
  weights?: Weights;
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
  /** Element type of the stage. Default `main`. */
  as?: string;
}

export interface MorphStageHandle {
  /** The block a rendered element (or one of its descendants) came from. */
  blockOf(element: HTMLElement | null | undefined): Block | undefined;
}

export const MorphStage: ForwardRefExoticComponent<MorphStageProps & RefAttributes<MorphStageHandle>>;

export interface TransitionPlan extends MatchResult {
  next: Element[];
  /** New-screen block → view-transition-name for inferred pairs. */
  names: Map<Block, string>;
  /** [previous element, name] to set on the old DOM right before the transition. */
  prevNames: [Element, string][];
}

/** Pure: plans a transition from the elements on screen to a new screen description. */
export function planTransition(
  prevElements: Element[],
  spec: ScreenSpec,
  catalog: Record<string, { text?: (props: any) => string }>,
  options: { anchor?: Element; weights?: Weights; typePairs?: TypePairs; similarity?: (a: string, b: string) => number; nextId: () => number | string },
): TransitionPlan;
