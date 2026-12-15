# Changelog

## 0.1.2

- `similarity` option: a function `(a, b) => 0..1` that replaces the built-in character-based text similarity, for `matchElements`, `createRuntime` and `<MorphStage>`. Values outside 0..1 are clamped
- A test fails when an export, an option or a prop is in the source but not in the hand-written types, or the other way round

Repository:

- Next.js example (`examples/next`, App Router): server-written screens, a server-rendered first screen, `<MorphStage>` in a client component next to React's `<ViewTransition>` for route changes, with a browser check in CI

## 0.1.1

- Keyboard focus is kept in the stage: when the focused element is replaced by a screen change, focus moves to the element it was paired with, or to the stage, instead of falling back to `<body>`. Focus outside the stage is not touched. Core runtime and React adapter; `keepFocus: false` turns it off

Repository and samples:

- The customer-support and React samples are in English by default and in Korean with `?lang=ko`, like the others; what is typed is understood in both
- `SECURITY.md`: how to report a vulnerability privately
- README: a Contributing section, the exact commands that reproduce the evaluation table, corrected counts and wording left from before the npm release
- Samples: on narrow screens the option bar wraps instead of overflowing and its checkboxes keep their labels; page titles follow the language; pages have an icon
- Landing pages and the root page carry a description and a preview image for shared links

## 0.1.0

First version on npm (`semantic-morph`, `semantic-morph-react`). Pre-1.0: the API may change.

- Prompt helpers (`semantic-morph/prompt`): `screenPrompt`, `screenSchema`, `userMessage`, `ROLE_GUIDE`, for the default catalog or your own components
- For AI tools: `llms.txt`, `docs/agent-guide.md`, `AGENTS.md`, and a one-file quick start (`examples/quickstart`)
- Roles in any script (Korean, Japanese, …) keep distinct transition names; roles are compared by that name
- Malformed model output (non-array block lists, non-object blocks, non-string text or roles) is skipped instead of throwing
- `show()` calls run in order; a newer call cuts the running morph short; an error thrown while rendering reaches the caller and leaves the screen as it was
- Paired elements keep their own size during a morph (text is no longer stretched when a narrow element becomes a wide one)
- Transition styles apply only to semantic-morph's own elements (`view-transition-class`), and the stage animates instead of the whole page
- React adapter: transitions run one at a time and only the newest `spec` is shown next
- Types for `semantic-morph/match`
- Type check (`npm run typecheck`) and browser tests in Chromium, Firefox and WebKit (`npm run test:browser`), both in CI
- Core: `matchElements`, `describeBlocks`, `skeletonSpec`, `createRuntime`, default catalog, transition CSS
- Matching defaults chosen on the evaluation set: `minText: 0.6`, `anchorPromote: true`, `slot` catalog entries
- React adapter
- Work home as a full-screen sample (`examples/home`), now the main demo: typed sentences each get their own screen, drawn block by block while the answer arrives, with the previous screen's elements kept until they are replaced
- The samples index is now a landing page: the work home recording on top, then the replay, project and analytics samples with their recordings
- Samples are in English unless `?lang=ko` is given (the browser's language is no longer used); the Korean landing page is a page of its own at `/ko/`
- Replay sample: conversations written by a real model, drawn block by block as a streamed answer would arrive
- Full-screen samples: project workspace (board, timeline, table, by person) and analytics workspace (overview, investigation, drill-down), with a switch that turns the morph off
- Samples: adaptive work home, assistant panel, shopping assistant, analytics assistant, customer support, React
- Evaluation tools: collect screen pairs from a real LLM, label, score, compare rule candidates
