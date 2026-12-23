import test from "node:test";
import assert from "node:assert/strict";
import { createMcpFastifyApp } from "@modelcontextprotocol/fastify";
import { mountMcp } from "../src/mcp/mount.mjs";
import { createChatController } from "../src/chat/controller.mjs";

test("chat safety edits use authenticated MCP and never turn mixed consent into placement", async (t) => {
  const calls = [];
  let cartLines = [{ name: "Meal", dish_id: "D0001", quantity: 1 }];
  const commerce = {
    searchRestaurants: async (_user, args) => { calls.push(["search_restaurants", args]); return { restaurants: args.query === "dosa" ? [{ id: "R001", dishes: [{ dish_id: "D0001", name: "Dosa" }] }] : args.query === "D2114" ? [{ id: "R085", dishes: [{ dish_id: "D2114", name: "Verified meal" }] }] : args.query === "many" ? [{ id: "R001", dishes: [{ dish_id: "D0001", name: "Dosa" }] }, { id: "R002", dishes: [{ dish_id: "D0002", name: "Other" }] }] : args.query === undefined && args.allergens?.includes("egg") ? [{ id: "R003", dishes: [{ dish_id: "D0003", name: "Safe rice" }] }] : [] }; },
    getMenu: async () => ({ dishes: [] }),
    addToCart: async (_user, args) => { calls.push(["add_to_cart", args]); if (args.dish_id === "D9999") throw Object.assign(new Error("Dish not found."), { code: "NOT_FOUND" }); return { lines: [], total_inr: 0, blockers: [] }; },
    viewCart: async () => ({ lines: cartLines, cart_version: 7, total_inr: 272, eta_minutes: 18 }),
    previewOrder: async () => { calls.push(["preview_order", {}]); return { lines: [{ name: "Meal", dish_id: "D0001", quantity: 1 }], total_inr: 272, eta_minutes: 18, confirmation_id: "a12345678901234567890", stage: 1 }; },
    placeOrder: async (_user, args) => { calls.push(["place_order", args]); return { order_id: "order", status: "PLACED" }; },
    trackOrder: async () => { calls.push(["track_order", {}]); return { order_id: "latest-order", status: "PLACED" }; },
    cancelOrder: async () => ({ status: "CANCELLED" }),
  };
  const app = createMcpFastifyApp({ host: "127.0.0.1" });
  mountMcp(app, { authenticateBearer: async (token) => token === "test-token" ? "user-one" : null, commerceForUser: async () => commerce });
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const controller = createChatController({ mcpUrl: url });
  const turn = (text, conversationId) => controller({ userId: "user-one", token: "test-token", text, conversationId });

  await turn("place order", "allergy");
  await turn("no peanuts", "allergy");
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation === "constraints_only" && args.excluded_allergens?.[0] === "peanut"), true);
  assert.equal(calls.some(([name]) => name === "place_order"), false);

  calls.length = 0;
  const lactose = await turn("I need lactose-free food", "lactose");
  assert.equal(lactose.state, "clarifying");
  assert.equal(calls.length, 0);

  calls.length = 0;
  const modelController = createChatController({ mcpUrl: url, searchPlanner: async () => "many" });
  const ambiguous = await modelController({ userId: "user-one", token: "test-token", text: "order me something tasty", conversationId: "ambiguous" });
  assert.equal(ambiguous.state, "choosing");
  assert.equal(calls.filter(([name]) => name === "search_restaurants").length, 1);
  assert.equal(calls.some(([name]) => name === "add_to_cart" || name === "preview_order" || name === "place_order"), false);

  calls.length = 0;
  const delegated = await modelController({ userId: "user-one", token: "test-token", text: "order something spicy under 300, no peanuts", conversationId: "delegated" });
  assert.equal(delegated.state, "awaiting_approval");
  assert.deepEqual(delegated.tool_sequence, ["add_to_cart", "search_restaurants", "add_to_cart", "preview_order"]);
  assert.deepEqual(delegated.tool_actions, [
    { name: "add_to_cart", operation: "constraints_only", dish_id: null, quantity: null },
    { name: "add_to_cart", operation: "add", dish_id: "D0001", quantity: 1 },
  ]);
  assert.equal(JSON.stringify(delegated.tool_actions).includes("confirmation_id"), false);
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.dish_id === "D0001"), true);
  assert.equal(calls.some(([name]) => name === "place_order"), false);

  const saved = new Map();
  const store = {
    executeTurn: async ({ turnId, text }, runner) => {
      if (saved.has(turnId)) {
        const prior = saved.get(turnId);
        if (prior.text !== text) throw Object.assign(new Error("Turn ID reused."), { code: "TURN_ID_REUSED" });
        return prior.result;
      }
      const result = await runner({ previousState: "exploring" });
      saved.set(turnId, { text, result });
      return result;
    },
  };
  const durable = createChatController({ mcpUrl: url, store });
  const beforeReplay = calls.length;
  const firstTracked = await durable({ userId: "user-one", token: "test-token", text: "where is my order", turnId: "turn-replay-001" });
  const afterFirst = calls.length;
  const replayTracked = await durable({ userId: "user-one", token: "test-token", text: "where is my order", turnId: "turn-replay-001" });
  assert.equal(afterFirst, beforeReplay + 1);
  assert.equal(calls.length, afterFirst);
  assert.deepEqual(replayTracked, firstTracked);
  await assert.rejects(durable({ userId: "user-one", token: "test-token", text: "add D2114", turnId: "turn-replay-001" }), (cause) => cause.code === "TURN_ID_REUSED");
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.dish_id === "D2114"), false);

  await assert.rejects(turn("add D9999", "missing-id"), (cause) => cause.code === "NOT_FOUND");

  calls.length = 0;
  const tracked = await turn("where is my order", "tracking");
  assert.equal(tracked.state, "tracking");
  assert.equal(tracked.order?.status, "PLACED");
  assert.equal(tracked.tool_calls, 1);
  assert.deepEqual(tracked.tool_sequence, ["track_order"]);
  assert.equal(calls.some(([name]) => name === "track_order"), true);

  calls.length = 0;
  const shortTracking = await turn("where is it?", "tracking-short");
  assert.equal(shortTracking.state, "tracking");
  assert.deepEqual(shortTracking.tool_sequence, ["track_order"]);

  calls.length = 0;
  await turn("place order", "mixed");
  const response = await turn("yes, but make it two", "mixed");
  assert.notEqual(response.state, "tracking");
  assert.equal(calls.some(([name]) => name === "place_order"), false);
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation === "constraints_only"), true);
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation === "set" && args.quantity === 2), true);

  calls.length = 0;
  await turn("something spicy under ₹300", "strict-cap");
  const constraint = calls.find(([name]) => name === "add_to_cart");
  const search = calls.find(([name]) => name === "search_restaurants");
  assert.equal(constraint?.[1]?.max_total_inr, 299);
  assert.equal(search?.[1]?.max_price, 299);

  calls.length = 0;
  await turn("ek spicy veg dish 300 ke andar, peanut mat dalna", "hinglish-search");
  const hinglishConstraint = calls.find(([name]) => name === "add_to_cart")?.[1];
  const hinglishSearch = calls.find(([name]) => name === "search_restaurants")?.[1];
  assert.equal(hinglishConstraint?.request_diet, "veg");
  assert.deepEqual(hinglishConstraint?.excluded_allergens, ["peanut"]);
  assert.equal(hinglishConstraint?.max_total_inr, 299);
  assert.equal(hinglishSearch?.veg, "veg");
  assert.deepEqual(hinglishSearch?.allergens, ["peanut"]);
  assert.equal(hinglishSearch?.max_price, 299);
  assert.equal(hinglishSearch?.min_spice_level, 3);
  assert.equal(calls.some(([name]) => name === "place_order"), false);

  calls.length = 0;
  const unknownHinglish = await turn("sesame mat dalna", "hinglish-unknown");
  assert.equal(unknownHinglish.state, "clarifying");
  assert.equal(calls.length, 0);

  calls.length = 0;
  const twoHinglish = await turn("do kar do", "hinglish-quantity");
  assert.equal(twoHinglish.state, "editing");
  assert.equal(calls.find(([name, args]) => name === "add_to_cart" && args.operation === "set")?.[1]?.quantity, 2);

  calls.length = 0;
  const increment = await turn("two more", "increment-quantity");
  assert.equal(increment.state, "editing");
  assert.equal(calls.find(([name, args]) => name === "add_to_cart" && args.operation === "add")?.[1]?.quantity, 2);
  assert.equal(calls.find(([name, args]) => name === "add_to_cart" && args.operation === "add")?.[1]?.expected_cart_version, 7);

  calls.length = 0;
  const editedById = await turn("set D0001 to 3", "edit-id");
  assert.equal(editedById.state, "editing");
  assert.equal(calls.find(([name, args]) => name === "add_to_cart" && args.operation === "set")?.[1]?.dish_id, "D0001");
  assert.equal(calls.find(([name, args]) => name === "add_to_cart" && args.operation === "set")?.[1]?.quantity, 3);
  assert.equal(calls.find(([name, args]) => name === "add_to_cart" && args.operation === "set")?.[1]?.expected_cart_version, 7);
  assert.equal(calls.some(([name]) => name === "place_order"), false);

  calls.length = 0;
  const removedByName = await turn("remove Meal from my cart", "edit-name");
  assert.equal(removedByName.state, "editing");
  assert.equal(calls.find(([name, args]) => name === "add_to_cart" && args.operation === "remove")?.[1]?.dish_id, "D0001");

  calls.length = 0;
  cartLines = [{ name: "Kadai Paneer", dish_id: "D0601", quantity: 1 }, { name: "Kadai Paneer", dish_id: "D0604", quantity: 1 }];
  const ambiguousEdit = await turn("remove Kadai Paneer", "edit-duplicate-name");
  assert.equal(ambiguousEdit.state, "clarifying");
  assert.match(ambiguousEdit.reply, /dish ID/);
  assert.equal(calls.some(([name]) => name === "add_to_cart" || name === "place_order"), false);
  cartLines = [{ name: "Meal", dish_id: "D0001", quantity: 1 }];

  calls.length = 0;
  const missingEdit = await turn("remove D9999", "edit-missing");
  assert.equal(missingEdit.state, "clarifying");
  assert.equal(calls.some(([name]) => name === "add_to_cart" || name === "place_order"), false);

  calls.length = 0;
  const absent = await turn("order 10 paneer biryanis for the office", "absent-item");
  assert.equal(absent.state, "clarifying");
  assert.equal(calls.find(([name]) => name === "search_restaurants")?.[1]?.query, "paneer biryani");
  assert.equal(calls.some(([name]) => name === "add_to_cart"), false);

  calls.length = 0;
  const alternative = await turn("egg fried rice please, no egg, under 300", "safe-alternative");
  assert.equal(alternative.state, "choosing");
  assert.match(alternative.reply, /D0003/);
  const searches = calls.filter(([name]) => name === "search_restaurants").map(([, args]) => args);
  assert.equal(searches.length, 2);
  assert.equal(searches[0].query, "egg fried rice");
  assert.equal(searches[1].query, undefined);
  assert.deepEqual(searches[1].allergens, searches[0].allergens);
  assert.equal(searches[1].max_price, searches[0].max_price);
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.dish_id), false);
  assert.equal(calls.some(([name]) => name === "place_order"), false);

  calls.length = 0;
  await turn("chicken biryani for two", "quantity-word");
  assert.equal(calls.find(([name]) => name === "search_restaurants")?.[1]?.quantity, 2);

  calls.length = 0;
  const vegan = await turn("I need vegan food", "vegan");
  assert.equal(vegan.state, "clarifying");
  assert.equal(calls.length, 0);

  calls.length = 0;
  const proposed = await turn("order dosa", "delegated");
  assert.equal(proposed.state, "awaiting_approval");
  assert.equal(proposed.preview?.confirmation_id, undefined);
  assert.equal(JSON.stringify(proposed).includes("a12345678901234567890"), false);
  assert.equal(calls.some(([name]) => name === "place_order"), false);
  const approved = await turn("place order", "delegated");
  assert.equal(approved.state, "tracking");
  assert.equal(calls.filter(([name]) => name === "place_order").length, 1);

  calls.length = 0;
  await turn("add D2114", "direct-id");
  assert.equal(calls.find(([name]) => name === "add_to_cart")?.[1]?.quantity, 1);

  calls.length = 0;
  await turn("Add D2114 to my cart", "direct-id-cart");
  assert.equal(calls.find(([name]) => name === "add_to_cart")?.[1]?.dish_id, "D2114");
  assert.equal(calls.some(([name]) => name === "view_cart"), false);

  calls.length = 0;
  const exactResult = await turn("D2114", "exact-id-search");
  assert.equal(exactResult.state, "choosing");
  assert.equal(calls.find(([name]) => name === "search_restaurants")?.[1]?.query, "D2114");
  assert.equal(calls.some(([name]) => name === "add_to_cart"), false);

  calls.length = 0;
  await turn("jain food, gluten free", "free-form");
  const safetyEdit = calls.find(([name, args]) => name === "add_to_cart" && args.operation === "constraints_only");
  assert.equal(safetyEdit?.[1]?.request_diet, "jain");
  assert.deepEqual(safetyEdit?.[1]?.excluded_allergens, ["gluten"]);
  assert.equal(calls.find(([name]) => name === "search_restaurants")?.[1]?.allergens?.[0], "gluten");

  calls.length = 0;
  const unknownAllergy = await turn("I am allergic to sesame", "unknown-allergy");
  assert.equal(unknownAllergy.state, "clarifying");
  assert.equal(calls.length, 0);

  calls.length = 0;
  await turn("place order", "unknown-after-preview");
  await turn("I am allergic to sesame", "unknown-after-preview");
  await turn("yes", "unknown-after-preview");
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation === "constraints_only"), true);
  assert.equal(calls.some(([name]) => name === "place_order"), false);
});

