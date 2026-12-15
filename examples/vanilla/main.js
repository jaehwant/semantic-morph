import { createRuntime, skeletonSpec, defaultSkeleton } from '../../packages/core/src/index.js';
import { respond as mockRespond, says } from './agent.js';
import { t, applyLang } from '../shared/i18n.js';

applyLang();

// With ?agent=llm, real Claude builds the screens through the local server (examples/llm/server.js).
const useLLM = new URLSearchParams(location.search).get('agent') === 'llm';
async function llmRespond(text, current) {
  const res = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, current }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Server error ${res.status}`);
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

// Demo: assume the AI assigned no roles and transition by inference alone
const withoutRoles = (blocks) => blocks.map(({ role, ...b }) => (b.children ? { ...b, children: withoutRoles(b.children) } : b));
const prepare = (spec) => (stripRoles.checked ? { ...spec, blocks: withoutRoles(spec.blocks) } : spec);

const HOW = { explicit: t('명시', 'role'), inferred: t('추론', 'inferred') };

const rt = createRuntime(stage, {
  labels: { send: t('보내기', 'Send'), input: t('입력', 'Message') },
  onSay: say,
  onRender: (spec, r) => {
    current = spec.id === 'pending' ? current : spec;
    if (spec.id !== 'pending') scheduleAutoPrefetch();
    code.textContent = JSON.stringify(spec, null, 2);
    report.replaceChildren(
      Object.assign(document.createElement('p'), {
        textContent: t(
          `연속성 ${Math.round(r.continuity * 100)}% · 연결 ${r.pairs.length}개 (명시 ${r.pairs.filter((p) => p.how === 'explicit').length}, 추론 ${r.pairs.filter((p) => p.how === 'inferred').length})`,
          `Continuity ${Math.round(r.continuity * 100)}% · ${r.pairs.length} links (${r.pairs.filter((p) => p.how === 'explicit').length} by role, ${r.pairs.filter((p) => p.how === 'inferred').length} inferred)`,
        ),
      }),
      ...r.pairs.map((p) => Object.assign(document.createElement('div'), {
        className: `pair ${p.how}`,
        textContent: `[${HOW[p.how]} ${p.score}] ${p.from} → ${p.to}`,
      })),
    );
  },
});

// ── Prefetch: when the user hovers something they may press, request the next screen ahead ──
const cache = new Map(); // "currentScreen|said" → { promise, done }
const keyOf = (text) => `${current?.id}|${text}`;

function fetchSpec(text, via = 'click') {
  const key = keyOf(text);
  if (prefetchOn.checked && cache.has(key)) return cache.get(key);
  const entry = { done: false, via };
  entry.promise = respond(text, current, { delay: +delayInput.value }).then((spec) => { entry.done = true; return spec; });
  entry.promise.catch(() => cache.delete(key)); // do not keep failed requests
  if (prefetchOn.checked) cache.set(key, entry);
  return entry;
}

const VIA = { hover: t('마우스 올림', 'hover'), touch: t('터치 시작', 'touch down'), auto: t('보이는 후보 자동', 'visible candidate') };

function prefetch(e) {
  if (!prefetchOn.checked || busy) return;
  const text = e.target.closest?.('[data-say]')?.dataset.say;
  const via = e.type === 'pointerdown' ? 'touch' : 'hover';
  if (text && !cache.has(keyOf(text))) fetchSpec(text, via);
}
stage.addEventListener('pointerover', prefetch);
stage.addEventListener('focusin', prefetch);
// Mobile 1: start the request on touch down (gains the time until lift-off becomes a click)
stage.addEventListener('pointerdown', prefetch);

// Mobile 2: no hover, so prefetch the first few visible candidates when the browser is idle
const autoPrefetch = $('opt-auto');
autoPrefetch.checked = matchMedia('(hover: none)').matches; // on by default on touch devices
const AUTO_MAX = 2; // max auto requests per screen (a direct cost with a real AI)
const saveData = () => navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '');
const whenIdle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1000 }) : setTimeout(f, 200));
let observer = null;

function scheduleAutoPrefetch() {
  observer?.disconnect();
  if (!prefetchOn.checked || !autoPrefetch.checked || saveData()) return; // skip on data saver or slow networks
  const visible = new Set();
  let used = 0;
  let timer;
  const run = () => whenIdle(() => {
    if (busy) return;
    for (const n of stage.querySelectorAll('[data-say]')) { // DOM order = top of the screen first
      if (used >= AUTO_MAX) break;
      if (!visible.has(n) || cache.has(keyOf(n.dataset.say))) continue;
      fetchSpec(n.dataset.say, 'auto');
      used++;
    }
  });
  observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    clearTimeout(timer);
    timer = setTimeout(run, 300); // only after scrolling stops
  }, { threshold: 0.6 });
  stage.querySelectorAll('[data-say]').forEach((n) => observer.observe(n));
}
autoPrefetch.addEventListener('change', scheduleAutoPrefetch);

// ── Optimistic transition: before the AI answers, show the next screen's skeleton from what is already known ──
const SKELETON_OPTIONS = { ...defaultSkeleton, tail: [{ type: 'Input', role: 'primaryInput', props: { placeholder: t('AI가 화면을 구성하는 중…', 'The AI is composing the screen…') } }] };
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
    rt.show(prepare(spec), first == null ? { source } : {}); // do not block input until the animation ends
    timing.textContent = t(`첫 반응 ${Math.round(first ?? full)}ms · 완성 ${Math.round(full)}ms`, `First response ${Math.round(first ?? full)}ms · complete ${Math.round(full)}ms`)
      + (entry.via !== 'click' ? t(` (프리페치${ready ? ' 적중' : ' 진행 중이던 요청 사용'}: ${VIA[entry.via]})`, ` (prefetch ${ready ? 'hit' : 'request already under way'}: ${VIA[entry.via]})`) : '');
  } catch (error) {
    // If the AI call fails, go back from the skeleton screen to the original one.
    if (first != null && current) rt.show(prepare(current), { intent: 'back' });
    timing.textContent = t(`실패: ${error.message}`, `Failed: ${error.message}`);
  } finally {
    busy = false;
    document.body.classList.remove('thinking');
  }
}

// Browser back/forward use the same morph transition.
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
  toggle.textContent = open ? t('DSL 닫기', 'Hide DSL') : t('DSL 보기', 'Show DSL');
});

const showDelay = () => { delayLabel.textContent = `${delayInput.value}ms`; };
delayInput.addEventListener('input', () => { showDelay(); cache.clear(); });
prefetchOn.addEventListener('change', () => { cache.clear(); scheduleAutoPrefetch(); });
showDelay();

if (useLLM) {
  // With a real AI each prefetch is one API call, so it is off by default. The delay slider is for the mock AI only.
  prefetchOn.checked = false;
  autoPrefetch.checked = false;
  delayInput.disabled = true;
  delayLabel.textContent = t('실제 AI', 'real AI');
  timing.textContent = t('실제 Claude 연결됨 · 화면마다 API 요금이 듭니다', 'Connected to a real Claude model · every screen costs an API call');
}

respond(says().home, null).then((spec) => {
  history.replaceState({ spec, i: 0 }, '');
  rt.show(prepare(spec), { intent: 'swap' });
}).catch((error) => { timing.textContent = t(`첫 화면 실패: ${error.message}`, `First screen failed: ${error.message}`); });
