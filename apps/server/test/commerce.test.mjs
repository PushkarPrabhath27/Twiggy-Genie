import test from "node:test";
import assert from "node:assert/strict";
import { intersectDiet } from "../src/commerce.mjs";

test("request diet intersects with saved profile and never relaxes profile protection", () => {
  assert.equal(intersectDiet("veg", "nonveg"), "veg");
  assert.equal(intersectDiet("eggetarian", "nonveg"), "eggetarian");
  assert.equal(intersectDiet("nonveg", "veg"), "veg");
  assert.equal(intersectDiet("nonveg", "jain"), "jain");
  assert.equal(intersectDiet("veg", undefined), "veg");
});