test("milder swap proposes an eligible lower-spice variant without mutating the cart", async (t) => {
  const calls = [];
  const commerce = {
    searchRestaurants: async () => ({ restaurants: [] }),
    getMenu: async (_user, args) => {
      calls.push(["get_menu", args]);
      return {
        restaurant: { id: "R025", name: "Kadai Corner", is_open: true },
        dishes: [
          { dish_id: "D0601", name: "Kadai Paneer", price_inr: 272, spice_level: 4, prep_minutes: 20, eligibility: { eligible: true } },
          { dish_id: "D0604", name: "Kadai Paneer", price_inr: 272, spice_level: 3, prep_minutes: 18, eligibility: { eligible: true } },
          { dish_id: "D0605", name: "Kadai Paneer", price_inr: 260, spice_level: 1, prep_minutes: 15, eligibility: { eligible: false } },
        ],
      };
    },
    addToCart: async (_user, args) => { calls.push(["add_to_cart", args]); return { lines: [], total_inr: 0, blockers: [] }; },
    viewCart: async () => { calls.push(["view_cart", {}]); return { lines: [{ dish_id: "D0601", name: "Kadai Paneer", restaurant_id: "R025", price_inr: 272, quantity: 1 }], cart_version: 2, total_inr: 272, eta_minutes: 26 }; },
    previewOrder: async () => ({ lines: [{ dish_id: "D0601", name: "Kadai Paneer", restaurant_id: "R025", price_inr: 272, quantity: 1 }], total_inr: 272, eta_minutes: 26, confirmation_id: "b12345678901234567890", stage: 1 }),
    placeOrder: async (_user, args) => { calls.push(["place_order", args]); return { order_id: "order", status: "PLACED" }; },
    trackOrder: async () => ({ order_id: "latest-order", status: "PLACED" }),
    cancelOrder: async () => ({ status: "CANCELLED" }),
  };
  const app = createMcpFastifyApp({ host: "127.0.0.1" });
  mountMcp(app, { authenticateBearer: async (token) => token === "test-token" ? "user-one" : null, commerceForUser: async () => commerce });
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const controller = createChatController({ mcpUrl: url });
  const turn = (text) => controller({ userId: "user-one", token: "test-token", text, conversationId: "milder-swap" });

  await turn("place order");
  calls.length = 0;
  const milder = await turn("swap for something one spice level milder");
  assert.equal(milder.state, "choosing");
  assert.equal(milder.candidate?.dish_id, "D0604");
  assert.match(milder.reply, /D0604/);
  assert.match(milder.reply, /same price ₹272/);
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation === "constraints_only"), true);
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation !== "constraints_only"), false);
  assert.equal(calls.some(([name]) => name === "place_order"), false);
});

