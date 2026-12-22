/** Delete only expired disposable eval accounts, in a bounded transaction. */
export async function cleanupExpiredEvalUsers(pool, { retentionHours = 48, batchSize = 100 } = {}) {
  if (!Number.isInteger(retentionHours) || retentionHours < 24 || !Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100) throw new RangeError("Invalid cleanup bounds.");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const selected = await client.query(`SELECT u.id FROM users u
      WHERE u.created_at < now() - ($1::integer * interval '1 hour')
        AND EXISTS (SELECT 1 FROM api_tokens t WHERE t.user_id=u.id AND t.scope='eval')
        AND NOT EXISTS (SELECT 1 FROM api_tokens t WHERE t.user_id=u.id AND t.expires_at>now() AND t.revoked_at IS NULL)
        AND NOT EXISTS (SELECT 1 FROM account_credentials a WHERE a.user_id=u.id)
        AND NOT EXISTS (SELECT 1 FROM web_sessions s WHERE s.user_id=u.id AND s.expires_at>now() AND s.revoked_at IS NULL)
      ORDER BY u.created_at,u.id FOR UPDATE OF u SKIP LOCKED LIMIT $2`, [retentionHours, batchSize]);
    const ids = selected.rows.map((row) => row.id);
    if (ids.length) {
      const ownedOrders = "SELECT id FROM orders WHERE user_id=ANY($1::uuid[])";
      await client.query(`DELETE FROM order_events WHERE order_id IN (${ownedOrders})`, [ids]);
      await client.query(`DELETE FROM order_lines WHERE order_id IN (${ownedOrders})`, [ids]);
      await client.query("DELETE FROM orders WHERE user_id=ANY($1::uuid[])", [ids]);
      await client.query("DELETE FROM previews WHERE user_id=ANY($1::uuid[])", [ids]);
      await client.query("DELETE FROM carts WHERE user_id=ANY($1::uuid[])", [ids]);
      await client.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [ids]);
    }
    await client.query("DELETE FROM eval_rate_limits WHERE window_start<now()-interval '2 days'");
    await client.query("DELETE FROM account_rate_limits WHERE window_start<now()-interval '2 days'");
    await client.query("COMMIT");
    return ids.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}
