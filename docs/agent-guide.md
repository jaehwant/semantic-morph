# semantic-morph: guide for AI agents and the people who direct them

Read this when you are asked to add semantic-morph to an app, or to decide whether it fits.
Everything here is checked against version 0.1.2. Types with doc comments: `packages/core/src/index.d.ts`, `packages/core/src/prompt.d.ts`, `packages/react/src/index.d.ts`.

## What it is, in three sentences

A model writes each screen of an app as JSON (a list of blocks from a fixed component catalog).
semantic-morph renders that JSON and, when the next screen arrives, works out which elements are the same thing on both screens and morphs them with the browser's View Transitions API.
Elements are linked by an optional `role` the model writes, and by inference (type, text, order, the pressed element) when there is no role.

## Use it when / do not use it when

| Use it | Do not use it |
|---|---|
| A model (or rules) composes whole screens as data, and the screen changes in response to what the person says or presses | The model returns HTML or free-form markup |
| You want continuity between screens that nobody designed in advance | Screens are hand-written routes: use the View Transitions API directly with fixed names |
| Plain DOM, or React 18+ | You need to keep input state inside morphed elements across screens (each screen is rendered again) |

## Install

```bash
npm install semantic-morph            # core: matching, DOM runtime, prompt helpers. No dependencies.
npm install semantic-morph-react      # optional React adapter (peer: react 18+)
```

Without npm, one HTML file that runs as is: [`examples/quickstart/index.html`](../examples/quickstart/index.html).

## The four steps

### 1. Tell the model the format (server side)

```js
import { screenPrompt, screenSchema, userMessage } from 'semantic-morph/prompt';

const system = screenPrompt();   // what a screen is, the components, and how to use `role`
const schema = screenSchema();   // JSON schema of one screen: pass it to the model's structured-output option
const user = userMessage({ text: 'where is my order?', current: currentScreenOrNull, brief: 'An order-tracking app' });
// Send system + user to any model that can return JSON matching a schema. Parse the reply: that is the next screen.
```

A complete call to a real model (Anthropic SDK, structured output, error handling) is in [`examples/llm/generate.js`](../examples/llm/generate.js).

If you keep your own system prompt, add `ROLE_GUIDE` (exported from the same module) to it. Without that paragraph the model does not write roles and everything is linked by inference, which is less precise.

### 2. Show the screen (browser)

```js
import { createRuntime } from 'semantic-morph';
import 'semantic-morph/transitions.css';

const rt = createRuntime(document.getElementById('stage'), {
  onSay: async (text, source) => {            // the person typed or pressed something; source is the pressed element
    const spec = await fetch('/screen', { method: 'POST', body: JSON.stringify({ text, current }) }).then((r) => r.json());
    current = spec;
    await rt.show(spec, { source });          // renders and morphs
  },
});
let current = null;
```

### 3. Your own components (optional)

The default catalog has `Hero`, `Input`, `Grid`, `Card`, `Chips`, `Bubble`, `Answer`, `List`. It sets class names and no styles: style `.hero`, `.card`, `.grid`, `.chips`, `.chip`, `.bubble`, `.answer`, `.list`, `.input` yourself.
To use your own components, write the catalog (how to render) and describe the same components to the model:

```js
// browser
const catalog = {
  Task: {
    render: ({ props }, ctx) => { const b = document.createElement('button'); b.textContent = props.title; b.onclick = () => ctx.say(`open ${props.title}`, b); return b; },
    text: (props) => props.title,          // text used for matching. Leave out for containers.
  },
  Column: { render: ({ children }, ctx) => { const d = document.createElement('div'); d.append(...children.map((c) => ctx.render(c))); return d; } },
};
createRuntime(stage, { catalog, onSay });

// server
const components = {
  Column: { children: ['Task'], description: 'a column of tasks.' },
  Task: { props: { title: 'string', due: 'string?' }, nested: true, description: 'one task. Only inside a Column.' },
};
screenPrompt({ components }); screenSchema({ components });
```

Prop types: `'string'`, `'number'`, `'boolean'`, `'string[]'`, `'number[]'`, each with `?` for optional, or a JSON schema object.

### 4. React (optional)

```jsx
import { MorphStage } from 'semantic-morph-react';
import 'semantic-morph/transitions.css';

const catalog = {
  Card: {
    component: ({ props, say, morph }) => <button {...morph} onClick={(e) => say(props.say, e.currentTarget)}>{props.title}</button>,
    text: (props) => props.title,
  },
};
<MorphStage spec={spec} source={pressedElement} catalog={catalog} onSay={(text, el) => { /* ask the model, then setSpec */ }} />
```

## The screen format

```json
{ "id": "order", "transition": "drill",
  "blocks": [
    { "type": "Hero", "role": "order-1042", "props": { "title": "Desk lamp" } },
    { "type": "Grid", "children": [ { "type": "Card", "role": "order-1038", "props": { "title": "Standing mat", "say": "open order 1038" } } ] }
  ] }
```

`transition` is the intent (`drill`, `back`, `expand`, `swap`); the animation for each is in `transitions.css`.

## Mistakes to avoid

| Mistake | What happens | Do this |
|---|---|---|
| The system prompt does not explain `role` | No explicit links; inference only | Use `screenPrompt()` or add `ROLE_GUIDE` |
| The same role twice on one screen | Only the first is linked | One role per element per screen |
| The model is not shown the current screen | It cannot reuse roles | Pass `current` to `userMessage` |
| React: `morph` not spread on the component's root element | That element is never linked | `<div {...morph}>` on the root |
| `transitions.css` not loaded | Elements still morph, with the browser's default timing and no intent animation | Import the CSS |
| Calling `show()` without `source` after a press | The pressed element loses its matching bonus | Pass the element from `onSay` |
| Expecting typed text or scroll position to survive | The new screen is rendered from scratch (keyboard focus does follow its element to the new screen) | Keep such state outside the stage |
| Treating `continuity` as quality | Wrong pairs raise it too | Use it as a reference figure only |

## Limits to tell the user about

- The built-in text similarity compares characters, not meaning. `matchElements`, `createRuntime` and `<MorphStage>` take `similarity: (a, b) => 0..1` to replace it (synchronous: look up precomputed values).
- Browsers: Chrome/Edge 111+, Safari 18.0+, Firefox 144+ morph. Others change screens with no animation. Intent animations need Chrome/Edge 125+, Safari 18.2+.
- While a morph runs (0.55 s) the page does not receive clicks.
- The inference rules were tuned on 96 screen pairs produced by one model, with labels made by a model and not yet checked by people.
- Pre-1.0: the API may change.

## Working on this repository

`npm test` (Node test runner), `npm run typecheck`, `npm run test:browser` (Playwright; Chromium, Firefox, WebKit), `npm run dev` (samples at http://localhost:5173). See [CONTRIBUTING.md](../CONTRIBUTING.md).
