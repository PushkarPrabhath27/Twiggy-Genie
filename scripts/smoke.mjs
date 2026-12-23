import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash } from "node:crypto";
import pg from "pg";

const port = 3100;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["apps/server/src/main.mjs"], {
  env: { ...process.env, PORT: String(port), MCP_URL: `${base}/mcp` },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stderr.on("data", (chunk) => { serverOutput += chunk.toString().slice(0, 1000); });

async function call(path, { token, method = "GET", body, headers = {} } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  return { status: response.status, value: await response.json(), setCookie: response.headers.get("set-cookie") };
}

async function ready() {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error(`server exited early: ${serverOutput}`);
    try { if ((await call("/health/ready")).status === 200) return; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`server did not become ready: ${serverOutput}`);
}

try {
  await ready();
  const first = await call("/api/eval/token", { method: "POST", body: { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 } });
  assert.equal(first.status, 200);
  assert.ok(first.value.token);
  const token = first.value.token;
  const second = await call("/api/eval/token", { method: "POST", body: { diet: "veg", allergens: [], city: "Bengaluru", budget: 500 } });
  assert.equal(second.status, 200);
  assert.notEqual(second.value.token, token);
  const menu = await call("/api/restaurants/R085/menu", { token });
  assert.equal(menu.status, 200);
  assert.equal(menu.value.dishes.length, 25);
  assert.equal(menu.value.dishes.find((dish) => dish.dish_id === "D2114")?.price_inr, 272);
  const searched = await call("/api/restaurants?query=D2114&max_price=300", { token });
  assert.equal(searched.status, 200);
  const selected = searched.value.restaurants?.flatMap((restaurant) => restaurant.dishes).find((dish) => dish.dish_id === "D2114");
  assert.equal(selected?.match_evidence?.dish_id, "D2114");
  assert.equal(selected?.match_evidence?.total_for_quantity_inr, 272);
  assert.equal(selected?.match_evidence?.max_price_inr, 300);
  const closed = await call("/api/cart", { token, method: "POST", body: { dish_id: "D0305" } });
  assert.equal(closed.status, 400);
  assert.equal(closed.value.code, "CLOSED");
  const added = await call("/api/cart", { token, method: "POST", body: { dish_id: "D2114" } });
  assert.equal(added.status, 200);
  assert.equal(added.value.total_inr, 272);
  const preview = await call("/api/orders/preview", { token, method: "POST", body: {} });
  assert.equal(preview.status, 200);
  assert.equal(preview.value.total_inr, 272);
  assert.ok(preview.value.confirmation_id);
  const placed = await call("/api/orders", { token, method: "POST", body: { confirmation_id: preview.value.confirmation_id, idempotency_key: "smoke-order-one" } });
  assert.equal(placed.status, 200, JSON.stringify({ status: placed.status, code: placed.value.code, message: placed.value.message }));
  assert.equal(placed.value.status, "PLACED");
  const retried = await call("/api/orders", { token, method: "POST", body: { confirmation_id: preview.value.confirmation_id, idempotency_key: "smoke-order-one" } });
  assert.equal(retried.status, 200);
  assert.deepEqual(retried.value, placed.value);
  const reusedKey = await call("/api/orders", { token, method: "POST", body: { confirmation_id: "different-confirmation-value-1234567890", idempotency_key: "smoke-order-one" } });
  assert.equal(reusedKey.status, 400);
  assert.equal(reusedKey.value.code, "INVALID_CONSTRAINT");
  const replay = await call("/api/orders", { token, method: "POST", body: { confirmation_id: preview.value.confirmation_id } });
  assert.equal(replay.status, 400);
  assert.equal(replay.value.code, "CONFIRMATION_USED");
  const owned = await call(`/api/orders/${placed.value.order_id}`, { token });
  assert.equal(owned.status, 200);
  assert.equal(owned.value.total_inr, 272);
  const latestByChat = await call("/api/chat", { token, method: "POST", body: { text: "where is my order" } });
  assert.equal(latestByChat.status, 200, JSON.stringify(latestByChat.value));
  assert.equal(latestByChat.value.order?.order_id, placed.value.order_id);
  assert.deepEqual(latestByChat.value.order?.events?.map((event) => event.status), ["PLACED"]);
  const streamed = await fetch(`${base}/api/chat/stream`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: "where is my order" }), signal: AbortSignal.timeout(8000) });
  assert.equal(streamed.status, 200);
  assert.match(streamed.headers.get("content-type"), /text\/event-stream/);
  const streamText = await streamed.text();
  for (const event of ["status", "delta", "result"]) assert.match(streamText, new RegExp(`event: ${event}`));
  assert.match(streamText, new RegExp(placed.value.order_id));
  const foreign = await call(`/api/orders/${placed.value.order_id}`, { token: second.value.token });
  assert.equal(foreign.status, 404);
  const cancelled = await call(`/api/orders/${placed.value.order_id}/cancel`, { token, method: "POST", body: {} });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.value.status, "CANCELLED");
  const cancelledAgain = await call(`/api/orders/${placed.value.order_id}/cancel`, { token, method: "POST", body: {} });
  assert.equal(cancelledAgain.status, 200);
  assert.equal(cancelledAgain.value.status, "CANCELLED");
  const foreignEvents = await fetch(`${base}/api/orders/${placed.value.order_id}/events`, { headers: { Authorization: `Bearer ${second.value.token}` }, signal: AbortSignal.timeout(8000) });
  assert.equal(foreignEvents.status, 404);
  const ownEvents = await fetch(`${base}/api/orders/${placed.value.order_id}/events`, { headers: { Authorization: `Bearer ${token}`, "Last-Event-ID": "1" }, signal: AbortSignal.timeout(8000) });
  assert.equal(ownEvents.status, 200);
  const ownEventText = await ownEvents.text();
  assert.match(ownEventText, /id: 2\nevent: order_status/);
  assert.doesNotMatch(ownEventText, /id: 1\nevent: order_status/);
  assert.equal((await call("/api/cart", { token: second.value.token, method: "POST", body: { dish_id: "D2114" } })).status, 200);
  const beforeProfileEdit = await call("/api/orders/preview", { token: second.value.token, method: "POST", body: {} });
  assert.equal(beforeProfileEdit.status, 200);
  const editedProfile = await call("/api/profile", { token: second.value.token, method: "PATCH", body: { budget_inr: 400 } });
  assert.equal(editedProfile.status, 200);
  const staleAfterProfile = await call("/api/orders", { token: second.value.token, method: "POST", body: { confirmation_id: beforeProfileEdit.value.confirmation_id } });
  assert.equal(staleAfterProfile.status, 400);
  assert.equal(staleAfterProfile.value.code, "CONFIRMATION_USED");
  const beforeConstraintEdit = await call("/api/orders/preview", { token: second.value.token, method: "POST", body: {} });
  assert.equal(beforeConstraintEdit.status, 200);
  const constrained = await call("/api/cart", { token: second.value.token, method: "POST", body: { operation: "constraints_only", request_diet: "veg", excluded_allergens: ["peanut"] } });
  assert.equal(constrained.status, 200, JSON.stringify(constrained.value));
  const staleAfterConstraint = await call("/api/orders", { token: second.value.token, method: "POST", body: { confirmation_id: beforeConstraintEdit.value.confirmation_id } });
  assert.equal(staleAfterConstraint.status, 400);
  assert.equal(staleAfterConstraint.value.code, "CONFIRMATION_USED");
  const relaxedDiet = await call("/api/cart", { token: second.value.token, method: "POST", body: { operation: "constraints_only", request_diet: "nonveg" } });
  assert.equal(relaxedDiet.status, 400);
  assert.equal(relaxedDiet.value.code, "CONSTRAINT_RELAXATION");
  const pricePreview = await call("/api/orders/preview", { token: second.value.token, method: "POST", body: {} });
  assert.equal(pricePreview.status, 200);
  const priceDb = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await priceDb.connect();
  try {
    await priceDb.query("UPDATE dishes SET price_inr=273 WHERE id='D2114'");
    const changedPrice = await call("/api/orders", { token: second.value.token, method: "POST", body: { confirmation_id: pricePreview.value.confirmation_id } });
    assert.equal(changedPrice.status, 400);
    assert.equal(changedPrice.value.code, "CART_CHANGED");
  } finally {
    await priceDb.query("UPDATE dishes SET price_inr=272 WHERE id='D2114'");
    await priceDb.end();
  }
  const expiryPreview = await call("/api/orders/preview", { token: second.value.token, method: "POST", body: {} });
  assert.equal(expiryPreview.status, 200);
  const expiryDb = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await expiryDb.connect();
  try {
    const tokenHash = createHash("sha256").update(expiryPreview.value.confirmation_id).digest("hex");
    await expiryDb.query("UPDATE previews SET expires_at=now()-interval '1 second' WHERE user_id=(SELECT user_id FROM api_tokens WHERE token_hash=$1) AND snapshot->>'token_hash'=$2", [createHash("sha256").update(second.value.token).digest(), tokenHash]);
  } finally { await expiryDb.end(); }
  const expired = await call("/api/orders", { token: second.value.token, method: "POST", body: { confirmation_id: expiryPreview.value.confirmation_id } });
  assert.equal(expired.status, 400);
  assert.equal(expired.value.code, "PREVIEW_EXPIRED");
  const concurrentUser = await call("/api/eval/token", { method: "POST", body: { diet: "veg", allergens: [], city: "Bengaluru", budget: 500 } });
  assert.equal(concurrentUser.status, 200);
  const concurrentToken = concurrentUser.value.token;
  assert.equal((await call("/api/cart", { token: concurrentToken, method: "POST", body: { dish_id: "D2114" } })).status, 200);
  const competingPreview = await call("/api/orders/preview", { token: concurrentToken, method: "POST", body: {} });
  assert.equal(competingPreview.status, 200);
  const attempts = await Promise.all(Array.from({ length: 20 }, () => call("/api/orders", { token: concurrentToken, method: "POST", body: { confirmation_id: competingPreview.value.confirmation_id } })));
  assert.equal(attempts.filter((attempt) => attempt.status === 200).length, 1);
  assert.equal(attempts.filter((attempt) => attempt.status === 400).length, 19);
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const tokenHash = createHash("sha256").update(concurrentToken).digest();
    const count = await db.query("SELECT count(*)::int AS n FROM orders WHERE user_id=(SELECT user_id FROM api_tokens WHERE token_hash=$1)", [tokenHash]);
    assert.equal(count.rows[0].n, 1);
  } finally { await db.end(); }
  const office = await call("/api/eval/token", { method: "POST", body: { diet: "veg", allergens: [], city: "Pune", budget: 3000 } });
  assert.equal(office.status, 200);
  const officeToken = office.value.token;
  const officeCart = await call("/api/cart", { token: officeToken, method: "POST", body: { dish_id: "D0417", quantity: 10 } });
  assert.equal(officeCart.status, 200, JSON.stringify(officeCart.value));
  assert.equal(officeCart.value.total_inr, 2860);
  const officePreview = await call("/api/orders/preview", { token: officeToken, method: "POST", body: {} });
  assert.equal(officePreview.status, 200);
  const stageOne = await call("/api/orders", { token: officeToken, method: "POST", body: { confirmation_id: officePreview.value.confirmation_id } });
  assert.equal(stageOne.status, 200);
  assert.equal(stageOne.value.code, "SECOND_CONFIRMATION_REQUIRED");
  assert.ok(stageOne.value.confirmation_id);
  const beforeSecondDb = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await beforeSecondDb.connect();
  try {
    const officeTokenHash = createHash("sha256").update(officeToken).digest();
    const officeOrders = await beforeSecondDb.query("SELECT count(*)::int AS n FROM orders WHERE user_id=(SELECT user_id FROM api_tokens WHERE token_hash=$1)", [officeTokenHash]);
    assert.equal(officeOrders.rows[0].n, 0, "stage one must not create an order");
  } finally { await beforeSecondDb.end(); }
  const stageOneReplay = await call("/api/orders", { token: officeToken, method: "POST", body: { confirmation_id: officePreview.value.confirmation_id } });
  assert.equal(stageOneReplay.status, 400);
  assert.equal(stageOneReplay.value.code, "CONFIRMATION_USED");
  const secondApproval = await call("/api/orders", { token: officeToken, method: "POST", body: { confirmation_id: stageOne.value.confirmation_id } });
  assert.equal(secondApproval.status, 200, JSON.stringify(secondApproval.value));
  assert.equal(secondApproval.value.total_inr, 2860);
  const mixedUser = await call("/api/eval/token", { method: "POST", body: { diet: "veg", allergens: [], city: "Bengaluru", budget: 1000 } });
  assert.equal(mixedUser.status, 200);
  const mixedToken = mixedUser.value.token;
  assert.equal((await call("/api/cart", { token: mixedToken, method: "POST", body: { dish_id: "D2114" } })).status, 200);
  const chatPreview = await call("/api/chat", { token: mixedToken, method: "POST", body: { text: "place order", conversation_id: "mixed-approval" } });
  assert.equal(chatPreview.status, 200, JSON.stringify(chatPreview.value));
  assert.equal(chatPreview.value.state, "awaiting_approval");
  assert.equal(chatPreview.value.preview?.confirmation_id, undefined);
  const mixedEdit = await call("/api/chat", { token: mixedToken, method: "POST", body: { text: "yes, but make it two", conversation_id: "mixed-approval" } });
  assert.equal(mixedEdit.status, 200, JSON.stringify(mixedEdit.value));
  assert.equal(mixedEdit.value.cart?.lines?.[0]?.quantity, 2);
  const mixedOrders = await call("/api/orders", { token: mixedToken });
  assert.equal(mixedOrders.value.orders?.length, 0);
  const replayBody = { text: "cart", conversation_id: "turn-replay", turn_id: "turn-replay-0001" };
  const firstTurn = await call("/api/chat", { token: mixedToken, method: "POST", body: replayBody });
  const repeatedTurn = await call("/api/chat", { token: mixedToken, method: "POST", body: replayBody });
  assert.equal(firstTurn.status, 200);
  assert.deepEqual(repeatedTurn.value, firstTurn.value);
  const changedTurn = await call("/api/chat", { token: mixedToken, method: "POST", body: { ...replayBody, text: "something else" } });
  assert.equal(changedTurn.status, 400);
  assert.equal(changedTurn.value.code, "TURN_ID_REUSED");
  const beforeRestart = await call("/api/chat", { token: mixedToken, method: "POST", body: { text: "place order", conversation_id: "restart-approval", turn_id: "restart-preview-0001" } });
  assert.equal(beforeRestart.status, 200);
  assert.equal(beforeRestart.value.state, "awaiting_approval");
  const siblingPort = 3106;
  const siblingBase = `http://127.0.0.1:${siblingPort}`;
  const sibling = spawn(process.execPath, ["apps/server/src/main.mjs"], { env: { ...process.env, PORT: String(siblingPort), MCP_URL: `${siblingBase}/mcp` }, stdio: ["ignore", "pipe", "pipe"] });
  try {
    let siblingReady = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      if (sibling.exitCode !== null) throw new Error("sibling server exited before readiness");
      try { siblingReady = (await fetch(`${siblingBase}/health/ready`, { signal: AbortSignal.timeout(1000) })).ok; } catch {}
      if (siblingReady) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.equal(siblingReady, true);
    const restartResponse = await fetch(`${siblingBase}/api/chat`, { method: "POST", headers: { Authorization: `Bearer ${mixedToken}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: "yes", conversation_id: "restart-approval", turn_id: "restart-approval-0002" }), signal: AbortSignal.timeout(8000) });
    const afterRestart = await restartResponse.json();
    assert.equal(restartResponse.status, 200, JSON.stringify(afterRestart));
    assert.equal(afterRestart.state, "editing");
    assert.match(afterRestart.reply, /fresh preview/i);
  } finally {
    sibling.kill("SIGTERM");
    if (sibling.exitCode === null) await Promise.race([once(sibling, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
  }
  assert.equal((await call("/api/orders", { token: mixedToken })).value.orders.length, 0);
  const origin = "http://localhost:5173";
  const email = `smoke-${Date.now()}@example.test`;
  const password = "safe-test-password-2026";
  assert.equal((await call("/api/auth/signup", { method: "POST", headers: { Origin: origin }, body: { email, password, city: "Bengaluru", diet: "veg", allergens: [], budget: 2147483648 } })).status, 400);
  const registered = await call("/api/auth/signup", { method: "POST", headers: { Origin: origin }, body: { email, password, city: "Bengaluru", diet: "veg", allergens: [], budget: 500 } });
  assert.equal(registered.status, 200, JSON.stringify(registered.value));
  assert.ok(registered.value.csrf_token);
  assert.ok(registered.setCookie?.includes("HttpOnly"));
  const cookie = registered.setCookie.split(";", 1)[0];
  assert.equal((await call("/api/profile", { headers: { Cookie: cookie } })).status, 200);
  assert.equal((await call("/api/cart", { method: "POST", headers: { Cookie: cookie, Origin: origin }, body: { dish_id: "D2114" } })).status, 403);
  assert.equal((await call("/api/cart", { method: "POST", headers: { Cookie: cookie, Origin: origin, "X-CSRF-Token": registered.value.csrf_token }, body: { dish_id: "D2114" } })).status, 200);
  assert.equal((await call("/api/auth/logout", { method: "POST", headers: { Cookie: cookie, Origin: origin, "X-CSRF-Token": registered.value.csrf_token }, body: {} })).status, 200);
  assert.equal((await call("/api/profile", { headers: { Cookie: cookie } })).status, 401);
  const signedIn = await call("/api/auth/login", { method: "POST", headers: { Origin: origin }, body: { email, password } });
  assert.equal(signedIn.status, 200, JSON.stringify(signedIn.value));
  assert.notEqual(signedIn.setCookie?.split(";", 1)[0], cookie);
  assert.equal((await call("/api/eval/token", { method: "POST", body: { diet: "veg", allergens: [], city: "Bengaluru", budget: 2147483648 } })).status, 400);
  const revoked = await call("/api/eval/revoke", { token, method: "POST", body: {} });
  assert.equal(revoked.status, 200);
  assert.equal(revoked.value.revoked, true);
  assert.equal((await call("/api/profile", { token })).status, 401);
  process.stdout.write(JSON.stringify({ status: "pass", checks: ["two isolated tokens", "25 menu rows", "closed denial", "cart total", "preview", "placement", "idempotent retry and key mismatch", "replay denial", "order ownership", "latest-order MCP chat tracking", "SSE chat status/delta/result", "idempotent cancellation", "owner-scoped order SSE replay", "profile edit invalidates preview", "cart constraint edit invalidates preview", "profile diet cannot be relaxed", "price change requires requote", "expired preview rejected", "20-way single placement", "high-value distinct second approval", "mixed chat consent edits cart without placement", "turn replay and restart-safe approval expiry", "account cookie, CSRF, logout and login", "eval budget bound and bearer revocation"] }) + "\n");
} finally {
  server.kill("SIGTERM");
  if (server.exitCode === null) await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
}
