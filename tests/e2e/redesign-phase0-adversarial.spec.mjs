import { test, expect } from '@playwright/test';

const orderId = '00000000-0000-4000-8000-000000000123';
const restaurants = [
  { id: 'rest-a', name: 'Dosa House', cuisine: 'South Indian', city: 'Bengaluru', rating: 4.6, is_open: true,
    dishes: [{ dish_id: 'D0001', name: 'Plain Dosa', price_inr: 90, eta_minutes: 25, prep_minutes: 14, veg_type: 'veg', spice_level: 1 }] },
  { id: 'rest-b', name: 'Paneer Kitchen', cuisine: 'North Indian', city: 'Bengaluru', rating: 4.2, is_open: true,
    dishes: [{ dish_id: 'D0002', name: 'Paneer Tikka', price_inr: 180, eta_minutes: 32, prep_minutes: 18, veg_type: 'veg', spice_level: 3 }] },
];

function serverMatches(dish, restaurant, raw) {
  if (!raw) return true;
  const query = raw.toLowerCase();
  return dish.name.toLowerCase().includes(query) || restaurant.name.toLowerCase().includes(query);
}

async function boot(page, overrides = {}) {
  const state = { proposals: [], cartPosts: [], sseRequests: 0 };
  const send = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (path === '/api/eval/token') return send(route, { token: 'fixture-token' });
    if (path === '/api/profile') return send(route, { city: 'Bengaluru', diet: 'veg', allergens: [], budget_inr: 500 });
    if (path === '/api/cart' && request.method() === 'GET') return send(route, overrides.cart || { lines: [], total_inr: 0, cart_version: 1 });
    if (path === '/api/cart' && request.method() === 'POST') {
      const body = request.postDataJSON();
      state.cartPosts.push(body);
      if (overrides.cartPost) return overrides.cartPost(route, body, state, send);
      return send(route, { lines: [], total_inr: 0, cart_version: 2 });
    }
    if (path === '/api/orders') return send(route, { orders: [] });
    if (path === '/api/restaurants') {
      const query = url.searchParams.get('query');
      const cuisine = url.searchParams.get('cuisine');
      const list = restaurants.map(restaurant => ({ ...restaurant,
        dishes: restaurant.dishes.filter(dish =>
          (!cuisine || restaurant.cuisine.toLowerCase().includes(cuisine.toLowerCase())) && serverMatches(dish, restaurant, query))
      })).filter(restaurant => restaurant.dishes.length);
      return send(route, { restaurants: list });
    }
    if (path === '/api/groups' && request.method() === 'POST') return send(route, { group_id: 'group-1', invite_code: 'ABC123' });
    if (path === '/api/groups/group-1') return send(route, { group_id: 'group-1', role: 'host', status: 'open', member_count: 1, proposals: state.proposals });
    if (path === '/api/groups/group-1/proposals') {
      state.proposals.push(request.postDataJSON());
      return send(route, { proposal_id: 'proposal-1' });
    }
    if (path === '/api/chat/stream' && overrides.chat) return overrides.chat(route, state);
    if (path === `/api/orders/${orderId}/events` && overrides.sse) return overrides.sse(route, state);
    return send(route, { code: 'NOT_FOUND' }, 404);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  await expect(page.getByRole('heading', { name: /Verified kitchens in Bengaluru/i })).toBeVisible();
  return state;
}

