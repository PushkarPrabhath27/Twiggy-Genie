import test from "node:test";
import assert from "node:assert/strict";
import { createMcpFastifyApp } from "@modelcontextprotocol/fastify";
import { Client } from "@modelcontextprotocol/client";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { mountMcp } from "../src/mcp/mount.mjs";

const names = ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"];

test("authenticated Streamable HTTP lists and invokes the eight commerce tools", async (t) => {
  let seenUser;
  const commerce = {
    searchRestaurants: async (user, args) => { seenUser = user; return { results: [], filters: args }; },
    getMenu: async () => ({ restaurant_id: "R001", dishes: [] }),
    addToCart: async (_user, args) => {
      if (args.dish_id === "D9999") { const error = new Error("Dish does not meet your restrictions."); error.code = "ALLERGEN_CONFLICT"; error.publicMessage = "This dish conflicts with an active allergen restriction."; throw error; }
      return { ok: true, dish_id: args.dish_id };
    },
    viewCart: async () => ({ lines: [], total_inr: 0 }),
    previewOrder: async () => ({ valid: false }),
    placeOrder: async () => ({ error: "NO_PREVIEW" }),
    trackOrder: async () => ({ status: "PLACED" }),
    cancelOrder: async () => ({ status: "CANCELLED" }),
  };
  const app = createMcpFastifyApp({ host: "127.0.0.1" });
  mountMcp(app, { authenticateBearer: async (token) => token === "test-bearer" ? "user-test" : null, commerceForUser: async () => commerce });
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
});
