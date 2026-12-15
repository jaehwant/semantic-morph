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
| `matchElements(prev, next, { anchor, weights, typePairs, similarity })` | Links explicit roles first, then infers the rest one-to-one by score (type, text, order, anchor, uniqueness) |
| `describeBlocks(blocks, catalog)` | Flattens only the blocks whose catalog entry has `text()`. For a container, its children are flattened instead |
| `textSim(a, b)` | Character-bigram Dice coefficient combined with containment (0 to 1) |
| `skeletonSpec(text, anchorBlock, { slots, keep, echo, tail })` | The skeleton screen to show before the AI responds. Settings for the default catalog are in `defaultSkeleton` |
| `similarity` option | A function `(a, b) => 0..1` that replaces `textSim`, for example one that compares meaning. Called synchronously for every candidate pair: look up values you computed beforehand. `createRuntime` and `<MorphStage>` take the same option |
| `WEIGHTS` | Default weights. Pass your own through the `weights` option |
| `typePairs` option | Table of cross-type pairs that may be linked. The core has no default; the table for the default catalog is `defaultTypePairs` |

## Telling the model the format (no DOM, no SDK)

```js
import { screenPrompt, screenSchema, userMessage } from 'semantic-morph/prompt';

const system = screenPrompt();  // what a screen is, the components, and how to use `role`
const schema = screenSchema();  // JSON schema of one screen, for the model's structured-output option
const user = userMessage({ text: 'where is my order?', current: currentScreenOrNull, brief: 'An order-tracking app' });
```

| API | Description |
|---|---|
| `screenPrompt({ components, roles })` | System prompt. `components` describes your catalog to the model (default: `defaultComponents`, which describes `defaultCatalog`) |
| `screenSchema({ components, roles, transitions })` | JSON schema of one screen |
| `userMessage({ text, current, brief })` | User message for one turn. Pass the screen now shown as `current` so the model can reuse its roles |
| `ROLE_GUIDE` | The paragraph that teaches a model to write `role`. Add it to your own system prompt if you do not use `screenPrompt` |

A component is described as `{ description, props, children, shape, nested }`. Prop types are `'string'`, `'number'`, `'boolean'`, `'string[]'`, `'number[]'` (add `?` for optional) or a JSON schema:

```js
const components = {
  Column: { children: ['Task'], description: 'a column of tasks.' },
  Task: { props: { title: 'string', due: 'string?' }, nested: true, description: 'one task. Only inside a Column.' },
};
screenPrompt({ components }); screenSchema({ components });
```

The same functions are exported from `semantic-morph`. A step-by-step guide written for AI coding agents: https://github.com/jaehwant/semantic-morph/blob/main/docs/agent-guide.md

## Browser runtime (plain DOM)

```js
import { createRuntime } from 'semantic-morph';

const rt = createRuntime(document.getElementById('stage'), {
  onSay: (text, sourceEl) => { /* user input → call the AI → rt.show(spec, { source: sourceEl }) */ },
  onRender: (spec, { pairs, continuity }) => {},
  labels: { send: 'Ask', input: 'Your question' }, // user-visible strings (defaults: 'Send', 'Message')
  // catalog, weights, typePairs and similarity can be replaced too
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
- The styles touch only semantic-morph's own elements: paired elements carry `view-transition-class: sm`, and the stage carries `sm-stage` while it changes screens. The page around the stage and a host page's own view transitions are left alone.
- While a morph runs (0.55 s by default) the page does not receive clicks: a document-wide view transition shows snapshots in place of the page. `pointer-events: none` on the transition layer did not change this in Chrome 156. Keep morphs short; `show()` called again during a morph cuts it short.
- Browsers: same-document view transitions (Chrome/Edge 111, Safari 18.0, Firefox 144). The timing and the intent animations also need `view-transition-class` (Chrome/Edge 125, Safari 18.2, Firefox 144); older versions morph with the browser's default timing. Without view transitions, or with reduced motion on, the screen changes with no animation.
- Focus: when keyboard focus is inside the stage as the screen changes, it moves to the element the focused one was paired with (its first focusable element, or the element itself with `tabindex="-1"`), or to the stage when there is no such pair. Focus outside the stage is not touched. `createRuntime(stage, { keepFocus: false })` turns this off. What a screen reader announces is up to the page, for example `aria-live` on the stage.
- `show()` calls run in order. A call made while a morph is running cuts that morph short. If a component throws while rendering, `show()` rejects and the screen stays as it was.
- TypeScript types: `src/index.d.ts`, `src/prompt.d.ts` and `src/match.d.ts`, written by hand and compiled against the documented usage in CI.
