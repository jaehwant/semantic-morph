# semantic-morph with Next.js (App Router)

A small Next.js app: the server writes each screen as JSON, and `<MorphStage>` morphs between them in the browser.
An order is a card on the list and the heading on its own screen, so it moves there instead of being replaced.
No model and no API key: a few rules write the screens.

```bash
cd examples/next
npm install
npm run dev        # http://localhost:3000
```

It installs `semantic-morph` and `semantic-morph-react` from npm, so the folder can be copied out of this repository as it is.

## What is where

| File | What it does |
|---|---|
| `app/page.js` | Server component. Writes the first screen on the server and passes it to the stage, so it is in the HTML the server sends |
| `app/stage.js` | Client component (`'use client'`). Holds the current screen, asks the server for the next one, renders `<MorphStage>` |
| `app/catalog.js` | The components a screen may use. Each spreads `morph` onto its root element |
| `app/api/screen/route.js` | Route handler: what the person said → the next screen. This is where a model call goes, with the API key kept on the server |
| `lib/screens.js` | The rules that stand in for a model |
| `app/layout.js` | Imports `semantic-morph/transitions.css`, and wraps the routes in React's `<ViewTransition>` |

## Things to know

- `<MorphStage>` must be inside a client component. The catalog too: its components carry event handlers.
- The first screen is server-rendered. Morphs happen only in the browser.
- Route changes here are animated by React's `<ViewTransition>` (in `app/layout.js`), and screen changes inside the stage by
  semantic-morph. The two do not start at the same moment in this example: a route change replaces the page, a screen change
  happens inside one route. An update that changes the route and the stage's `spec` together has not been tried.
- Keep the model call in the route handler. The prompt helpers (`semantic-morph/prompt`) have no dependencies and run there.

## Checked with

Next.js 16.5.1, React 19.3.1, in Chromium. `npm test` builds the app, starts it and presses through it
(it uses `@playwright/test` from the repository root, so run `npm install` there first): the first screen is in the server's HTML,
a pressed order morphs into its heading and focus follows it, and moving to another route and back leaves the stage working.
