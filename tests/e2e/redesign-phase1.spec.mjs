import { test, expect } from '@playwright/test';

const PALETTE = {
  cream: '#FFF4E2', paper: '#FFFFFF', ink: '#1D0B33', plum: '#2A0E4A',
  violet: '#6C2BFF', chilli: '#E8133F', saffron: '#FF7A00',
  mango: '#FFC21A', mint: '#00C48C', magenta: '#FF2E93',
};

async function bootCatalogue(page) {
  let quantity = 0;
  const dish = { dish_id: 'D0001', name: 'Plain Dosa', price_inr: 90, eta_minutes: 25, veg_type: 'veg', spice_level: 1 };
  const restaurant = { id: 'R001', name: 'Dosa House', cuisine: 'South Indian', city: 'Bengaluru', rating: 4.5, is_open: true, dishes: [dish] };
  const cart = () => ({ lines: quantity ? [{ ...dish, quantity, restaurant_name: restaurant.name }] : [], total_inr: 90 * quantity, cart_version: 1 + quantity });
  await page.route('**/api/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const send = data => route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) });
    if (path === '/api/eval/token') return send({ token: 'fixture-token' });
    if (path === '/api/profile') return send({ city: 'Bengaluru', diet: 'veg', allergens: [], budget_inr: 500 });
    if (path === '/api/cart') {
      if (request.method() === 'POST') quantity = request.postDataJSON().quantity;
      return send(cart());
    }
    if (path === '/api/orders') return send({ orders: [] });
    if (path === '/api/restaurants') return send({ restaurants: [restaurant] });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  await expect(page.getByRole('heading', { name: 'Dosa House' })).toBeVisible();
}

test('brand palette and self-hosted display/body fonts are actually applied', async ({ page }) => {
  await page.goto('/');
  const applied = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    const hero = getComputedStyle(document.querySelector('h1'));
    return {
      tokens: Object.fromEntries(['cream', 'paper', 'ink', 'plum', 'violet', 'chilli', 'saffron', 'mango', 'mint', 'magenta'].map(name => [name, root.getPropertyValue(`--${name}`).trim().toUpperCase()])),
      bodyFont: body.fontFamily, bodySize: Number.parseFloat(body.fontSize), displayFont: hero.fontFamily,
      externalFontLinks: [...document.querySelectorAll('link[href]')].filter(link => /fonts\.(googleapis|gstatic)\.com/.test(link.href)).map(link => link.href),
    };
  });
  expect(applied.tokens).toEqual(PALETTE);
  expect(applied.bodyFont).toContain('DM Sans');
  expect(applied.bodySize).toBeGreaterThanOrEqual(15);
  expect(applied.displayFont).toContain('Bricolage Grotesque');
  expect(applied.externalFontLinks).toEqual([]);
  for (const file of ['bricolage-grotesque-latin.woff2', 'dm-sans-latin.woff2']) {
    const response = await page.request.get(`/fonts/${file}`);
    expect(response.ok(), file).toBe(true);
    expect(response.headers()['content-type'], file).toContain('font/woff2');
    expect((await response.body()).length, file).toBeGreaterThan(10000);
  }
});

test('landing and account remain inside six viewport widths', async ({ page }) => {
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `landing ${width}px`).toBeLessThanOrEqual(width);
    await page.getByRole('button', { name: 'Sign in' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `account ${width}px`).toBeLessThanOrEqual(width);
    await page.getByRole('button', { name: 'Close account modal' }).click();
  }
});

test('critical mobile touch controls have a 44px target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await bootCatalogue(page);
  const targets = [
    page.getByRole('button', { name: 'Edit delivery location' }),
    page.getByRole('button', { name: 'Profile', exact: true }),
    page.getByRole('button', { name: /Cart/i }),
    page.getByRole('list', { name: 'Popular cuisines' }).getByRole('button').first(),
    page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Dosa House' }) }).getByRole('button', { name: 'ADD' }),
  ];
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(box, `missing target ${await target.getAttribute('aria-label')}`).not.toBeNull();
    expect(box.height, `target height ${await target.textContent()}`).toBeGreaterThanOrEqual(44);
  }
  await targets.at(-1).click();
  for (const control of [page.getByRole('button', { name: 'Decrease quantity' }), page.getByRole('button', { name: 'Increase quantity' })]) {
    const box = await control.boundingBox();
    expect(box?.height, `quantity control ${await control.getAttribute('aria-label')}`).toBeGreaterThanOrEqual(44);
    expect(box?.width, `quantity control ${await control.getAttribute('aria-label')}`).toBeGreaterThanOrEqual(44);
  }
});

test('catalogue uses decoded local WebP images', async ({ page }) => {
  await bootCatalogue(page);
  const image = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Dosa House' }) }).locator('img.rest-photo');
  await expect(image).toHaveAttribute('src', /\.webp$/);
  await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
  const response = await page.request.get(await image.getAttribute('src'));
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('image/webp');
});

test('plum footer disclaimer keeps readable contrast and mobile cuisine rail has a cue', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByText('Swipe for more →')).toBeVisible();
  const ratio = await page.evaluate(() => {
    const disclaimer = document.querySelector('.tg-disclaimer');
    const footer = document.querySelector('.tg-footer');
    const channels = color => color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
      const linear = value / 255;
      return linear <= 0.04045 ? linear / 12.92 : ((linear + 0.055) / 1.055) ** 2.4;
    });
    const luminance = rgb => rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    const foreground = luminance(channels(getComputedStyle(disclaimer).color));
    const background = luminance(channels(getComputedStyle(footer).backgroundColor));
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByText('Swipe for more →')).toBeHidden();
});

test('reduced motion disables repeating UI animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  expect(await page.locator('.tg-search-bar').evaluate(element => getComputedStyle(element).animationDelay)).toBe('0s');
  const durations = await page.evaluate(() => [...document.querySelectorAll('.tg-hero *, .genie-fab *, .wizard-card *')]
    .filter(element => getComputedStyle(element).animationName !== 'none')
    .map(element => getComputedStyle(element).animationDuration));
  for (const duration of durations) {
    expect(Math.max(...duration.split(',').map(value => Number.parseFloat(value) || 0))).toBeLessThanOrEqual(0.001);
  }
});
