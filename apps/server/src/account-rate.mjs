import { createHash } from "node:crypto";

/** Count authentication attempts before Argon2 work, per remote address and route. */
export async function consumeAccountRateLimit(pool, remoteAddress, operation) {
  if (operation !== "signup" && operation !== "login") throw new TypeError("Invalid account operation.");
  const limit = operation === "signup" ? 30 : 120;
  const key = `${operation}:${remoteAddress || "unknown"}`;
  const hash = createHash("sha256").update(key).digest();
  const result = await pool.query(`INSERT INTO account_rate_limits(key_hash,window_start,request_count)
    VALUES($1,date_trunc('hour',now()),1)
    ON CONFLICT(key_hash,window_start) DO UPDATE
    SET request_count=account_rate_limits.request_count+1
    WHERE account_rate_limits.request_count<$2
    RETURNING request_count`, [hash, limit]);
  return result.rowCount === 1;
}
