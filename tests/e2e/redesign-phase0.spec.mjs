import { test, expect } from '@playwright/test';

const restaurants = [
  {
    id: 'rest-south', name: 'Dosa House', cuisine: 'South Indian', city: 'Bengaluru', rating: 4.6, is_open: true,
    dishes: [{ dish_id: 'D0001', name: 'Plain Dosa', price_inr: 90, eta_minutes: 25, prep_minutes: 14, veg_type: 'veg', spice_level: 1 }],
  },
  {
    id: 'rest-north', name: 'Paneer Kitchen', cuisine: 'North Indian', city: 'Bengaluru', rating: 4.2, is_open: true,
    dishes: [{ dish_id: 'D0002', name: 'Paneer Tikka', price_inr: 180, eta_minutes: 32, prep_minutes: 18, veg_type: 'veg', spice_level: 3 }],
  },
];

async function useCatalogueFixture(page) {
  const searches = [];
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const send = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.pathname === '/api/eval/token') return send({ token: 'fixture-token' });
    if (url.pathname === '/api/profile') return send({ city: 'Bengaluru', diet: 'veg', allergens: [], budget_inr: 500 });
    if (url.pathname === '/api/cart') return send({ lines: [], total_inr: 0, cart_version: 1 });
    if (url.pathname === '/api/orders') return send({ orders: [] });
    if (url.pathname === '/api/restaurants') {
      searches.push(url.searchParams.toString());
      const query = url.searchParams.get('query');
      const cuisine = url.searchParams.get('cuisine');
      const filtered = restaurants.filter(r =>
        (!cuisine || r.cuisine.toLowerCase() === cuisine.toLowerCase()) &&
        (!query || `${r.name} ${r.cuisine} ${r.dishes.map(d => d.name).join(' ')}`.toLowerCase().includes(query.toLowerCase()))
      );
      return send({ restaurants: filtered });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  await expect(page.getByRole('heading', { name: /Verified kitchens in Bengaluru/i })).toBeVisible();
  return searches;
}

