// Wiring for the full-screen samples (project, analytics). The page is an app shell; the stage is the part an
// AI composes. Everything that can be pressed, inside or outside the stage, says something to the agent,
// and the agent answers with the next screen.
import { createRuntime, h } from '../../packages/core/src/index.js';
import { t, applyLang } from './i18n.js';

const DELAY = 350; // the mock answers quickly: these samples are about the morph, not the wait

export async function bootApp({ catalog, typePairs, respond }) {
  applyLang();
  const $ = (id) => document.getElementById(id);
  const stage = $('stage'), status = $('status'), tips = $('tips');
  const on = (id) => $(id)?.checked ?? true;
  $('opt-slow')?.addEventListener('change', (e) => document.documentElement.classList.toggle('slow', e.target.checked));
  if (new URLSearchParams(location.search).has('slow') && $('opt-slow')) { $('opt-slow').checked = true; document.documentElement.classList.add('slow'); }

  const rt = createRuntime(stage, {
    catalog, typePairs, onSay: say,
    onRender: (spec, { pairs }) => {
      const byRole = pairs.filter((p) => p.how === 'explicit').length;
      status.textContent = !on('opt-morph') ? t('모핑 끔: 화면 전체를 바꿈', 'Morph off: the whole screen is replaced')
        : t(`이어진 요소 ${pairs.length}개 (role ${byRole} · 추론 ${pairs.length - byRole})`, `${pairs.length} elements carried over (role ${byRole} · inferred ${pairs.length - byRole})`);
    },
  });

  let busy = false;
  async function say(text, source) {
    if (busy || !text) return;
    busy = true;
    document.body.classList.add('is-thinking');
    try { await show(await respond(text, { delay: DELAY, roles: on('opt-roles') }), source); } finally {
      busy = false;
      document.body.classList.remove('is-thinking');
    }
  }

  async function show(spec, source) {
    // "Morph off" shows what a generative UI does without matching: the browser API is hidden for this one call.
    const off = !on('opt-morph');
    if (off) Object.defineProperty(document, 'startViewTransition', { value: undefined, configurable: true });
    for (const b of document.querySelectorAll('.app-nav[data-nav]')) b.classList.toggle('is-on', b.dataset.nav === spec.nav);
    tips.replaceChildren(...(spec.suggest || []).map((s) => h('button', { type: 'button', class: 'app-tip', onclick: () => say(s) }, s)));
    try { await rt.show(spec, { source }); } finally { if (off) delete document.startViewTransition; }
  }

  // The shell talks to the agent too: nav items and the ask box.
  for (const b of document.querySelectorAll('.app-nav[data-say]')) b.addEventListener('click', () => say(t(b.dataset.sayKo || b.dataset.say, b.dataset.say)));
  $('ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const field = $('ask-field');
    say(field.value.trim());
    field.value = '';
  });

  await show(await respond('', { delay: 0, roles: on('opt-roles') }));
  return { say };
}
