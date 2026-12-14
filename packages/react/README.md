# semantic-morph-react

The React adapter for semantic-morph. Matching uses the core's pure functions unchanged; only rendering and the transition are done the React way. It is written for React 18 and later and was checked on 19.3.1.

```bash
npm install semantic-morph semantic-morph-react
```

Pre-1.0: the API may change. Docs, samples and a live demo: https://github.com/jaehwant/semantic-morph

```jsx
import { MorphStage } from 'semantic-morph-react';
import { defaultTypePairs } from 'semantic-morph';
import 'semantic-morph/transitions.css';

<MorphStage
  ref={stage}                 // stage.current.blockOf(element)
  spec={spec}                 // a new object morphs from the current screen
  source={pressedElement}     // the element the user pressed (matching bonus)
  catalog={catalog}
  typePairs={defaultTypePairs}
  onSay={(text, sourceEl) => { /* call the AI → setSpec */ }}
  onRender={(spec, { pairs, continuity }) => {}}
/>
```

Other props: `intent` (overrides `spec.transition`), `weights`, and `as` (element type of the stage, default `main`). Remaining props are passed to the stage element.

## Catalog components

```jsx
const catalog = {
  Card: {
    component: ({ props, say, morph }) => (
      <button {...morph} onClick={(e) => say(props.say, e.currentTarget)}>{props.title}</button>
    ),
    text: (props) => props.title, // representative text for matching. Without it the block is treated as a container
  },
};
```

- **Spread `morph` onto the root element.** It carries the ref and the `view-transition-name`. Without it the element is not linked.
- **Block props arrive as a single `props` object.** AI-written prop names are safe even if they collide with names like `say` or `children`.

## How it works

When `spec` changes, `planTransition` (a pure function) pairs the elements of the previous and new screens. For inferred pairs it first sets a fresh name on the previous DOM nodes, then renders the new screen with `flushSync` inside `document.startViewTransition`.

## Known limitations

- If `spec` changes again before a transition finishes, the second transition may fail to link inferred pairs. The screen still updates correctly.
- Server rendering renders the first screen as is. Transitions happen only in the browser.
- In Next.js it must be used inside a `'use client'` component. There is no Next.js example yet.
