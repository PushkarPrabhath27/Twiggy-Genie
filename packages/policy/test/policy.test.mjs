import test from "node:test";
import assert from "node:assert/strict";
import { evaluateDish, normalizeAllergens, quoteCart, travelMinutes } from "../src/policy.mjs";

const profile = { diet: "veg", allergens: ["peanut"], budget_inr: 500 };
const restaurant = { id: "R085", city: "Bengaluru", is_open: true };
const dish = { id: "D2114", veg_type: "veg", jain_friendly: false, allergens: [], spice_level: 4, price_inr: 272, prep_minutes: 12, travel_minutes: 6, eta_minutes: 18 };

test("measures eligibility from structured facts and permits measured spice zero", () => {
  assert.equal(evaluateDish(profile, { ...dish, spice_level: 0 }, restaurant).eligible, true);
  assert.equal(evaluateDish(profile, dish, restaurant, { max_spice_level: 0 }).reason_codes.includes("SPICE_LIMIT"), true);
});

test("normalizes peanut aliases and broad nuts without merging peanut with tree nuts", () => {
  assert.deepEqual([...normalizeAllergens(["moongphali", "no nuts"])].sort(), ["peanut", "tree_nut"]);
  const conflict = evaluateDish(profile, { ...dish, allergens: ["groundnuts"] }, restaurant);
  assert.equal(conflict.reason_codes.includes("ALLERGEN_CONFLICT"), true);
});

test("rejects closed, unknown-safety and unsafe egg dishes", () => {
  assert.equal(evaluateDish(profile, dish, { ...restaurant, is_open: false }).reason_codes.includes("CLOSED"), true);
  assert.equal(evaluateDish(profile, { ...dish, allergens: null }, restaurant).reason_codes.includes("SAFETY_DATA_UNKNOWN"), true);
  assert.equal(evaluateDish({ diet: "eggetarian", allergens: ["egg"] }, { ...dish, veg_type: "egg" }, restaurant).eligible, false);
  assert.equal(evaluateDish({ diet: "veg", allergens: ["sesame"] }, dish, restaurant).reason_codes.includes("SAFETY_DATA_UNKNOWN"), true);
  assert.equal(evaluateDish(profile, { ...dish, veg_type: "egg" }, restaurant, { diet: "nonveg" }).reason_codes.includes("DIET_CONFLICT"), true);
});

test("quotes the full cart and computes one travel leg for parallel prep", () => {
  const quote = quoteCart([{ ...dish, quantity: 2 }], { max_total_inr: 500 });
  assert.equal(quote.total_inr, 544);
  assert.equal(quote.eligible, false);
  assert.equal(quote.eta_minutes, 18);
});

test("rounds travel up and preserves zero distance", () => {
  assert.equal(travelMinutes(0), 0);
  assert.equal(travelMinutes(2.01, 25), 5);
});
