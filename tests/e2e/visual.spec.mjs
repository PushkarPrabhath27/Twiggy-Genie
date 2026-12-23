import { test, expect } from "@playwright/test";

for (const width of [375, 768, 1024, 1440]) {
  test(`onboarding wizard and header fit cleanly at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /a few details/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Create a demo profile" })).toBeVisible();
    await expect(page.getByLabel("City")).toBeVisible();
    const widths = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth }));
    expect(widths.page).toBeLessThanOrEqual(widths.viewport);
    const cartBox = await page.getByRole("button", { name: /Cart/i }).boundingBox();
    expect(cartBox.x + cartBox.width).toBeLessThanOrEqual(width + 1);
  });
}

test("3-step personalization advances through City, Diet, and Budget", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Allergies (select any to exclude)")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Budget in rupees")).toBeVisible();
  await expect(page.getByRole("button", { name: /Find my meal/ })).toBeVisible();
});

test("cart drawer opens and closes by Escape at 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: /Cart/i });
  const summary = page.getByRole("dialog", { name: "Order summary" });
  await trigger.click();
  await expect(summary).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(summary).toBeHidden();
});
