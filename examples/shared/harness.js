// Shared wiring for the samples. A sample supplies three things:
//   catalog.js → which components the AI may use, and how they look
//   agent.js   → what the AI answers (a mock here)
//   index.html → the page around the stage
// and calls boot(). The harness shows a skeleton screen while the answer is on its way,
// then morphs into the real screen.
import { createRuntime, skeletonSpec } from '../../packages/core/src/index.js';
import { t, applyLang } from './i18n.js';

const LAB = () => `
  <summary>${t('샘플 조작', 'Sample controls')}</summary>
  <div class="row">
    <label>${t('AI 응답 지연', 'AI response delay')} <input data-lab="delay" type="range" min="0" max="3000" step="100" value="900"> <output data-lab="delay-out">0.9 s</output></label>
    <label><input data-lab="strip" type="checkbox"> ${t('role 빼기 (추론만으로 잇기)', 'Strip roles (link by inference only)')}</label>
  </div>
  <pre data-lab="links" aria-label="${t('방금 전환에서 이어진 요소', 'Elements linked in the last transition')}"></pre>`;

export async function boot({ stage, lab, catalog, typePairs, skeleton, respond, instant = /^(start over|show all|back to overview|home|처음으로|전체 보기|개요로 돌아가기)$/i }) {
  applyLang();
  // ?slow=1 slows the morph down so it can be watched (handy for talks and screen recordings).
  if (new URLSearchParams(location.search).has('slow')) document.documentElement.classList.add('slow');

  let delay = () => 900, roles = () => true, report = () => {};
  if (lab) {
    lab.innerHTML = LAB(); // constant markup, no user data
    const q = (name) => lab.querySelector(`[data-lab="${name}"]`);
    delay = () => +q('delay').value;
    roles = () => !q('strip').checked;
    q('delay').addEventListener('input', (e) => { q('delay-out').textContent = `${(e.target.value / 1000).toFixed(1)} s`; });
    report = (text) => { q('links').textContent = text; };
  }

  let busy = false;
  const rt = createRuntime(stage, {
    catalog, typePairs, onSay: say,
    onRender: (spec, info) => report(
      spec.id === 'pending' ? t('응답을 기다리는 중…', 'Waiting for the answer…')
        : info.pairs.length ? info.pairs.map((p) => `${p.from} → ${p.to} (${p.how === 'explicit' ? 'role' : `inferred ${p.score}`})`).join('\n')
          : t('이어진 요소 없음', 'Nothing linked')),
  });

  async function say(text, source) {
    if (busy) return;
    busy = true;
    try {
      // Going back needs no answer from the AI, so it skips the skeleton and the delay.
      if (instant.test(text)) return await rt.show(await respond(text, { delay: 0, roles: roles() }), { source });
      const pending = respond(text, { delay: delay(), roles: roles() });
      const pressed = rt.blockOf(source);
      if ((pressed && skeleton.keep?.(pressed)) || source?.tagName === 'FORM') {
        // A pressed card or a typed question: do not wait. Take what we already know and move there first.
        await rt.show(skeletonSpec(text, pressed, skeleton), { source });
        await rt.show(await pending);
      } else {
        // A chip refines the screen in place (filter, date range), so the current elements must stay
        // to be linked to the next screen. Mark the chip as waiting instead of clearing the screen.
        source?.classList.add('is-waiting');
        try { await rt.show(await pending, { source }); } finally { source?.classList.remove('is-waiting'); }
      }
    } finally { busy = false; }
  }

  await rt.show(await respond('', { delay: 0 }));
  return { say };
}
