import { Client } from "@modelcontextprotocol/client";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { randomUUID } from "node:crypto";
import { createGroqSearchPlanner } from "./groq.mjs";
import { mealTimeContext } from "./time-context.mjs";

const affirmatives = new Set([
  "yes", "yes please", "yep", "yeah", "ok", "okay", "sure",
  "confirm", "confirm order", "place order", "go ahead",
  "haan", "ha", "theek hai", "order karo", "kar do",
]);
const idPattern = /\bD\d{4}\b/i;
const sensitiveKeys = new Set(["confirmation_id", "token", "password", "authorization", "secret", "api_key", "session_token", "csrf_token"]);
const timeSuggestionPattern = /\b(?:something nice|what should i eat|suggest something|i['’]?m hungry|what['’]?s good|kya khau|kuch accha)\b/i;
const usualOrderPattern = /\b(?:my\s+usual|order\s+my\s+usual|last\s+order|same\s+as\s+last\s+time|reorder)\b|\busual\s+from\s+(.+)/i;

function isAffirmative(text) {
  const normalized = String(text ?? "").toLowerCase().replace(/[.!?,;:\s]+$/g, "").trim();
  return affirmatives.has(normalized);
}

function sanitizeTraceInput(value) {
  if (Array.isArray(value)) return value.map(sanitizeTraceInput);
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const [key, entry] of Object.entries(value)) {
    if (sensitiveKeys.has(key.toLowerCase())) out[key] = "[redacted]";
    else out[key] = sanitizeTraceInput(entry);
  }
  return out;
}

function summarizeToolResult(name, args, data) {
  if (name === "search_restaurants") {
    const count = (data?.restaurants ?? data?.results ?? []).length;
    return count ? `Found ${count} restaurant${count === 1 ? "" : "s"}.` : "No matching restaurants found.";
  }
  if (name === "get_menu") {
    const count = (data?.dishes ?? []).length;
    const label = data?.restaurant?.name ?? args?.restaurant_id ?? "restaurant";
    return `Loaded menu for ${label} (${count} dish${count === 1 ? "" : "es"}).`;
  }
  if (name === "view_cart") {
    const count = (data?.lines ?? []).length;
    return `Cart has ${count} line${count === 1 ? "" : "s"}, total ₹${data?.total_inr ?? 0}.`;
  }
  if (name === "add_to_cart") {
    if (args?.operation === "constraints_only") return "Saved cart constraints.";
    const op = args?.operation ?? "add";
    const dish = args?.dish_id ? ` ${args.dish_id}` : "";
    const qty = Number.isInteger(args?.quantity) ? ` (qty ${args.quantity})` : "";
    return `Cart ${op}${dish}${qty}.`;
  }
  if (name === "preview_order") {
    return data?.total_inr !== undefined
      ? `Preview ready: ₹${data.total_inr}, ETA ${data.eta_minutes ?? "?"} min.`
      : "Preview blocked; review cart.";
  }
  if (name === "place_order") {
    if (data?.code === "SECOND_CONFIRMATION_REQUIRED") return `Second confirmation required for ₹${data.total_inr}.`;
    return `Order ${data?.order_id ?? "placed"} (${data?.status ?? "OK"}).`;
  }
  if (name === "track_order") return `Order ${data?.order_id ?? "latest"}: ${data?.status ?? "unknown"}.`;
  if (name === "cancel_order") return `Order ${data?.order_id ?? args?.order_id ?? "unknown"}: ${data?.status ?? "unknown"}.`;
  return `${name} completed.`;
}

function parseQuickQuantity(turn) {
  if (/\b(?:make it three|make it 3|teen kar do)\b/i.test(turn)) return 3;
  if (/\b(?:make it two|make it 2|do kar do)\b/i.test(turn)) return 2;
  return null;
}

