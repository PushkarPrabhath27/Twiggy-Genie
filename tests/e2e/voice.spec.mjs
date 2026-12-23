import { test, expect } from '@playwright/test';

async function stubRecognition(page) {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      constructor() { window.__recognition = this; }
      start() { window.__speechStarted = true; }
      stop() { window.__speechStopped = true; this.onend?.(); }
      abort() {}
    };
  });
}

test('voice transcript stays editable until explicit send', async ({ page }) => {
  await stubRecognition(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await expect(page.getByRole('button', { name: 'Stop recording' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await page.evaluate(() => {
    const deliver = window.__recognition.onresult;
    deliver({ results: [[{ transcript: 'add D2114' }]] });
    deliver({ results: [[{ transcript: 'add D2114' }]] });
  });
  const prompt = page.getByRole('textbox', { name: 'Tell Genie what you’d like' });
  await expect(prompt).toHaveValue('add D2114');
  await expect(page.getByText('Voice text is ready. Review and edit it before sending.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  await expect(page.locator('.message.user')).toHaveCount(0);
  await prompt.fill('add D2114 please');
  await expect(prompt).toHaveValue('add D2114 please');
});

test('recording can stop and permission denial has a typed fallback', async ({ page }) => {
  await stubRecognition(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.getByRole('button', { name: 'Stop recording' }).click();
  expect(await page.evaluate(() => window.__speechStopped)).toBe(true);
  await expect(page.getByRole('button', { name: 'Start voice input' })).toBeVisible();
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.evaluate(() => window.__recognition.onerror({ error: 'not-allowed' }));
  await expect(page.getByText(/Microphone access was denied/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start voice input' })).toBeVisible();
});

test('unsupported browsers keep typing available', async ({ page }) => {
  await page.addInitScript(() => { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Voice input unavailable in this browser' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Tell Genie what you’d like' }).fill('dosa');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
});

test('opening the mobile order dialog stops an active recording', async ({ page }) => {
  await stubRecognition(page);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.getByRole('button', { name: /View order/ }).click();
  expect(await page.evaluate(() => window.__speechStopped)).toBe(true);
  await expect(page.getByRole('dialog', { name: 'Order summary' })).toBeVisible();
});