test('first visit offers a city choice and fits a 320px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Edit delivery location' })).toContainText('Choose your city');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('cuisine selection uses cuisine search and reset clears every search control', async ({ page }) => {
  const searches = await useCatalogueFixture(page);
  await page.getByRole('button', { name: 'South Indian' }).click();
  await expect.poll(() => searches.some(s => new URLSearchParams(s).get('cuisine') === 'South Indian')).toBe(true);
  await expect(page.getByRole('heading', { name: 'Dosa House' })).toBeVisible();
  await page.getByRole('button', { name: 'Sort restaurants' }).click();
  await page.getByRole('option').filter({ hasText: 'Sort: Rating' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Veg Only' }).click();
  await page.getByRole('textbox', { name: 'Search dishes or restaurants' }).fill('no such dish');
  await page.getByRole('textbox', { name: 'Search dishes or restaurants' }).press('Enter');
  await expect(page.getByText('No kitchens match these filters')).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.getByRole('textbox', { name: 'Search dishes or restaurants' })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Sort restaurants' })).toContainText('Popularity');
  await expect(page.getByRole('button', { name: 'South Indian' })).not.toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Veg Only' })).not.toHaveClass(/active/);
  await expect(page.getByRole('heading', { name: 'Paneer Kitchen' })).toBeVisible();
});

test('restaurant cards show only catalogue backed facts', async ({ page }) => {
  await useCatalogueFixture(page);
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Dosa House' }) });
  await expect(card).toContainText('₹90');
  await expect(card).not.toContainText('Flat ₹100 OFF');
  await expect(card).not.toContainText(/\d+(?:\.\d+)? km/);
  await expect(card).not.toContainText('₹180 for two');
});

test('signed-in Profile opens on the profile tab every time', async ({ page }) => {
  await useCatalogueFixture(page);
  await page.getByRole('button', { name: 'Profile', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Account and profile' });
  await expect(dialog.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
  await dialog.getByRole('tab', { name: 'Log in' }).click();
  await dialog.getByRole('button', { name: 'Close account modal' }).click();
  await page.getByRole('button', { name: 'Profile', exact: true }).click();
  await expect(dialog.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
});

test('Genie follows a new reply, but offers a jump when the diner scrolls back', async ({ page }) => {
  await useCatalogueFixture(page);
  let count = 0;
  await page.route('**/api/chat/stream', route => {
    count += 1;
    const reply = `Answer ${count}: ` + 'A carefully checked suggestion with enough context to read. '.repeat(8);
    return route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: `event: result\ndata: ${JSON.stringify({ reply, tool_calls: 0 })}\n\n`,
    });
  });
  await page.getByRole('button', { name: 'Open Genie chat' }).click();
  const chat = page.locator('.chat-scroll');
  const input = page.getByRole('textbox', { name: 'Tell Genie what you’d like' });
  for (let i = 1; i <= 7; i += 1) {
    await input.fill(`Suggestion ${i}`);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(chat.getByText(`Answer ${i}:`, { exact: false })).toBeVisible();
  }
  await expect.poll(() => chat.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop)).toBeLessThan(8);
  await chat.hover();
  await page.mouse.wheel(0, -5000);
  await expect.poll(() => chat.evaluate(node => node.scrollTop)).toBe(0);
  await input.fill('One more suggestion');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(chat.getByText('Answer 8:', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New reply ↓' })).toBeVisible();
  await page.getByRole('button', { name: 'New reply ↓' }).click();
  await expect.poll(() => chat.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop)).toBeLessThan(8);
});

async function useConflictFixture(page, { failTarget = false } = {}) {
  let version = 1;
  let lines = [{ dish_id: 'D0001', name: 'Plain Dosa', restaurant_name: 'Dosa House', quantity: 1, price_inr: 90 }];
  let targetFailed = false;
  const mutations = [];
  const cart = () => ({ lines, total_inr: lines.reduce((sum, line) => sum + line.quantity * line.price_inr, 0), cart_version: version });
  await page.route('**/api/**', route => {
    const request = route.request();
    const url = new URL(request.url());
    const reply = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.pathname === '/api/eval/token') return reply({ token: 'fixture-token' });
    if (url.pathname === '/api/profile') return reply({ city: 'Bengaluru', diet: 'veg', allergens: [], budget_inr: 500 });
    if (url.pathname === '/api/orders') return reply({ orders: [] });
    if (url.pathname === '/api/restaurants') return reply({ restaurants });
    if (url.pathname === '/api/cart' && request.method() === 'GET') return reply(cart());
    if (url.pathname === '/api/cart' && request.method() === 'POST') {
      const body = request.postDataJSON();
      mutations.push(body);
      if (body.expected_cart_version !== version) return reply({ code: 'CART_CHANGED', message: 'Stale cart' }, 409);
      if (body.dish_id === 'D0002' && lines.some(line => line.dish_id === 'D0001')) {
        return reply({ code: 'MULTI_RESTAURANT', message: 'One restaurant per cart' }, 409);
      }
      if (body.dish_id === 'D0002' && failTarget && !targetFailed) {
        targetFailed = true;
        return reply({ code: 'TARGET_FAILED', message: 'Target dish unavailable' }, 422);
      }
      if (body.operation === 'remove' || body.quantity === 0) lines = lines.filter(line => line.dish_id !== body.dish_id);
      else {
        const dish = body.dish_id === 'D0001' ? restaurants[0].dishes[0] : restaurants[1].dishes[0];
        lines = [{ dish_id: dish.dish_id, name: dish.name, restaurant_name: body.dish_id === 'D0001' ? 'Dosa House' : 'Paneer Kitchen', quantity: body.quantity, price_inr: dish.price_inr }];
      }
      version += 1;
      return reply(cart());
    }
    return reply({}, 404);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  await expect(page.getByRole('heading', { name: 'Paneer Kitchen' })).toBeVisible();
  const addTarget = () => page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Paneer Kitchen' }) }).getByRole('button', { name: 'ADD' }).click();
  return { cart, mutations, addTarget };
}

test('restaurant conflict Keep retains the existing cart; Replace uses versioned mutations', async ({ page }) => {
  const fixture = await useConflictFixture(page);
  await fixture.addTarget();
  const dialog = page.getByRole('dialog', { name: 'Choose a restaurant for your cart' });
  await expect(dialog).toContainText('Dosa House');
  await expect(dialog).toContainText('Paneer Kitchen');
  await dialog.getByRole('button', { name: 'Keep my cart' }).click();
  await expect(dialog).toHaveCount(0);
  expect(fixture.cart().lines.map(line => line.dish_id)).toEqual(['D0001']);
  await fixture.addTarget();
  await dialog.getByRole('button', { name: 'Replace cart' }).click();
  await expect(dialog).toHaveCount(0);
  expect(fixture.mutations.map(({ dish_id, quantity, expected_cart_version }) => [dish_id, quantity, expected_cart_version])).toEqual([
    ['D0002', 1, 1], ['D0002', 1, 1], ['D0001', 0, 1], ['D0002', 1, 2],
  ]);
  expect(fixture.cart().lines.map(line => line.dish_id)).toEqual(['D0002']);
  await page.locator('header').getByRole('button', { name: /Cart/i }).click();
  await expect(page.getByRole('dialog', { name: 'Order summary' })).toContainText('Paneer Tikka');
});

test('failed restaurant replacement restores the previous cart and says so', async ({ page }) => {
  const fixture = await useConflictFixture(page, { failTarget: true });
  await fixture.addTarget();
  const dialog = page.getByRole('dialog', { name: 'Choose a restaurant for your cart' });
  await dialog.getByRole('button', { name: 'Replace cart' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('Your previous cart was restored.');
  expect(fixture.mutations.map(({ dish_id, quantity, expected_cart_version }) => [dish_id, quantity, expected_cart_version])).toEqual([
    ['D0002', 1, 1], ['D0001', 0, 1], ['D0002', 1, 2], ['D0001', 1, 2],
  ]);
  expect(fixture.cart().lines.map(line => line.dish_id)).toEqual(['D0001']);
});

test('high-value checkout requires a second distinct confirmation even without a second expiry field', async ({ page }) => {
  const line = { dish_id: 'D0001', name: 'Celebration feast', restaurant_name: 'Dosa House', quantity: 1, price_inr: 2200 };
  const postedIds = [];
  let placed = false;
  await page.route('**/api/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const reply = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === '/api/eval/token') return reply({ token: 'fixture-token' });
    if (path === '/api/profile') return reply({ city: 'Bengaluru', diet: 'veg', allergens: [], budget_inr: 5000 });
    if (path === '/api/orders/preview') return reply({ confirmation_id: 'first-confirmation', total_inr: 2200, lines: [line], expires_at: new Date(Date.now() + 300000).toISOString(), approval_stage: 1 });
    if (path === '/api/orders' && request.method() === 'POST') {
      postedIds.push(request.postDataJSON().confirmation_id);
      if (postedIds.length === 1) return reply({ code: 'SECOND_CONFIRMATION_REQUIRED', confirmation_id: 'second-confirmation', total_inr: 2200, approval_stage: 2 });
      placed = true;
      return reply({ order_id: '11111111-1111-4111-8111-111111111111', status: 'PLACED', total_inr: 2200 });
    }
    if (path === '/api/orders') return reply({ orders: [] });
    if (path === '/api/cart') return reply({ lines: placed ? [] : [line], total_inr: placed ? 0 : 2200, cart_version: placed ? 2 : 1 });
    if (path === '/api/restaurants') return reply({ restaurants: [] });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  await page.locator('header').getByRole('button', { name: /Cart/i }).click();
  const cart = page.getByRole('dialog', { name: 'Order summary' });
  await cart.getByRole('button', { name: 'Review your order · ₹2200' }).click();
  await expect(cart.getByRole('timer', { name: 'Time remaining to approve' })).toContainText('left to approve');
  await cart.getByRole('button', { name: 'Place order · ₹2200' }).click();
  await expect(cart.getByText('High-value order: confirm again')).toBeVisible();
  await expect(cart.getByRole('button', { name: 'Place order · ₹2200' })).toBeEnabled();
  await cart.getByRole('button', { name: 'Place order · ₹2200' }).click();
  expect(postedIds).toEqual(['first-confirmation', 'second-confirmation']);
  await expect(page.getByRole('dialog', { name: 'Order confirmed' })).toBeVisible();
});

test('asking for order status keeps tracking inside chat without opening the full overlay', async ({ page }) => {
  await useCatalogueFixture(page);
  await page.route('**/api/chat/stream', route => route.fulfill({
    status: 200,
    contentType: 'text/event-stream',
    body: `event: result\ndata: ${JSON.stringify({
      reply: 'Your order is being prepared.',
      tool_sequence: ['track_order'],
      order: { order_id: '11111111-1111-4111-8111-111111111111', status: 'PREPARING', total_inr: 90 },
    })}\n\n`,
  }));
  await page.getByRole('button', { name: 'Open Genie chat' }).click();
  await page.getByRole('textbox', { name: 'Tell Genie what you’d like' }).fill('Where is my order?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('.chat-live-tracker')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open full tracking' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Order confirmed' })).toHaveCount(0);
});
