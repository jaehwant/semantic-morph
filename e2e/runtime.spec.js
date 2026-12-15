import { test, expect } from '@playwright/test';

const card = (title, role) => ({ type: 'Card', role, props: { title } });
const hero = (title, role) => ({ type: 'Hero', role, props: { title } });
const input = { type: 'Input', props: { placeholder: 'Ask' } };

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  await page.goto('/e2e/fixture.html');
  await page.waitForFunction(() => window.ready);
});

// Starts show() without waiting for it and returns once view-transition groups are animating.
async function showAndCatch(page, spec, options) {
  await page.evaluate(([s, o]) => { window.pending = window.rt.show(s, o); }, [spec, options]);
  await page.waitForFunction(() => Object.keys(window.groups()).length > 0);
  return page.evaluate(() => ({ groups: window.groups(), stage: window.stageAnimations(), vt: document.documentElement.dataset.vt }));
}
const settle = (page) => page.evaluate(() => window.pending);
const supported = (page) => page.evaluate(() => typeof document.startViewTransition === 'function');

test('a pair linked by role morphs, and only the stage animates by intent', async ({ page }) => {
  test.skip(!(await supported(page)), 'no View Transitions API in this browser');
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Shipping', 'topic'), input] });
  const mid = await showAndCatch(page, { id: 'b', transition: 'drill', blocks: [hero('Shipping', 'topic'), input] });

  expect(Object.keys(mid.groups)).toContain('r-topic');
  expect(mid.groups['r-topic']).toBe(550); // the timing from transitions.css reached the pair
  expect(mid.vt).toBe('drill');
  expect(Object.keys(mid.groups).some((n) => n.startsWith('sm-stage-'))).toBe(true);
  expect(mid.stage).toEqual(expect.arrayContaining(['vt-out-left', 'vt-in-right']));
  expect(mid.groups['host-banner']).not.toBe(550); // the host page's own element keeps the browser default

  await settle(page);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('stage')).viewTransitionName)).toBe('none');
  expect(await page.evaluate(() => document.documentElement.dataset.vt)).toBeUndefined();
  await expect(page.locator('#stage')).toHaveAttribute('data-screen', 'b');
});

test('a pair found by inference morphs under a fresh name', async ({ page }) => {
  test.skip(!(await supported(page)), 'no View Transitions API in this browser');
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Weekly report'), input] });
  const mid = await showAndCatch(page, { id: 'b', blocks: [card('Weekly report · draft'), input] });
  expect(Object.keys(mid.groups).filter((n) => n.startsWith('auto-')).length).toBe(2);
  await settle(page);
  const report = await page.evaluate(() => window.reports.at(-1));
  expect(report.pairs.map((p) => p.how)).toEqual(['inferred', 'inferred']);
});

test('roles written in Korean stay distinct and morph', async ({ page }) => {
  test.skip(!(await supported(page)), 'no View Transitions API in this browser');
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('공지', '공지'), card('휴가', '휴가')] });
  const names = await page.evaluate(() => [...document.getElementById('stage').children].map((n) => getComputedStyle(n).viewTransitionName));
  expect(names).toEqual(['r-공지', 'r-휴가']);
  const mid = await showAndCatch(page, { id: 'b', blocks: [hero('휴가 신청', '휴가')] });
  expect(Object.keys(mid.groups)).toContain('r-휴가');
  await settle(page);
  expect(await page.evaluate(() => window.reports.at(-1).pairs)).toHaveLength(1);
});

test('overlapping show() calls end on the newest screen, each matched against the one before', async ({ page }) => {
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Weekly report'), input] });
  const result = await page.evaluate(async ([b, c]) => {
    const started = performance.now();
    const first = window.rt.show(b, { intent: 'drill' });
    const second = window.rt.show(c, { intent: 'back' });
    const seen = [];
    const timer = setInterval(() => seen.push(document.documentElement.dataset.vt), 30);
    await Promise.all([first, second]);
    clearInterval(timer);
    return { ms: performance.now() - started, seen: [...new Set(seen.filter(Boolean))], vt: document.documentElement.dataset.vt ?? null };
  }, [{ id: 'b', blocks: [hero('Weekly report'), input] }, { id: 'c', blocks: [card('Weekly report'), input] }]);

  await expect(page.locator('#stage')).toHaveAttribute('data-screen', 'c');
  expect(result.vt).toBeNull();
  expect(result.ms).toBeLessThan(1000); // the first morph was cut short instead of running in full before the second
  if (await supported(page)) expect(result.seen.at(-1)).toBe('back'); // the newest call kept its own intent
  const reports = await page.evaluate(() => window.reports.map((r) => [r.id, r.pairs.length]));
  expect(reports).toEqual([['a', 0], ['b', 2], ['c', 2]]);
});

test('an error thrown while rendering rejects show() and keeps the screen', async ({ page }) => {
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('One')] });
  const message = await page.evaluate(async () => {
    try { await window.rt.show({ id: 'bad', blocks: [{ type: 'Card', props: { title: 'One' } }, { type: 'List', props: { items: 'not a list' } }] }); return null; }
    catch (e) { return String(e.message); }
  });
  expect(message).toBeTruthy();
  await expect(page.locator('#stage')).toHaveAttribute('data-screen', 'a');
  await expect(page.locator('#stage > *')).toHaveCount(1);
  await page.evaluate((s) => window.rt.show(s), { id: 'c', blocks: [card('One')] });
  await expect(page.locator('#stage')).toHaveAttribute('data-screen', 'c');
});

