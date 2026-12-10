import { createRuntime, skeletonSpec, defaultSkeleton } from '../../packages/core/src/index.js';
import { respond as mockRespond } from './agent.js';

// ?agent=llm 이면 로컬 서버(examples/llm/server.js)를 거쳐 실제 Claude가 화면을 만든다.
const useLLM = new URLSearchParams(location.search).get('agent') === 'llm';
async function llmRespond(text, current) {
  const res = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, current }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `서버 오류 ${res.status}`);
  return body.spec;
}
const respond = useLLM ? llmRespond : mockRespond;

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const code = $('dsl-code');
const report = $('dsl-report');
const panel = $('dsl');
const toggle = $('dsl-toggle');
const stripRoles = $('strip-roles');
const optimistic = $('opt-optimistic');
const prefetchOn = $('opt-prefetch');
const delayInput = $('opt-delay');
const delayLabel = $('opt-delay-label');
const timing = $('timing');

let current = null;
let busy = false;
let index = 0;

// 데모: AI가 role을 하나도 안 붙였다고 가정하고, 자동 추론만으로 전환
const withoutRoles = (blocks) => blocks.map(({ role, ...b }) => (b.children ? { ...b, children: withoutRoles(b.children) } : b));
const prepare = (spec) => (stripRoles.checked ? { ...spec, blocks: withoutRoles(spec.blocks) } : spec);

const HOW = { explicit: '명시', inferred: '추론' };

const rt = createRuntime(stage, {
  labels: { send: '보내기', input: '입력' },
  onSay: say,
  onRender: (spec, r) => {
    current = spec.id === 'pending' ? current : spec;
    if (spec.id !== 'pending') scheduleAutoPrefetch();
    code.textContent = JSON.stringify(spec, null, 2);
    report.replaceChildren(
      Object.assign(document.createElement('p'), {
        textContent: `연속성 ${Math.round(r.continuity * 100)}% · 연결 ${r.pairs.length}개 (명시 ${r.pairs.filter((p) => p.how === 'explicit').length}, 추론 ${r.pairs.filter((p) => p.how === 'inferred').length})`,
      }),
      ...r.pairs.map((p) => Object.assign(document.createElement('div'), {
        className: `pair ${p.how}`,
        textContent: `[${HOW[p.how]} ${p.score}] ${p.from} → ${p.to}`,
      })),
    );
  },
});

// ── 프리페치: 사용자가 누를 것 같은 요소에 올리면 다음 화면을 미리 요청해 둔다 ──
const cache = new Map(); // "현재화면|말" → { promise, done }
const keyOf = (text) => `${current?.id}|${text}`;

function fetchSpec(text, via = 'click') {
  const key = keyOf(text);
  if (prefetchOn.checked && cache.has(key)) return cache.get(key);
  const entry = { done: false, via };
  entry.promise = respond(text, current, { delay: +delayInput.value }).then((spec) => { entry.done = true; return spec; });
  entry.promise.catch(() => cache.delete(key)); // 실패한 요청은 저장해 두지 않는다
  if (prefetchOn.checked) cache.set(key, entry);
  return entry;
}

const VIA = { hover: '마우스 올림', touch: '터치 시작', auto: '보이는 후보 자동' };

function prefetch(e) {
  if (!prefetchOn.checked || busy) return;
  const text = e.target.closest?.('[data-say]')?.dataset.say;
  const via = e.type === 'pointerdown' ? 'touch' : 'hover';
  if (text && !cache.has(keyOf(text))) fetchSpec(text, via);
}
stage.addEventListener('pointerover', prefetch);
stage.addEventListener('focusin', prefetch);
// 모바일 1: 손가락이 닿는 순간 요청 시작 (손을 떼어 click이 될 때까지의 시간을 번다)
stage.addEventListener('pointerdown', prefetch);

// 모바일 2: hover가 없으니, 화면에 보이는 후보 중 앞쪽 몇 개를 브라우저가 한가할 때 미리 요청
const autoPrefetch = $('opt-auto');
autoPrefetch.checked = matchMedia('(hover: none)').matches; // 터치 기기에서 기본으로 켬
const AUTO_MAX = 2; // 화면당 자동 요청 상한 (실제 AI라면 비용과 직결)
const saveData = () => navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '');
const whenIdle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1000 }) : setTimeout(f, 200));
let observer = null;

