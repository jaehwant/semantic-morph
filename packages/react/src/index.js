// semantic-morph React adapter.
// Matching uses the core's pure functions unchanged; only rendering and running the transition are done the React way.
//
//   <MorphStage spec={spec} catalog={catalog} source={pressedElement} onSay={say} />
//
// When spec changes: pair the elements of the previous and new screens → name the previous DOM nodes →
// render the new screen with flushSync inside startViewTransition so the browser morphs between the two.
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { describeBlocks, matchElements, roleName, isBlock, propsOf, hasRole, nameNode, nameStage, focusHolder, moveFocus, PAIR_CLASS } from 'semantic-morph/match';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Pure: plans a transition from the elements on screen and a new screen description.
//   names:     new-screen block → view-transition-name for inferred pairs
//   prevNames: [previous element, name] names to set on the previous DOM right before the transition
export function planTransition(prevElements, spec, catalog, { anchor, weights, typePairs, similarity, nextId } = {}) {
  const next = describeBlocks(spec.blocks, catalog);
  const { pairs, continuity } = matchElements(prevElements, next, { anchor, weights, typePairs, similarity });
  const names = new Map();
  const prevNames = [];
  for (const p of pairs) {
    if (p.how !== 'inferred') continue;
    const name = `auto-${nextId()}`; // always a fresh name so it never collides with an explicit role name
    names.set(p.next.block, name);
    prevNames.push([p.prev, name]);
  }
  return { next, pairs, continuity, names, prevNames };
}

function renderBlocks(blocks, ctx) {
  if (!Array.isArray(blocks)) return null;
  return blocks.map((block, i) => {
    const entry = isBlock(block) && Object.hasOwn(ctx.catalog, block.type) ? ctx.catalog[block.type] : undefined;
    if (!entry) return null; // malformed blocks and types not in the catalog are not rendered
    let name = ctx.names.get(block);
    if (!name && hasRole(block)) {
      const n = roleName(block.role);
      if (!ctx.seen.has(n)) { ctx.seen.add(n); name = n; } // for a duplicate role on one screen, only the first is linked
    }
    // Components must spread these morph props onto their root element: <div {...morph}>
    const morph = {
      ref: (node) => { if (node) ctx.nodes.set(block, node); else ctx.nodes.delete(block); },
      style: name ? { viewTransitionName: name, viewTransitionClass: PAIR_CLASS } : undefined,
      'data-role': hasRole(block) ? block.role : undefined,
    };
    const children = block.children ? renderBlocks(block.children, ctx) : undefined;
    // Block props are passed as a single `props` object, so AI-written prop names are safe even if they collide with say, morph, or children.
    return createElement(entry.component, { key: `${ctx.version}-${i}`, props: propsOf(block), block, morph, say: ctx.say }, children);
  });
}

// Names for inferred pairs. One counter for the whole page (and a prefix the core runtime does not use),
// so two stages on one page never produce the same name.
let autoId = 0;

export const MorphStage = forwardRef(function MorphStage(
  { spec, catalog, source, intent, typePairs, weights, similarity, onSay, onRender, keepFocus = true, as = 'main', ...rest },
  ref,
) {
  const [shown, setShown] = useState(() => ({ spec, names: new Map(), version: 0 }));
  const nodes = useRef(new Map()); // block → DOM node
  const elements = useRef([]); // matchable elements currently on screen (with node)
  const stageNode = useRef(null);
  const latest = useRef({});
  latest.current = { catalog, source, intent, typePairs, weights, similarity, onRender, keepFocus };
  const pendingFocus = useRef(null); // set before a transition when focus is in the stage: { block } to focus after the render

  // After every render, remember what is on screen now.
  useIsoLayoutEffect(() => {
    elements.current = shown.spec
      ? describeBlocks(shown.spec.blocks, latest.current.catalog).map((d) => ({ ...d, node: nodes.current.get(d.block) })).filter((d) => d.node)
      : [];
    // The focused element was replaced with the rest of the screen: focus the element it was paired with, or the stage.
    if (pendingFocus.current) {
      moveFocus(stageNode.current, nodes.current.get(pendingFocus.current.block));
      pendingFocus.current = null;
    }
  }, [shown]);

  useImperativeHandle(ref, () => ({
    // The block a rendered element (or one of its descendants) came from. Used to build the skeleton screen.
    blockOf: (el) => (el ? elements.current.find((p) => p.node === el || p.node.contains(el))?.block : undefined),
  }), []);

  // Transitions run one at a time, each planned against the screen the one before it left on the page.
  // If spec changes while one is running, that morph is cut short and only the newest spec is shown next:
  // screens that were replaced before their turn came are never rendered.
  const wanted = useRef(spec);
  const onPage = useRef(spec); // the spec the DOM shows, or is about to show
  const running = useRef(null);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; running.current?.skipTransition(); }; }, []);

  const transitionTo = async (spec) => {
    const o = latest.current;
    const prev = elements.current;
    const anchor = o.source ? prev.find((p) => p.node === o.source || p.node.contains(o.source)) : undefined;
    const plan = planTransition(prev, spec, o.catalog, { anchor, weights: o.weights, typePairs: o.typePairs, similarity: o.similarity, nextId: () => `x${++autoId}` });
    for (const [p, name] of plan.prevNames) nameNode(p.node, name);
    const holder = o.keepFocus ? focusHolder(stageNode.current, prev) : null;
    pendingFocus.current = holder ? { block: plan.pairs.find((p) => p.prev === holder)?.next.block } : null;

    onPage.current = spec;
    const next = (s) => ({ spec, names: plan.names, version: s.version + 1 });
    const root = document.documentElement;
    root.dataset.vt = o.intent || spec.transition || 'swap'; // CSS picks the animation for each transition intent
    if (document.startViewTransition && !reducedMotion()) {
      // The stage is its own group for this transition: the intent animation moves the stage, not the page around it.
      const unnameStage = nameStage(stageNode.current);
      // The DOM must change synchronously inside the callback for the browser to capture the new screen, hence flushSync.
      const t = document.startViewTransition(() => flushSync(() => setShown(next)));
      running.current = t;
      t.ready.catch(() => {});
      await t.finished.catch(() => {});
      if (running.current === t) running.current = null;
      unnameStage();
    } else {
      setShown(next);
    }
    delete root.dataset.vt;
    o.onRender?.(spec, {
      continuity: plan.continuity,
      pairs: plan.pairs.map((p) => ({ from: `${p.prev.type} "${p.prev.text.slice(0, 18)}"`, to: `${p.next.type} "${p.next.text.slice(0, 18)}"`, how: p.how, score: +p.score.toFixed(2) })),
    });
  };

  useEffect(() => {
    wanted.current = spec;
    running.current?.skipTransition();
    if (busy.current) return;
    busy.current = true;
    (async () => {
      try {
        while (alive.current && wanted.current && wanted.current !== onPage.current) await transitionTo(wanted.current);
      } finally { busy.current = false; }
    })();
    // Transition only when spec changes. Other values are read through latest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec]);

  const content = shown.spec
    ? renderBlocks(shown.spec.blocks, { catalog, names: shown.names, version: shown.version, say: onSay, seen: new Set(), nodes: nodes.current })
    : null;
  return createElement(as, { ...rest, ref: stageNode, 'data-screen': shown.spec?.id }, content);
});
