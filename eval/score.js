// 평가 채점 (순수 로직). 사람이 표시한 "이어져야 할 쌍"과 매칭 결과를 비교한다.
import { describeBlocks, matchElements, defaultCatalog, defaultTypePairs } from '../packages/core/src/index.js';

const strip = (blocks) => blocks.map(({ role, ...b }) => (b.children ? { ...b, children: strip(b.children) } : b));
const key = (a, b) => `${a}>${b}`;

// 지금 화면에서 누를 수 있는 것들. element는 describeBlocks 목록에서의 위치다(앵커로 쓴다).
export function pressables(spec, catalog = defaultCatalog) {
  const elems = describeBlocks(spec.blocks, catalog);
  const out = [];
  elems.forEach((e, element) => {
    if (e.type === 'Card' && e.block.props?.say) out.push({ say: e.block.props.say, element });
    if (e.type === 'Chips') (e.block.props?.items || []).forEach((say) => out.push({ say, element }));
  });
  return out;
}

// 한 화면 쌍에 대해 매칭을 돌려 "이전 위치>새 위치" 집합을 만든다.
export function predict(pair, { noRoles = false, explicitOnly = false, options = {} } = {}) {
  const prev = describeBlocks(noRoles ? strip(pair.prev.blocks) : pair.prev.blocks, defaultCatalog);
  const next = describeBlocks(noRoles ? strip(pair.next.blocks) : pair.next.blocks, defaultCatalog);
  const anchor = pair.anchor == null ? undefined : prev[pair.anchor];
  const { pairs } = matchElements(prev, next, { anchor, typePairs: defaultTypePairs, ...options });
  return new Set(pairs.filter((p) => !explicitOnly || p.how === 'explicit').map((p) => key(prev.indexOf(p.prev), next.indexOf(p.next))));
}

export const CONDITIONS = [
  { id: 'explicit', label: '모델이 붙인 role만', opts: { explicitOnly: true } },
  { id: 'full', label: 'role + 추론 (기본 동작)', opts: {} },
  { id: 'inferred', label: 'role 제거, 추론만', opts: { noRoles: true } },
];

const ratio = (a, b) => (b ? a / b : null);

export function score(pairs, labels, options = {}) {
  const reviewed = pairs.filter((p) => labels[p.id]?.reviewed);
  const results = {};
  const mistakes = [];
  for (const c of CONDITIONS) {
    let hit = 0, predicted = 0, gold = 0;
    for (const p of reviewed) {
      const g = new Set(labels[p.id].links.map(([a, b]) => key(a, b)));
      const pred = predict(p, { ...c.opts, options });
      gold += g.size; predicted += pred.size;
      for (const k of pred) {
        if (g.has(k)) hit++;
        else if (c.id === 'full') mistakes.push({ pair: p.id, kind: '잘못 이음', link: k });
      }
      if (c.id === 'full') for (const k of g) if (!pred.has(k)) mistakes.push({ pair: p.id, kind: '놓침', link: k });
    }
    const precision = ratio(hit, predicted), recall = ratio(hit, gold);
    results[c.id] = { label: c.label, hit, predicted, gold, precision, recall, f1: precision && recall ? (2 * precision * recall) / (precision + recall) : null };
  }
  return { reviewedPairs: reviewed.length, results, mistakes };
}

// 모델이 role을 얼마나 붙였는지 (사람의 표시 없이도 계산된다)
export function roleStats(pairs) {
  let elements = 0, withRole = 0;
  const started = new Set();
  const count = (spec) => { for (const e of describeBlocks(spec.blocks, defaultCatalog)) { elements++; if (e.role) withRole++; } };
  for (const p of pairs) {
    // 한 쌍의 next는 다음 쌍의 prev와 같은 화면이라, prev는 시나리오의 첫 쌍에서만 센다.
    if (!started.has(p.scenario)) { started.add(p.scenario); count(p.prev); }
    count(p.next);
  }
  return { elements, withRole, coverage: ratio(withRole, elements) };
}

// 사람의 표시 없이 셀 수 있는 것: 연결 개수와, 누른 요소가 다음 화면의 무언가로 이어졌는지.
// "이어졌다"일 뿐 "맞게 이었다"는 아니다.
export function autoStats(pairs) {
  let explicit = 0, inferred = 0, stripped = 0, anchors = 0, anchorLinked = 0, anchorLinkedStripped = 0;
  const from = (set) => new Set([...set].map((k) => +k.split('>')[0]));
  for (const p of pairs) {
    const ex = predict(p, { explicitOnly: true }), full = predict(p), st = predict(p, { noRoles: true });
    explicit += ex.size; inferred += full.size - ex.size; stripped += st.size;
    if (p.anchor != null) {
      anchors++;
      if (from(full).has(p.anchor)) anchorLinked++;
      if (from(st).has(p.anchor)) anchorLinkedStripped++;
    }
  }
  const n = pairs.length || 1;
  return { explicitPerPair: explicit / n, inferredPerPair: inferred / n, strippedPerPair: stripped / n, anchors, anchorLinked: ratio(anchorLinked, anchors), anchorLinkedStripped: ratio(anchorLinkedStripped, anchors) };
}
