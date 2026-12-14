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
  expect(errors).toEqual([]);
});
