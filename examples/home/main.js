// The work home as a full-screen app. Say a sentence, or change who is connecting, and the screen is composed
// again for that sentence and that state. The answer is drawn while it arrives (shared/stream.js): the blocks that
// have come in, a placeholder for the rest, and what is left of the previous screen until something replaces it.
import { createRuntime, describeBlocks, matchElements, h } from '../../packages/core/src/index.js';
import { catalog, typePairs } from '../workspace/catalog.js';
import { respond, setContext, sentences } from '../workspace/agent.js';
import { playStream } from '../shared/stream.js';
import { t, applyLang } from '../shared/i18n.js';

applyLang();
const $ = (id) => document.getElementById(id);
const stage = $('stage'), status = $('status'), field = $('ask-field');
const on = (id) => $(id).checked;
const HOME = t('처음으로', 'Home');
const context = { persona: 'member', last: 'none', time: 'morning' };
let current = null, busy = false;

const rt = createRuntime(stage, { catalog, typePairs, onSay: (text, source) => say(text, { source }) });
$('opt-slow').addEventListener('change', (e) => document.documentElement.classList.toggle('slow', e.target.checked));

// The ask box and the suggestions live in the app's top bar, so the ones inside the composed screen are left out.
const compose = async (said) => {
  const spec = await respond(said, { delay: 0, roles: on('opt-roles') });
  return { ...spec, blocks: spec.blocks.filter((b) => b.type !== 'Input' && b.type !== 'Chips') };
};

// "Morph off" shows what a generative UI does without matching: the browser API is hidden for this one call.
async function draw(spec, options) {
  const off = !on('opt-morph');
  if (off) Object.defineProperty(document, 'startViewTransition', { value: undefined, configurable: true });
  try { await rt.show(spec, options); } finally { if (off) delete document.startViewTransition; }
}

// typed: the sentence came from the ask box or a suggestion, so it is echoed while the answer arrives.
async function say(text, { typed = false, source, stream = true } = {}) {
  if (busy || (!text && current)) return;
  busy = true;
  document.body.classList.add('is-thinking');
  try {
    const next = await compose(text === HOME ? '' : text);
    if (current && stream) {
      document.documentElement.classList.add('is-streaming');
      const lead = typed ? [{ type: 'Bubble', props: { text } }] : [];
      await playStream(current, next, (screen) => draw(screen, { source }), {
        catalog, typePairs, lead, stale: 'Stale',
        onProgress: (n, all) => { status.textContent = t(`블록 ${n}/${all} 도착`, `${n} of ${all} blocks arrived`); },
      });
      document.documentElement.classList.remove('is-streaming');
    }
    const pairs = current ? matchElements(describeBlocks(current.blocks, catalog), describeBlocks(next.blocks, catalog), { typePairs }).pairs : [];
    await draw(next, current && stream ? {} : { source });
    const byRole = pairs.filter((p) => p.how === 'explicit').length;
    status.textContent = !current ? t('이 방문자에게 맞춰 짠 첫 화면', 'The first screen, composed for this visitor')
      : !on('opt-morph') ? t('모핑 끔: 화면 전체를 바꿈', 'Morph off: the whole screen is replaced')
      : t(`이전 화면에서 이어진 요소 ${pairs.length}개 (role ${byRole} · 추론 ${pairs.length - byRole})`, `${pairs.length} elements carried over from the previous screen (role ${byRole} · inferred ${pairs.length - byRole})`);
    current = next;
    stage.dataset.said = text || '';
  } finally {
    document.documentElement.classList.remove('is-streaming');
    document.body.classList.remove('is-thinking');
    busy = false;
    suggest();
  }
}

// Sentences this visitor might say now. They change with the state on the left and with what has been done.
function suggest() {
  $('tips').replaceChildren(...sentences().map((s) => h('button', { type: 'button', class: 'app-tip', onclick: () => { if (!busy) { field.value = s; say(s, { typed: true }); } } }, s)));
  for (const b of document.querySelectorAll('[data-ctx]')) { const [k, v] = b.dataset.ctx.split(':'); b.classList.toggle('is-on', context[k] === v); }
  if (!busy) field.value = '';
}

$('ask').addEventListener('submit', (e) => { e.preventDefault(); const v = field.value.trim(); if (v) say(v, { typed: true }); });
// A change of state composes the home again. Everything is already known, so nothing is streamed: the menus move.
for (const b of document.querySelectorAll('[data-ctx]')) b.addEventListener('click', () => {
  if (busy) return;
  const [k, v] = b.dataset.ctx.split(':');
  context[k] = v;
  setContext(context);
  say(HOME, { stream: false });
});

setContext(context);
say('');
