import assert from "node:assert/strict";
import pg from "pg";
import { createCommerce } from "../apps/server/src/commerce.mjs";

/**
 * Deterministic concurrency race checks against PostgreSQL.
 * Proves cancel vs. advance serialization and stage-one high-value replay safety
 * using row-level locks rather than arbitrary sleeps.
 */
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required for smoke-races.");

const pool = new pg.Pool({ connectionString, max: 6 });
const commerce = createCommerce(pool);

async function makeUser(city = "Pune", budget = 3000) {
  const user = (await pool.query("INSERT INTO users(id) VALUES(gen_random_uuid()) RETURNING id")).rows[0].id;
  await pool.query(
    "INSERT INTO profiles(user_id,city,lat,lng,diet,allergens,budget_inr,address_label) VALUES($1,$2,18.5204,73.8567,'veg','{}',$3,'Test address')",
    [user, city, budget],
  );
  return user;
}

async function advanceOrderLocked(db, orderId, dwellMs = 5000) {
  const next = new Map([
    ["PLACED", "ACCEPTED"],
    ["ACCEPTED", "PREPARING"],
    ["PREPARING", "OUT_FOR_DELIVERY"],
    ["OUT_FOR_DELIVERY", "DELIVERED"],
  ]);
  await db.query("BEGIN");
  try {
    const due = await db.query(
      `SELECT id,status FROM orders
       WHERE id=$1 AND transition_due_at IS NOT NULL AND transition_due_at <= now()
         AND status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY')
       FOR UPDATE SKIP LOCKED`,
      [orderId],
    );
    if (!due.rows[0]) {
      await db.query("COMMIT");
      return { advanced: false, reason: "SKIPPED_OR_NOT_DUE" };
    }
    const { status } = due.rows[0];
    const nextStatus = next.get(status);
    await db.query(
      `UPDATE orders SET status=$2,version=version+1,updated_at=now(),
       transition_due_at=CASE WHEN $2='DELIVERED' THEN NULL ELSE now()+($3::text || ' milliseconds')::interval END
       WHERE id=$1 AND status=$4`,
      [orderId, nextStatus, dwellMs, status],
    );
    await db.query(
      "INSERT INTO order_events(order_id,sequence,status) SELECT $1,COALESCE(MAX(sequence),0)+1,$2 FROM order_events WHERE order_id=$1",
      [orderId, nextStatus],
    );
    await db.query("COMMIT");
    return { advanced: true, from: status, to: nextStatus };
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}

async function testCancelAdvanceRace() {
  const userId = await makeUser("Bengaluru", 500);
  await commerce.addToCart(userId, { dish_id: "D2114", quantity: 1 });
  const preview = await commerce.previewOrder(userId);
  const placed = await commerce.placeOrder(userId, { confirmation_id: preview.confirmation_id });
  const orderId = placed.order_id;
  await pool.query("UPDATE orders SET transition_due_at=now()-interval '1 minute' WHERE id=$1", [orderId]);

  // Barrier 1: hold row lock with cancel transaction, confirm advance skips cleanly.
  const cancelClient = await pool.connect();
  const advanceClient = await pool.connect();
  try {
    await cancelClient.query("BEGIN");
    const locked = await cancelClient.query("SELECT status FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE", [orderId, userId]);
    assert.equal(locked.rows[0]?.status, "PLACED");

    const skipped = await advanceOrderLocked(advanceClient, orderId);
    assert.equal(skipped.advanced, false, "advance must skip a row locked by cancellation");

    await cancelClient.query("UPDATE orders SET status='CANCELLED',version=version+1 WHERE id=$1", [orderId]);
    await cancelClient.query(
      "INSERT INTO order_events(order_id,sequence,status) SELECT $1,COALESCE(MAX(sequence),0)+1,'CANCELLED' FROM order_events WHERE order_id=$1",
      [orderId],
    );
    await cancelClient.query("COMMIT");

    const afterCancel = await advanceOrderLocked(advanceClient, orderId);
    assert.equal(afterCancel.advanced, false, "cancelled order must never resurrect");
  } finally {
    await cancelClient.query("ROLLBACK").catch(() => {});
    cancelClient.release();
    advanceClient.release();
  }

  const events = (await pool.query("SELECT sequence,status FROM order_events WHERE order_id=$1 ORDER BY sequence", [orderId])).rows;
  assert.deepEqual(events.map((e) => e.status), ["PLACED", "CANCELLED"]);
  assert.deepEqual(events.map((e) => e.sequence), [1, 2]);

  // Barrier 2: advance wins to PREPARING; concurrent cancel must be denied with CANCELLATION_CLOSED.
  const userTwo = await makeUser("Bengaluru", 500);
  await commerce.addToCart(userTwo, { dish_id: "D2114", quantity: 1 });
  const previewTwo = await commerce.previewOrder(userTwo);
  const placedTwo = await commerce.placeOrder(userTwo, { confirmation_id: previewTwo.confirmation_id });
  const orderTwo = placedTwo.order_id;
  await pool.query("UPDATE orders SET transition_due_at=now()-interval '1 minute' WHERE id=$1", [orderTwo]);

  const workerClient = await pool.connect();
  try {
    assert.equal((await advanceOrderLocked(workerClient, orderTwo)).to, "ACCEPTED");
    await pool.query("UPDATE orders SET transition_due_at=now()-interval '1 minute' WHERE id=$1", [orderTwo]);
    assert.equal((await advanceOrderLocked(workerClient, orderTwo)).to, "PREPARING");
  } finally {
    workerClient.release();
  }
  await assert.rejects(() => commerce.cancelOrder(userTwo, { order_id: orderTwo }), (err) => err.code === "CANCELLATION_CLOSED");

  const eventsTwo = (await pool.query("SELECT sequence,status FROM order_events WHERE order_id=$1 ORDER BY sequence", [orderTwo])).rows;
  assert.deepEqual(eventsTwo.map((e) => e.status), ["PLACED", "ACCEPTED", "PREPARING"]);
  assert.deepEqual(eventsTwo.map((e) => e.sequence), [1, 2, 3]);

  // Barrier 3: simultaneous Promise.allSettled cancel vs advance on a fresh due order.
  const userThree = await makeUser("Bengaluru", 500);
  await commerce.addToCart(userThree, { dish_id: "D2114", quantity: 1 });
  const previewThree = await commerce.previewOrder(userThree);
  const placedThree = await commerce.placeOrder(userThree, { confirmation_id: previewThree.confirmation_id });
  const orderThree = placedThree.order_id;
  await pool.query("UPDATE orders SET transition_due_at=now()-interval '1 minute' WHERE id=$1", [orderThree]);

  const raceClient = await pool.connect();
  try {
    await Promise.allSettled([
      commerce.cancelOrder(userThree, { order_id: orderThree }),
      advanceOrderLocked(raceClient, orderThree),
    ]);
  } finally {
    raceClient.release();
  }
  const eventsThree = (await pool.query("SELECT sequence,status FROM order_events WHERE order_id=$1 ORDER BY sequence", [orderThree])).rows;
  const statusesThree = eventsThree.map((e) => e.status);
  const validOutcomes = [
    ["PLACED", "CANCELLED"],
    ["PLACED", "ACCEPTED", "CANCELLED"],
    ["PLACED", "ACCEPTED"],
  ];
  assert.ok(
    validOutcomes.some((expected) => JSON.stringify(expected) === JSON.stringify(statusesThree)),
    `unexpected concurrent cancel/advance history: ${JSON.stringify(statusesThree)}`,
  );
  return { order_cancel_won: events.map((e) => e.status), order_advance_won: eventsTwo.map((e) => e.status), order_race: statusesThree };
}

async function testHighValueConcurrentStageOne() {
  const userId = await makeUser("Pune", 3000);
  await commerce.addToCart(userId, { dish_id: "D0417", quantity: 10 });
  const preview = await commerce.previewOrder(userId);
  assert.equal(preview.total_inr, 2860);

  const attempts = await Promise.allSettled(
    Array.from({ length: 10 }, () => commerce.placeOrder(userId, { confirmation_id: preview.confirmation_id })),
  );
  const challenges = attempts.filter((r) => r.status === "fulfilled" && r.value.code === "SECOND_CONFIRMATION_REQUIRED");
  const replays = attempts.filter((r) => r.status === "rejected" && r.reason?.code === "CONFIRMATION_USED");
  assert.equal(challenges.length, 1, "exactly one stage-one redemption may issue stage two");
  assert.equal(replays.length, 9, "all other concurrent stage-one redemptions must fail CONFIRMATION_USED");

  const midCount = Number((await pool.query("SELECT count(*) FROM orders WHERE user_id=$1", [userId])).rows[0].count);
  assert.equal(midCount, 0, "zero orders may exist after stage-one redemption");

  const stageTwo = challenges[0].value.confirmation_id;
  const finals = await Promise.allSettled(
    Array.from({ length: 10 }, () => commerce.placeOrder(userId, { confirmation_id: stageTwo })),
  );
  const placed = finals.filter((r) => r.status === "fulfilled" && r.value.status === "PLACED");
  assert.equal(placed.length, 1, "exactly one stage-two redemption may place an order");
  const finalCount = Number((await pool.query("SELECT count(*) FROM orders WHERE user_id=$1", [userId])).rows[0].count);
  assert.equal(finalCount, 1);
  return { stage_one_challenges: challenges.length, stage_one_replays_denied: replays.length, final_orders: finalCount };
}

try {
  const cancelAdvance = await testCancelAdvanceRace();
  const highValue = await testHighValueConcurrentStageOne();
  process.stdout.write(JSON.stringify({ status: "pass", cancel_advance: cancelAdvance, high_value_stage_one_race: highValue }) + "\n");
} finally {
  await pool.end();
}
