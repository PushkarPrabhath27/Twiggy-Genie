import { test, expect } from '@playwright/test';

test('hero uses the new message and real local food photos on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Craving? Just say it.' })).toBeVisible();
  await expect(page.getByText('Cravings, verified & delivered.', { exact: false })).toBeVisible();
  const photos = page.locator('.hero-food-pair img');
  await expect(photos).toHaveCount(2);
  await photos.first().scrollIntoViewIfNeeded();
  for (const image of await photos.all()) {
    await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    await expect(image).toHaveAttribute('src', /\.webp$/);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('example text pauses on search focus and stays static with reduced motion', async ({ page }) => {
  await page.goto('/');
  const example = page.locator('.hero-example strong');
  await page.getByRole('textbox', { name: 'Search dishes or restaurants' }).focus();
  const focusedText = await example.textContent();
  await page.waitForTimeout(1600);
  await expect(example).toHaveText(focusedText);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(example).toHaveText('spicy paneer under ₹250');
  await page.waitForTimeout(400);
  await expect(example).toHaveText('spicy paneer under ₹250');
});

test('example animation pauses when the hero scrolls offscreen', async ({ page }) => {
  await page.goto('/');
  const example = page.locator('.hero-example strong');
  await page.locator('footer').scrollIntoViewIfNeeded();
  await expect.poll(() => example.evaluate(node => node.getBoundingClientRect().bottom < 0)).toBe(true);
  const offscreenText = await example.textContent();
  await page.waitForTimeout(1200);
  await expect(example).toHaveText(offscreenText);
  await example.scrollIntoViewIfNeeded();
  await expect.poll(() => example.textContent(), { timeout: 4000 }).not.toBe(offscreenText);
});
