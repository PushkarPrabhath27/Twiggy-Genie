import { test, expect } from '@playwright/test';

test('inline introduction is skippable and appears only once per session', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Hold only the automatic introduction timer so the skip path stays testable under CI load.
  await page.addInitScript(() => {
    const schedule = window.setTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => delay === 180 ? 0 : schedule(callback, delay, ...args);
  });
  await page.goto('/', { waitUntil: 'commit' });
  const splash = page.locator('#tg-splash');
  await expect(splash).toBeVisible();
  await expect(page.getByText('Waking the Genie…')).toBeVisible();
  await page.getByRole('button', { name: 'Skip introduction' }).click();
  await expect(splash).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('twiggy:splash-seen'))).toBe('1');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(splash).toHaveCount(0);
});

test('introduction visually clears within 900ms and removes itself', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#tg-splash')).toBeHidden({ timeout: 900 });
  await expect(page.locator('#tg-splash')).toHaveCount(0, { timeout: 2000 });
  await expect(page.locator('#root')).toHaveCount(1);
});

test('reduced motion introduction has no repeating animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const animation = await page.evaluate(() => {
    const flame = document.createElement('div');
    flame.className = 'tg-splash-flame';
    document.body.append(flame);
    const name = getComputedStyle(flame).animationName;
    flame.remove();
    return name;
  });
  expect(animation).toBe('none');
  await expect(page.locator('#tg-splash')).toHaveCount(0, { timeout: 900 });
});
