import { test, expect } from '@playwright/test';

test('account dialog starts on the right tab, closes with Escape and restores focus', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Sign in', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Account and profile' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Log in' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('tab', { name: 'Log in' })).toBeFocused();
  await dialog.getByRole('tab', { name: 'Sign up' }).click();
  await expect(dialog.getByText('more characters needed')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Bengaluru' })).toHaveAttribute('aria-pressed', 'true');
  const close = dialog.getByRole('button', { name: 'Close account modal' });
  const create = dialog.getByRole('button', { name: 'Create account' });
  await close.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(create).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.getByRole('link', { name: 'Twiggy Genie home' }).focus();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('signed-in Profile opens on Profile even after visiting Log in', async ({ page }) => {
  await page.route('**/api/eval/token', route => route.fulfill({ json: { token: 'test-token' } }));
  await page.route('**/api/profile', route => route.fulfill({ json: {
    city: 'Mumbai', address_label: 'Home', diet: 'veg', allergens: ['peanut'], budget_inr: 500,
  } }));
  await page.route('**/api/cart', route => route.fulfill({ json: { lines: [], total_inr: 0, cart_version: 0 } }));
  await page.route('**/api/orders', route => route.fulfill({ json: { orders: [] } }));
  await page.route('**/api/restaurants?*', route => route.fulfill({ json: { restaurants: [] } }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  const trigger = page.getByRole('button', { name: 'Profile', exact: true });
  await expect(trigger).toBeVisible();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Account and profile' });
  await expect(dialog.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByRole('button', { name: 'Mumbai' })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('tab', { name: 'Log in' }).click();
  await dialog.getByRole('button', { name: 'Close account modal' }).click();
  await trigger.click();
  await expect(dialog.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
});

test('developer reference is collapsible and has no milestone labels', async ({ page }) => {
  await page.goto('/');
  const docs = page.locator('#docs');
  await expect(docs.locator('summary')).toHaveText(/For developers/);
  await expect(docs.getByRole('heading', { name: 'Commerce API & Remote MCP' })).toBeHidden();
  await docs.locator('summary').click();
  await expect(docs.getByRole('heading', { name: 'Commerce API & Remote MCP' })).toBeVisible();
  await expect(docs.getByRole('tab', { name: 'MCP Server' })).toHaveAttribute('aria-selected', 'true');
  await docs.getByRole('tab', { name: 'MCP Server' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(docs.getByRole('tab', { name: 'Commerce API' })).toHaveAttribute('aria-selected', 'true');
  await expect(docs).not.toContainText(/\bM[123]\b/);
});

test('account chips and developer disclosure stay within a 320px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Account and profile' });
  await dialog.getByRole('tab', { name: 'Sign up' }).click();
  const button = dialog.getByRole('button', { name: 'Eggetarian' });
  const chipBox = await button.boundingBox();
  expect(chipBox.x).toBeGreaterThanOrEqual(0);
  expect(chipBox.x + chipBox.width).toBeLessThanOrEqual(320);
  await dialog.getByRole('button', { name: 'Close account modal' }).click();
  const docs = page.locator('#docs');
  await docs.locator('summary').click();
  const widths = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth }));
  expect(widths.page).toBeLessThanOrEqual(widths.viewport);
});
