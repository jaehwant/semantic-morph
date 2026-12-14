// Pure logic (works in Node, the browser, and any framework)
export { matchElements, describeBlocks, textSim, typeSim, roleName, isBlock, WEIGHTS, SKELETON } from './match.js';
export { skeletonSpec } from './skeleton.js';
// What to tell the model: system prompt, reply schema, user message
export { screenPrompt, screenSchema, userMessage, ROLE_GUIDE, TRANSITIONS, defaultComponents } from './prompt.js';
// Browser runtime and default catalog (plain DOM)
export { createRuntime } from './runtime.js';
export { defaultCatalog, defaultTypePairs, defaultSkeleton, defaultLabels, h } from './catalog.js';