test('malformed blocks are skipped and the rest is shown', async ({ page }) => {
  await page.evaluate(() => window.rt.show({ id: 'm', blocks: [null, 'x', { type: 'Nope' }, { type: 'Card', props: { title: 2026 } }, { type: 'Grid', children: {} }] }));
  await expect(page.locator('#stage .card')).toHaveCount(1);
});

test('two stages on one page do not produce the same name', async ({ page }) => {
  const names = await page.evaluate(async ([a, b]) => {
    await window.rt.show(a); await window.rt2.show(a);
    await Promise.all([window.rt.show(b), window.rt2.show(b)]);
    return [...document.querySelectorAll('#stage > *, #stage2 > *')].map((n) => getComputedStyle(n).viewTransitionName).filter((n) => n !== 'none');
  }, [{ id: 'a', blocks: [card('Weekly report'), input] }, { id: 'b', blocks: [card('Weekly report · draft'), input] }]);
  expect(names.length).toBe(4);
  expect(new Set(names).size).toBe(4);
});

test('with reduced motion the screen changes without a transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Shipping', 'topic')] });
  const groups = await page.evaluate((s) => { const p = window.rt.show(s); const g = Object.keys(window.groups()); return p.then(() => g); }, { id: 'b', blocks: [hero('Shipping', 'topic')] });
  expect(groups).toEqual([]);
  await expect(page.locator('#stage')).toHaveAttribute('data-screen', 'b');
});

test('without the View Transitions API the screen still changes', async ({ page }) => {
  await page.addInitScript(() => { delete Document.prototype.startViewTransition; });
  await page.goto('/e2e/fixture.html');
  await page.waitForFunction(() => window.ready);
  expect(await supported(page)).toBe(false);
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Shipping', 'topic'), input] });
  await page.evaluate((s) => window.rt.show(s, { intent: 'drill' }), { id: 'b', blocks: [hero('Shipping', 'topic'), input] });
  await expect(page.locator('#stage')).toHaveAttribute('data-screen', 'b');
  await expect(page.locator('#stage .hero')).toHaveCount(1);
});

// Focus. The screen change replaces the DOM, so without care focus falls back to <body>.
const focused = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return { tag: a.tagName, id: a.id, connected: a.isConnected, inStage: document.getElementById('stage').contains(a), role: a.closest('[data-role]')?.dataset.role ?? null, cls: a.className };
});

test('focus on a pressed element follows it to the element it became', async ({ page }) => {
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Shipping', 'topic'), card('Returns', 'other'), input] });
  await page.locator('#stage button.card').first().focus();
  await page.evaluate((s) => window.rt.show(s), { id: 'b', transition: 'drill', blocks: [hero('Shipping', 'topic'), input] });
  const f = await focused(page);
  expect(f).toMatchObject({ tag: 'HEADER', connected: true, inStage: true, role: 'topic' });
  expect(await page.evaluate(() => document.activeElement.getAttribute('tabindex'))).toBe('-1'); // a heading takes focus only from script
});

test('focus in the input stays in the input of the next screen', async ({ page }) => {
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Shipping', 'topic'), input] });
  await page.locator('#stage input').focus();
  await page.evaluate((s) => window.rt.show(s), { id: 'b', blocks: [hero('Shipping', 'topic'), { type: 'Input', props: { placeholder: 'Ask about shipping' } }] });
  const f = await focused(page);
  expect(f).toMatchObject({ tag: 'INPUT', connected: true, inStage: true });
  expect(await page.evaluate(() => document.activeElement.placeholder)).toBe('Ask about shipping');
});

test('focus on an element that has no counterpart moves to the stage, not to the page', async ({ page }) => {
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Shipping', 'topic'), card('Returns', 'other')] });
  await page.locator('#stage button.card').nth(1).focus();
  await page.evaluate((s) => window.rt.show(s), { id: 'b', blocks: [{ type: 'Answer', props: { text: 'Something else entirely, with no card in it' } }] });
  expect(await focused(page)).toMatchObject({ tag: 'MAIN', id: 'stage' });
});

test('focus outside the stage is left where it is, and keepFocus: false turns the behavior off', async ({ page }) => {
  await page.evaluate((s) => window.rt.show(s), { id: 'a', blocks: [card('Shipping', 'topic')] });
  await page.evaluate(() => { const b = document.createElement('button'); b.id = 'outside'; b.textContent = 'Host button'; document.body.append(b); b.focus(); });
  await page.evaluate((s) => window.rt.show(s), { id: 'b', blocks: [hero('Shipping', 'topic')] });
  expect(await focused(page)).toMatchObject({ tag: 'BUTTON', id: 'outside' });

  await page.evaluate(async (s) => {
    const stage = document.getElementById('stage2');
    const rt = window.sm.createRuntime(stage, { keepFocus: false });
    await rt.show(s[0]);
    stage.querySelector('button.card').focus();
    await rt.show(s[1]);
  }, [{ id: 'a', blocks: [card('Shipping', 'topic')] }, { id: 'b', blocks: [hero('Shipping', 'topic')] }]);
  expect((await focused(page)).tag).toBe('BODY');
});
