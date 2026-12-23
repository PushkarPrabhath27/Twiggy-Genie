import test from "node:test";
import assert from "node:assert/strict";
import { intersectDiet, matchesQuery } from "../src/commerce.mjs";

test("request diet intersects with saved profile and never relaxes profile protection", () => {
  assert.equal(intersectDiet("veg", "nonveg"), "veg");
  assert.equal(intersectDiet("eggetarian", "nonveg"), "eggetarian");
  assert.equal(intersectDiet("nonveg", "veg"), "veg");
  assert.equal(intersectDiet("nonveg", "jain"), "jain");
  assert.equal(intersectDiet("veg", undefined), "veg");
});

test("dessert category query matches Gulab Jamun and Chocolate Brownie without matching mains", () => {
  const restaurant = { id: "R001", name: "Spice Corner" };
  assert.equal(matchesQuery({ dish_id: "D0162", name: "Gulab Jamun (Large)" }, restaurant, "dessert"), true);
  assert.equal(matchesQuery({ dish_id: "D2152", name: "Chocolate Brownie" }, restaurant, "desserts"), true);
  assert.equal(matchesQuery({ dish_id: "D0601", name: "Kadai Paneer" }, restaurant, "dessert"), false);
  assert.equal(matchesQuery({ dish_id: "D0601", name: "Kadai Paneer" }, restaurant, "D0601"), true);
});