test('scrolling back with the pointer wheel offers New reply without snapping down', async ({ page }) => {
  let replyNumber = 0;
  await boot(page, { chat: route => {
    replyNumber += 1;
    return route.fulfill({ contentType: 'text/event-stream', body: `event: result\ndata: ${JSON.stringify({ reply: `Reply ${replyNumber}: ` + 'A checked recommendation with enough detail to read. '.repeat(10), tool_calls: 0 })}\n\n` });
  } });
  await page.getByRole('button', { name: 'Open Genie chat' }).click();
  const chat = page.locator('.chat-scroll');
  const input = page.getByRole('textbox', { name: 'Tell Genie what you’d like' });
  for (let i = 1; i <= 6; i += 1) {
    await input.fill(`Suggestion ${i}`);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(chat.getByText(`Reply ${i}:`, { exact: false })).toBeVisible();
  }
  await expect.poll(() => chat.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop)).toBeLessThan(8);
  await chat.hover();
  await page.mouse.wheel(0, -5000);
  await expect.poll(() => chat.evaluate(node => node.scrollTop)).toBe(0);
  await input.fill('One more suggestion');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(chat.getByText('Reply 7:', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New reply ↓' })).toBeVisible();
  expect(await chat.evaluate(node => node.scrollTop)).toBe(0);
});

test('group suggestion requires a new selection after search text changes', async ({ page }) => {
  const state = await boot(page);
  await page.locator('.group-panel > summary').click();
  await page.getByRole('button', { name: 'Start a group' }).click();
  const picker = page.getByRole('textbox', { name: 'Search dishes to suggest' });
  await picker.fill('Plain');
  await page.getByRole('option', { name: /Plain Dosa/ }).click();
  await expect(page.getByRole('button', { name: 'Suggest', exact: true })).toBeEnabled();
  await picker.fill('Something else');
  await expect(page.getByRole('button', { name: 'Suggest', exact: true })).toBeDisabled();
  expect(state.proposals).toHaveLength(0);
});

test('restaurant conflict moves focus into dialog and Escape keeps the cart', async ({ page }) => {
  const original = { lines: [{ dish_id: 'D0001', name: 'Plain Dosa', price_inr: 90, quantity: 1, restaurant_id: 'rest-a', restaurant_name: 'Dosa House' }], total_inr: 90, cart_version: 1 };
  const state = await boot(page, { cart: original, cartPost: (route, body, _state, send) => send(route, { code: 'MULTI_RESTAURANT', message: 'One restaurant per cart.' }, 409) });
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Paneer Kitchen' }) });
  const add = card.getByRole('button', { name: 'ADD' });
  await add.click();
  const dialog = page.getByRole('dialog', { name: 'Choose a restaurant for your cart' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.conflict-actions').getByRole('button', { name: 'Keep my cart' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(add).toBeFocused();
  expect(state.cartPosts).toHaveLength(1);
});

test('older SSE replay cannot move tracker backward', async ({ page }) => {
  const state = await boot(page, {
    chat: route => route.fulfill({ contentType: 'text/event-stream', body: `event: result\ndata: ${JSON.stringify({ reply: 'Order placed.', order: { order_id: orderId, status: 'PLACED', total_inr: 90 }, tool_sequence: ['place_order'], tool_calls: 1 })}\n\n` }),
    sse: (route, current) => {
      current.sseRequests += 1;
      if (current.sseRequests > 1) return route.fulfill({ status: 204, body: '' });
      const frames = [
        { order_id: orderId, sequence: 2, status: 'ACCEPTED' },
        { order_id: orderId, sequence: 3, status: 'PREPARING' },
        { order_id: orderId, sequence: 2, status: 'ACCEPTED' },
      ].map(event => `id: ${event.sequence}\nevent: order_status\ndata: ${JSON.stringify(event)}\n\n`).join('');
      return route.fulfill({ contentType: 'text/event-stream', body: frames });
    },
  });
  await page.getByRole('button', { name: 'Open Genie chat' }).click();
  await page.getByRole('textbox', { name: 'Tell Genie what you’d like' }).fill('Place my order');
  await page.getByRole('button', { name: 'Send message' }).click();
  const tracking = page.getByRole('dialog', { name: 'Order confirmed' });
  await expect(tracking).toContainText('Status: PREPARING');
  expect(state.sseRequests).toBeGreaterThanOrEqual(1);
});

test('typed search and a cuisine sticker intersect without a false empty result', async ({ page }) => {
  await boot(page);
  await page.getByRole('textbox', { name: 'Search dishes or restaurants' }).fill('House');
  await page.getByRole('list', { name: 'Popular cuisines' }).getByRole('button', { name: 'Dosa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dosa House' })).toBeVisible();
});

test('lost removal response reconciles and restores the prior cart', async ({ page }) => {
  let version = 1;
  let lines = [{ dish_id: 'D0001', name: 'Plain Dosa', restaurant_name: 'Dosa House', price_inr: 90, quantity: 1 }];
  let droppedResponse = false;
  const mutations = [];
  const snapshot = () => ({ lines, total_inr: lines.reduce((sum, line) => sum + line.price_inr * line.quantity, 0), cart_version: version });
  await page.route('**/api/**', route => {
    const request = route.request();
    const url = new URL(request.url());
    const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.pathname === '/api/eval/token') return send({ token: 'fixture-token' });
    if (url.pathname === '/api/profile') return send({ city: 'Bengaluru', diet: 'veg', allergens: [], budget_inr: 500 });
    if (url.pathname === '/api/orders') return send({ orders: [] });
    if (url.pathname === '/api/restaurants') return send({ restaurants });
    if (url.pathname === '/api/cart' && request.method() === 'GET') return send(snapshot());
    if (url.pathname === '/api/cart' && request.method() === 'POST') {
      const body = request.postDataJSON();
      mutations.push(body);
      if (body.expected_cart_version !== version) return send({ code: 'CART_CHANGED', message: 'Stale cart' }, 409);
      if (body.dish_id === 'D0002' && lines.some(line => line.dish_id === 'D0001')) return send({ code: 'MULTI_RESTAURANT', message: 'One kitchen per cart' }, 409);
      if (body.dish_id === 'D0001' && body.quantity === 0 && !droppedResponse) {
        lines = [];
        version += 1;
        droppedResponse = true;
        return route.abort('failed');
      }
      if (body.dish_id === 'D0001' && body.quantity === 1) lines = [{ dish_id: 'D0001', name: 'Plain Dosa', restaurant_name: 'Dosa House', price_inr: 90, quantity: 1 }];
      if (body.dish_id === 'D0002' && body.quantity === 1) lines = [{ dish_id: 'D0002', name: 'Paneer Tikka', restaurant_name: 'Paneer Kitchen', price_inr: 180, quantity: 1 }];
      version += 1;
      return send(snapshot());
    }
    return send({ code: 'NOT_FOUND' }, 404);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  const add = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Paneer Kitchen' }) }).getByRole('button', { name: 'ADD' });
  await add.click();
  const conflict = page.getByRole('dialog', { name: 'Choose a restaurant for your cart' });
  await expect(conflict).toBeVisible();
  await conflict.getByRole('button', { name: 'Replace cart' }).click();
  await expect(conflict).toBeHidden();
  await expect(page.getByRole('alert')).toContainText('restored');
  expect(lines.map(line => line.dish_id)).toEqual(['D0001']);
  expect(mutations.map(item => [item.dish_id, item.quantity, item.expected_cart_version])).toEqual([
    ['D0002', 1, 1], ['D0001', 0, 1], ['D0001', 1, 2],
  ]);
});
