import test from "node:test";
import assert from "node:assert/strict";
import { createMcpFastifyApp } from "@modelcontextprotocol/fastify";
import { Client } from "@modelcontextprotocol/client";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { mountMcp } from "../src/mcp/mount.mjs";

const names = ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"];

test("authenticated Streamable HTTP lists and invokes the eight commerce tools", async (t) => {
  let seenUser;
  const invocations = [];
  const commerce = {
    searchRestaurants: async (user, args) => { seenUser = user; invocations.push(["search_restaurants", user]); return { results: [], filters: args }; },
    getMenu: async (user, args) => { invocations.push(["get_menu", user]); return { restaurant_id: args.restaurant_id, dishes: [] }; },
    addToCart: async (user, args) => {
      invocations.push(["add_to_cart", user]);
      if (args.dish_id === "D9999") { const error = new Error("Dish does not meet your restrictions."); error.code = "ALLERGEN_CONFLICT"; error.publicMessage = "This dish conflicts with an active allergen restriction."; throw error; }
      return { ok: true, dish_id: args.dish_id, request_diet: args.request_diet };
    },
    viewCart: async (user) => { invocations.push(["view_cart", user]); return { lines: [], total_inr: 0 }; },
    previewOrder: async (user) => { invocations.push(["preview_order", user]); return { valid: false }; },
    placeOrder: async (user, args) => { invocations.push(["place_order", user]); return { received_idempotency_key: args.idempotency_key }; },
    trackOrder: async (user) => { invocations.push(["track_order", user]); return { status: "PLACED" }; },
    cancelOrder: async (user) => { invocations.push(["cancel_order", user]); return { status: "CANCELLED" }; },
  };
  const app = createMcpFastifyApp({ host: "127.0.0.1" });
  mountMcp(app, { authenticateBearer: async (token) => ({ "test-bearer": "user-test", "second-bearer": "user-second" })[token] ?? null, commerceForUser: async () => commerce });
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const address = app.server.address();
  const url = new URL(`http://127.0.0.1:${address.port}/mcp`);

  const denied = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } } }) });
  assert.equal(denied.status, 401);

  const transport = new StreamableHTTPClientTransport(url, { requestInit: { headers: { authorization: "Bearer test-bearer" } } });
  const client = new Client({ name: "twiggy-test", version: "1.0.0" });
  t.after(() => client.close());
  await client.connect(transport);
  const listed = await client.listTools();
  assert.deepEqual(listed.tools.map((tool) => tool.name).sort(), [...names].sort());
  const called = await client.callTool({ name: "search_restaurants", arguments: { city: "Bengaluru", max_spice_level: 0 } });
  assert.equal(seenUser, "user-test");
  assert.equal(called.structuredContent.filters.max_spice_level, 0);
  const deniedTool = await client.callTool({ name: "add_to_cart", arguments: { dish_id: "D9999", quantity: 1 } });
  assert.equal(deniedTool.isError, true);
  assert.equal(deniedTool.structuredContent.error.code, "ALLERGEN_CONFLICT");
  const malformed = await client.callTool({ name: "get_menu", arguments: { restaurant_id: "not-an-id" } });
  assert.equal(malformed.isError, true);
  await client.callTool({ name: "get_menu", arguments: { restaurant_id: "R001" } });
  const dietEdit = await client.callTool({ name: "add_to_cart", arguments: { operation: "constraints_only", request_diet: "jain" } });
  assert.equal(dietEdit.structuredContent.request_diet, "jain");
  await client.callTool({ name: "view_cart", arguments: {} });
  await client.callTool({ name: "preview_order", arguments: {} });
  const keyedPlace = await client.callTool({ name: "place_order", arguments: { confirmation_id: "1234567890123456", idempotency_key: "mcp-key-123" } });
  assert.equal(keyedPlace.structuredContent.received_idempotency_key, "mcp-key-123");
  const tracked = await client.callTool({ name: "track_order", arguments: { order_id: "00000000-0000-4000-8000-000000000001" } });
  assert.equal(tracked.isError, undefined);
  const latest = await client.callTool({ name: "track_order", arguments: {} });
  assert.equal(latest.isError, undefined);
  await client.callTool({ name: "cancel_order", arguments: { order_id: "00000000-0000-4000-8000-000000000001" } });
  const calledNames = new Set(invocations.map(([name]) => name));
  assert.deepEqual([...calledNames].sort(), [...names].sort());
  assert.ok(invocations.every(([, user]) => user === "user-test"));
  const secondTransport = new StreamableHTTPClientTransport(url, { requestInit: { headers: { authorization: "Bearer second-bearer" } } });
  const secondClient = new Client({ name: "twiggy-second-user", version: "1.0.0" });
  t.after(() => secondClient.close());
  await secondClient.connect(secondTransport);
  await secondClient.callTool({ name: "view_cart", arguments: {} });
  assert.equal(invocations.at(-1)[1], "user-second");
});
