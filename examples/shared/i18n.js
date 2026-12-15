// Language for the samples: English, or Korean with ?lang=ko (the Korean page, /ko/, links that way). Node (tests) gets English
// unless SAMPLE_LANG=ko is set.
const pick = () => {
  if (typeof location !== 'undefined') return new URLSearchParams(location.search).get('lang');
  return (typeof process !== 'undefined' && process.env.SAMPLE_LANG) || 'en';
};
export const lang = pick() === 'ko' ? 'ko' : 'en';
export const t = (ko, en) => (lang === 'ko' ? ko : en);

// Static text in index.html is English; an element with data-ko carries its Korean text.
export function applyLang() {
  document.documentElement.lang = lang;
  if (lang !== 'ko') return;
  // In Korean, "all samples" goes back to the Korean page.
  for (const a of document.querySelectorAll('a[href="../"]')) a.href = '../../ko/';
  for (const el of document.querySelectorAll('[data-ko]')) el.textContent = el.dataset.ko;
  for (const el of document.querySelectorAll('[data-ko-label]')) el.setAttribute('aria-label', el.dataset.koLabel);
  for (const el of document.querySelectorAll('[data-ko-placeholder]')) el.setAttribute('placeholder', el.dataset.koPlaceholder);
}
