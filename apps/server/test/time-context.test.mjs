import test from "node:test";
import assert from "node:assert/strict";
import { mealTimeContext } from "../src/chat/time-context.mjs";

test("mealTimeContext classifies Asia/Kolkata windows without inventing weather", () => {
  const breakfast = mealTimeContext(new Date("2026-12-23T03:00:00Z")); // 08:30 IST
  assert.equal(breakfast.timezone, "Asia/Kolkata");
  assert.equal(breakfast.window, "breakfast");
  assert.equal("weather" in breakfast, false);

  const lunch = mealTimeContext(new Date("2026-12-23T07:30:00Z")); // 13:00 IST
  assert.equal(lunch.window, "lunch");

  const snack = mealTimeContext(new Date("2026-12-23T11:30:00Z")); // 17:00 IST
  assert.equal(snack.window, "snack");

  const dinner = mealTimeContext(new Date("2026-12-23T15:00:00Z")); // 20:30 IST
  assert.equal(dinner.window, "dinner");

  const late = mealTimeContext(new Date("2026-12-23T19:00:00Z")); // 00:30 IST
  assert.equal(late.window, "late_night");
});
