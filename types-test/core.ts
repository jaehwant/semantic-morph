// Compiled by `npm run typecheck`, never run: checks that the hand-written types accept the documented usage.
import {
  describeBlocks, matchElements, skeletonSpec, createRuntime, roleName, isBlock, textSim, typeSim,
  defaultCatalog, defaultTypePairs, defaultSkeleton, WEIGHTS, SKELETON,
  type Block, type ScreenSpec, type Catalog, type Pair,
} from 'semantic-morph';
import { matchElements as matchOnly, describeBlocks as describeOnly, nameNode, nameStage, PAIR_CLASS } from 'semantic-morph/match';

const spec: ScreenSpec = {
  id: 'qna',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: 'nav-qna', props: { title: 'Q&A' } },
    { type: 'Grid', children: [{ type: 'Card', props: { title: 'Shipping' } }] },
  ],
};
const prev = describeBlocks(spec.blocks, defaultCatalog);
const next = describeBlocks(spec.blocks, defaultCatalog);
const { pairs, continuity } = matchElements(prev, next, { anchor: prev[0], typePairs: defaultTypePairs, weights: { ...WEIGHTS, minText: 0.5 } });
const first: Pair | undefined = pairs[0];
const how: 'explicit' | 'inferred' | undefined = first?.how;
const n: number = continuity + textSim('a', 'b') + typeSim('Card', SKELETON, defaultTypePairs);
const name: string = roleName('공지') + roleName(3);
const maybe: unknown = JSON.parse('{}');
if (isBlock(maybe)) { const b: Block = maybe; void b; }
const waiting: ScreenSpec = skeletonSpec('hello', spec.blocks[0], { ...defaultSkeleton, slots: 2 });

const catalog: Catalog = {
  ...defaultCatalog,
  Note: {
    render: ({ props, children }, ctx) => {
      const el = document.createElement('div');
      el.textContent = String(props.text);
      el.addEventListener('click', () => ctx.say('more', el));
      ctx.after(() => el.focus());
      for (const child of children) { const node = ctx.render(child); if (node) el.append(node); }
      return el;
    },
    text: (props) => props.text,
    slot: false,
  },
};
const rt = createRuntime(document.body, {
  catalog,
  typePairs: { 'Card>Note': 0.7 },
  labels: { send: 'Send' },
  keepFocus: false,
  similarity: (a, b) => (a === b ? 1 : 0),
  onSay: async (text, source) => { await rt.show(waiting, { source, intent: 'expand' }); void text; },
  onRender: (shown, report) => { void shown.id; void report.pairs[0]?.score; void report.continuity; },
});
const done: Promise<void> = rt.show(spec);
const block: Block | undefined = rt.blockOf(document.body);

matchOnly(describeOnly(spec.blocks, catalog), next);
nameNode(document.body, 'x'); nameStage(document.body)(); const cls: 'sm' = PAIR_CLASS;
void [how, n, name, done, block, cls];

// @ts-expect-error a block needs a type
const bad: Block = { props: {} };
// @ts-expect-error unknown weight
matchElements(prev, next, { weights: { nope: 1 } });
void bad;

// semantic-morph/prompt
import { screenPrompt, screenSchema, userMessage, ROLE_GUIDE, type Components } from 'semantic-morph/prompt';
const mine: Components = { Task: { props: { title: 'string', done: 'boolean?' }, description: 'one task' } };
const sys: string = screenPrompt({ components: mine }) + ROLE_GUIDE;
const schema: Record<string, unknown> = screenSchema({ components: mine, transitions: ['drill', 'back'] });
const turn: string = userMessage({ text: 'hi', current: null, brief: 'a todo app' });
void [sys, schema, turn];