function matchCartLineForSwap(turn, lines) {
  if (!Array.isArray(lines) || !lines.length) return null;
  if (lines.length === 1) return lines[0];
  const explicitId = turn.match(idPattern)?.[0]?.toUpperCase();
  if (explicitId) {
    const byId = lines.filter((line) => line.dish_id === explicitId);
    if (byId.length === 1) return byId[0];
  }
  const ref = /\bswap\s+(?:the\s+|my\s+)?(.+?)\s+(?:for|to|with)\b/i.exec(turn)?.[1]?.trim().toLowerCase();
  if (!ref) return null;
  const exact = lines.filter((line) => line.name?.toLowerCase() === ref);
  if (exact.length === 1) return exact[0];
  const partial = lines.filter((line) => line.name?.toLowerCase().includes(ref));
  return partial.length === 1 ? partial[0] : null;
}

async function getOrderHistory({ mcpUrl, userId, token, listOrders }) {
  try {
    const raw = typeof listOrders === "function"
      ? await listOrders(userId, token)
      : await (async () => {
        const endpoint = new URL("/api/orders", mcpUrl);
        const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return [];
        return response.json();
      })();
    if (Array.isArray(raw)) return raw;
    return Array.isArray(raw?.orders) ? raw.orders : [];
  } catch {
    return [];
  }
}

