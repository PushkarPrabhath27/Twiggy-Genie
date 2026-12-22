import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const raw = process.env.TWIGGY_BASE_URL;
if (!raw) throw new Error("TWIGGY_BASE_URL is required.");
const base = new URL(raw);
if (base.protocol !== "https:" && base.hostname !== "127.0.0.1" && base.hostname !== "localhost") throw new Error("Public smoke requires HTTPS.");
const started = performance.now();

async function json(path, { token, method = "GET", body } = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60_000),
  });
  return { status: response.status, data: await response.json() };
}

const health = await json("/health/ready");
assert.equal(health.status, 200, "public readiness failed");
const web = await fetch(base, { signal: AbortSignal.timeout(60_000) });
assert.equal(web.status, 200, "public web app failed");
assert.match(await web.text(), /Twiggy/i);
const noBearer = await fetch(new URL("/mcp", base), { signal: AbortSignal.timeout(60_000) });
assert.equal(noBearer.status, 401, "unauthenticated MCP was not denied");

async function token() {
  const response = await json("/api/eval/token", { method: "POST", body: { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 } });
  assert.equal(response.status, 200, "eval profile creation failed");
  assert.ok(typeof response.data.token === "string" && response.data.token.length >= 30);
  return response.data.token;
}
const ownerToken = await token();
const otherToken = await token();
assert.notEqual(ownerToken, otherToken);

async function connect(bearer) {
  const client = new Client({ name: "twiggy-public-smoke", version: "0.1.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL("/mcp", base), { requestInit: { headers: { Authorization: `Bearer ${bearer}` } } }));
  return client;
}
function value(result) {
  assert.notEqual(result.isError, true, JSON.stringify(result.structuredContent?.error ?? {}));
  return result.structuredContent ?? JSON.parse(result.content.find((part) => part.type === "text").text);
}
const owner = await connect(ownerToken);
const other = await connect(otherToken);
try {
  const names = (await owner.listTools()).tools.map((tool) => tool.name);
  assert.deepEqual([...names].sort(), ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"].sort());
  const call = (client, name, args = {}) => client.callTool({ name, arguments: args });
  const search = value(await call(owner, "search_restaurants", { query: "D2114" }));
  assert.ok(JSON.stringify(search).includes("D2114"));
  const menu = value(await call(owner, "get_menu", { restaurant_id: "R085" }));
  assert.equal(menu.dishes.find((dish) => dish.dish_id === "D2114")?.price_inr, 272);
  const added = value(await call(owner, "add_to_cart", { dish_id: "D2114" }));
  assert.equal(added.total_inr, 272);
  assert.equal(value(await call(other, "view_cart")).lines.length, 0);
  assert.equal(value(await call(owner, "view_cart")).total_inr, 272);
  const preview = value(await call(owner, "preview_order"));
  assert.equal(preview.total_inr, 272);
  const placed = value(await call(owner, "place_order", { confirmation_id: preview.confirmation_id, idempotency_key: "public-smoke-order" }));
  assert.equal(placed.status, "PLACED");
  const tracked = value(await call(owner, "track_order", { order_id: placed.order_id }));
  assert.equal(tracked.order_id, placed.order_id);
  const foreign = await call(other, "track_order", { order_id: placed.order_id });
  assert.equal(foreign.isError, true);
  assert.equal(foreign.structuredContent?.error?.code, "NOT_FOUND");
  const cancelled = value(await call(owner, "cancel_order", { order_id: placed.order_id }));
  assert.equal(cancelled.status, "CANCELLED");
  const result = {
    schema_version: 1,
    status: "pass",
    checked_at_utc: new Date().toISOString(),
    origin: base.origin,
    tools: names.length,
    isolated_identities: 2,
    checks: ["readiness", "web", "unauthenticated_mcp_denial", "tool_discovery", "exact_id_search", "menu", "add", "cross_user_cart_isolation", "view", "preview", "place", "track", "foreign_order_denial", "cancel"],
    order_status: cancelled.status,
    elapsed_ms: Math.round(performance.now() - started),
  };
  if (process.env.TWIGGY_SMOKE_REPORT) {
    const reportPath = resolve(process.env.TWIGGY_SMOKE_REPORT);
    mkdirSync(dirname(reportPath), { recursive: true });
    writeFileSync(reportPath, JSON.stringify(result, null, 2) + "\n");
  }
  process.stdout.write(JSON.stringify(result) + "\n");
} finally {
  await Promise.allSettled([owner.close(), other.close()]);
}
