# semantic-morph · core

The core that pairs elements across AI-generated screens by meaning and morphs them without a visual break. It has no external dependencies.

```bash
npm install semantic-morph
```

Pre-1.0: the API may change. Docs, samples and a live demo: https://github.com/jaehwant/semantic-morph

## Pure logic (no DOM; works in Node, React, Next.js)

```js
import { describeBlocks, matchElements, defaultCatalog, defaultTypePairs } from 'semantic-morph';

const prev = describeBlocks(prevSpec.blocks, defaultCatalog); // screen description → list of matchable elements
const next = describeBlocks(nextSpec.blocks, defaultCatalog);
const { pairs, continuity } = matchElements(prev, next, { anchor: prev[2], typePairs: defaultTypePairs });
// pairs: [{ prev, next, how: 'explicit' | 'inferred', score }]
```

| API | Description |
|---|---|
| `matchElements(prev, next, { anchor, weights, typePairs })` | Links explicit roles first, then infers the rest one-to-one by score (type, text, order, anchor, uniqueness) |
| `describeBlocks(blocks, catalog)` | Flattens only the blocks whose catalog entry has `text()`. For a container, its children are flattened instead |
| `textSim(a, b)` | Character-bigram Dice coefficient combined with containment (0 to 1) |
| `skeletonSpec(text, anchorBlock, { slots, keep, echo, tail })` | The skeleton screen to show before the AI responds. Settings for the default catalog are in `defaultSkeleton` |
| `WEIGHTS` | Default weights. Pass your own through the `weights` option |
| `typePairs` option | Table of cross-type pairs that may be linked. The core has no default; the table for the default catalog is `defaultTypePairs` |

## Browser runtime (plain DOM)

```js
import { createRuntime } from 'semantic-morph';

const rt = createRuntime(document.getElementById('stage'), {
  onSay: (text, sourceEl) => { /* user input → call the AI → rt.show(spec, { source: sourceEl }) */ },
  onRender: (spec, { pairs, continuity }) => {},
  labels: { send: 'Ask', input: 'Your question' }, // user-visible strings (defaults: 'Send', 'Message')
  // catalog, weights, and typePairs can be replaced too
});
await rt.show(spec, { intent: 'drill', source });
rt.blockOf(element); // rendered element → the screen-description block it came from
```

## Catalog entry

```js
{
  Card: {
    render: ({ props, children }, ctx) => HTMLElement, // ctx.say(text, el), ctx.after(fn), ctx.render(block), ctx.labels
    text: (props) => props.title,                      // representative text for matching. Without it the block is not matchable
    slot: true,                                        // optional: same slot even when the content changes (exempt from the minimum text similarity)
  },
}
```

## Styles and types

- Transition animations: import `semantic-morph/transitions.css`. The runtime sets `<html data-vt="intent">` during a transition.
- TypeScript types: `src/index.d.ts`. They have not been checked with the compiler.
