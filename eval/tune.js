// 매칭 규칙 후보 비교: 가중치 후보마다 "role을 지우고 추론만" 돌린 결과를 나란히 보여 준다.
// 실행: npm run eval:tune [-- --variant noroles]     API를 부르지 않는다.
// 사람의 표시(labels)가 있으면 정밀도·재현율을, 없으면 표시 없이 셀 수 있는 수치만 낸다.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describeBlocks, defaultCatalog, WEIGHTS } from '../packages/core/src/index.js';
import { textSim } from '../packages/core/src/match.js';
import { predict, score } from './score.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const suffix = argv.includes('--mock') ? 'mock' : argv.includes('--variant') ? argv[argv.indexOf('--variant') + 1] : null;
const file = (name) => (suffix ? name.replace('.json', `.${suffix}.json`) : name);
const load = async (name) => JSON.parse(await readFile(path.join(here, 'data', file(name)), 'utf8'));

export const CANDIDATES = [
  { label: '예전 (조건 없음)', weights: { minText: 0, anchorPromote: false } },
  { label: '누른 요소 승격만', weights: { minText: 0 } },
  { label: '글 0.3 + 승격', weights: { minText: 0.3 } },
  { label: '글 0.4 + 승격', weights: { minText: 0.4 } },
  { label: '글 0.5 + 승격', weights: { minText: 0.5 } },
  { label: '글 0.6 + 승격 (기본)', weights: {} },
  { label: '글 0.7 + 승격', weights: { minText: 0.7 } },
];

// 후보 하나를 화면 쌍 전체에 돌린다. 모델이 붙인 role 연결은 "정답의 일부"로만 쓴다(모델이 안 붙인 연결도 맞을 수 있다).
export function evaluate(pairs, weights, labels = {}) {
  const options = { weights: { ...WEIGHTS, ...weights } };
  let links = 0, unlike = 0, roleLinks = 0, roleHit = 0, anchors = 0, anchorLinked = 0, roleAnchors = 0, roleAnchorHit = 0;
  for (const p of pairs) {
    const prev = describeBlocks(p.prev.blocks, defaultCatalog), next = describeBlocks(p.next.blocks, defaultCatalog);
    const pred = predict(p, { noRoles: true, options });
    const byRole = predict(p, { explicitOnly: true });
    links += pred.size; roleLinks += byRole.size;
    for (const k of pred) { const [a, b] = k.split('>'); if (textSim(prev[a].text, next[b].text) < 0.1) unlike++; }
    for (const k of byRole) if (pred.has(k)) roleHit++;
    if (p.anchor != null) {
      anchors++;
      if ([...pred].some((k) => +k.split('>')[0] === p.anchor)) anchorLinked++;
      const want = [...byRole].find((k) => +k.split('>')[0] === p.anchor);
      if (want) { roleAnchors++; if (pred.has(want)) roleAnchorHit++; }
    }
  }
  const s = score(pairs, labels, options);
  return { perPair: links / (pairs.length || 1), links, unlike, roleLinks, roleHit, anchors, anchorLinked, roleAnchors, roleAnchorHit, labeled: s.reviewedPairs ? s.results.inferred : null };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let data;
  try { data = await load('pairs.json'); } catch { console.error(`eval/data/${file('pairs.json')} 이 없습니다.`); process.exit(1); }
  // --labels <파일>: 다른 표시 파일로 채점한다 (예: AI가 표시한 eval/data/labels.ai.json)
  const labelsPath = argv.includes('--labels') ? argv[argv.indexOf('--labels') + 1] : null;
  const labels = labelsPath ? JSON.parse(await readFile(path.resolve(labelsPath), 'utf8')) : await load('labels.json').catch(() => ({}));
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)}%`.padStart(4) : '   –');
  console.log(`화면 쌍 ${data.pairs.length}개 · role을 지우고 추론만 돌린 결과`);
  console.log('후보                  쌍당 연결  글 안 닮은 연결  모델 role 연결 재현  누른 요소: 이어짐 / 모델 의도대로   정밀도  재현율');
  for (const c of CANDIDATES) {
    const r = evaluate(data.pairs, c.weights, labels);
    const l = r.labeled;
    console.log(`${c.label.padEnd(18, ' ')}  ${r.perPair.toFixed(2).padStart(6)}  ${String(r.unlike).padStart(5)} (${pct(r.unlike, r.links)})   ${r.roleLinks ? `${String(r.roleHit).padStart(4)}/${r.roleLinks} (${pct(r.roleHit, r.roleLinks)})` : '        –      '}   ${String(r.anchorLinked).padStart(3)}/${r.anchors} · ${r.roleAnchors ? `${r.roleAnchorHit}/${r.roleAnchors}` : '–'}`.padEnd(100, ' ') + (l ? `  ${pct(l.hit, l.predicted)}  ${pct(l.hit, l.gold)}` : '     –     –'));
  }
  if (!Object.keys(labels).length) console.log('\n사람의 표시가 없어 정밀도·재현율은 비어 있습니다. "모델 role 연결 재현"은 참고용입니다(모델이 role을 안 붙인 연결도 맞을 수 있습니다).');
}
