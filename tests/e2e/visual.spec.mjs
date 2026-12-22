import { test, expect } from "@playwright/test";

for (const width of [320, 390, 768, 1440]) {
  test(`onboarding stays usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /a few details/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create a demo profile" })).toBeVisible();
    await expect(page.getByLabel("City")).toBeVisible();
    await expect(page.getByLabel("Diet")).toBeVisible();
    const widths = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth }));
    expect(widths.page).toBeLessThanOrEqual(widths.viewport);
  });
}

for (const width of [320, 390]) {
  test(`mobile order summary opens and closes by keyboard at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");
    const trigger = page.getByRole("button", { name: /view order/i });
    const summary = page.getByLabel("Order summary", { exact: true });
    await expect(trigger).toBeVisible();
    await expect(summary).toBeHidden();
    await trigger.click();
    await expect(summary).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("button", { name: "Close order summary" }).last()).toBeFocused();
    await expect(summary).toHaveAttribute("role", "dialog");
    await expect(summary).toHaveAttribute("aria-modal", "true");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Close order summary" }).last()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: "Close order summary" }).last()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(summary).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });
}
