// Browser runtime: renders a screen description with the catalog and morphs the matched elements with the View Transitions API.
import { describeBlocks, matchElements, roleName } from './match.js';
import { defaultCatalog, defaultTypePairs, defaultLabels, reduceMotion } from './catalog.js';

export function createRuntime(stage, { catalog = defaultCatalog, typePairs = defaultTypePairs, labels, weights, onSay, onRender } = {}) {
  labels = { ...defaultLabels, ...labels };
  let prev = []; // elements currently on screen: { block, node, type, text, role, order }
  let autoId = 0;

  function renderBlock(block, ctx) {
    const entry = catalog[block.type];
    if (!entry) {
      console.warn('[semantic-morph] Ignored a block whose type is not in the catalog:', block.type);
      return null;
    }
    const node = entry.render({ props: block.props || {}, children: block.children || [] }, ctx);
    ctx.nodes.set(block, node);
    if (block.role) {
      const name = roleName(block.role);
      if (ctx.seen.has(name)) console.warn('[semantic-morph] Duplicate role on one screen; only the first is linked:', block.role);
      else {
        ctx.seen.add(name);
        node.style.viewTransitionName = name;
        node.dataset.role = block.role;
      }
    }
    return node;
  }

  async function show(spec, { intent, source } = {}) {
    const after = [];
    const ctx = { say: onSay, labels, after: (f) => after.push(f), seen: new Set(), nodes: new Map() };
    ctx.render = (b) => renderBlock(b, ctx); // used by container components to render their child blocks
    const next = describeBlocks(spec.blocks, catalog);
    const anchor = source && prev.find((p) => p.node === source || p.node.contains(source));
    const { pairs, continuity } = matchElements(prev, next, { anchor, weights, typePairs });

    // For an inferred pair, the previous element needs the same name right before the transition so the browser links the two.
    // Reusing the previous element's name could collide with an explicit role name on the new screen, so always use a fresh name.
    const inferredNames = new Map();
    for (const pr of pairs) {
      if (pr.how !== 'inferred') continue;
      const name = `auto-${++autoId}`;
      pr.prev.node.style.viewTransitionName = name;
      inferredNames.set(pr.next.block, name);
    }

    const update = () => {
      stage.replaceChildren(...spec.blocks.map(ctx.render).filter(Boolean));
      stage.dataset.screen = spec.id;
      for (const [block, name] of inferredNames) {
        const node = ctx.nodes.get(block);
        if (node) node.style.viewTransitionName = name;
      }
      // Update right away so a transition that starts before this animation ends is matched against the current screen
      prev = next.map((d) => ({ ...d, node: ctx.nodes.get(d.block) })).filter((d) => d.node);
    };

    const root = document.documentElement;
    root.dataset.vt = intent || spec.transition || 'swap'; // CSS picks the animation for each transition intent
    if (document.startViewTransition && !reduceMotion()) {
      // If the tab is hidden or transitions overlap, only the animation is skipped; the screen still updates.
      const t = document.startViewTransition(update);
      t.ready.catch(() => {});
      await t.finished.catch(() => {});
    } else {
      update();
    }
    delete root.dataset.vt;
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
