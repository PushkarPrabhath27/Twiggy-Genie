import { test, expect } from '@playwright/test';

const groupId = '11111111-1111-4111-8111-111111111111';
const proposalId = '22222222-2222-4222-8222-222222222222';
const invite = 'a'.repeat(43);

async function demo(page, role, { filledCart = false } = {}) {
  const calls = [];
  let accepted = false;
  let groupStatus = 'open';
  let proposals = role === 'host' ? [{ id: proposalId, dish_id: 'D0001', name: 'Dosa', quantity: 2, subtotal_inr: 180, proposed_by_me: false, status: 'pending' }] : [];
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    calls.push(`${request.method()} ${path}`);
    const json = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === '/api/eval/token') return json({ token: 'test-bearer' });
    if (path === '/api/profile') return json({ city: 'Bengaluru', diet: 'veg', allergens: ['peanut'], budget_inr: 500 });
    if (path === '/api/restaurants') return json({ restaurants: [{ id: 'R001', name: 'Dosa House', cuisine: 'South Indian', city: 'Bengaluru', is_open: true, rating: 4.5, dishes: [{ dish_id: 'D0001', name: 'Dosa', price_inr: 90, veg_type: 'veg', spice_level: 1 }] }] });
    if (path === '/api/cart') return json({ lines: accepted || filledCart ? [{ dish_id: 'D0001', name: 'Dosa', restaurant_name: 'Dosa House', quantity: 2, price_inr: 90 }] : [], total_inr: accepted || filledCart ? 180 : 0, cart_version: accepted ? 2 : 1 });
    if (path === '/api/orders/preview') return json({ confirmation_id: 'preview-one', total_inr: 180, expires_at: new Date(Date.now() + 60000).toISOString() });
    if (path === '/api/groups' && request.method() === 'POST') return json({ group_id: groupId, invite_code: invite, role: 'host' });
    if (path === '/api/groups/join') return json({ group_id: groupId, role: 'member' });
    if (path === `/api/groups/${groupId}`) return json({ group_id: groupId, role, status: groupStatus, member_count: role === 'host' ? 2 : 1, proposals });
    if (path === `/api/groups/${groupId}/close`) { groupStatus = 'closed'; return json({ group_id: groupId, status: groupStatus }); }
    if (path === `/api/groups/${groupId}/proposals` && request.method() === 'POST') {
      const body = request.postDataJSON();
      proposals = [...proposals, { id: proposalId, dish_id: body.dish_id, name: 'Dosa', quantity: body.quantity, subtotal_inr: 180, proposed_by_me: true, status: 'pending' }];
      return json({ id: proposalId, status: 'pending' });
    }
    if (path === `/api/groups/${groupId}/proposals/${proposalId}/accept`) {
      accepted = true;
      proposals = proposals.map(item => ({ ...item, status: 'accepted' }));
      return json({ proposal_id: proposalId, status: 'accepted' });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Create a demo profile' }).click();
  await expect(page.getByText('Order together')).toBeVisible();
  await page.getByText('Order together').click();
  return calls;
}

test('host reveals a private invite and explicitly accepts a suggestion into the cart', async ({ page }) => {
  const calls = await demo(page, 'host');
  await page.getByRole('button', { name: 'Start a group' }).click();
  await expect(page.getByRole('textbox', { name: 'Private invite code' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show invite code' }).click();
  await expect(page.getByRole('textbox', { name: 'Private invite code' })).toHaveValue(invite);
  await page.getByRole('button', { name: 'Hide invite code' }).click();
  await expect(page.getByRole('textbox', { name: 'Private invite code' })).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: 'Dosa' })).toBeVisible();
  await page.getByRole('button', { name: 'Add to my cart' }).click();
  await expect(page.getByText('Suggestion added to your cart. Review it before checkout.')).toBeVisible();
  expect(calls).toContain(`POST /api/groups/${groupId}/proposals/${proposalId}/accept`);
  expect(calls).not.toContain('POST /api/orders');
});

test('group share does not falsely claim a copy when clipboard is unavailable', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }));
  await demo(page, 'host');
  await page.getByRole('button', { name: 'Start a group' }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Clipboard unavailable. Select and copy the shareable link below.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Link copied' })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Shareable group link' })).toHaveValue(/\?group=/);
});

test('mobile group share traps focus and hides navigation until closing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demo(page, 'host');
  await page.getByRole('button', { name: 'Start a group' }).click();
  const trigger = page.getByRole('button', { name: 'Share group link' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Share group order link' });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeHidden();
  const close = dialog.getByRole('button', { name: 'Close share dialog' });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
});

test('member can suggest but cannot accept or check out a group suggestion', async ({ page }) => {
  const calls = await demo(page, 'member');
  await page.getByRole('textbox', { name: 'Have an invite code?' }).fill(invite);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(page.getByText('Joined group')).toBeVisible();
  await page.getByText('Enter catalogue ID instead').click();
  await page.getByRole('textbox', { name: 'Suggest a dish by its catalogue ID' }).fill('d0001');
  await page.getByRole('spinbutton', { name: 'Qty' }).fill('2');
  await page.getByRole('button', { name: 'Suggest', exact: true }).click();
  await expect(page.getByText('Suggestion sent. The host must accept it before it reaches their cart.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to my cart' })).toHaveCount(0);
  expect(calls).toContain(`POST /api/groups/${groupId}/proposals`);
  expect(calls).not.toContain(`POST /api/groups/${groupId}/proposals/${proposalId}/accept`);
});

test('member can find a dish by name and suggest it without entering an ID', async ({ page }) => {
  const calls = await demo(page, 'member');
  await page.getByRole('textbox', { name: 'Have an invite code?' }).fill(invite);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search dishes to suggest' }).fill('Dosa');
  await page.getByRole('option', { name: /Dosa.*Dosa House/ }).click();
  await expect(page.getByText('Selected: Dosa')).toBeVisible();
  await page.getByRole('button', { name: 'Suggest', exact: true }).click();
  await expect(page.getByText('Suggestion sent. The host must accept it before it reaches their cart.')).toBeVisible();
  expect(calls).toContain(`POST /api/groups/${groupId}/proposals`);
});

test('group UI fits a 375px viewport without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await demo(page, 'host');
  await page.getByRole('button', { name: 'Start a group' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
