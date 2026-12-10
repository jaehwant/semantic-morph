// A mock agent for the samples: turns what the user said into a screen description, after a delay.
// A real app would call an LLM here (see examples/llm). Everything else in a sample stays the same.

export const stripRoles = (blocks) =>
  blocks.map(({ role, ...b }) => (b.children ? { ...b, children: stripRoles(b.children) } : b));

// route(said) → screen description. `roles: false` removes every role so only inference links the screens.
export function mockAgent(route) {
  return (said, { delay = 900, roles = true } = {}) => {
    const spec = route(said || '');
    const out = roles ? spec : { ...spec, blocks: stripRoles(spec.blocks) };
    return new Promise((resolve) => setTimeout(() => resolve(out), delay));
  };
}
