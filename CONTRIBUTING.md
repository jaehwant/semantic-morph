# Contributing

Thanks for looking. This is a small library with one job: decide which elements of two AI-generated
screens are the same thing, and morph them. Changes that keep it small are the easiest to accept.

## Setup

```bash
npm install   # only needed for the React adapter tests and the LLM example
npm test      # Node's built-in test runner, no build step
npm run dev   # serves the repository at http://localhost:5173
```

Node 20 or later. The core has no dependencies and no build step: the files in `packages/core/src`
are what ships.

## Where things are

| Path | What |
|---|---|
| `packages/core` | `matchElements` (pure), the DOM runtime, the default catalog |
| `packages/react` | React adapter |
| `examples/` | Samples. `examples/shared` holds what they have in common |
| `eval/` | Evaluation on real LLM output: collect, label, score, compare rule candidates |
| `docs/` | Guide for AI agents, technical report (in Korean), images |

## Ground rules

- **Precision first.** A wrong morph is worse than no morph. A change that links more elements has to
  show that it does not link wrong ones: run `npm run eval:tune` before and after and put both in the PR.
- **Every matching rule has a test** in `packages/core/test/match.test.js`, and the samples have
  regression tests (`examples/test`, `examples/vanilla/test`) that run with roles and with roles stripped.
- **AI output is untrusted.** Catalog components put text in as text nodes, never as markup, and the AI
  never supplies a URL, a class name or a style value directly.
- **No new dependencies in the core.**

## Adding a sample

A sample is three files next to an `index.html` (the full-screen samples add their own page layout and styles):

- `catalog.js`: the components the AI may use, `typePairs` (which different types may be the same thing)
  and the skeleton screen.
- `agent.js`: what the AI answers. Use `mockAgent` from `examples/shared/mock.js` so the sample runs offline.
- `main.js`: one call to `boot()` from `examples/shared/harness.js`.

Add the links the sample is meant to show to `examples/test/samples.test.js`, and a line to
`examples/index.html`, `ko/index.html` and both READMEs.

## Good first contributions

- A catalog component or a sample in a new domain
- A text-similarity function (the built-in one is character bigrams; embeddings are welcome as an option)
- Screen pairs and labels for the evaluation set
- Browser tests

## Reporting a bad link

The most useful bug report is the two screen descriptions (JSON) and the element that was pressed.
With those the case can be added to the tests directly.
