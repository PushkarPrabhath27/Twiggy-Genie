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

async function stubSpeech(page) {
  await page.addInitScript(() => {
    window.__spoken = [];
    window.__cancelled = 0;
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      speak(utterance) { window.__spoken.push(utterance.text); },
      cancel() { window.__cancelled += 1; },
    } });
  });
}

async function openGenie(page) {
  await page.getByRole('button', { name: 'Open Genie chat' }).click();
  await expect(page.getByRole('dialog', { name: 'Genie chat' })).toBeVisible();
}

test('voice transcript stays editable until explicit send', async ({ page }) => {
  await stubRecognition(page);
  await page.goto('/');
  await openGenie(page);
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await expect(page.getByRole('button', { name: 'Stop recording' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await page.evaluate(() => {
    const deliver = window.__recognition.onresult;
    deliver({ results: [[{ transcript: 'add' }]] });
    deliver({ results: [[{ transcript: 'add' }]] });
    deliver({ results: [[{ transcript: 'add' }], [{ transcript: 'D2114' }]] });
    window.__recognition.onerror?.({ error: 'no-speech' });
    window.__recognition.onend?.();
  });
  await expect(page.getByRole('button', { name: 'Stop recording' })).toBeVisible();
  const prompt = page.getByRole('textbox', { name: 'Tell Genie what you’d like' });
  await expect(prompt).toHaveValue('add D2114');
  await page.getByRole('button', { name: 'Stop recording' }).click();
  await expect(page.getByText('Voice text is ready. Review and edit it before sending.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  await prompt.fill('add D2114 please');
  await expect(prompt).toHaveValue('add D2114 please');
});

test('recording can stop and permission denial has a typed fallback', async ({ page }) => {
  await stubRecognition(page);
  await page.goto('/');
  await openGenie(page);
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.getByRole('button', { name: 'Stop recording' }).click();
  expect(await page.evaluate(() => window.__speechStopped)).toBe(true);
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.evaluate(() => window.__recognition.onerror({ error: 'not-allowed' }));
  await expect(page.getByText(/Microphone access was denied/)).toBeVisible();
});

test('unsupported browsers keep typing available', async ({ page }) => {
  await page.addInitScript(() => { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; });
  await page.goto('/');
  await openGenie(page);
  await expect(page.getByRole('button', { name: 'Voice input unavailable in this browser' })).toBeDisabled();
  await page.getByRole('textbox', { name: 'Tell Genie what you’d like' }).fill('dosa');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
});

test('spoken reply is opt-in and cancels on recognition or send', async ({ page }) => {
  await stubRecognition(page);
  await stubSpeech(page);
  await page.goto('/');
  await openGenie(page);
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
  await page.getByRole('button', { name: 'Speak latest reply' }).click();
  expect(await page.evaluate(() => window.__spoken.length)).toBe(1);
  await expect(page.getByRole('button', { name: 'Stop spoken summary' })).toBeVisible();
  await page.getByRole('button', { name: 'Start voice input' }).click();
  expect(await page.evaluate(() => window.__cancelled)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Stop recording' }).click();
  await page.getByRole('button', { name: 'Speak latest reply' }).click();
  const beforeSend = await page.evaluate(() => window.__cancelled);
  await page.getByRole('textbox', { name: 'Tell Genie what you’d like' }).fill('dosa');
  await page.getByRole('button', { name: 'Send message' }).click();
  expect(await page.evaluate(() => window.__cancelled)).toBeGreaterThan(beforeSend);
});

test('mute and unsupported speech keep text available', async ({ page }) => {
  await stubSpeech(page);
  await page.goto('/');
  await openGenie(page);
  await page.getByRole('button', { name: 'Mute spoken summaries' }).click();
  await expect(page.getByRole('button', { name: 'Unmute spoken summaries' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Speak latest reply' })).toBeDisabled();
  await expect(page.getByText(/Namaste! Tell me what sounds good/)).toBeVisible();
});

test('voice reports specific network error and ignores stale recognition end events', async ({ page }) => {
  await stubRecognition(page);
  await page.goto('/');
  await openGenie(page);
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.evaluate(() => {
    window.__firstRecognition = window.__recognition;
    window.__firstRecognition.onerror({ error: 'network' });
  });
  await expect(page.getByText(/Voice service is unavailable in this browser \(network error\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await page.evaluate(() => { window.__firstRecognition.onend?.(); });
  await expect(page.getByRole('button', { name: 'Stop recording' })).toBeVisible();
});
