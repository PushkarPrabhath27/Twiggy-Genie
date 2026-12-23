import { test, expect } from "@playwright/test";

test("a diner can approve one exact simulated order in the browser", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "Requires the PostgreSQL-backed API");
  await page.goto("/");
  await page.getByRole("button", { name: "Create a demo profile" }).click();
  await expect(page.getByText("Bengaluru", { exact: false }).first()).toBeVisible();

  await page.getByRole("textbox", { name: "Tell Genie what you’d like" }).fill("add D2114");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator("aside.order").getByRole("button", { name: "Preview order ₹272" })).toBeVisible();

  await page.getByRole("button", { name: /Preview order/ }).click();
  await expect(page.getByText("Review before you approve")).toBeVisible();
  await page.getByRole("button", { name: "Edit profile" }).click();
  await page.getByLabel("Budget in ₹").fill("400");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Review before you approve")).toHaveCount(0);
  await page.getByRole("button", { name: /Preview order/ }).click();
  await expect(page.getByText("Review before you approve")).toBeVisible();
  await page.getByRole("button", { name: /Place order · ₹272/ }).click();
  await expect(page.getByText(/Status: PLACED/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh tracking" })).toBeVisible();
});