function scheduleAutoPrefetch() {
  observer?.disconnect();
  if (!prefetchOn.checked || !autoPrefetch.checked || saveData()) return; // 데이터 절약 모드·느린 망이면 하지 않음
  const visible = new Set();
  let used = 0;
  let timer;
  const run = () => whenIdle(() => {
    if (busy) return;
    for (const n of stage.querySelectorAll('[data-say]')) { // DOM 순서 = 화면 위쪽부터
      if (used >= AUTO_MAX) break;
      if (!visible.has(n) || cache.has(keyOf(n.dataset.say))) continue;
      fetchSpec(n.dataset.say, 'auto');
      used++;
    }
  });
  observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    clearTimeout(timer);
    timer = setTimeout(run, 300); // 스크롤이 멈춘 뒤에만
  }, { threshold: 0.6 });
  stage.querySelectorAll('[data-say]').forEach((n) => observer.observe(n));
}
autoPrefetch.addEventListener('change', scheduleAutoPrefetch);

// ── 낙관적 전환: AI 응답 전에, 알고 있는 것만으로 다음 화면의 골격을 먼저 보여 준다 ──
const SKELETON_OPTIONS = { ...defaultSkeleton, tail: [{ type: 'Input', role: 'primaryInput', props: { placeholder: 'AI가 화면을 구성하는 중…' } }] };
const skeletonFor = (text, source) => skeletonSpec(text, rt.blockOf(source), SKELETON_OPTIONS);

async function say(text, source) {
  if (busy) return;
  busy = true;
  document.body.classList.add('thinking');
  const t0 = performance.now();
  let first = null;
  try {
    const entry = fetchSpec(text);
    const ready = entry.done;
    if (!ready && optimistic.checked) {
      first = performance.now() - t0;
      rt.show(prepare(skeletonFor(text, source)), { source });
    }
    const spec = await entry.promise;
    const full = performance.now() - t0;
    history.pushState({ spec, i: ++index }, '');
    rt.show(prepare(spec), first == null ? { source } : {}); // 애니메이션이 끝날 때까지 입력을 막지 않는다
    timing.textContent = `첫 반응 ${Math.round(first ?? full)}ms · 완성 ${Math.round(full)}ms`
      + (entry.via !== 'click' ? ` (프리페치${ready ? ' 적중' : ' 진행 중이던 요청 사용'}: ${VIA[entry.via]})` : '');
  } catch (error) {
    // AI 호출이 실패하면 골격 화면에서 원래 화면으로 되돌린다.
    if (first != null && current) rt.show(prepare(current), { intent: 'back' });
    timing.textContent = `실패: ${error.message}`;
  } finally {
    busy = false;
    document.body.classList.remove('thinking');
  }
}

// 브라우저 뒤로/앞으로도 같은 모핑 전환을 쓴다.
addEventListener('popstate', (e) => {
  if (!e.state?.spec) return;
  const intent = e.state.i < index ? 'back' : 'drill';
  index = e.state.i;
  rt.show(prepare(e.state.spec), { intent });
});

toggle.addEventListener('click', () => {
  const open = panel.hidden;
  panel.hidden = !open;
  toggle.setAttribute('aria-pressed', String(open));
  toggle.textContent = open ? 'DSL 닫기' : 'DSL 보기';
});

const showDelay = () => { delayLabel.textContent = `${delayInput.value}ms`; };
delayInput.addEventListener('input', () => { showDelay(); cache.clear(); });
prefetchOn.addEventListener('change', () => { cache.clear(); scheduleAutoPrefetch(); });
showDelay();

if (useLLM) {
  // 실제 AI에서는 프리페치 한 건이 API 호출 한 번이라 기본으로 끈다. 지연 슬라이더는 모의 AI 전용이다.
  prefetchOn.checked = false;
  autoPrefetch.checked = false;
  delayInput.disabled = true;
  delayLabel.textContent = '실제 AI';
  timing.textContent = '실제 Claude 연결됨 · 화면마다 API 요금이 듭니다';
}

respond('홈', null).then((spec) => {
  history.replaceState({ spec, i: 0 }, '');
  rt.show(prepare(spec), { intent: 'swap' });
}).catch((error) => { timing.textContent = `첫 화면 실패: ${error.message}`; });
