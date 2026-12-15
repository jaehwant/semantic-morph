# semantic-morph

[![npm](https://img.shields.io/npm/v/semantic-morph.svg)](https://www.npmjs.com/package/semantic-morph)
[![test](https://github.com/jaehwant/semantic-morph/actions/workflows/test.yml/badge.svg)](https://github.com/jaehwant/semantic-morph/actions/workflows/test.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

**[Live demo](https://jaehwant.github.io/semantic-morph/)** · [한국어](https://jaehwant.github.io/semantic-morph/ko/) · [한국어 README](README.ko.md)

**When an AI recomposes the screen, the things that are still the same should move, not vanish.**
semantic-morph is a small matching layer that finds which elements of two AI-generated screens are the same thing, and morphs them with the browser's View Transitions API.

![A work home: a typed sentence is answered with a screen drawn block by block, and the menus of the previous screen move into it](docs/images/home.gif)

<sub>The [work home sample](https://jaehwant.github.io/semantic-morph/examples/home/), recorded in Chrome at normal speed. Each sentence gets a screen composed for it and for the visitor's state; the screen is drawn while the answer arrives, and a menu stays where it is until the block that replaces it comes in. The composer is a rule-based stand-in for a model, and so is the arrival speed.</sub>

![A work home screen recomposes itself for a different visitor; the same menus move to their new places](docs/images/hero.svg)

<sub>An illustration of what the runtime does. The screenshots below are from the running samples.</sub>

## Why

In a conventional app, people design every transition: this card becomes that heading. When a model composes the screen from who is connecting and what they want, the number of screens is unbounded and nobody is left to design the transitions. So generative UIs replace the whole screen each time, and the user has to read it again from the top.

| Without matching | With semantic-morph |
|---|---|
| The whole screen is replaced | Elements that mean the same thing move and resize to their new place |
| The pressed card disappears | The pressed card becomes the heading of what it opened |
| The screen freezes while the model answers | The screen moves at once to a skeleton built from what is already known |
| Needs stable ids from the model, which are sometimes wrong | Uses ids when present, infers from type, text, order and the pressed element when not |

## See it

Screens a real model wrote, replayed as recorded: each answer is drawn block by block as it would stream in, and what was on the previous screen carries over. [Try it live](https://jaehwant.github.io/semantic-morph/examples/replay/).

![A recorded support conversation written by a model: each answer arrives as a skeleton, then block by block](docs/images/replay.gif)

<sub>The content is the model's recorded output. The arrival speed is assumed (three times about 70 tokens a second in this recording), not measured.</sub>


The work home at the top of this page turns into a screen for the job you name. Say what you need to do and the menus that job needs come along as cards: the weekly report becomes meeting material, the meeting calendar becomes a conflict check on a time-off request. A sentence that fits no single menu ("I have to travel to Busan next week") gets a screen gathered from several. What you do there shows on the home afterwards and changes the screens that follow. [Try it live](https://jaehwant.github.io/semantic-morph/examples/home/).

| "I need to prepare for the afternoon meeting" | "I want Christmas off" |
|---|---|
| ![Meeting preparation screen](docs/images/workspace-meeting.jpg) | ![Time-off request screen](docs/images/workspace-leave.jpg) |

The home itself is not a fixed layout either: its order and sizes follow the visitor's role, what they left unfinished, and the time.

| Team member, weekday morning | Team lead, unfinished time-off request, month end |
|---|---|
| ![Work home for a team member](docs/images/workspace-member.jpg) | ![Work home for a team lead](docs/images/workspace-lead.jpg) |

The same matching carries a whole workspace from one view to another: twenty-four tasks move together between a board, a timeline, a table and a by-person view.

![A project workspace: twenty-four tasks move together from a board to a timeline, a table and a by-person view](docs/images/project.gif)

<sub>The [project workspace sample](https://jaehwant.github.io/semantic-morph/examples/project/), with the morph slowed to 1.2 s.</sub>

| Assistant panel inside an existing page | Analytics assistant |
|---|---|
| ![Assistant panel](docs/images/review-panel.jpg) | ![Analytics assistant](docs/images/dashboard.jpg) |

Try them in the [live demo](https://jaehwant.github.io/semantic-morph/), or run them locally with `npm run dev`, and see [examples/README.md](examples/README.md) for what to click.

> **Status: pre-1.0.** On npm as [`semantic-morph`](https://www.npmjs.com/package/semantic-morph) and [`semantic-morph-react`](https://www.npmjs.com/package/semantic-morph-react). The API may change before 1.0.

```bash
npm install semantic-morph            # core
npm install semantic-morph-react      # optional React adapter
```

## What it does

- **Pairs elements across two consecutive screens.** `matchElements` takes the elements of the previous screen and the new one and returns which belong together.
- **Works with or without roles.** If the model puts the same `role` on both screens, those elements are linked. Everything else is inferred from component type, text, order, and the element the user just pressed.
- **Morphs the pairs.** A small DOM runtime and a React adapter give each pair a shared `view-transition-name`, so the browser animates position and size. Unpaired content follows a transition intent (`drill`, `back`, `expand`, `swap`) defined in CSS.
- **Keeps keyboard focus.** A screen change replaces the DOM. Focus that was inside the stage follows its element to the one it was paired with, or moves to the stage, instead of falling back to the top of the page.
- **Covers the wait.** `skeletonSpec` builds a placeholder screen from what is already known, so the screen can start moving before the model responds.
- **Stays small.** The core is pure ESM with no dependencies and no build step. The matching functions need no DOM.

## Quick start

```bash
npm run dev
```

Then open http://localhost:5173. The script serves the repository as a static folder with `python3 -m http.server`, and the root page redirects to the list of samples in `examples/`. The morph is visible in browsers that support the View Transitions API. In other browsers the screen changes without animation.

```bash
npm test
```

The tests use Node's built-in test runner (`node --test`).

## Usage

Install from npm with `npm install semantic-morph` (and `semantic-morph-react` for React). Inside this repository the same names resolve to the workspaces `packages/core` and `packages/react`.

### Core: matching only

```js
import { describeBlocks, matchElements, defaultCatalog, defaultTypePairs } from 'semantic-morph';

const prev = describeBlocks(prevSpec.blocks, defaultCatalog); // screen description → matchable elements
const next = describeBlocks(nextSpec.blocks, defaultCatalog);
const { pairs, continuity } = matchElements(prev, next, { anchor: prev[2], typePairs: defaultTypePairs });
// pairs: [{ prev, next, how: 'explicit' | 'inferred', score }]
```

`anchor` is the previous-screen element the user pressed. `weights` and `typePairs` are optional. So is `similarity`, a function `(a, b) => 0..1` that replaces the built-in character-based text similarity, for example with one that compares meaning. It is called synchronously for every candidate pair, so have it look up values you computed beforehand.

### Core: DOM runtime

```js
import { createRuntime } from 'semantic-morph';
import 'semantic-morph/transitions.css'; // or load it with a <link> tag

const rt = createRuntime(document.getElementById('stage'), {
  onSay: async (text, sourceEl) => {
    // your server asks the model (next section) and returns a screen description
    current = await fetch('/screen', { method: 'POST', body: JSON.stringify({ text, current }) }).then((r) => r.json());
    await rt.show(current, { source: sourceEl });
  },
  onRender: (spec, { pairs, continuity }) => {},
  // optional: catalog, typePairs, weights, labels
});

let current = null;
rt.blockOf(element); // rendered element → the block it came from
```

`createRuntime` uses `defaultCatalog` and `defaultTypePairs` unless you pass your own. `show(spec, { intent, source })` renders the screen and morphs the matched elements. `intent` overrides `spec.transition`. If keyboard focus is inside the stage when the screen changes, it moves to the element the focused one became, or to the stage (`keepFocus: false` turns this off).

### Telling the model the format

```js
import { screenPrompt, screenSchema, userMessage } from 'semantic-morph/prompt';

const system = screenPrompt();  // what a screen is, the components, and how to use `role`
const schema = screenSchema();  // JSON schema of one screen, for the model's structured-output option
const user = userMessage({ text, current, brief: 'An order-tracking app' });
```

These are plain strings and objects, so they work with any model that can return JSON. Pass `{ components }` to both when you use your own catalog. The paragraph that teaches `role` is also exported on its own as `ROLE_GUIDE`. [`examples/llm/generate.js`](examples/llm/generate.js) is a complete call to a real model.

A single HTML file that runs with no build step and no model: [`examples/quickstart/index.html`](examples/quickstart/index.html). AI coding agents: start from [docs/agent-guide.md](docs/agent-guide.md) ([llms.txt](llms.txt)).

### React

```jsx
import { MorphStage } from 'semantic-morph-react';
import { defaultTypePairs } from 'semantic-morph';
import 'semantic-morph/transitions.css';

const catalog = {
  Card: {
    component: ({ props, say, morph }) => (
      <button {...morph} onClick={(e) => say(props.say, e.currentTarget)}>{props.title}</button>
    ),
    text: (props) => props.title, // representative text for matching
  },
};

<MorphStage
  spec={spec}                 // a new object morphs from the current screen
  source={pressedElement}     // the element the user pressed
  catalog={catalog}
  typePairs={defaultTypePairs}
  onSay={(text, sourceEl) => { /* call your model, then setSpec */ }}
/>
```

Each catalog component must spread `morph` onto its root element. See `packages/core/README.md` and `packages/react/README.md` for the full API.

## How matching works

`describeBlocks` flattens a screen description into matchable elements. A block is matchable when its catalog entry has `text()`. A container without `text()` (such as `Grid`) contributes its children instead. Each element has a type, a representative text, a relative order from 0 to 1, and an optional role.

`matchElements` then pairs elements in two steps.

1. **Explicit role.** An element on the new screen with a `role` is linked to the first unused element on the previous screen with the same `role`.
2. **Inferred score.** Every remaining pair of previous and new elements gets a score. Pairs scoring at least `threshold` (0.5) are kept and assigned one-to-one, highest score first.

| Term | Default weight | Meaning |
|---|---|---|
| Type compatibility | `type: 0.45` | 1 for the same type. 0.8 if either side is a `Skeleton` placeholder. Otherwise the value from the `typePairs` table, such as `{ 'Card>Hero': 0.7 }` (direction does not matter). Pairs with a value of 0 are never linked. |
| Text similarity | `text: 0.35` | Character-bigram Dice coefficient or a containment score, whichever is higher, on normalized text. |
| Order | `order: 0.2` | 1 minus the difference in relative position on the screen. |
| Pressed element | `anchor: +0.3` | Added when the previous element is the one the user just pressed. |
| Only one of its type | `unique: +0.05` | Added when both elements have the same type and that type appears exactly once on each screen. |

Three rules sit on top of the score.

- **`minText` (0.6).** An inferred pair is dropped when its text similarity is below this value, so elements are not linked only because their type and position agree. Set it to 0 to turn it off. The exemptions are the pressed element, `Skeleton` placeholders, and slot pairs.
- **`slot`.** A catalog entry can set `slot: true` for a type that is the same place even when its content changes, such as an input or a row of suggestion chips. Two elements of the same slot type are exempt from `minText`.
- **`anchorPromote` (on).** For the pressed element, a compatible different type counts as type compatibility 1. A pressed card usually becomes the header of the next screen, not another card.

The defaults are exported as `WEIGHTS` and can be replaced through the `weights` option. `matchElements` itself has no default `typePairs`. The table for the default catalog is `defaultTypePairs`.

The result also carries `continuity`, the number of pairs divided by the smaller element count. It is a reference figure and not a quality score, because wrong pairs raise it too.

## Screen description format

The model returns JSON, not HTML.

```json
{
  "id": "qna",
  "transition": "drill",
  "blocks": [
    { "type": "Hero",  "role": "nav-qna",      "props": { "title": "Q&A" } },
    { "type": "Input", "role": "primaryInput", "props": { "placeholder": "Ask a question" } },
    { "type": "Grid",  "children": [
      { "type": "Card", "role": "faq-0", "props": { "title": "When will my order arrive?" } }
    ] }
  ]
}
```

| Field | Meaning |
|---|---|
| `id` | Name of the screen. |
| `transition` | Transition intent: `drill`, `back`, `expand`, or `swap` (the default). The model picks the intent only. The animation comes from `packages/core/src/transitions.css`. |
| `blocks[].type` | A type from the component catalog. A block whose type is not in the catalog is not rendered. |
| `blocks[].role` | Optional semantic id. The same role on two screens means the same thing. If a role repeats on one screen, only the first is linked. |
| `blocks[].props` | Props for the component. |
| `blocks[].children` | Child blocks of a container. |

The default catalog (`defaultCatalog`) has `Hero`, `Input`, `Card`, `Grid`, `Chips`, `Bubble`, `Answer`, `List`, and `Skeleton`. You can pass your own catalog.

## Evaluation

The matcher was scored on 96 screen pairs generated by a real LLM: 48 pairs with a prompt that explains roles, and 48 pairs with a prompt that does not mention roles at all.

| Condition | Screen pairs | Precision | Recall |
|---|---|---|---|
| Roles from the model | 48 (role prompt) | 86.9% | 95.5% |
| Inference only, roles stripped | 48 (role prompt) | 92.8% | 87.9% |
| Inference only | 48 (no-role prompt) | 80.5% | 81.3% |

About 13% of the role links the model assigned were wrong.

**Caveat: treat these numbers as preliminary.** The ground-truth labels were made by AI labelers and have not yet been verified by humans. Rule selection and scoring used the same data. Latency has not yet been measured with a real model.

The tools are in `eval/`: `npm run eval:generate` collects screen pairs (it calls a paid LLM API), `eval/label.html` is the labeling page, `npm run eval` scores, and `npm run eval:tune` compares rule candidates. Both look for human labels in `eval/data/labels.json`, which does not exist yet; to reproduce the table above, pass the AI labels that are in the repository:

```bash
node eval/run.js --labels eval/data/labels.ai.json                              # rows 1 and 2
node eval/run.js --variant noroles --labels eval/data/labels.ai.noroles.json    # row 3
```

 `docs/tech-report.md` (in Korean) has the method and the full results.

## Examples

`npm run dev`, then open http://localhost:5173 for the list. Answers are canned, so the samples run offline. Add `?slow=1` to a sample's address to watch the morph slowly, and `?lang=ko` for Korean. [examples/README.md](examples/README.md) walks through each one.

| Sample | What it shows |
|---|---|
| [`examples/home`](examples/home) | **Start here.** A full-screen work home. Type a sentence, or pick one of the suggested ones, and the screen for it is drawn block by block while the answer arrives; the menus of the previous screen stay until the block that replaces them comes in. The state on the left (who is connecting, what they left unfinished, when) changes the home, the screens and the sentences offered. Rule-based stand-in for a model. |
| [`examples/replay`](examples/replay) | Six conversations written by a real model (the evaluation recordings), replayed screen by screen. Each answer is drawn as it would stream in: a skeleton first, then one block after another, with the elements of the previous screen carried over. Recordings with and without the role guide can be compared. The arrival speed is assumed, not measured. |
| [`examples/project`](examples/project) | A full-screen project workspace. Twenty-four tasks move together between a board, a timeline, a table and a by-person view; filters keep the surviving tasks in motion; a pressed task becomes the heading of its page. A switch turns the morph off for comparison. |
| [`examples/analytics`](examples/analytics) | A full-screen analytics workspace. "Why did revenue drop?" turns the overview into an investigation: the metric becomes the heading, the other metrics a strip of chips, and rows from three panels come out as findings. |
| [`examples/workspace`](examples/workspace) | A work home that is composed again for each visitor: role, unfinished work, time and what they just said decide the order and size of the same menus. Naming a job (prepare a meeting, request time off, decide approvals) builds a screen for it from those menus, with actions that change the home afterwards. |
| [`examples/review-panel`](examples/review-panel) | An assistant panel inside an existing admin page. Only the panel morphs. A pressed finding becomes the heading of its detail. The AI picks link names from a whitelist instead of writing URLs. |
| [`examples/shop`](examples/shop) | A shopping assistant. One product is a card, a detail heading and a cart line, and morphs between the three. Cards that survive a filter move to their new place. |
| [`examples/dashboard`](examples/dashboard) | An analytics assistant. Metric tiles keep their identity when the date range changes their values, and open into a chart whose area stays put. |
| [`examples/quickstart`](examples/quickstart) | One HTML file to copy: three orders, one opens into its detail and back. No build step, no model. |
| [`examples/vanilla`](examples/vanilla) | Customer support with the default catalog. Optimistic transition, prefetch, and a panel that shows every matching score. |
| [`examples/react`](examples/react) | The same matching with React components (the customer-support demo). |
| [`examples/next`](examples/next) | A Next.js app (App Router). The server writes each screen, the first one is server-rendered, and `<MorphStage>` morphs in a client component next to React's `<ViewTransition>` for route changes. Installs the packages from npm; run it with `npm install && npm run dev` in its folder. |
| [`examples/llm`](examples/llm) | A small server that asks a real LLM for the screen description (`npm run dev:llm`, needs an API key in your environment). |

Most samples are three files: `catalog.js` (the components the AI may use), `agent.js` (what the AI answers) and `main.js` (one call to `boot()` from [`examples/shared`](examples/shared)). The full-screen samples (`home`, `project`, `analytics`, `replay`) have their own page and styles. See [CONTRIBUTING.md](CONTRIBUTING.md) to add one.

## Repository layout

| Path | Contents |
|---|---|
| `packages/core/src/match.js` | Pure logic: matching, text similarity, flattening a screen description |
| `packages/core/src/skeleton.js` | Pure logic: skeleton screen for optimistic transitions |
| `packages/core/src/catalog.js` | Default component catalog (plain DOM), `defaultTypePairs`, `defaultSkeleton`, `defaultLabels` |
| `packages/core/src/runtime.js` | Browser runtime: renders with the catalog and morphs with the View Transitions API |
| `packages/core/src/transitions.css` | Animations for each transition intent |
| `packages/core/src/prompt.js` | Pure logic: system prompt, reply JSON schema and user message for the model |
| `packages/core/src/index.js`, `index.d.ts` | Public exports and TypeScript types |
| `packages/react/src/index.js` | React adapter: `<MorphStage>`, `planTransition` |
| `examples/` | Runnable examples |
| `eval/` | Evaluation tools and data |
| `docs/` | Guide for AI agents, technical report (in Korean), images |
| `llms.txt`, `AGENTS.md` | Entry points for AI tools that read or use this repository |

## Limitations

- **The evaluation is preliminary.** See the caveat above. It covers one model, six scenarios, and 96 screen pairs. Results for other models, other catalogs, and larger screens are unknown.
- **The built-in text similarity is character-based.** It misses text that means the same thing in different words. The `similarity` option takes a function of your own in its place; a ready-made one that compares meaning is not included.
- **No latency measurement with a real model**, and no user study of how the transitions feel.
- **Browser tests do not cover everything.** `npm run test:browser` runs the runtime and seven of the samples in Chromium, Firefox and WebKit (pair morphs, overlapping calls, render errors, reduced motion, no View Transitions API). Where keyboard focus lands after a change is tested, but what a screen reader announces during a change is not, and how a morph looks is checked by eye only.
- **The work home's real-model mode (`?agent=llm`) has not been run against a real model.** Only the checks on the model's reply and the fallback when the call fails are tested.
- **React adapter:** it starts view transitions itself. The Next.js example runs it next to React's own `<ViewTransition>` (route changes animated by React, screen changes by semantic-morph), but one update that changes both at the same moment has not been tried, and the example is checked in Chromium only.
- **TypeScript types** are written by hand, not generated from the source. `npm run typecheck` compiles them against the documented usage, and a test fails when an export, an option or a prop exists in the source but not in the types (or the other way round). Types of arguments and return values can still drift.
- Without View Transitions API support, or with reduced motion turned on, screens change without animation.

## Contributing

Contributions are welcome, and small ones are the easiest to accept: a pair of screens that was linked wrongly, a catalog component, a sample in a new domain, a browser test. Most items under Limitations are open work, and the ones that need no paid API are good places to start:

- Human labels for the evaluation set (`eval/label.html` is the labeling page)
- Screen pairs from other models and other catalogs
- A ready-made text-similarity function that compares meaning (the `similarity` option takes one)
- An update that changes a route and the stage's screen together, with React's `<ViewTransition>`
- Screen-reader behavior during a screen change

[CONTRIBUTING.md](CONTRIBUTING.md) has the setup, the ground rules and how to add a sample. Questions and ideas: [open an issue](https://github.com/jaehwant/semantic-morph/issues).

## License

Apache-2.0 (see [LICENSE](LICENSE))

---

한국어: [README.ko.md](README.ko.md)
