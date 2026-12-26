import test from "node:test";
import assert from "node:assert/strict";
import { createCommerce } from "../src/commerce.mjs";

test("tracked orders expose persisted lines only after owner lookup", async () => {
  const queries = [];
  const pool = { async query(sql, params) {
    queries.push({ sql, params });
    if (sql.startsWith("SELECT * FROM orders")) {
      return { rows: params[1] === "owner" ? [{ id: "00000000-0000-4000-8000-000000000001", status: "PLACED", total_inr: 272 }] : [] };
    }
    if (sql.startsWith("SELECT sequence,status")) return { rows: [{ sequence: 1, status: "PLACED" }] };
    if (sql.startsWith("SELECT dish_id,dish_name")) return { rows: [{ dish_id: "D2114", dish_name: "Mysore Masala Dosa", restaurant_id: "R085", quantity: 1, unit_price_inr: 272 }] };
    throw new Error(`Unexpected query: ${sql}`);
  } };

  const commerce = createCommerce(pool);
  const own = await commerce.trackOrder("owner", { order_id: "00000000-0000-4000-8000-000000000001" });
  assert.equal(own.lines[0].dish_id, "D2114");
  assert.equal(own.lines[0].quantity, 1);
  assert.equal(own.events[0].status, "PLACED");

  const prior = queries.length;
  await assert.rejects(commerce.trackOrder("other", { order_id: "00000000-0000-4000-8000-000000000001" }), { code: "NOT_FOUND" });
  assert.equal(queries.length, prior + 1);
  assert.equal(queries.at(-1).params[1], "other");
});