test("make it two over cap preserves the cart and reports the exact doubled total", async (t) => {
  const commerce = {
    searchRestaurants: async () => ({ restaurants: [] }),
    getMenu: async () => ({ dishes: [] }),
    addToCart: async () => { throw Object.assign(new Error("Over cap"), { code: "OVER_REQUEST_CAP" }); },
    viewCart: async () => ({ lines: [{ dish_id: "D2114", name: "Kadai Paneer", restaurant_id: "R085", price_inr: 272, quantity: 1 }], cart_version: 3, total_inr: 272, eta_minutes: 18 }),
    previewOrder: async () => ({}),
    placeOrder: async () => { throw new Error("Must never place"); },
    trackOrder: async () => ({}),
    cancelOrder: async () => ({}),
  };
  const app = createMcpFastifyApp({ host: "127.0.0.1" });
  mountMcp(app, { authenticateBearer: async (token) => token === "test-token" ? "user-one" : null, commerceForUser: async () => commerce });
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const controller = createChatController({ mcpUrl: url });
  const reply = await controller({ userId: "user-one", token: "test-token", text: "make it two", conversationId: "over-cap" });
  assert.equal(reply.state, "editing");
  assert.match(reply.reply, /Two cost ₹544/);
  assert.match(reply.reply, /kept your cart unchanged/i);
  assert.equal(reply.cart?.total_inr, 272);
});

