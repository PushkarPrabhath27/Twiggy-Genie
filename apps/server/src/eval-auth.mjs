import { createHash } from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest();
const insertRate = `INSERT INTO eval_rate_limits(key_hash,window_start,request_count)
  VALUES($1,date_trunc('hour',now()),1)
  ON CONFLICT(key_hash,window_start) DO UPDATE
  SET request_count=eval_rate_limits.request_count+1
  WHERE eval_rate_limits.request_count<$2
  RETURNING request_count`;

/** Call inside the same transaction that creates the disposable account. */
export async function consumeEvalRateLimit(client, remoteAddress) {
  const address = typeof remoteAddress === "string" && remoteAddress ? remoteAddress : "unknown";
  for (const [key, limit] of [[`ip:${address}`, 300], ["global", 2000]]) {
    const result = await client.query(insertRate, [digest(key), limit]);
    if (!result.rowCount) return false;
  }
  return true;
}

/** A bearer can revoke only itself; an expired token cannot revive. */
export async function revokeEvalToken(pool, token, userId) {
  const result = await pool.query("UPDATE api_tokens SET revoked_at=now() WHERE token_hash=$1 AND user_id=$2 AND scope='eval' AND revoked_at IS NULL RETURNING user_id", [digest(token), userId]);
  return result.rowCount === 1;
}
