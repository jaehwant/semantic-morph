// 평가 세트 수집: 시나리오대로 실제 모델에게 화면을 만들게 하고, 연속한 두 화면을 쌍으로 저장한다.
// 실행:  npm run eval:generate            (전체. API 요금이 든다)
//        npm run eval:generate -- --dry   (호출 없이 계획만 출력)
//        npm run eval:generate -- --only support-ko,shop-en
//        npm run eval:generate -- --variant noroles  (role 안내 없는 프롬프트. pairs.noroles.json에 저장)
//        npm run eval:generate -- --mock  (API 없이 모의 에이전트로 도구를 시험. pairs.mock.json에 저장)
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENARIOS } from './scenarios.js';
import { pressables } from './score.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const mock = args.includes('--mock');
const variant = args.includes('--variant') ? args[args.indexOf('--variant') + 1] : null;
if (variant && variant !== 'noroles') { console.error(`모르는 변형: ${variant} (쓸 수 있는 값: noroles)`); process.exit(1); }
const suffix = mock ? 'mock' : variant;
const MOCK = [{ id: 'mock-ko', domain: 'support', lang: 'ko', brief: '', steps: ['홈', { press: 0 }, { press: 1 }, { press: -1 }, { press: 1 }, { press: -1 }] }];
const scenarios = mock ? MOCK : SCENARIOS.filter((s) => !only || only.includes(s.id));
const calls = scenarios.reduce((n, s) => n + s.steps.length, 0);

console.log(`시나리오 ${scenarios.length}개${variant ? ` (변형: ${variant})` : ''}, ${mock ? '모의 에이전트' : 'API'} 호출 ${calls}번, 화면 쌍 최대 ${calls - scenarios.length}개`);
if (dry) {
  for (const s of scenarios) console.log(`- ${s.id}: ${s.steps.map((x) => (typeof x === 'string' ? `"${x}"` : `누르기[${x.press}]`)).join(' → ')}`);
  process.exit(0);
}

let generateScreen, explainError, MODEL, EFFORT;
if (mock) {
  const { respond } = await import('../examples/vanilla/agent.js');
  generateScreen = async ({ text }) => ({ spec: await respond(text, null, { delay: 0 }), usage: {} });
  explainError = (e) => ({ message: e.message });
  MODEL = 'mock'; EFFORT = '-';
} else {
  ({ generateScreen, explainError, MODEL, EFFORT } = await import('../examples/llm/generate.js'));
}
const pairs = [];
const usage = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0 };

for (const s of scenarios) {
  let current = null;
  for (const [i, step] of s.steps.entries()) {
    let said = step, anchor = null;
    if (typeof step !== 'string') {
      const options = pressables(current);
      const pick = options.at(step.press);
      if (!pick) { console.warn(`  ${s.id} #${i}: 누를 것이 없어 이 시나리오를 멈춤`); break; }
      said = pick.say; anchor = pick.element;
    }
    try {
      const { spec, usage: u } = await generateScreen({ text: said, current, brief: s.brief, variant });
      for (const k of Object.keys(usage)) usage[k] += u[k] ?? 0;
      if (current) pairs.push({ id: `${s.id}-${i}`, scenario: s.id, domain: s.domain, lang: s.lang, said, anchor, prev: current, next: spec });
      console.log(`  ${s.id} #${i} "${said.slice(0, 30)}" → ${spec.id} (블록 ${spec.blocks.length})`);
      current = spec;
    } catch (error) {
      console.error(`  ${s.id} #${i} 실패: ${explainError(error).message}. 이 시나리오를 멈춤`);
      break;
    }
  }
}

await mkdir(path.join(here, 'data'), { recursive: true });
const out = path.join(here, 'data', suffix ? `pairs.${suffix}.json` : 'pairs.json');
await writeFile(out, JSON.stringify({ meta: { model: MODEL, effort: EFFORT, variant: variant ?? 'roles', createdAt: new Date().toISOString(), usage }, pairs }, null, 2));
console.log(`\n화면 쌍 ${pairs.length}개 저장: ${out}`);
console.log(`토큰: 입력 ${usage.input_tokens}, 캐시 읽기 ${usage.cache_read_input_tokens}, 출력 ${usage.output_tokens}`);
console.log(`다음: npm run dev 후 http://localhost:5173/eval/label.html${suffix ? `?set=${suffix}` : ''} 에서 이어져야 할 쌍을 표시하세요.`);
