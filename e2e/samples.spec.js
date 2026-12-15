import { test, expect } from '@playwright/test';

// The samples run end to end in a real browser with no console errors.
function watch(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
// The samples take no new input while a screen change is still running.
const idle = (page) => page.waitForFunction(() => !document.documentElement.dataset.vt && !document.querySelector('.is-waiting'));

test('work home: naming a job turns the home into a screen for it, in Korean', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/examples/workspace/?lang=ko');
  const stage = page.locator('#stage');
  await expect(stage.locator('.ws-tile').first()).toBeVisible();
  await stage.locator('form input').fill('오후 회의 준비해야 해');
  await stage.locator('form input').press('Enter');
  await expect(stage).toHaveAttribute('data-screen', /task-meeting/, { timeout: 10000 });
  await expect(stage.locator('.ws-card')).toHaveCount(2);
  await idle(page);
  await stage.locator('form input').fill('크리스마스에 휴가 쓰고 싶어');
  await stage.locator('form input').press('Enter');
  await expect(stage).toHaveAttribute('data-screen', /task-leave/, { timeout: 10000 });
  await idle(page);
  await stage.getByRole('button', { name: '이대로 신청하기' }).click();
  await expect(stage.locator('.ws-notice')).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});

test('customer support demo (default catalog): a pressed card opens its screen', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/examples/vanilla/');
  const stage = page.locator('#stage');
  await stage.locator('button.card').first().click();
  await expect(stage).toHaveAttribute('data-screen', 'qna', { timeout: 10000 });
  await expect(stage.locator('.hero')).toBeVisible();
  expect(errors).toEqual([]);
});

test('React adapter: a pressed card opens its screen', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/examples/react/');
  const stage = page.locator('[data-screen]');
  await expect(stage).toHaveAttribute('data-screen', 'home', { timeout: 15000 });
  await stage.locator('button.card').first().click();
  await expect(stage).toHaveAttribute('data-screen', 'qna', { timeout: 10000 });
  await expect(page.locator('[style*="view-transition-name: r-nav-qna"]')).toHaveCount(1);
  // The pressed card was replaced: focus is on the element it became, not back on <body>.
  await expect.poll(() => page.evaluate(() => document.querySelector('[data-screen]').contains(document.activeElement))).toBe(true);
  expect(errors).toEqual([]);
});

// The full-screen samples: the status line reports how many elements were carried over.
const ready = (page) => page.waitForFunction(() => !document.documentElement.dataset.vt && !document.body.classList.contains('is-thinking'));
const status = (page) => page.locator('#status');

test('project workspace: every task moves between the board, the timeline and the table', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1360, height: 860 });
  await page.goto('/examples/project/?lang=en');
  const stage = page.locator('#stage');
  await expect(stage.locator('.pm-card')).toHaveCount(24);
  await ready(page);
  await page.locator('[data-nav="timeline"]').click();
  await expect(stage.locator('.pm-bar')).toHaveCount(24);
  await expect(status(page)).toHaveText('25 elements carried over (role 25 · inferred 0)');
  await ready(page);
  // With every role stripped the same tasks are linked by inference.
  await page.locator('#opt-roles').uncheck();
  await page.locator('[data-nav="table"]').click();
  await expect(stage.locator('.pm-row:not(.pm-th)')).toHaveCount(24);
  await expect(status(page)).toHaveText('25 elements carried over (role 0 · inferred 25)');
  await ready(page);
  await page.locator('#opt-roles').check();
  await page.locator('#ask-field').fill('What is at risk?');
  await page.locator('#ask-field').press('Enter');
  await expect(stage.locator('.pm-row:not(.pm-th)')).toHaveCount(5);
  await ready(page);
  await stage.getByRole('button', { name: /Billing API v2/ }).click();
  await expect(stage.locator('.pm-page strong')).toHaveText('Billing API v2');
  await ready(page);
  // Morph off: the screen still changes, and nothing is animated.
  await page.locator('#opt-morph').uncheck();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(status(page)).toHaveText('Morph off: the whole screen is replaced');
  await expect(stage.locator('.pm-row:not(.pm-th)')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('analytics workspace: a question turns the overview into an investigation, and a finding opens', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1360, height: 860 });
  await page.goto('/examples/analytics/?lang=en');
  const stage = page.locator('#stage');
  await expect(stage.locator('.an-kpi')).toHaveCount(6);
  await ready(page);
  await page.getByRole('button', { name: 'Why did revenue drop?' }).click();
  await expect(stage.locator('.an-finding')).toHaveCount(3);
  await expect(stage.locator('.an-row')).toHaveCount(11); // the three findings left their panels
  await expect(status(page)).toHaveText('21 elements carried over (role 21 · inferred 0)');
  await expect(page.locator('[style*="view-transition-name: r-c-paid"]')).toHaveCount(1);
  await ready(page);
  await stage.getByRole('button', { name: /Paid search/ }).click();
  await expect(stage.locator('.an-rowfocus .an-value')).toHaveText('Paid search');
  await expect(stage.locator('.an-chip')).toHaveCount(6);
  await ready(page);
  await page.locator('[data-nav="overview"]').click();
  await expect(stage.locator('.an-kpi')).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('replay: a recorded model answer is drawn block by block and ends on the recorded screen', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1360, height: 860 });
  await page.goto('/examples/replay/?lang=en');
  const stage = page.locator('#stage'), play = page.locator('#play');
  await expect(stage.locator('.hero')).toBeVisible();
  await expect(play).toBeEnabled();
  await page.locator('#pace').selectOption('3');
  await stage.locator('.rp-press').click(); // the element the recorded person pressed
  await expect(stage).toHaveAttribute('data-screen', 'pending');
  await expect(status(page)).toHaveText(/blocks arrived/);
  await expect(status(page)).toHaveText(/carried over from the previous screen/, { timeout: 20000 });
  await expect(stage).not.toHaveAttribute('data-screen', 'pending');
  await expect(stage.locator('.skeleton')).toHaveCount(0);
  // The rest of the conversation, all at once, from the recording made without the role guide.
  await page.locator('[data-rec="noroles"]').click();
  await expect(play).toBeEnabled();
  await page.locator('#pace').selectOption('0');
  for (let i = 0; i < 8; i++) { await play.click(); await expect(page.locator('#log li.is-done')).toHaveCount(i + 1, { timeout: 10000 }); }
  await expect(play).toBeDisabled();
  await expect(page.locator('#log small').first()).toHaveText(/role 0 · inferred/);
  expect(errors).toEqual([]);
});

