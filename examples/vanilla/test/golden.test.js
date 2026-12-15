// Demo screen regression tests: using screens from the real agent.js, check the key transitions hold when weights change.
// Run: npm test from the repo root  (Node 18+ built-in test runner, nothing to install)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { matchElements as coreMatch, describeBlocks, skeletonSpec, defaultCatalog, defaultTypePairs, defaultSkeleton } from '../../../packages/core/src/index.js';

const matchElements = (prev, next, opts) => coreMatch(prev, next, { typePairs: defaultTypePairs, ...opts });
import { respond } from '../agent.js';

import { says } from '../agent.js';

const strip = (blocks) => blocks.map(({ role, ...b }) => (b.children ? { ...b, children: strip(b.children) } : b));
const elems = (spec, { noRoles = false } = {}) => describeBlocks(noRoles ? strip(spec.blocks) : spec.blocks, defaultCatalog);
const findEl = (list, type, text) => list.find((x) => x.type === type && x.text.includes(text));
const hasPair = (pairs, [pt, ptext], [nt, ntext]) =>
  pairs.some((p) => p.prev.type === pt && p.prev.text.includes(ptext) && p.next.type === nt && p.next.text.includes(ntext));
const show = (pairs) => pairs.map((p) => `${p.prev.type}"${p.prev.text.trim()}" → ${p.next.type}"${p.next.text.trim()}" (${p.how} ${p.score.toFixed(2)})`).join('\n');

// The demo is written in English and in Korean. Everything below holds in both.
// `word` is a piece of text that identifies the element in that language.
const LANGS = {
  en: { refund: 'refund', orders: 'Orders', home: 'Home' },
  ko: { refund: '환불', orders: '주문', home: '홈으로' },
};

for (const [lang, word] of Object.entries(LANGS)) {
  const say = says(lang);
  const refund = say.faq[1];
  const screen = (text) => respond(text, null, { delay: 0, lang });

  describe(`customer support demo in ${lang}`, () => {
    test('always 1:1 on the demo screens too', async () => {
      const [home, qna] = await Promise.all([screen(say.home), screen(say.qna)]);
      for (const noRoles of [false, true]) {
        const { pairs } = matchElements(elems(home, { noRoles }), elems(qna, { noRoles }));
        assert.equal(new Set(pairs.map((p) => p.prev)).size, pairs.length);
        assert.equal(new Set(pairs.map((p) => p.next)).size, pairs.length);
      }
    });

    test('what is said in the other language is still understood, and answered in this one', async () => {
      const other = says(lang === 'en' ? 'ko' : 'en');
      for (const key of ['home', 'orders', 'account']) {
        assert.deepEqual(await screen(other[key]), await screen(say[key]), key);
      }
      const a = await screen(other.faq[1]);
      const b = await screen(refund);
      assert.equal(a.blocks.find((x) => x.type === 'Answer').props.text, b.blocks.find((x) => x.type === 'Answer').props.text);
    });

    // Key links on the demo screens. They must hold both with roles and with all roles stripped.
    // minContinuity is the current baseline. Anything lower counts as worse matching.
    const GOLDEN = [
      {
        name: 'home → Q&A: the pressed Q&A card becomes the header',
        from: say.home, to: say.qna, anchor: ['Card', 'Q&A'],
        expect: [[['Card', 'Q&A'], ['Hero', 'Q&A']], [['Input', ''], ['Input', '']]],
        minContinuity: 0.4, // the other home cards differ in content from the FAQ cards, so they are not linked (minText)
      },
      {
        name: 'Q&A → answer: the pressed FAQ card becomes the question bubble',
        from: say.qna, to: refund, anchor: ['Card', word.refund],
        expect: [[['Card', word.refund], ['Bubble', word.refund]], [['Hero', 'Q&A'], ['Hero', 'Q&A']], [['Input', ''], ['Input', '']]],
        minContinuity: 0.75,
      },
      {
        name: 'answer → home: the header goes back to the Q&A card',
        from: refund, to: say.home, anchor: ['Chips', word.home],
        expect: [[['Hero', 'Q&A'], ['Card', 'Q&A']], [['Input', ''], ['Input', '']]],
        minContinuity: 0.4, // the answer screen and home share little content, so few links is expected
      },
      {
        name: 'home → orders: the pressed orders card becomes the header',
        from: say.home, to: say.orders, anchor: ['Card', word.orders],
        expect: [[['Card', word.orders], ['Hero', word.orders]]],
        minContinuity: 0.5,
      },
    ];

    describe('key links on demo screens (regression guard)', () => {
      for (const g of GOLDEN) {
        for (const noRoles of [false, true]) {
          test(`${g.name} [${noRoles ? 'roles stripped, inference only' : 'with roles'}]`, async () => {
            const [a, b] = await Promise.all([screen(g.from), screen(g.to)]);
            const prev = elems(a, { noRoles });
            const next = elems(b, { noRoles });
            const anchor = findEl(prev, ...g.anchor);
            assert.ok(anchor, 'anchor element not found');
            const { pairs, continuity } = matchElements(prev, next, { anchor });
            for (const [p, n] of g.expect) assert.ok(hasPair(pairs, p, n), `expected link ${p.join(':')} → ${n.join(':')} missing\n${show(pairs)}`);
            assert.ok(continuity >= g.minContinuity, `continuity ${continuity} is too low\n${show(pairs)}`);
          });
        }
      }
    });

    describe('optimistic transition: home → skeleton → Q&A', () => {
      for (const noRoles of [false, true]) {
        test(`home → skeleton → Q&A: both steps link [${noRoles ? 'roles stripped' : 'with roles'}]`, async () => {
          const [home, qna] = await Promise.all([screen(say.home), screen(say.qna)]);
          const card = home.blocks.find((b) => b.type === 'Grid').children.find((c) => c.props.title === 'Q&A');
          const sk = skeletonSpec('Q&A', card, defaultSkeleton);

          const homeEls = elems(home, { noRoles });
          const step1 = matchElements(homeEls, elems(sk, { noRoles }), { anchor: findEl(homeEls, 'Card', 'Q&A') });
          assert.ok(hasPair(step1.pairs, ['Card', 'Q&A'], ['Card', 'Q&A']), `step 1: the pressed card should go to the skeleton's top card\n${show(step1.pairs)}`);

          const step2 = matchElements(elems(sk, { noRoles }), elems(qna, { noRoles }));
          assert.ok(hasPair(step2.pairs, ['Card', 'Q&A'], ['Hero', 'Q&A']), `step 2: the card should become the header\n${show(step2.pairs)}`);
          assert.equal(step2.pairs.filter((p) => p.prev.type === 'Skeleton').length, 2, `both skeletons should link to real blocks\n${show(step2.pairs)}`);
          assert.equal(step2.continuity, 1);
        });
      }
    });
  });
}
