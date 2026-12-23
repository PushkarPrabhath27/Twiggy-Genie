import { test, expect } from "@playwright/test";

const live = process.env.TWIGGY_PUBLIC_BASE;
test.skip(!live, "Set TWIGGY_PUBLIC_BASE to capture the deployed ordering journey.");

for (const [name, width, height] of [["desktop", 1440, 900], ["mobile", 390, 844]]) {
  test(`capture verified live ${name} cart`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    let ready = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const response = await page.goto(live);
      if (response?.ok()) {
        try { await expect(page.getByRole("button", { name: "Create a demo profile" })).toBeVisible({ timeout: 10000 }); ready = true; break; }
        catch { /* A successful HTTP response still needs a working app. */ }
      }
      console.log(`Live page not ready on attempt ${attempt}: HTTP ${response?.status() ?? "no response"}`);
    }
    expect(ready).toBe(true);
    await page.getByRole("button", { name: "Create a demo profile" }).click();
    await expect(page.getByRole("button", { name: "Edit profile" })).toBeEnabled();
    await page.getByRole("textbox", { name: "Tell Genie what you’d like" }).fill("add D2114");
    await page.getByRole("button", { name: "Send message" }).click();
    if (name === "mobile") {
      await expect(page.getByRole("dialog", { name: "Order summary" })).toBeVisible();
      await expect(page.getByRole("dialog", { name: "Order summary" }).getByText("₹272", { exact: true }).first()).toBeVisible();
    } else await expect(page.locator("aside.order").getByText("₹272", { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: `docs/screenshots/live-cart-${name}.png`, fullPage: true, animations: "disabled" });
  });
}
