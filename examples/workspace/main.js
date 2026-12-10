import { boot } from '../shared/harness.js';
import { catalog, typePairs, skeleton } from './catalog.js';
import { respond, setContext, modelAgent } from './agent.js';
import { lang } from '../shared/i18n.js';

// ?agent=llm: a real model composes every screen after the first one. It needs the local server that holds
// the key (npm run dev:llm). The first screen comes from the rules so the page opens at once and for free.
const useModel = new URLSearchParams(location.search).get('agent') === 'llm';
const model = useModel ? modelAgent() : null;
const { say } = await boot({
  stage: document.getElementById('stage'), lab: document.getElementById('lab'), catalog, typePairs, skeleton,
  respond: (said, options) => (model && said ? model(said, options) : respond(said, options)),
  instant: useModel ? /(?!)/ : /^(처음으로|home)$/i,
});
if (useModel) document.querySelector('.note').textContent = lang === 'ko'
  ? '샘플입니다. 사람, 숫자, 문서는 지어낸 것입니다. 첫 화면 뒤로는 실제 모델이 화면을 짭니다. 화면 하나마다 API 요금이 듭니다.'
  : 'A sample. People, numbers and documents are made up. After the first screen, a real model composes every screen. Each screen costs an API call.';

// "Simulate a visit": change who is connecting and what they left unfinished, then compose the home again.
// The elements already on screen move to their new place and size.
const visit = document.getElementById('visit');
visit.addEventListener('change', () => {
  setContext(Object.fromEntries(new FormData(visit)));
  say(lang === 'ko' ? '처음으로' : 'Home');
});
