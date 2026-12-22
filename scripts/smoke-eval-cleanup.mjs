import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import { consumeEvalRateLimit } from "../apps/server/src/eval-auth.mjs";
import { consumeAccountRateLimit } from "../apps/server/src/account-rate.mjs";
import { cleanupExpiredEvalUsers } from "../apps/server/src/eval-cleanup.mjs";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const hash = (value) => createHash("sha256").update(value).digest();
const userIds = [];
try {
  const expired = (await pool.query("INSERT INTO users(created_at) VALUES(now()-interval '3 days') RETURNING id")).rows[0].id;
  const active = (await pool.query("INSERT INTO users(created_at) VALUES(now()-interval '3 days') RETURNING id")).rows[0].id;
  const ordinary = (await pool.query("INSERT INTO users(created_at) VALUES(now()-interval '3 days') RETURNING id")).rows[0].id;
  userIds.push(expired, active, ordinary);
  await pool.query("INSERT INTO api_tokens(token_hash,user_id,scope,expires_at) VALUES($1,$2,'eval',now()-interval '1 day'),($3,$4,'eval',now()+interval '1 day')", [hash(randomUUID()), expired, hash(randomUUID()), active]);
  const cart = (await pool.query("INSERT INTO carts(user_id) VALUES($1) RETURNING id", [expired])).rows[0].id;
  await pool.query("INSERT INTO cart_lines(cart_id,dish_id,quantity) VALUES($1,'D2114',1)", [cart]);
  const order = (await pool.query("INSERT INTO orders(user_id,status,total_inr,address_snapshot) VALUES($1,'DELIVERED',272,'test city') RETURNING id", [expired])).rows[0].id;
  await pool.query("INSERT INTO order_lines(order_id,dish_id,dish_name,restaurant_id,quantity,unit_price_inr) VALUES($1,'D2114','test','R085',1,272)", [order]);
  await pool.query("INSERT INTO order_events(order_id,sequence,status) VALUES($1,1,'PLACED')", [order]);
  const preview = (await pool.query("INSERT INTO previews(user_id,cart_id,cart_version,snapshot,expires_at) VALUES($1,$2,1,'{}',now()-interval '1 day') RETURNING id", [expired, cart])).rows[0].id;
  await pool.query("INSERT INTO pending_approvals(user_id,preview_id,stage,display_turn_sequence) VALUES($1,$2,1,1)", [expired, preview]);

  const removed = await cleanupExpiredEvalUsers(pool);
  assert.equal(removed, 1);
  const remaining = (await pool.query("SELECT id FROM users WHERE id=ANY($1::uuid[])", [userIds])).rows.map((row) => row.id);
  assert.deepEqual(new Set(remaining), new Set([active, ordinary]));
  for (const [table, column, id] of [["orders", "id", order], ["carts", "id", cart], ["previews", "id", preview], ["order_lines", "order_id", order], ["order_events", "order_id", order]]) {
    const result = await pool.query(`SELECT 1 FROM ${table} WHERE ${column}=$1`, [id]);
    assert.equal(result.rowCount, 0, `${table} survived cleanup`);
  }
  assert.equal(await cleanupExpiredEvalUsers(pool), 0);

  const address = `cleanup-test-${randomUUID()}`;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    assert.equal(await consumeEvalRateLimit(client, address), true);
    await client.query("UPDATE eval_rate_limits SET request_count=299 WHERE key_hash=$1", [hash(`ip:${address}`)]);
    assert.equal(await consumeEvalRateLimit(client, address), true);
    assert.equal(await consumeEvalRateLimit(client, address), false);
    assert.equal(await consumeAccountRateLimit(client, address, "signup"), true);
    await client.query("UPDATE account_rate_limits SET request_count=29 WHERE key_hash=$1", [hash(`signup:${address}`)]);
    assert.equal(await consumeAccountRateLimit(client, address, "signup"), true);
    assert.equal(await consumeAccountRateLimit(client, address, "signup"), false);
    await client.query("ROLLBACK");
  } finally { client.release(); }
  process.stdout.write(JSON.stringify({ status: "pass", checks: ["expired eval account with orders removed", "active eval account retained", "ordinary account retained", "bounded cleanup is repeatable", "atomic eval and account rate ceilings"] }) + "\n");
} finally {
  if (userIds.length > 1) await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [userIds.slice(1)]);
  await pool.end();
}
