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
