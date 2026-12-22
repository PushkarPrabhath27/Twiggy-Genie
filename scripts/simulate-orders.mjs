import pg from "pg";
import { cleanupExpiredEvalUsers } from "../apps/server/src/eval-cleanup.mjs";

const connectionString = process.env.DATABASE_URL ?? "postgres://twiggy:twiggy_local_only@localhost:5432/twiggy_genie";
const intervalMs = Number(process.env.SIMULATOR_INTERVAL_MS ?? 1000);
const dwellMs = Number(process.env.SIMULATOR_DWELL_MS ?? 5000);
const pool = new pg.Pool({ connectionString, max: 4 });
const next = new Map([
  ["PLACED", "ACCEPTED"],
  ["ACCEPTED", "PREPARING"],
  ["PREPARING", "OUT_FOR_DELIVERY"],
  ["OUT_FOR_DELIVERY", "DELIVERED"],
]);
let stopped = false;
let nextCleanupAt = 0;

async function advanceOne() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const due = await client.query(`SELECT id,status FROM orders
      WHERE transition_due_at IS NOT NULL AND transition_due_at <= now()
        AND status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY')
      ORDER BY transition_due_at,id FOR UPDATE SKIP LOCKED LIMIT 1`);
    if (!due.rows[0]) { await client.query("COMMIT"); return false; }
    const { id, status } = due.rows[0];
    const nextStatus = next.get(status);
    if (!nextStatus) { await client.query("UPDATE orders SET transition_due_at=NULL WHERE id=$1", [id]); await client.query("COMMIT"); return false; }
    await client.query("UPDATE orders SET status=$2,version=version+1,updated_at=now(),transition_due_at=CASE WHEN $2='DELIVERED' THEN NULL ELSE now()+($3::text || ' milliseconds')::interval END WHERE id=$1 AND status=$4", [id, nextStatus, dwellMs, status]);
    await client.query("INSERT INTO order_events(order_id,sequence,status) SELECT $1,COALESCE(MAX(sequence),0)+1,$2 FROM order_events WHERE order_id=$1", [id, nextStatus]);
    await client.query("COMMIT");
    process.stdout.write(JSON.stringify({ order_id: id, from: status, to: nextStatus }) + "\n");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

async function loop() {
  while (!stopped) {
    if (Date.now() >= nextCleanupAt) {
      try {
        const removed = await cleanupExpiredEvalUsers(pool);
        if (removed) process.stdout.write(JSON.stringify({ expired_eval_users_removed: removed }) + "\n");
        nextCleanupAt = Date.now() + 60 * 60 * 1000;
      } catch (error) {
        process.stderr.write(`eval cleanup failed: ${error.message}\n`);
        nextCleanupAt = Date.now() + 60 * 1000;
      }
    }
    try { await advanceOne(); }
    catch (error) { process.stderr.write(`simulator transition failed: ${error.message}\n`); }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => { stopped = true; });
await loop();
await pool.end();
