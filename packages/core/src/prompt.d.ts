import type { ScreenSpec } from './index.js';

/** A prop of a component: `'string'`, `'number'`, `'boolean'`, `'string[]'`, `'number[]'` (add `?` for optional), or a JSON schema (always required). */
export type PropType = 'string' | 'string?' | 'number' | 'number?' | 'boolean' | 'boolean?' | 'string[]' | 'string[]?' | 'number[]' | 'number[]?' | Record<string, unknown>;

/** How one catalog component is described to the model. */
export interface ComponentDoc {
  /** One line for the model: what the component is for and any limits. */
  description?: string;
  props?: Record<string, PropType>;
  /** Names of the components allowed inside (containers only). */
  children?: string[];
  /** How the component is written in the prompt, e.g. `{ items: [{ label, meta }] }`. Derived from `props` when omitted. */
  shape?: string;
  /** Only allowed inside a container, not at the top level of a screen. */
  nested?: boolean;
}
export type Components = Record<string, ComponentDoc>;

export interface PromptOptions {
  /** Defaults to `defaultComponents`, which describes `defaultCatalog`. */
  components?: Components;
  /** `false` leaves `role` out of the prompt and the schema (for comparison runs). Default `true`. */
  roles?: boolean;
}

/** The system prompt: what a screen is, which components exist, and how to use `role` so elements morph across screens. */
export function screenPrompt(options?: PromptOptions): string;

/** JSON schema of one screen. Pass it to the model's structured-output (JSON schema) option. */
export function screenSchema(options?: PromptOptions & { transitions?: readonly string[] }): Record<string, unknown>;

/** The user message for one turn: optional app brief, the current screen, and what the person said or pressed. */
export function userMessage(turn: { text: string; current?: ScreenSpec | null; brief?: string }): string;

/** The paragraph that teaches a model to mark continuing elements with `role`. Add it to your own system prompt if you do not use `screenPrompt`. */
export const ROLE_GUIDE: string;
export const TRANSITIONS: readonly ['drill', 'back', 'expand', 'swap'];
/** Describes `defaultCatalog` to the model. */
export const defaultComponents: Components;