test('work home, full screen: a sentence draws its screen block by block, and the state changes what is offered', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1360, height: 860 });
  await page.goto('/examples/home/?lang=en');
  const stage = page.locator('#stage'), tips = page.locator('#tips button');
  await expect(stage.locator('.ws-tile').first()).toBeVisible();
  await ready(page);
  await expect(tips.first()).toHaveText('What should I do first today?');

  // Typed: the sentence is echoed, the old screen stays dimmed underneath, and blocks arrive one after another.
  await page.locator('#ask-field').fill('I have to travel to Busan next week');
  await page.locator('#ask-field').press('Enter');
  await expect(stage).toHaveAttribute('data-screen', 'pending');
  await expect(stage.locator('.sm-bubble')).toHaveText('I have to travel to Busan next week');
  await expect(stage.locator('.ws-stale .ws-tile').first()).toBeVisible();
  await expect(status(page)).toHaveText(/blocks arrived/);
  await expect(status(page)).toHaveText('8 elements carried over from the previous screen (role 8 · inferred 0)', { timeout: 15000 });
  await ready(page);
  await expect(stage.locator('.ws-stale, .sm-skeleton, .sm-bubble')).toHaveCount(0);
  await expect(stage.locator('.ws-card')).toHaveCount(3);
  await expect(page.locator('#ask-field')).toHaveValue('');

  // An action changes the state, and the next screens follow it.
  await stage.getByRole('button', { name: 'Submit the travel request' }).click();
  await expect(stage.locator('.ws-notice')).toBeVisible({ timeout: 15000 });
  await ready(page);
  await expect(tips.filter({ hasText: 'Busan' })).toHaveCount(0);

  // Another visitor at another time: the home is composed again and other sentences are offered. Without roles.
  await page.locator('#opt-roles').uncheck();
  await page.locator('[data-ctx="persona:lead"]').click();
  await ready(page);
  await page.locator('[data-ctx="time:monthend"]').click();
  await expect(stage.locator('.ws-focus .ws-label')).toHaveText('Expenses');
  await ready(page);
  await expect(status(page)).toHaveText(/role 0 · inferred [1-9]/);
  await expect(tips.first()).toHaveText('I need to file this month’s expenses');
  await tips.filter({ hasText: 'Anything waiting for my approval?' }).click();
  await expect(stage).toHaveAttribute('data-screen', /lead-task-approval/, { timeout: 15000 });
  await ready(page);
  await expect(stage.locator('.ws-card')).toHaveCount(4);

  // Something the sample has no screen for.
  await page.locator('#ask-field').fill('Order me a pizza');
  await page.locator('#ask-field').press('Enter');
  await expect(stage.locator('.sm-answer').filter({ hasText: 'no menu for that' })).toBeVisible({ timeout: 15000 });
  await expect(stage.locator('.ws-stale')).toHaveCount(0, { timeout: 15000 });
  expect(errors).toEqual([]);
});

test.describe('language', () => {
  test.use({ locale: 'ko-KR' });
  test('samples are in English unless Korean is asked for, and the Korean page opens them in Korean', async ({ page }) => {
    const errors = watch(page);
    await page.goto('/');
    await expect(page).toHaveURL(/\/examples\/$/);
    await expect(page.locator('h1')).toHaveText(/^Say what you need/);
    await page.locator('a.is-main').click();
    await expect(page.locator('#tips button').first()).toHaveText('What should I do first today?');
    await page.goto('/ko/');
    await expect(page.locator('h1')).toHaveText(/화면이 새로 그려집니다/);
    await expect(page.locator('.shot img')).toHaveAttribute('src', /home\.ko\.gif/);
    await page.locator('a.is-main').click();
    await expect(page.locator('#tips button').first()).toHaveText('오늘 뭐부터 하면 돼?');
    await page.locator('.app-foot a').click();
    await expect(page).toHaveURL(/\/ko\/$/);
    await page.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/examples\/$/);
    expect(errors).toEqual([]);
  });
});
