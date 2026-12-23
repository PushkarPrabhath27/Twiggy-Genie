import { test, expect } from "@playwright/test";

test("a diner can approve one exact simulated order in the browser", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "Requires the PostgreSQL-backed API");
  await page.goto("/");
  await page.getByRole("button", { name: "Create a demo profile" }).click();
  await expect(page.getByText("Bengaluru", { exact: false }).first()).toBeVisible();

  await page.getByRole("button", { name: "Open Genie chat" }).click();
  await page.getByRole("textbox", { name: "Tell Genie what you’d like" }).fill("add D2114");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("button", { name: /Cart\s*1/ })).toBeVisible();
  await page.getByRole("button", { name: "Close Genie chat" }).first().click();

  await page.getByRole("button", { name: /Cart/i }).click();
  await page.getByRole("button", { name: /Place simulated order/ }).click();
  await expect(page.getByText("Review before you approve")).toBeVisible();
  await page.getByRole("button", { name: /Place order · ₹272/ }).click();
  await expect(page.getByRole("dialog", { name: "Order confirmed" })).toBeVisible();
  await expect(page.getByText(/Status: PLACED/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh tracking" })).toBeVisible();
});
