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
    const trigger = page.locator(".mobile-cart-trigger");
    const summary = page.getByLabel("Order summary", { exact: true });
    await expect(trigger).toBeVisible();
    await expect(summary).toBeHidden();
    await trigger.click();
    await expect(summary).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(trigger).toHaveAttribute("inert", "");
    await expect(page.getByRole("button", { name: "Close order summary" }).last()).toBeFocused();
    await expect(summary).toHaveAttribute("role", "dialog");
    await expect(summary).toHaveAttribute("aria-modal", "true");
    await expect(page.locator("header")).toHaveAttribute("inert", "");
    await expect(page.getByRole("region", { name: "Genie conversation", includeHidden: true })).toHaveAttribute("inert", "");
    await expect(page.locator(".onboarding")).toHaveAttribute("inert", "");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Close order summary" }).last()).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("button", { name: "Close order summary" }).last()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(summary).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).not.toHaveAttribute("inert");
    await expect(trigger).toBeFocused();
    await expect(page.locator("header")).not.toHaveAttribute("inert");
  });
}

test("mobile modal closes when the layout becomes desktop", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/");
  await page.getByRole("button", { name: /view order/i }).click();
  await expect(page.locator("header")).toHaveAttribute("inert", "");
  await page.setViewportSize({ width: 900, height: 700 });
  await expect(page.locator("header")).not.toHaveAttribute("inert");
  await expect(page.locator("aside.order")).toBeVisible();
});
