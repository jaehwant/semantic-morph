// Language for the samples: ?lang=ko or ?lang=en, otherwise the browser's language. Node (tests) gets English
// unless SAMPLE_LANG=ko is set.
const pick = () => {
  if (typeof location !== 'undefined') return new URLSearchParams(location.search).get('lang') || (navigator.language || '').slice(0, 2);
  return (typeof process !== 'undefined' && process.env.SAMPLE_LANG) || 'en';
};
export const lang = pick() === 'ko' ? 'ko' : 'en';
export const t = (ko, en) => (lang === 'ko' ? ko : en);

// Static text in index.html is English; an element with data-ko carries its Korean text.
export function applyLang() {
  document.documentElement.lang = lang;
  // Keep an explicitly chosen language when going back to the list.
  if (new URLSearchParams(location.search).has('lang')) for (const a of document.querySelectorAll('.crumbs a[href="../"]')) a.href = `../?lang=${lang}`;
  if (lang !== 'ko') return;
  for (const el of document.querySelectorAll('[data-ko]')) el.textContent = el.dataset.ko;
  for (const el of document.querySelectorAll('[data-ko-label]')) el.setAttribute('aria-label', el.dataset.koLabel);
  for (const el of document.querySelectorAll('[data-ko-placeholder]')) el.setAttribute('placeholder', el.dataset.koPlaceholder);
}
