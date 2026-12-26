import test from "node:test";
import assert from "node:assert/strict";
import { createMcpFastifyApp } from "@modelcontextprotocol/fastify";
import { mountMcp } from "../src/mcp/mount.mjs";
import { createChatController } from "../src/chat/controller.mjs";

async function startFixture(t, commerce, options = {}) {
  const app = createMcpFastifyApp({ host: "127.0.0.1" });
  mountMcp(app, {
    authenticateBearer: async (token) => (token === "test-token" ? "user-one" : null),
    commerceForUser: async () => commerce,
  });
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const mcpUrl = `http://127.0.0.1:${app.server.address().port}`;
  const controller = createChatController({ mcpUrl, ...options });
  return { mcpUrl, controller, turn: (text, conversationId = "default") => controller({ userId: "user-one", token: "test-token", text, conversationId }) };
}

test("G1: tool_trace contains sanitized { tool, input, summary } and never leaks confirmation_id", async (t) => {
  const secretConfirmation = "secret-conf-id-9876543210";
  const commerce = {
    searchRestaurants: async () => ({ restaurants: [{ id: "R001", name: "Spice Hub", dishes: [{ dish_id: "D0001", name: "Dosa" }] }] }),
    getMenu: async () => ({ dishes: [] }),
    addToCart: async () => ({ lines: [{ dish_id: "D0001", name: "Dosa", quantity: 1 }], total_inr: 150, eta_minutes: 20, blockers: [] }),
    viewCart: async () => ({ lines: [{ dish_id: "D0001", name: "Dosa", quantity: 1 }], cart_version: 1, total_inr: 150, eta_minutes: 20 }),
    previewOrder: async () => ({ lines: [{ dish_id: "D0001", name: "Dosa", quantity: 1 }], total_inr: 150, eta_minutes: 20, confirmation_id: secretConfirmation, stage: 1 }),
    placeOrder: async () => ({ order_id: "ORD-123", status: "PLACED" }),
    trackOrder: async () => ({ order_id: "ORD-123", status: "PLACED" }),
    cancelOrder: async () => ({ status: "CANCELLED" }),
  };
  const { turn } = await startFixture(t, commerce);

  const preview = await turn("order dosa", "trace-test");
  assert.equal(preview.state, "awaiting_approval");
  assert.equal(Array.isArray(preview.tool_trace), true);
  assert.equal(preview.tool_trace.length, preview.tool_sequence.length);
  assert.deepEqual(preview.tool_trace.map((entry) => entry.tool), preview.tool_sequence);
  for (const entry of preview.tool_trace) {
    assert.equal(typeof entry.tool, "string");
    assert.equal(typeof entry.summary, "string");
    assert.equal(typeof entry.input, "object");
  }
  assert.equal(JSON.stringify(preview.tool_trace).includes(secretConfirmation), false);

  const placed = await turn("haan!", "trace-test");
  assert.equal(placed.state, "tracking");
  assert.equal(placed.tool_trace.length, 1);
  assert.equal(placed.tool_trace[0].tool, "place_order");
  assert.equal(placed.tool_trace[0].input.confirmation_id, "[redacted]");
  assert.equal(JSON.stringify(placed.tool_trace).includes(secretConfirmation), false);
});

test("M4 & Bonus 2: Hinglish confirmations with punctuation, make it three, and named swap in multi-item cart", async (t) => {
  const calls = [];
  let cartLines = [
    { dish_id: "D0101", name: "Masala Dosa", restaurant_id: "R025", price_inr: 120, quantity: 1 },
    { dish_id: "D0601", name: "Kadai Paneer", restaurant_id: "R025", price_inr: 272, quantity: 1 },
  ];
  const commerce = {
    searchRestaurants: async () => ({ restaurants: [] }),
    getMenu: async () => ({
      restaurant: { id: "R025", name: "Kadai Corner", is_open: true },
      dishes: [
        { dish_id: "D0101", name: "Masala Dosa", price_inr: 120, spice_level: 2, eligibility: { eligible: true } },
        { dish_id: "D0601", name: "Kadai Paneer", price_inr: 272, spice_level: 4, eligibility: { eligible: true } },
        { dish_id: "D0604", name: "Kadai Paneer", price_inr: 272, spice_level: 2, eligibility: { eligible: true } },
      ],
    }),
    addToCart: async (_user, args) => {
      calls.push(["add_to_cart", args]);
      return { lines: cartLines.map((l) => ({ ...l, quantity: args.quantity ?? l.quantity })), total_inr: 544, eta_minutes: 25, blockers: [] };
    },
    viewCart: async () => ({ lines: cartLines, cart_version: 4, total_inr: 392, eta_minutes: 25 }),
    previewOrder: async () => ({ lines: cartLines, total_inr: 392, eta_minutes: 25, confirmation_id: "conf-hinglish-123456", stage: 1 }),
    placeOrder: async () => { calls.push(["place_order"]); return { order_id: "ORD-H1", status: "PLACED" }; },
    trackOrder: async () => ({ order_id: "ORD-H1", status: "PLACED" }),
    cancelOrder: async () => ({ status: "CANCELLED" }),
  };
  const { turn } = await startFixture(t, commerce);

  for (const phrase of ["theek hai.", "order karo!", "kar do?", "yep!", "okay.", "sure!"]) {
    calls.length = 0;
    const conv = `confirm-${phrase}`;
    const p = await turn("checkout", conv);
    assert.equal(p.state, "awaiting_approval");
    const r = await turn(phrase, conv);
    assert.equal(r.state, "tracking", `expected confirmation for "${phrase}"`);
    assert.equal(calls.filter(([n]) => n === "place_order").length, 1);
  }

  const swap = await turn("swap the paneer for something less spicy", "multi-swap");
  assert.equal(swap.state, "choosing");
  assert.equal(swap.candidate?.dish_id, "D0604");

  cartLines = [{ dish_id: "D0601", name: "Kadai Paneer", restaurant_id: "R025", price_inr: 272, quantity: 1 }];
  for (const phrase of ["make it three", "make it 3", "teen kar do"]) {
    calls.length = 0;
    const res = await turn(phrase, `qty3-${phrase}`);
    assert.equal(res.state, "editing");
    assert.equal(calls.find(([n, a]) => n === "add_to_cart" && a.operation === "set")?.[1]?.quantity, 3);
  }
});

