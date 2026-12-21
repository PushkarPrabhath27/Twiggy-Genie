import { Client } from "@modelcontextprotocol/client";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const affirmatives = new Set(["yes", "yes please", "place order", "confirm", "confirm order", "go ahead"]);
const idPattern = /\bD\d{4}\b/i;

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

/**
 * Stateless HTTP adapter. Persist conversationState by (userId, conversationId)
 * in the caller; never persist raw capabilities client-side. The adapter itself
 * retains only a short-lived pending confirmation map in server memory.
 */
export function createChatController({ mcpUrl = process.env.MCP_URL ?? "http://127.0.0.1:3000/mcp", maxCalls = 4 } = {}) {
  const pending = new Map();
  return async function handleTurn({ userId, token, text, conversationId = "default" }) {
    if (!userId || !token) throw new TypeError("Authenticated userId and bearer token are required.");
    if (typeof text !== "string" || !text.trim()) return { reply: "Tell me what you would like to eat.", state: "exploring" };
    const key = `${userId}:${conversationId}`;
    const turn = text.trim();
    const { client, transport } = createRemoteClient(mcpUrl, token);
    try {
      await client.connect(transport);
      let calls = 0;
      const call = async (name, args = {}) => {
        if (++calls > maxCalls) throw new Error("Turn tool-call limit reached.");
        const response = await client.callTool({ name, arguments: args });
        if (response.isError) throw new Error(textOf(response) || `${name} failed`);
        return structuredOf(response);
      };
      const active = pending.get(key);
      if (active && affirmatives.has(turn.toLowerCase())) {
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
        return { reply: "Okay, I cancelled the pending approval. Your cart is unchanged.", state: "exploring" };
      }

      if (/\b(cart|basket|what have i|review order)\b/i.test(turn)) {
        const cart = await call("view_cart");
        return { reply: summarizeCart(cart), state: "editing", cart };
      }
      const dishId = turn.match(idPattern)?.[0]?.toUpperCase();
      if (dishId && /\b(add|order|choose|select)\b/i.test(turn)) {
        const quantity = Number(turn.match(/\b(\d+)\s*(?:x|of|please)?\b/i)?.[1] ?? 1);
        const result = await call("add_to_cart", { dish_id: dishId, quantity: Math.min(quantity, 100) });
        return { reply: result.message ?? `Added ${dishId} to your cart.`, state: "editing", cart: result };
      }
      if (/\b(place|checkout|order now|ready to order)\b/i.test(turn)) {
        const preview = await call("preview_order");
        if (!preview.confirmation_id) return { reply: preview.message ?? "I can’t preview this cart yet. Please review the blockers.", state: "editing", cart: preview };
        pending.set(key, { confirmation_id: preview.confirmation_id, stage: preview.stage ?? 1 });
        return { reply: `Please review: ${summarizeCart(preview)} Reply “place order” to approve this exact preview.`, state: "awaiting_approval", preview };
      }
      const match = turn.match(/under\s*₹?\s*(\d+)/i);
      const eta = turn.match(/(?:in|within)\s*(\d+)\s*minutes?/i);
      const spice = /spicy|teekha/i.test(turn) ? 5 : undefined;
      const city = turn.match(/\b(Bengaluru|Mumbai|Delhi|Hyderabad|Chennai|Pune)\b/i)?.[1];
      const allergens = /peanut|groundnut|moongphali/i.test(turn) ? ["peanut"] : undefined;
      const foodQuery = turn.match(/\b(chicken biryani|paneer biryani|biryani|dosa|paneer|lemon rice)\b/i)?.[1];
      const results = await call("search_restaurants", { ...(foodQuery ? { query: foodQuery } : {}), ...(match ? { max_price: Number(match[1]) } : {}), ...(eta ? { max_eta_minutes: Number(eta[1]) } : {}), ...(spice !== undefined ? { min_spice_level: 3 } : {}), ...(city ? { city } : {}), ...(allergens ? { allergens } : {}), limit: 5 });
      const candidates = results.restaurants ?? results.results ?? [];
      if (!candidates.length) return { reply: results.message ?? "I couldn’t find a verified match for those constraints. Would you like to adjust one?", state: "clarifying", results };
      return { reply: `I found ${candidates.length} matching options. Here are the verified results; choose a dish ID to add it, or tell me what you want changed.`, state: "choosing", results };
    } finally {
      await client.close().catch(() => {});
    }
  };
}
