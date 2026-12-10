// 평가 실행: eval/data/pairs.json (모델이 만든 화면 쌍)과 eval/data/labels.json (사람의 표시)로 채점한다.
// 실행: npm run eval     API를 부르지 않는다.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { score, roleStats, autoStats } from './score.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// --mock 은 pairs.mock.json, --variant noroles 는 pairs.noroles.json 을 읽는다 (labels, results 도 같은 이름 규칙)
const argv = process.argv.slice(2);
const suffix = argv.includes('--mock') ? 'mock' : argv.includes('--variant') ? argv[argv.indexOf('--variant') + 1] : null;
const file = (name) => (suffix ? name.replace('.json', `.${suffix}.json`) : name);
const load = async (name) => JSON.parse(await readFile(path.join(here, 'data', file(name)), 'utf8'));
const pct = (v) => (v == null ? '  –  ' : `${(v * 100).toFixed(1)}%`.padStart(6));

let data;
try { data = await load('pairs.json'); } catch { console.error(`eval/data/${file('pairs.json')} 이 없습니다. 먼저 npm run eval:generate 를 실행하세요.`); process.exit(1); }
// --labels <파일>: 다른 표시 파일로 채점한다 (예: AI가 표시한 eval/data/labels.ai.json)
const labelsPath = argv.includes('--labels') ? argv[argv.indexOf('--labels') + 1] : null;
const labels = labelsPath ? JSON.parse(await readFile(path.resolve(labelsPath), 'utf8')) : await load('labels.json').catch(() => ({}));

const rs = roleStats(data.pairs);
console.log(`모델 ${data.meta?.model ?? '?'} (effort ${data.meta?.effort ?? '?'}) · 화면 쌍 ${data.pairs.length}개`);
console.log(`role 부여율: 요소 ${rs.elements}개 중 ${rs.withRole}개 (${pct(rs.coverage).trim()})`);
const as = autoStats(data.pairs);
console.log(`쌍당 연결: role ${as.explicitPerPair.toFixed(2)}개 + 추론 ${as.inferredPerPair.toFixed(2)}개 · role을 지우면 추론 ${as.strippedPerPair.toFixed(2)}개`);
console.log(`누른 요소가 다음 화면으로 이어진 비율: 기본 ${pct(as.anchorLinked).trim()}, role을 지우면 ${pct(as.anchorLinkedStripped).trim()} (누른 경우 ${as.anchors}번. 맞게 이었는지는 사람의 표시가 필요)`);

const s = score(data.pairs, labels);
if (!s.reviewedPairs) {
  console.log(`\n사람이 표시한 쌍이 없습니다. http://localhost:5173/eval/label.html${suffix ? `?set=${suffix}` : ''} 에서 표시한 뒤 eval/data/${file('labels.json')} 으로 저장하세요.`);
  process.exit(0);
}

console.log(`\n표시된 화면 쌍 ${s.reviewedPairs}개 기준 (이어져야 할 연결 ${s.results.full.gold}개)`);
console.log('조건                         정밀도   재현율     F1   (맞음/이음)');
for (const r of Object.values(s.results)) {
  console.log(`${r.label.padEnd(24, ' ')} ${pct(r.precision)}  ${pct(r.recall)}  ${pct(r.f1)}   (${r.hit}/${r.predicted})`);
}
if (s.mistakes.length) {
  console.log(`\n기본 동작의 오류 ${s.mistakes.length}건 (앞 15건):`);
  for (const m of s.mistakes.slice(0, 15)) console.log(`  ${m.kind}  ${m.pair}  ${m.link}`);
}
await writeFile(path.join(here, 'data', file('results.json')), JSON.stringify({ meta: data.meta, roleStats: rs, autoStats: as, ...s }, null, 2));
console.log(`\n결과 저장: eval/data/${file('results.json')}`);
