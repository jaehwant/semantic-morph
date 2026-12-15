import { test, expect } from '@playwright/test';

const watch = (page) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

test('the first screen is in the HTML the server sends', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('Desk lamp');
  expect(html).toContain('data-screen="orders"');
  expect(html).toMatch(/view-transition-name:\s*r-order-1042/); // the role is already a name, ready for the first morph
});

test('a pressed order morphs into the heading of its screen, and back', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/');
  const stage = page.locator('#stage');
  await expect(stage).toHaveAttribute('data-screen', 'orders');

  // Catch the morph while it runs: the pressed card and the heading share one view-transition group.
  await stage.getByRole('button', { name: /Desk lamp/ }).click();
  await page.waitForFunction(() => document.getAnimations().some((a) => a.effect?.pseudoElement === '::view-transition-group(r-order-1042)'));
  await expect(stage).toHaveAttribute('data-screen', 'order');
  await expect(stage.locator('header.hero h1')).toHaveText('Desk lamp');
  await expect(page.locator('#status')).toContainText('carried over');
  // Focus followed the card to the heading it became.
  await expect.poll(() => page.evaluate(() => document.activeElement?.className)).toBe('hero');

  await stage.getByRole('button', { name: 'Back to orders' }).click();
  await expect(stage).toHaveAttribute('data-screen', 'orders');
  await expect(stage.locator('button.card')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('moving to another route and back leaves the stage working', async ({ page }) => {
  const errors = watch(page);
  await page.goto('/');
  await page.locator('#stage').getByRole('button', { name: /Standing mat/ }).click();
  await expect(page.locator('#stage')).toHaveAttribute('data-screen', 'order');

  // The route change is animated by React's <ViewTransition> in the layout, not by the stage.
  await page.waitForFunction(() => !document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith('::view-transition'))); // the stage's morph is over
  await page.evaluate(() => { window.sawRouteTransition = false; const tick = () => { if (document.getAnimations().some((a) => a.effect?.pseudoElement?.startsWith('::view-transition'))) window.sawRouteTransition = true; requestAnimationFrame(tick); }; tick(); });
  await page.getByRole('link', { name: 'About this example' }).click();
  await expect(page.getByRole('heading', { name: 'About this example' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.sawRouteTransition)).toBe(true);
  await page.getByRole('link', { name: 'Orders' }).click();

  const stage = page.locator('#stage');
  await expect(stage).toHaveAttribute('data-screen', 'orders'); // a fresh stage starts from the first screen
  await stage.getByRole('button', { name: /Monitor arm/ }).click();
  await expect(stage.locator('header.hero h1')).toHaveText('Monitor arm');
  expect(errors).toEqual([]);
});
