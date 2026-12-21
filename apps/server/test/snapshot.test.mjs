import test from "node:test";
import assert from "node:assert/strict";
import { snapshotFingerprint } from "../src/commerce.mjs";

test("JSONB key order cannot invalidate an unchanged preview", () => {
  const issued = { cart_version: 2, lines: [{ dish_id: "D0601", name: "Kadai Paneer", price_inr: 272, quantity: 1 }], total_inr: 272, blockers: [] };
  const loaded = { blockers: [], lines: [{ quantity: 1, price_inr: 272, name: "Kadai Paneer", dish_id: "D0601" }], total_inr: 272, cart_version: 2 };
  assert.equal(snapshotFingerprint(issued), snapshotFingerprint(loaded));
});

test("same name and price with a different dish ID invalidates preview", () => {
  const issued = { lines: [{ dish_id: "D0601", name: "Kadai Paneer", price_inr: 272, quantity: 1 }] };
  const swapped = { lines: [{ dish_id: "D0604", name: "Kadai Paneer", price_inr: 272, quantity: 1 }] };
  assert.notEqual(snapshotFingerprint(issued), snapshotFingerprint(swapped));
});
