import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const candidate = (await pool.query("SELECT id FROM orders WHERE status='PLACED' ORDER BY created_at DESC,id DESC LIMIT 1")).rows[0];
assert.ok(candidate, "purchase smoke must create a placed order first");
const orderId = candidate.id;
const cancelledOrder = (await pool.query("SELECT id FROM orders WHERE status='CANCELLED' ORDER BY created_at DESC,id DESC LIMIT 1")).rows[0];
assert.ok(cancelledOrder, "purchase smoke must cancel an early order first");
await pool.query("UPDATE orders SET transition_due_at=now()-interval '1 minute' WHERE id=$1", [orderId]);

const worker = spawn(process.execPath, ["scripts/simulate-orders.mjs"], {
  env: { ...process.env, SIMULATOR_INTERVAL_MS: "25", SIMULATOR_DWELL_MS: "100" },
  stdio: ["ignore", "pipe", "pipe"],
});
let stderr = "";
worker.stderr.on("data", (chunk) => { stderr += chunk.toString().slice(0, 500); });
try {
  const deadline = Date.now() + 15000;
  let state;
  do {
    if (worker.exitCode !== null) throw new Error(`simulator exited: ${stderr}`);
    state = (await pool.query("SELECT status FROM orders WHERE id=$1", [orderId])).rows[0]?.status;
    if (state === "DELIVERED") break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  } while (Date.now() < deadline);
  assert.equal(state, "DELIVERED", `simulator timed out in ${state}: ${stderr}`);
  const events = (await pool.query("SELECT sequence,status FROM order_events WHERE order_id=$1 ORDER BY sequence", [orderId])).rows;
  assert.deepEqual(events.map((event) => event.status), ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]);
  assert.deepEqual(events.map((event) => event.sequence), [1, 2, 3, 4, 5]);
  const cancelledState = (await pool.query("SELECT status FROM orders WHERE id=$1", [cancelledOrder.id])).rows[0]?.status;
  const cancelledEvents = (await pool.query("SELECT status FROM order_events WHERE order_id=$1 ORDER BY sequence", [cancelledOrder.id])).rows.map((row) => row.status);
  assert.equal(cancelledState, "CANCELLED");
  assert.deepEqual(cancelledEvents, ["PLACED", "CANCELLED"]);
  process.stdout.write(JSON.stringify({ status: "pass", order_id: orderId, events: events.map((event) => event.status), cancelled_order_remains_cancelled: true }) + "\n");
} finally {
  worker.kill("SIGTERM");
  if (worker.exitCode === null) await Promise.race([once(worker, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
  await pool.end();
}
