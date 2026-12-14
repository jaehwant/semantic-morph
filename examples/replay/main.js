// Replays conversations that a real model wrote, screen by screen, and draws each screen the way a streamed
// answer would arrive: a skeleton first, then one block after another, each morphing into place.
// The screens are the recorded output of the evaluation run (eval/data). Only the arrival speed is made up.
import { createRuntime, skeletonSpec, describeBlocks, matchElements, defaultCatalog, defaultTypePairs, defaultSkeleton, h } from '../../packages/core/src/index.js';
import { t, lang, applyLang } from '../shared/i18n.js';

const FILES = { roles: '../../eval/data/pairs.json', noroles: '../../eval/data/pairs.noroles.json' };
const NAMES = {
  'support-ko': '고객 지원 · 한국어', 'support-en': 'Software support · English', 'shop-ko': '캠핑 용품 쇼핑 · 한국어',
  'shop-en': 'Bookstore · English', 'dash-ko': '프로젝트 현황판 · 한국어', 'dash-en': 'Personal finance · English',
};
const CHARS_PER_SECOND = 230; // about 70 tokens a second of JSON. An assumption, not a measurement.
const FIRST_BLOCK_AFTER = 500; // ms before anything arrives

const $ = (id) => document.getElementById(id);
const stage = $('stage'), log = $('log'), status = $('status'), play = $('play');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cache = {};
const load = async (rec) => (cache[rec] ??= await fetch(FILES[rec]).then((r) => r.json()));

let rec = 'roles', scenario = lang === 'ko' ? 'support-ko' : 'support-en';
let steps = [], at = 0, current = null, busy = false, run = 0;

const rt = createRuntime(stage, { onSay: (text) => (steps[at] && text === steps[at].said ? advance() : hint()) });

// Morph off: hide the browser API so every screen is simply replaced, as a generative UI does without matching.
$('opt-morph').addEventListener('change', (e) => {
  if (e.target.checked) delete document.startViewTransition;
  else Object.defineProperty(document, 'startViewTransition', { value: undefined, configurable: true });
});
$('opt-slow').addEventListener('change', (e) => document.documentElement.classList.toggle('slow', e.target.checked));

// The blocks of a screen in the order a model writes them. A container counts through its children.
const leaves = (blocks) => blocks.flatMap((b) => (b.children?.length ? leaves(b.children) : [b]));
// The first n leaves of a screen, with a placeholder for what has not arrived yet.
function partial(spec, n) {
  let left = n;
  const take = (blocks) => blocks.flatMap((b) => {
    if (left <= 0) return [];
    if (!b.children?.length) { left--; return [b]; }
    const children = take(b.children);
    return children.length ? [{ ...b, children }] : [];
  });
  return { id: 'pending', transition: spec.transition, blocks: [...take(spec.blocks), { type: 'Skeleton' }] };
}
const nodeOf = (block) => block && [...stage.querySelectorAll('*')].find((el) => rt.blockOf(el) === block);
const pressed = (step) => (step?.anchor == null ? null : describeBlocks(current.blocks, defaultCatalog)[step.anchor]?.block);