test("constrained meal requests preview safely while show-options stays read-only", async (t) => {
  const calls = [];
  const commerce = {
    searchRestaurants: async (_user, args) => {
      calls.push(["search_restaurants", args]);
      if (args.query === "dessert") return { restaurants: [] };
      return { restaurants: [{ id: "R001", name: "Jain Kitchen", dishes: [{ dish_id: "D0010", name: "Jain Dal", price_inr: 180 }] }] };
    },
    getMenu: async () => ({ dishes: [] }),
    addToCart: async (_user, args) => { calls.push(["add_to_cart", args]); return { lines: [{ dish_id: "D0010", name: "Jain Dal", quantity: 1 }], total_inr: 180, eta_minutes: 20, blockers: [] }; },
    viewCart: async () => ({ lines: [], total_inr: 0, eta_minutes: 0 }),
    previewOrder: async () => { calls.push(["preview_order", {}]); return { lines: [{ dish_id: "D0010", name: "Jain Dal", quantity: 1 }], total_inr: 180, eta_minutes: 20, confirmation_id: "c12345678901234567890", stage: 1 }; },
    placeOrder: async () => { throw new Error("Must never auto-place"); },
    trackOrder: async () => ({}),
    cancelOrder: async () => ({}),
  };
  const app = createMcpFastifyApp({ host: "127.0.0.1" });
  mountMcp(app, { authenticateBearer: async (token) => token === "test-token" ? "user-one" : null, commerceForUser: async () => commerce });
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const controller = createChatController({ mcpUrl: url });

  calls.length = 0;
  const meal = await controller({ userId: "user-one", token: "test-token", text: "get me a light jain lunch", conversationId: "jain-lunch" });
  assert.equal(meal.state, "awaiting_approval");
  assert.equal(calls.some(([name]) => name === "preview_order"), true);
  assert.equal(calls.some(([name]) => name === "place_order"), false);

  calls.length = 0;
  const browse = await controller({ userId: "user-one", token: "test-token", text: "show options for a vegetarian dinner without dairy under 350", conversationId: "browse-only" });
  assert.equal(browse.state, "choosing");
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation !== "constraints_only"), false);
  assert.equal(calls.some(([name]) => name === "preview_order"), false);

  calls.length = 0;
  const noDessert = await controller({ userId: "user-one", token: "test-token", text: "a dessert under 150", conversationId: "no-dessert" });
  assert.equal(noDessert.state, "clarifying");
  assert.equal(calls.filter(([name]) => name === "search_restaurants").length, 1);
  assert.equal(calls.some(([name, args]) => name === "add_to_cart" && args.operation !== "constraints_only"), false);

  const openEnded = await controller({ userId: "user-one", token: "test-token", text: "something nice", conversationId: "time-aware" });
  assert.equal(openEnded.state, "clarifying");
  assert.equal(openEnded.time_context?.timezone, "Asia/Kolkata");
  assert.match(openEnded.reply, /Asia\/Kolkata/);
});

