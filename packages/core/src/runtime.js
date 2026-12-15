// Browser runtime: renders a screen description with the catalog and morphs the matched elements with the View Transitions API.
import { describeBlocks, matchElements, roleName, isBlock, propsOf, hasRole, nameNode, nameStage, focusHolder, moveFocus } from './match.js';
import { defaultCatalog, defaultTypePairs, defaultLabels, reduceMotion } from './catalog.js';

// Names for inferred pairs. One counter for the whole page, so two runtimes on one page never produce the same name.
let autoId = 0;

export function createRuntime(stage, { catalog = defaultCatalog, typePairs = defaultTypePairs, labels, weights, similarity, onSay, onRender, keepFocus = true } = {}) {
  labels = { ...defaultLabels, ...labels };
  let prev = []; // elements currently on screen: { block, node, type, text, role, order }
  let queue = Promise.resolve(); // show() calls run one after another
  let running = null; // the view transition that is animating now
  let waiting = 0; // show() calls that have not started yet

  function renderBlock(block, ctx) {
    const entry = isBlock(block) && Object.hasOwn(catalog, block.type) ? catalog[block.type] : undefined;
    if (!entry) {
      console.warn('[semantic-morph] Ignored a block whose type is not in the catalog:', block?.type ?? block);
      return null;
    }
    const node = entry.render({ props: propsOf(block), children: Array.isArray(block.children) ? block.children : [] }, ctx);
    ctx.nodes.set(block, node);
    if (hasRole(block)) {
      const name = roleName(block.role);
      if (ctx.seen.has(name)) console.warn('[semantic-morph] Duplicate role on one screen; only the first is linked:', block.role);
      else {
        ctx.seen.add(name);
        nameNode(node, name);
        node.dataset.role = block.role;
      }
    }
    return node;
  }

  // Calls are queued: each one is matched against the screen the previous call left, never against a screen that is
  // about to be replaced. A call that arrives while an earlier morph is still animating cuts that animation short
  // (the earlier screen is already in place), so the newest screen is not kept waiting.
  function show(spec, options) {
    waiting++;
    running?.skipTransition();
    const done = queue.then(() => { waiting--; return showNow(spec, options); });
    queue = done.catch(() => {}); // a failed call must not block the ones after it
    return done;
  }

  async function showNow(spec, { intent, source } = {}) {
    if (!spec || !Array.isArray(spec.blocks)) throw new TypeError('[semantic-morph] show(spec): spec.blocks must be an array');
    const after = [];
    const ctx = { say: onSay, labels, after: (f) => after.push(f), seen: new Set(), nodes: new Map() };
    ctx.render = (b) => renderBlock(b, ctx); // used by container components to render their child blocks
    const next = describeBlocks(spec.blocks, catalog);
    const anchor = source && prev.find((p) => p.node === source || p.node.contains(source));
    const { pairs, continuity } = matchElements(prev, next, { anchor, weights, typePairs, similarity });
    // Where focus is now. If it is in the stage, it follows its element to the new screen (see update below).
    const holder = keepFocus ? focusHolder(stage, prev) : null;

    // For an inferred pair, the previous element needs the same name right before the transition so the browser links the two.
    // Reusing the previous element's name could collide with an explicit role name on the new screen, so always use a fresh name.
    const inferredNames = new Map();
    for (const pr of pairs) {
      if (pr.how !== 'inferred') continue;
      const name = `auto-${++autoId}`;
      pr.was = pr.prev.node.style.viewTransitionName;
      nameNode(pr.prev.node, name);
      inferredNames.set(pr.next.block, name);
    }

    let failed = null; // an error thrown while rendering, e.g. by a catalog component
    const update = () => {
      try {
        // Render everything first: if a component throws, the screen that is showing stays as it is.
        const nodes = spec.blocks.map(ctx.render).filter(Boolean);
        stage.replaceChildren(...nodes);
      } catch (error) {
        failed = { error };
        return;
      }
      stage.dataset.screen = spec.id ?? '';
      for (const [block, name] of inferredNames) {
        const node = ctx.nodes.get(block);
        if (node) nameNode(node, name);
      }
      // Update right away so a transition that starts before this animation ends is matched against the current screen
      prev = next.map((d) => ({ ...d, node: ctx.nodes.get(d.block) })).filter((d) => d.node);
      // The focused element was replaced with the rest of the screen. Put focus on the element it was paired with,
      // or on the stage, so it does not fall back to <body>.
      if (holder) {
        const pair = pairs.find((p) => p.prev === holder);
        moveFocus(stage, pair && ctx.nodes.get(pair.next.block));
      }
    };

    const root = document.documentElement;
    root.dataset.vt = intent || spec.transition || 'swap'; // CSS picks the animation for each transition intent
    if (document.startViewTransition && !reduceMotion()) {
      // If the tab is hidden or transitions overlap, only the animation is skipped; the screen still updates.
      // The stage is its own group for this transition: the intent animation moves the stage, not the page around it.
      const unnameStage = nameStage(stage);
      const t = document.startViewTransition(update);
      t.finished.catch(() => {}).then(unnameStage);
      running = t;
      if (waiting) t.skipTransition(); // a newer screen is already queued: put this one in place without animating
      t.ready.catch(() => {});
      await t.finished.catch(() => {});
      if (running === t) running = null;
    } else {
      update();
    }
    delete root.dataset.vt;
    if (failed) {
      for (const pr of pairs) if (pr.how === 'inferred') nameNode(pr.prev.node, pr.was); // undo the names set for this call
      throw failed.error;
    }
    after.forEach((f) => f());
    onRender?.(spec, {
      continuity,
      pairs: pairs.map((p) => ({ from: `${p.prev.type} "${p.prev.text.slice(0, 18)}"`, to: `${p.next.type} "${p.next.text.slice(0, 18)}"`, how: p.how, score: +p.score.toFixed(2) })),
    });
  }

  // Finds the screen-description block a rendered element (or one of its descendants) came from.
  const blockOf = (el) => el && prev.find((p) => p.node === el || p.node.contains(el))?.block;

  return { show, blockOf };
}
