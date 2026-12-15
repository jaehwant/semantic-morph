# Samples

```bash
npm run dev
```

Open http://localhost:5173. Every sample runs offline, in English, or in Korean with `?lang=ko` (the Korean page at `/ko/` links to them that way): the "AI" is a mock that answers after a delay.
The morph is visible in browsers that support the View Transitions API (current Chrome, Edge and Safari).

Two things work in every sample:

- **`?slow=1`** at the end of the address slows the morph so it can be watched.
- **Sample controls** at the bottom: change the AI response delay, or tick **Strip roles** to remove every
  role from the AI's output and link the screens by inference only. The box below lists what was linked
  in the last transition and why.

## Start here: the work home, full screen (`home`)

The screen is composed from what the visitor says and the state they are in. Type a sentence in the top bar, or press one under "Try saying":

| Say | What is composed |
|---|---|
| What should I do first today? | The few menus that have something due today, as cards, picked for this visitor and this day |
| I need to prepare for the afternoon meeting | A checklist, with the weekly report and the team status brought in as cards |
| I want Christmas off | A filled-in request, with the meeting it overlaps, who else is out, and the approval route |
| I have to travel to Busan next week | No menu covers travel: a request gathered from Meetings, Expenses and Approvals (and Time off, once you have asked for it) |
| I need to file this month's expenses | The allowance used, what is left to submit, and the meeting record that replaces a missing receipt |

While the answer arrives, the blocks that have come in are drawn on top, a placeholder stands for the rest, and what is left of the previous
screen stays dimmed underneath: a tile waits where it is and morphs into its card when that card arrives. The code is `examples/shared/stream.js`.

The buttons on the left change the state: who is connecting, what they left unfinished, and when. The home is recomposed, the same sentence
leads to a different screen, and other sentences are offered. What you submit changes later screens too.

The composer and the arrival speed are a rule-based stand-in for a model. `workspace` is the same home in the lab layout, where a real model can compose it.

![A typed sentence is answered with a screen drawn block by block](../docs/images/home.gif)

## Screens written by a model (`replay`)

Every other sample answers from rules. This one replays what a real model wrote: six conversations of eight turns each,
recorded for the evaluation (`eval/data`). Press ▶, or the outlined element, to play the next recorded turn.
The screen moves to a skeleton at once, then each block is drawn as it would arrive in a streamed answer, and the elements
that were on the previous screen carry over. Switch the recording to see the same conversations from a model that was never told about `role`.
The content is recorded; the arrival speed is an assumption (about 70 tokens a second), not a measurement.

![A recorded support conversation: each answer arrives as a skeleton, then block by block](../docs/images/replay.gif)

## Full-screen samples (`project`, `analytics`)

These two fill the window like a real product: a sidebar, a top bar with an ask box, and a main area the AI composes.
The switches at the top right turn the morph off (the whole screen is replaced, as a generative UI does without matching),
slow it down, or strip every role so the screens are linked by inference only. The line at the bottom right counts what was carried over.

**Project workspace.** Twenty-four tasks, drawn as cards on a board, bars on a timeline, rows in a table, or cards grouped by person.
Changing the view moves every task to its new place and shape. "Due this week" and "What is at risk?" keep the surviving tasks in motion,
and a pressed task becomes the heading of its own page.

**Analytics workspace.** Ask "Why did revenue drop?": the revenue tile becomes the heading, the other five metrics shrink into a strip,
and one row from each of three panels (a channel, a product, a region) comes out as a finding. Pressing the finding opens it.

![The analytics overview turns into an investigation and then into one channel's page](../docs/images/analytics.gif)

## 1. Work home that adapts to the visitor (`workspace`)

The screen is not a fixed layout. It is composed from who is connecting, what they left unfinished,
the time, and what they just said. Naming a job turns the home into a screen for that job: the menus it
needs come along as cards, and what you do there changes the home afterwards.

| "I need to prepare for the afternoon meeting" | "I want Christmas off" |
|---|---|
| ![Meeting preparation screen](../docs/images/workspace-meeting.jpg) | ![Time-off request screen](../docs/images/workspace-leave.jpg) |

The home itself, for two visitors:

| Team member, weekday morning | Team lead, unfinished time-off request, month end |
|---|---|
| ![Work home for a team member](../docs/images/workspace-member.jpg) | ![Work home for a team lead](../docs/images/workspace-lead.jpg) |

What to try:

1. Change **Who is connecting** to *Team lead*. Approvals and Team status move up; nothing is redrawn from scratch.
2. Set **Left unfinished last time** to *Time-off request*. The Time off tile grows into the panel on top.
3. Set **When** to *Month end*. Expenses moves next to the top.
4. Type `I need to prepare for the afternoon meeting`. Meetings opens on top with a checklist, and the
   Weekly report and Team status tiles become cards inside it. Press **Send the agenda to attendees**.
5. Type `I want Christmas off`. The request is filled in, with the overlapping meeting, who else is out and
   the approval route beside it. Press **Submit this request**: back on the home, Time off and Approvals
   show the request.
6. As *Team lead*, press the **Approvals** tile and approve a document. It leaves, the others stay in
   place, and the count drops.
7. Tick **Strip roles** and repeat. The same links are found from the labels alone.

By default the composer in `workspace/agent.js` is a rule-based stand-in for a model, so the sample runs
offline. To let a real model compose the screens:

```bash
npm run dev:llm
```

then open `http://127.0.0.1:5174/examples/workspace/?agent=llm`. The server reads `ANTHROPIC_API_KEY`
from its environment; the key never reaches the browser. The app still owns the data and carries out the
actions. The model is sent the facts (visitor, menus, documents, what just happened) and answers with a
screen built from the catalog, which is checked in `workspace/model.js` before it is drawn. Every screen
after the first is one API call. If a call fails, the rules answer and the screen says so. The buttons do not call anything: the
sample only keeps what was done in memory for the visit.

## 2. Assistant panel in an admin page (`review-panel`)

A panel inside an existing page. Only the panel is drawn by the runtime; the rest of the page is untouched.

![Assistant panel](../docs/images/review-panel.jpg)

What to try: **Review submitted rows** → press a finding (it becomes the heading) → **Other findings**
(the heading goes back to its place in the list).

## 3. Analytics assistant (`dashboard`)

![Analytics assistant](../docs/images/dashboard.jpg)

What to try: **Last 30 days** (the tiles keep their place while their numbers change) → press a tile
(it becomes the heading) → **… by region** (the chart area stays put while its content changes).

## 4. Shopping assistant (`shop`)

One product is a card, a detail heading and a cart line. What to try: **Under $100** → press a card →
**Compare …** → **Add … to cart**.

## 5. Customer support (`vanilla`) and React (`react`)

A demo with the default catalog, prefetching and a panel that shows every matching score,
and the same matching with React components.

## 6. Next.js (`next`)

A Next.js app of its own, not served by `npm run dev`: `cd examples/next && npm install && npm run dev`.
The server writes the screens, the first one is in the server's HTML, and the morph runs in a client component.
See [next/README.md](next/README.md).

## How a sample is put together

| File | What it holds |
|---|---|
| `catalog.js` | The components the AI may use, `typePairs` (which different types may be the same thing), the skeleton screen |
| `agent.js` | What the AI answers. A mock here; `examples/llm` shows a real model |
| `main.js` | One call to `boot()` from `shared/harness.js` |
| `index.html` | The page around the stage, and the sample's own styles |

`shared/` holds what the samples have in common: the harness, the common components (`parts.js`),
the mock agent and the base stylesheet.
