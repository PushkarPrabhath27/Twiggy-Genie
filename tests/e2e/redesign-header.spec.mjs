import { test, expect } from '@playwright/test';

test('mobile navigation opens Genie, cart and account without covering the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(nav).toBeVisible();
  const bounds = await nav.boundingBox();
  expect(bounds?.y + bounds?.height).toBeLessThanOrEqual(844);
  expect(bounds?.height).toBeGreaterThanOrEqual(68);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await nav.getByRole('button', { name: 'Search' }).click();
  await expect(page.locator('.tg-search-bar input')).toBeFocused();
  await nav.getByRole('button', { name: 'Open Genie chat' }).click();
  await expect(page.getByRole('dialog', { name: 'Genie chat' })).toBeVisible();
  await expect(nav).toBeHidden();
  await page.getByRole('dialog', { name: 'Genie chat' }).getByRole('button', { name: 'Close Genie chat' }).click();

  await nav.getByRole('button', { name: /^Cart 0$/ }).click();
  await expect(page.getByRole('dialog', { name: 'Order summary' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav.getByRole('button', { name: /^Cart 0$/ })).toBeFocused();

  await nav.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('dialog', { name: 'Account and profile' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav).toBeVisible();
});

test('floating header yields on downward scroll and returns on upward scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const header = page.locator('.tg-header');
  await expect(header).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 950));
  await expect(header).toHaveClass(/is-hidden/);
  await page.evaluate(() => window.scrollTo(0, 650));
  await expect(header).not.toHaveClass(/is-hidden/);
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeHidden();
});
