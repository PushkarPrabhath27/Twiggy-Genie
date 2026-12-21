import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";

const port = 3100;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["apps/server/src/main.mjs"], {
  env: { ...process.env, PORT: String(port), MCP_URL: `${base}/mcp` },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
server.stderr.on("data", (chunk) => { serverOutput += chunk.toString().slice(0, 1000); });

async function call(path, { token, method = "GET", body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  return { status: response.status, value: await response.json() };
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
  const placed = await call("/api/orders", { token, method: "POST", body: { confirmation_id: preview.value.confirmation_id } });
  assert.equal(placed.status, 200, JSON.stringify({ status: placed.status, code: placed.value.code, message: placed.value.message }));
  assert.equal(placed.value.status, "PLACED");
  const replay = await call("/api/orders", { token, method: "POST", body: { confirmation_id: preview.value.confirmation_id } });
  assert.equal(replay.status, 400);
  assert.equal(replay.value.code, "CONFIRMATION_USED");
  const owned = await call(`/api/orders/${placed.value.order_id}`, { token });
  assert.equal(owned.status, 200);
  assert.equal(owned.value.total_inr, 272);
  const foreign = await call(`/api/orders/${placed.value.order_id}`, { token: second.value.token });
  assert.equal(foreign.status, 404);
  process.stdout.write(JSON.stringify({ status: "pass", checks: ["two isolated tokens", "25 menu rows", "closed denial", "cart total", "preview", "placement", "replay denial", "order ownership"] }) + "\n");
} finally {
  server.kill("SIGTERM");
  if (server.exitCode === null) await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
}