test("Bonus 4: widened time-of-day suggestion triggers always return suggestions and time_context", async (t) => {
  const commerce = {
    searchRestaurants: async () => ({ restaurants: [] }),
    getMenu: async () => ({ dishes: [] }),
    addToCart: async () => ({}),
    viewCart: async () => ({ lines: [] }),
    previewOrder: async () => ({}),
    placeOrder: async () => ({}),
    trackOrder: async () => ({}),
    cancelOrder: async () => ({}),
  };
  const { turn } = await startFixture(t, commerce);

  for (const phrase of ["what should i eat", "suggest something", "i'm hungry", "what's good", "kya khau", "kuch accha"]) {
    const res = await turn(phrase, `time-${phrase}`);
    assert.equal(res.state, "clarifying", `expected clarifying for "${phrase}"`);
    assert.equal(res.time_context?.timezone, "Asia/Kolkata");
    assert.equal(Array.isArray(res.suggestions), true);
    assert.equal(res.suggestions.length > 0, true);
  }
});

test("G2: my usual recalls past orders, re-verifies menu safety, and asks confirmation without auto-placing", async (t) => {
  const calls = [];
  let orders = [];
  let menuDishes = [{ dish_id: "D0010", name: "Paneer Bowl", price_inr: 220, eligibility: { eligible: true } }];
  const commerce = {
    searchRestaurants: async () => ({ restaurants: [] }),
    getMenu: async (_user, args) => {
      calls.push(["get_menu", args]);
      return { restaurant: { id: "R010", name: "Green Bowl", is_open: true }, dishes: menuDishes };
    },
    addToCart: async (_user, args) => {
      calls.push(["add_to_cart", args]);
      return { lines: [{ dish_id: args.dish_id, name: "Paneer Bowl", quantity: args.quantity }], total_inr: 220, eta_minutes: 20, blockers: [] };
    },
    viewCart: async () => ({ lines: [], total_inr: 0, eta_minutes: 0 }),
    previewOrder: async () => {
      calls.push(["preview_order"]);
      return { lines: [{ dish_id: "D0010", name: "Paneer Bowl", quantity: 1 }], total_inr: 220, eta_minutes: 20, confirmation_id: "usual-conf-1234567890", stage: 1 };
    },
    placeOrder: async () => { calls.push(["place_order"]); return { order_id: "ORD-NEW", status: "PLACED" }; },
    trackOrder: async (_user, args) => {
      calls.push(["track_order", args]);
      return {
        order_id: args.order_id,
        status: "DELIVERED",
        total_inr: 220,
        lines: [{ dish_id: "D0010", dish_name: "Paneer Bowl", restaurant_id: "R010", quantity: 1, unit_price_inr: 220 }],
      };
    },
    cancelOrder: async () => ({}),
  };
  const { turn } = await startFixture(t, commerce, { listOrders: async () => ({ orders }) });

  const empty = await turn("my usual", "usual-empty");
  assert.equal(empty.state, "clarifying");
  assert.match(empty.reply, /no|don’t have any past orders/i);

  orders = [{ order_id: "00000000-0000-4000-8000-000000000099", status: "DELIVERED", total_inr: 220, restaurant_name: "Green Bowl" }];
  calls.length = 0;
  const recalled = await turn("order my usual", "usual-recall");
  assert.equal(recalled.state, "awaiting_approval");
  assert.equal(recalled.preview?.confirmation_id, undefined);
  assert.equal(calls.some(([n]) => n === "track_order"), true);
  assert.equal(calls.some(([n, a]) => n === "get_menu" && a.restaurant_id === "R010"), true);
  assert.equal(calls.some(([n, a]) => n === "add_to_cart" && a.dish_id === "D0010"), true);
  assert.equal(calls.some(([n]) => n === "preview_order"), true);
  assert.equal(calls.some(([n]) => n === "place_order"), false);

  const confirmed = await turn("yes", "usual-recall");
  assert.equal(confirmed.state, "tracking");
  assert.equal(calls.filter(([n]) => n === "place_order").length, 1);

  menuDishes = [{ dish_id: "D0010", name: "Paneer Bowl", price_inr: 220, eligibility: { eligible: false } }];
  calls.length = 0;
  const blocked = await turn("usual from Green Bowl", "usual-ineligible");
  assert.equal(blocked.state, "clarifying");
  assert.match(blocked.reply, /unavailable|ineligible/i);
  assert.equal(calls.some(([n]) => n === "add_to_cart"), false);
  assert.equal(calls.some(([n]) => n === "place_order"), false);
});