function createRemoteClient(baseUrl, token) {
  const endpoint = new URL("/mcp", baseUrl);
  const client = new Client({ name: "twiggy-genie-controller", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(endpoint, { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
  return { client, transport };
}

function textOf(result) {
  return (result.content ?? []).filter((part) => part.type === "text").map((part) => part.text).join("\n");
}

function structuredOf(result) {
  if (result.structuredContent) return result.structuredContent;
  const raw = textOf(result);
  try { return JSON.parse(raw); } catch { return { message: raw }; }
}

function summarizeCart(cart) {
  if (!Array.isArray(cart.lines) || cart.lines.length === 0) return "Your cart is empty.";
  const lines = cart.lines.map((line) => `${line.quantity} × ${line.name} (${line.dish_id})`).join(", ");
  return `Your cart has ${lines}. Total ₹${cart.total_inr}; estimated ${cart.eta_minutes} minutes.`;
}

function cartEdit(turn, cart) {
  const remove = /^(?:please\s+)?(?:remove|delete|take out)\s+(.+?)(?:\s+from\s+(?:my\s+|the\s+)?cart)?[.!]?$/i.exec(turn);
  const set = /^(?:please\s+)?(?:make|set|change)\s+(.+?)\s+(?:to\s+)?(\d+)\s*(?:x|pieces?|portions?)?[.!]?$/i.exec(turn);
  if (!remove && !set) return null;
  const reference = (remove?.[1] ?? set[1]).trim().replace(/^(?:the|my)\s+/i, "");
  const quantity = remove ? 0 : Number(set[2]);
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 99) return { error: "Choose a quantity from 0 to 99." };
  const lines = cart.lines ?? [];
  const id = reference.match(/^D\d{4}$/i)?.[0]?.toUpperCase();
  const matches = lines.filter(line => id ? line.dish_id === id : line.name?.toLowerCase() === reference.toLowerCase());
  if (matches.length !== 1) return { error: matches.length ? "Several cart dishes have that name. Please use the dish ID." : "I could not find that dish in your cart. Please use its dish ID." };
  return { dish_id: matches[0].dish_id, quantity };
}

function readConstraints(text) {
  const diet = /\b(jain|eggetarian|vegetarian|vegan|non[- ]?veg(?:etarian)?|veg)\b/i.exec(text)?.[1]?.toLowerCase();
  const requestDiet = !diet ? undefined : diet === "vegetarian" || diet === "vegan" ? "veg" : diet.startsWith("non") ? "nonveg" : diet;
  const exclusions = new Set();
  const patterns = [
    [/(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?(?:peanuts?|groundnuts?|moongphali)/ig, "peanut"],
    [/(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?(?:tree nuts?|almonds?|cashews?)/ig, "tree_nut"],
    [/(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?(?:dairy|milk)/ig, "dairy"],
    [/(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?(?:eggs?)/ig, "egg"],
    [/(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?(?:gluten|wheat)/ig, "gluten"],
    [/(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?(?:soy|soya)/ig, "soy"],
    [/(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?(?:shellfish|prawns?|shrimp)/ig, "shellfish"],
  ];
  for (const [pattern, allergen] of patterns) if (pattern.test(text)) exclusions.add(allergen);
  const hinglishExclusion = /\b([a-z]+)\s+mat\s+dalna\b/ig;
  const hinglishAllergens = { peanut: "peanut", peanuts: "peanut", moongphali: "peanut", dairy: "dairy", milk: "dairy", egg: "egg", eggs: "egg", gluten: "gluten", wheat: "gluten", soy: "soy", soya: "soy", shellfish: "shellfish", prawn: "shellfish", shrimp: "shellfish" };
  let unknownHinglishExclusion = false;
  for (const match of text.matchAll(hinglishExclusion)) {
    const known = hinglishAllergens[match[1].toLowerCase()];
    if (known) exclusions.add(known); else unknownHinglishExclusion = true;
  }
  if (/\b(?:no nuts|nut[- ]free)\b/i.test(text)) { exclusions.add("peanut"); exclusions.add("tree_nut"); }
  for (const [pattern, allergen] of [
    [/\b(?:peanut|groundnut)[- ]free\b/i, "peanut"],
    [/\b(?:dairy|milk)[- ]free\b/i, "dairy"],
    [/\b(?:gluten|wheat)[- ]free\b/i, "gluten"],
    [/\b(?:soy|soya)[- ]free\b/i, "soy"],
    [/\b(?:egg)[- ]free\b/i, "egg"],
    [/\b(?:shellfish|prawn|shrimp)[- ]free\b/i, "shellfish"],
  ]) if (pattern.test(text)) exclusions.add(allergen);
  const allergyPhrase = /\b(?:allergic to|allergy to|allergy:)\s+([^,.!?;]+)/i.exec(text)?.[1];
  const knownAllergy = /^(?:peanuts?|groundnuts?|moongphali|tree nuts?|almonds?|cashews?|dairy|milk|lactose|eggs?|gluten|wheat|soy|soya|shellfish|prawns?|shrimp)$/i;
  const unknownSafety = unknownHinglishExclusion || /\b(?:no|without|avoid|allergic to|allergy to|allergy:?)\s+(?:any\s+)?lactose\b|\blactose[- ]free\b/i.test(text) || Boolean(allergyPhrase && allergyPhrase.split(/\s+(?:and|or)\s+/i).some((part) => !knownAllergy.test(part.trim())));
  const strictCap = /\bunder\s*₹?\s*(\d+)\b/i.exec(text) ?? /\b₹?\s*(\d+)\s+ke\s+andar\b/i.exec(text);
  const inclusiveCap = /\b(?:up to|at most)\s*₹?\s*(\d+)\b/i.exec(text);
  const timeCap = /\b(?:in|within)\s*(\d+)\s*minutes?\b/i.exec(text);
  const quantity = /\b(?:for|order)\s+(\d+|one|two|three|four|five|ten)\b/i.exec(text);
  const cuisine = /\b(chinese|south indian|north indian|italian|thai|mexican|indian)\b/i.exec(text)?.[1];
  const dish = /\b(chicken biryanis?|paneer biryanis?|egg fried rice|prawn curry|biryanis?|dosa|paneer|lemon rice|dessert|lunch|dinner)\b/i.exec(text)?.[1]?.replace(/biryanis$/i, "biryani");
  const city = /\b(Bengaluru|Mumbai|Delhi|Hyderabad|Chennai|Pune)\b/i.exec(text)?.[1];
  const wordNumbers = { one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10 };
  return { requestDiet, exclusions: [...exclusions], unknownSafety, strictCap, inclusiveCap, timeCap, quantity: quantity ? (wordNumbers[quantity[1].toLowerCase()] ?? Number(quantity[1])) : undefined, cuisine, dish, city };
}

function showPreview(preview) {
  const lines = (preview.lines ?? []).map((line) => `${line.quantity} × ${line.name} (${line.dish_id})`).join(", ");
  return `Review this exact order: ${lines || "cart contents"}. Total ₹${preview.total_inr}; ETA ${preview.eta_minutes} minutes. Reply “place order” to approve.`;
}

function publicPreview(preview) {
  const { confirmation_id, ...safe } = preview;
  return safe;
}

/** The optional store persists turn identities and state, never raw capabilities. */
export function createChatController({ mcpUrl = process.env.MCP_URL ?? "http://127.0.0.1:3000/mcp", maxCalls = 4, store, searchPlanner = createGroqSearchPlanner(), listOrders } = {}) {
  const pending = new Map();
  const core = async function handleTurn({ userId, token, text, conversationId = "default", previousState }) {
    if (!userId || !token) throw new TypeError("Authenticated userId and bearer token are required.");
    if (typeof text !== "string" || !text.trim()) return { reply: "Tell me what you would like to eat.", state: "exploring" };
    const key = `${userId}:${conversationId}`;
    const turn = text.trim();
    const { client, transport } = createRemoteClient(mcpUrl, token);
    try {
      await client.connect(transport);
      let calls = 0;
      const toolSequence = [];
      const toolActions = [];
      const toolTrace = [];
      const call = async (name, args = {}) => {
        if (calls >= maxCalls) throw new Error("Turn tool-call limit reached.");
        calls += 1;
        toolSequence.push(name);
        if (name === "add_to_cart") toolActions.push({ name, operation: args.operation ?? "add", dish_id: args.dish_id ?? null, quantity: Number.isInteger(args.quantity) ? args.quantity : null });
        else if (name === "place_order") toolActions.push({ name, stage: "approval" });
        else if (name === "cancel_order") toolActions.push({ name, order_id_present: Boolean(args.order_id) });
        const safeInput = sanitizeTraceInput(args);
        const response = await client.callTool({ name, arguments: args });
        if (response.isError) {
          const failure = response.structuredContent?.error;
          const message = failure?.message || `${name} failed`;
          toolTrace.push({ tool: name, input: safeInput, summary: `Error: ${message}` });
          const cause = new Error(message);
          if (failure?.code) cause.code = failure.code;
          throw cause;
        }
        const structured = structuredOf(response);
        toolTrace.push({ tool: name, input: safeInput, summary: summarizeToolResult(name, args, structured) });
        return structured;
      };
      const result = await (async () => {
      const active = pending.get(key);
      if (!active && ["awaiting_approval", "awaiting_second_approval"].includes(previousState)) {
        await call("add_to_cart", { operation: "constraints_only" });
        if (isAffirmative(turn)) return { reply: "That approval expired after a restart or another session. Please request a fresh preview.", state: "editing" };
      }
      const parsed = readConstraints(turn);
      if (parsed.unknownSafety || /\bvegan\b/i.test(turn)) {
        if (active) {
          pending.delete(key);
          await call("add_to_cart", { operation: "constraints_only" });
        }
        return parsed.unknownSafety
          ? { reply: "I cannot verify that allergy from this catalogue. Please name the allergen, and I will only proceed if the listed safety data supports it. Kitchen cross-contact is unknown.", state: "clarifying" }
          : { reply: "I cannot verify vegan ingredients from this catalogue. I can show vegetarian dishes with listed dairy and egg allergens excluded, but cannot certify them as vegan. Would you like that?", state: "clarifying" };
      }
      const { strictCap, inclusiveCap, timeCap } = parsed;
      const hasRestriction = parsed.exclusions.length || parsed.requestDiet || strictCap || inclusiveCap || timeCap;
      if (hasRestriction) {
        const tightening = { operation: "constraints_only" };
        if (parsed.exclusions.length) tightening.excluded_allergens = parsed.exclusions;
        if (parsed.requestDiet) tightening.request_diet = parsed.requestDiet;
        if (strictCap) tightening.max_total_inr = Number(strictCap[1]) - 1;
        else if (inclusiveCap) tightening.max_total_inr = Number(inclusiveCap[1]);
        if (timeCap) tightening.max_eta_minutes = Number(timeCap[1]);
        const updated = await call("add_to_cart", tightening);
        if (active) pending.delete(key);
        if (parsed.exclusions.length && !parsed.requestDiet && !strictCap && !inclusiveCap && !timeCap && !parsed.dish && !parsed.cuisine) {
          return { reply: `I saved that exclusion for this cart and invalidated the old approval. ${summarizeCart(updated)}${updated.blockers?.length ? ` Checkout is blocked: ${updated.blockers.join(", ")}.` : ""}`, state: "editing", cart: updated };
        }
      }
      if (active && isAffirmative(turn)) {
        pending.delete(key);
        const placed = await call("place_order", { confirmation_id: active.confirmation_id });
        if (placed.code === "SECOND_CONFIRMATION_REQUIRED" && placed.confirmation_id) {
          pending.set(key, { confirmation_id: placed.confirmation_id, stage: 2 });
          return { reply: `This order is ₹${placed.total_inr}, above ₹2,000. Please confirm once more to place it.`, state: "awaiting_second_approval", order: null };
        }
        return { reply: `Order placed. Reference ${placed.order_id}; status ${placed.status}.`, state: "tracking", order: placed };
      }
      if (active && /\b(no|cancel|stop)\b/i.test(turn)) {
        pending.delete(key);
        await call("add_to_cart", { operation: "constraints_only" });
        return { reply: "Okay, I cancelled the pending approval. Your cart is unchanged.", state: "exploring" };
      }
      if (active) {
        pending.delete(key);
        if (!hasRestriction) await call("add_to_cart", { operation: "constraints_only" });
      }

      if (timeSuggestionPattern.test(turn)) {
        const time = mealTimeContext();
        return { reply: `Would you prefer a ${time.suggestion_hint}, something spicy, or a particular cuisine? (${time.reason})`, state: "clarifying", suggestions: ["Quick", "Spicy", "Choose cuisine"], time_context: time };
      }
      const usualMatch = usualOrderPattern.exec(turn);
      if (usualMatch) {
        const requestedPlace = usualMatch[1]?.trim().replace(/[.!?]+$/, "");
        const orders = await getOrderHistory({ mcpUrl, userId, token, listOrders });
        if (!orders.length) {
          return { reply: "You don’t have any past orders yet. Tell me what you’d like to eat and I’ll find verified options.", state: "clarifying" };
        }
        const candidates = requestedPlace
          ? orders.filter((order) => {
            const needle = requestedPlace.toLowerCase();
            return String(order.restaurant_name ?? "").toLowerCase().includes(needle)
              || String(order.restaurant_id ?? "").toLowerCase().includes(needle);
          })
          : orders;
        const chosen = candidates[0];
        if (!chosen) {
          return { reply: `I couldn’t find a past order from ${requestedPlace}. Tell me what you’d like to order and I’ll search verified options.`, state: "clarifying" };
        }
        let lines = Array.isArray(chosen.lines) ? chosen.lines : Array.isArray(chosen.items) ? chosen.items : null;
        if (!lines && chosen.order_id) {
          try {
            const detail = await call("track_order", { order_id: chosen.order_id });
            if (Array.isArray(detail.lines)) lines = detail.lines;
          } catch (cause) {
            if (cause.code !== "NOT_FOUND") throw cause;
          }
        }
        if (!lines?.length) {
          return { reply: `Your last order ${chosen.order_id ?? ""} (${chosen.status ?? "completed"}, ₹${chosen.total_inr ?? "?"}) doesn’t list item details here. Which dish would you like to reorder?`.trim(), state: "clarifying", order: chosen };
        }
        const restaurantId = chosen.restaurant_id ?? lines[0]?.restaurant_id;
        let menuDishes = null;
        if (restaurantId && calls < maxCalls) {
          const menu = await call("get_menu", { restaurant_id: restaurantId });
          menuDishes = menu.dishes ?? [];
        }
        const unavailable = [];
        for (const line of lines) {
          const matchDish = menuDishes?.find((dish) => dish.dish_id === line.dish_id);
          if (menuDishes && (!matchDish || matchDish.eligibility?.eligible === false)) {
            unavailable.push(line.dish_name ?? line.name ?? line.dish_id);
          }
        }
        if (unavailable.length) {
          return { reply: `I checked your past order ${chosen.order_id ?? ""} against the live menu, but ${unavailable.join(", ")} is currently unavailable or ineligible under your constraints. Would you like a verified alternative?`, state: "clarifying", order: chosen };
        }
        let cart = null;
        let addedCount = 0;
        for (const line of lines) {
          if (calls >= maxCalls) break;
          const quantity = Number.isInteger(line.quantity) && line.quantity > 0 ? line.quantity : 1;
          cart = await call("add_to_cart", { dish_id: line.dish_id, quantity });
          addedCount += 1;
        }
        if (addedCount < lines.length) {
          return { reply: `I added ${addedCount} of ${lines.length} items from your past order ${chosen.order_id ?? ""}. Say “cart” to review or “checkout” when ready.`, state: "editing", cart };
        }
        if (calls >= maxCalls) {
          return { reply: `I re-verified and added your usual order ${chosen.order_id ?? ""} to the cart. Say “checkout” to preview and confirm.`, state: "editing", cart };
        }
        const preview = await call("preview_order");
        if (!preview.confirmation_id) {
          return { reply: preview.message ?? "I re-added your usual order, but checkout is blocked. Please review your cart.", state: "editing", cart: preview };
        }
        pending.set(key, { confirmation_id: preview.confirmation_id, stage: preview.stage ?? 1 });
        return { reply: `Recalled your past order ${chosen.order_id ?? ""} and re-verified it against the live menu. ${showPreview(preview)} Reply “yes” or “place order” to confirm.`, state: "awaiting_approval", cart, preview: publicPreview(preview) };
      }
      if (/\b(?:milder|less spicy|kam teekha)\b/i.test(turn)) {
        const cart = await call("view_cart");
        const line = matchCartLineForSwap(turn, cart.lines);
        if (!line) return { reply: "Which item should I check for a milder option?", state: "clarifying", cart };
        if (!line.restaurant_id) return { reply: "I couldn’t verify the restaurant for that item. Please name the dish ID you want to compare.", state: "clarifying", cart };
        const menu = await call("get_menu", { restaurant_id: line.restaurant_id });
        const dishes = menu.dishes ?? [];
        const current = dishes.find((dish) => dish.dish_id === line.dish_id);
        if (!current || !Number.isInteger(current.spice_level)) return { reply: `I couldn’t verify the spice level for ${line.dish_id}.`, state: "clarifying", cart };
        const eligibleMilder = dishes.filter((dish) => dish.dish_id !== line.dish_id && Number.isInteger(dish.spice_level) && dish.spice_level < current.spice_level && dish.eligibility?.eligible !== false);
        const sameName = eligibleMilder.filter((dish) => dish.name?.toLowerCase() === line.name?.toLowerCase());
        const pool = sameName.length ? sameName : eligibleMilder;
        pool.sort((a, b) => Number(b.price_inr === line.price_inr) - Number(a.price_inr === line.price_inr) || b.spice_level - a.spice_level || a.price_inr - b.price_inr || a.dish_id.localeCompare(b.dish_id));
        const candidate = pool[0];
        if (!candidate) return { reply: `I couldn’t verify a milder eligible option at this restaurant. Your cart is unchanged.`, state: "editing", cart };
        const priceNote = candidate.price_inr === line.price_inr ? `same price ₹${candidate.price_inr}` : `₹${candidate.price_inr}`;
        return { reply: `Milder verified option: ${candidate.name} (${candidate.dish_id}), spice ${candidate.spice_level} instead of ${current.spice_level}, ${priceNote}. Your cart is unchanged; say “remove ${line.dish_id}” and “add ${candidate.dish_id}” if you’d like to switch.`, state: "choosing", cart, candidate };
      }
      const quickQuantity = parseQuickQuantity(turn);
      if (quickQuantity !== null) {
        const word = quickQuantity === 3 ? "three" : "two";
        const capWord = quickQuantity === 3 ? "Three" : "Two";
        const cart = await call("view_cart");
        if (cart.lines?.length !== 1) return { reply: `Which item should I make ${word}?`, state: "clarifying", cart };
        const line = cart.lines[0];
        try {
          const changed = await call("add_to_cart", { dish_id: line.dish_id, operation: "set", quantity: quickQuantity, expected_cart_version: cart.cart_version });
          return { reply: `Set ${line.name} to ${word}. ${summarizeCart(changed)}`, state: "editing", cart: changed };
        } catch (cause) {
          if (cause.code === "OVER_REQUEST_CAP" || cause.code === "OVER_BUDGET") {
            const proposedTotal = Number.isFinite(line.price_inr) ? `${capWord} cost ₹${line.price_inr * quickQuantity}. ` : "";
            return { reply: `${proposedTotal}That exceeds your active limit, so I kept your cart unchanged. ${summarizeCart(cart)} Would you like me to look for a set within your limit?`, state: "editing", cart };
          }
          throw cause;
        }
      }
      if (/^(?:please\s+)?two more[.!]?$/i.test(turn)) {
        const cart = await call("view_cart");
        if (cart.lines?.length !== 1) return { reply: "Which item should I add two more of?", state: "clarifying", cart };
        const changed = await call("add_to_cart", { dish_id: cart.lines[0].dish_id, operation: "add", quantity: 2, expected_cart_version: cart.cart_version });
        return { reply: `Added two more ${cart.lines[0].name}. ${summarizeCart(changed)}`, state: "editing", cart: changed };
      }

      if (/^(?:please\s+)?(?:remove|delete|take out|make|set|change)\b/i.test(turn)) {
        const cart = await call("view_cart");
        const edit = cartEdit(turn, cart);
        if (edit) {
          if (edit.error) return { reply: edit.error, state: "clarifying", cart };
          const changed = await call("add_to_cart", { dish_id: edit.dish_id, operation: edit.quantity === 0 ? "remove" : "set", ...(edit.quantity ? { quantity: edit.quantity } : {}), expected_cart_version: cart.cart_version });
          return { reply: `${edit.quantity ? `Set ${edit.dish_id} to ${edit.quantity}.` : `Removed ${edit.dish_id}.`} ${summarizeCart(changed)}`, state: "editing", cart: changed };
        }
      }

      if ((/\b(?:track|where|status|my orders)\b/i.test(turn) && /\border(?:s)?\b/i.test(turn)) || /^where is it[?]?$/i.test(turn)) {
        try {
          const tracked = await call("track_order", {});
          return { reply: `Your latest order ${tracked.order_id} is ${tracked.status}.`, state: "tracking", order: tracked };
        } catch (cause) {
          if (cause.code !== "NOT_FOUND") throw cause;
          return { reply: "You do not have a simulated order to track yet.", state: "exploring" };
        }
      }

      const dishId = turn.match(idPattern)?.[0]?.toUpperCase();
      if (dishId && /\b(add|order|choose|select)\b/i.test(turn)) {
        const quantityText = turn.replace(idPattern, "");
        const quantity = Number(/\b(\d+)\s*(?:x|of|please)?\b/i.exec(quantityText)?.[1] ?? 1);
        const result = await call("add_to_cart", { dish_id: dishId, quantity: Math.min(quantity, 100) });
        return { reply: result.message ?? `Added ${dishId} to your cart.`, state: "editing", cart: result };
      }
      if (/\b(cart|basket|what have i|review order)\b/i.test(turn)) {
        const cart = await call("view_cart");
        return { reply: summarizeCart(cart), state: "editing", cart };
      }
      if (/\b(place|checkout|order now|ready to order)\b/i.test(turn)) {
        const preview = await call("preview_order");
        if (!preview.confirmation_id) return { reply: preview.message ?? "I can’t preview this cart yet. Please review the blockers.", state: "editing", cart: preview };
        pending.set(key, { confirmation_id: preview.confirmation_id, stage: preview.stage ?? 1 });
        return { reply: `Please review: ${summarizeCart(preview)} Reply “place order” to approve this exact preview.`, state: "awaiting_approval", preview: publicPreview(preview) };
      }
      const match = strictCap;
      const eta = timeCap;
      const spice = /spicy|teekha/i.test(turn) ? 5 : undefined;
      const city = turn.match(/\b(Bengaluru|Mumbai|Delhi|Hyderabad|Chennai|Pune)\b/i)?.[1];
      const namedRestaurant = /\bfrom\s+([^,]+?)(?:\s*,|\s+whatever|$)/i.exec(turn)?.[1]?.trim();
      const foodQuery = parsed.dish && !["lunch", "dinner"].includes(parsed.dish.toLowerCase()) ? parsed.dish : undefined;
      let modelIntent;
      if (searchPlanner && !dishId && !namedRestaurant && !foodQuery) {
        try { modelIntent = await searchPlanner(turn); } catch { /* Search remains available during provider outages. */ }
      }
      const modelQuery = typeof modelIntent === "string" ? modelIntent : modelIntent?.query;
      const searchArgs = { ...(dishId ? { query: dishId } : namedRestaurant ? { query: namedRestaurant } : foodQuery ? { query: foodQuery } : modelQuery ? { query: modelQuery } : {}), ...(match ? { max_price: Number(match[1]) - 1 } : inclusiveCap ? { max_price: Number(inclusiveCap[1]) } : {}), ...(eta ? { max_eta_minutes: Number(eta[1]) } : {}), ...(spice !== undefined ? { min_spice_level: 3 } : {}), ...(city ? { city } : {}), ...(parsed.requestDiet ? { veg: parsed.requestDiet } : {}), ...(parsed.cuisine ? { cuisine: parsed.cuisine } : {}), ...(parsed.quantity ? { quantity: parsed.quantity } : {}), ...(parsed.exclusions.length ? { allergens: parsed.exclusions } : {}), limit: 5 };
      const results = await call("search_restaurants", searchArgs);
      const candidates = results.restaurants ?? results.results ?? [];
      if (!candidates.length) {
        if (searchArgs.query && searchArgs.query.toLowerCase() !== "dessert") {
          const { query, ...sameConstraints } = searchArgs;
          const alternatives = await call("search_restaurants", sameConstraints);
          const option = (alternatives.restaurants ?? alternatives.results ?? []).find((restaurant) => restaurant.dishes?.length)?.dishes[0];
          if (option?.dish_id) return { reply: `I couldn’t verify ${query} within your constraints. ${option.name} (${option.dish_id}) is a different verified option that keeps those limits. Would you like to choose it?`, state: "choosing", results: alternatives };
        }
        return { reply: results.message ?? `I couldn’t verify a matching ${namedRestaurant ? "restaurant" : "meal"} under those constraints. Would you like to change one requirement?`, state: "clarifying", results };
      }
      const readOnlyBrowse = /\b(show|list|browse|what options|give me options|compare)\b/i.test(turn);
      const constraintCount = [parsed.requestDiet, parsed.exclusions.length > 0, Boolean(strictCap || inclusiveCap), Boolean(timeCap), spice !== undefined, Boolean(parsed.cuisine), foodQuery === "dessert"].filter(Boolean).length;
      const delegatedChoice = !dishId && !namedRestaurant && !readOnlyBrowse && (
        (/\border\s+something\b/i.test(turn) && !foodQuery && constraintCount >= 2)
        || (/\bget me\b/i.test(turn) && constraintCount >= 1)
        || (!foodQuery && constraintCount >= 2)
        || (foodQuery === "dessert" && constraintCount >= 2)
        || (/\border\b/i.test(turn) && Boolean(foodQuery) && candidates.length === 1 && candidates[0].dishes?.length === 1)
      );
      if (delegatedChoice && candidates[0].dishes?.[0]) {
        const chosen = candidates[0].dishes[0];
        const quantity = parsed.quantity ?? 1;
        const cart = await call("add_to_cart", { dish_id: chosen.dish_id, quantity });
        const preview = await call("preview_order");
        pending.set(key, { confirmation_id: preview.confirmation_id, stage: 1 });
        return { reply: showPreview(preview), state: "awaiting_approval", cart, preview: publicPreview(preview), results };
      }
      return { reply: `I found ${candidates.length} matching options. Here are the verified results; choose a dish ID to add it, or tell me what you want changed.`, state: "choosing", results };
      })();
      return { ...result, tool_calls: calls, tool_sequence: toolSequence, tool_actions: toolActions, tool_trace: toolTrace };
    } finally {
      await client.close().catch(() => {});
    }
  };
  if (!store) return core;
  return async function durableTurn(input) {
    const { userId, text, conversationId = "default" } = input;
    const turnId = input.turnId ?? randomUUID();
    if (!userId || typeof text !== "string" || !text.trim()) return core(input);
    try {
      return await store.executeTurn({ userId, conversationId, turnId, text: text.trim() }, ({ previousState }) => core({ ...input, conversationId, previousState }));
    } catch (cause) {
      pending.delete(`${userId}:${conversationId}`);
      throw cause;
    }
  };
}