async function advance() {
  const step = steps[at];
  if (busy || !step) return;
  busy = true;
  const mine = run;
  const block = pressed(step), source = nodeOf(block);
  const before = describeBlocks(current.blocks, defaultCatalog);
  const { pairs } = matchElements(before, describeBlocks(step.next.blocks, defaultCatalog), { anchor: before[step.anchor], typePairs: defaultTypePairs });
  mark();
  const pace = +$('pace').value;
  if (pace) {
    // 1) Do not wait for the model: move to a skeleton that keeps what was pressed.
    await rt.show(skeletonSpec(step.said, block, defaultSkeleton), { source });
    // 2) Draw what has arrived so far, as often as the morphs allow.
    const units = leaves(step.next.blocks);
    let sum = 0;
    const arrives = units.map((u) => FIRST_BLOCK_AFTER / pace + (sum += JSON.stringify(u).length) / (CHARS_PER_SECOND * pace) * 1000);
    const start = performance.now();
    for (let shown = 0; shown < units.length - 1 && mine === run;) {
      const now = performance.now() - start;
      const n = arrives.filter((ms) => ms <= now).length;
      if (n > shown && n < units.length) { shown = n; status.textContent = t(`블록 ${n}/${units.length} 도착`, `${n} of ${units.length} blocks arrived`); await rt.show(partial(step.next, n)); } else if (n >= units.length) break;
      else await sleep(Math.max(16, arrives[shown] - now));
    }
    if (mine === run) await sleep(Math.max(0, arrives.at(-1) - (performance.now() - start)));
  }
  if (mine !== run) return; // another conversation was opened meanwhile
  await rt.show(step.next, pace ? {} : { source });
  current = step.next;
  const byRole = pairs.filter((p) => p.how === 'explicit').length;
  step.result = t(`이전 화면에서 이어진 요소 ${pairs.length}개 (role ${byRole} · 추론 ${pairs.length - byRole})`, `${pairs.length} carried over from the previous screen (role ${byRole} · inferred ${pairs.length - byRole})`);
  status.textContent = step.result;
  at++;
  busy = false;
  mark();
}

function hint() {
  if (busy) return;
  status.textContent = steps[at] ? t('녹화된 대화라서 다음 차례의 말만 재생할 수 있어요. ▶ 를 누르세요.', 'This is a recording: only the next recorded turn can be played. Press ▶.') : t('대화가 끝났어요.', 'End of the conversation.');
}

// Transcript, the play button, and the outline on the element the recorded person pressed next.
function mark() {
  log.replaceChildren(...steps.map((s, i) => h('li', { class: i < at ? 'is-done' : i === at ? 'is-next' : null }, [
    h('em', {}, s.anchor == null ? t('입력', 'types') : t('누름', 'presses')), h('span', {}, s.said), s.result && h('small', {}, s.result),
  ])));
  log.querySelector('.is-next')?.scrollIntoView({ block: 'nearest' });
  const next = steps[at];
  play.disabled = busy || !next;
  $('next').textContent = !next ? t('대화 끝', 'End of the conversation')
    : `${next.anchor == null ? t('사용자가 입력', 'Person types') : t('사용자가 누름', 'Person presses')}: ${next.said}`;
  for (const el of stage.querySelectorAll('.rp-press')) el.classList.remove('rp-press');
  if (!busy) nodeOf(pressed(next))?.classList.add('rp-press');
}

async function open() {
  run++;
  busy = true;
  const data = await load(rec);
  $('model').textContent = `${data.meta.model} · effort ${data.meta.effort} · ${data.meta.createdAt.slice(0, 10)}`;
  steps = data.pairs.filter((p) => p.scenario === scenario).map((p) => ({ ...p }));
  at = 0;
  current = steps[0].prev;
  for (const b of document.querySelectorAll('[data-rec]')) b.classList.toggle('is-on', b.dataset.rec === rec);
  for (const b of document.querySelectorAll('[data-scenario]')) b.classList.toggle('is-on', b.dataset.scenario === scenario);
  await rt.show(current);
  status.textContent = t('첫 화면도 모델이 만든 것입니다. ▶ 를 누르거나 표시된 요소를 누르세요.', 'The first screen was written by the model too. Press ▶, or the outlined element.');
  busy = false;
  mark();
}

applyLang();
$('scenarios').replaceChildren(...Object.entries(NAMES).map(([id, name]) =>
  h('button', { type: 'button', class: 'app-nav', 'data-scenario': id, onclick: () => { scenario = id; open(); } }, name)));
for (const b of document.querySelectorAll('[data-rec]')) b.addEventListener('click', () => { rec = b.dataset.rec; open(); });
play.addEventListener('click', advance);
$('restart').addEventListener('click', open);
open();
