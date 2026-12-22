import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/server";

const empty = z.object({});
const searchInput = z.object({ query: z.string().optional(), cuisine: z.string().optional(), city: z.string().optional(), veg: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(), min_rating: z.number().min(0).max(5).optional(), max_price: z.number().int().nonnegative().optional(), max_eta_minutes: z.number().int().positive().optional(), min_spice_level: z.number().int().min(0).max(5).optional(), max_spice_level: z.number().int().min(0).max(5).optional(), quantity: z.number().int().positive().max(100).optional(), allergens: z.array(z.string()).optional(), limit: z.number().int().positive().max(30).optional(), offset: z.number().int().nonnegative().optional() });
const idInput = z.object({ restaurant_id: z.string().regex(/^R\d{3}$/) });
const addInput = z.object({ dish_id: z.string().regex(/^D\d{4}$/).optional(), quantity: z.number().int().nonnegative().max(99).optional(), operation: z.enum(["add", "set", "remove", "constraints_only"]).optional(), expected_cart_version: z.number().int().nonnegative().optional(), max_total_inr: z.number().int().nonnegative().optional(), max_eta_minutes: z.number().int().positive().optional(), request_diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(), excluded_allergens: z.array(z.string()).optional() });
const trackInput = z.object({ order_id: z.string().uuid().optional() });
const placeInput = z.object({ confirmation_id: z.string().min(16).max(256), idempotency_key: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/).optional() });

function result(value) {
  const structuredContent = value && typeof value === "object" ? value : { value };
  return { structuredContent, content: [{ type: "text", text: JSON.stringify(structuredContent) }] };
}
// The commerce operations have deliberately different response objects. Expose
// an object output contract while retaining domain-specific fields at top level.
const outputSchema = z.object({}).catchall(z.unknown());
function errorResult(error) {
  const allowedCodes = new Set(["NOT_FOUND", "INVALID_QUANTITY", "INVALID_DISH", "INVALID_CONSTRAINT", "CONSTRAINT_RELAXATION", "UNSUPPORTED_EDIT", "INVALID_CONFIRMATION", "CONFIRMATION_USED", "PREVIEW_EXPIRED", "CART_CHANGED", "EMPTY_CART", "DIET_CONFLICT", "ALLERGEN_CONFLICT", "SAFETY_DATA_UNKNOWN", "CLOSED", "CITY_MISMATCH", "MULTI_RESTAURANT", "OVER_REQUEST_CAP", "OVER_BUDGET", "ETA_LIMIT", "CANCELLATION_CLOSED", "SECOND_CONFIRMATION_REQUIRED"]);
  const code = allowedCodes.has(error?.code) ? error.code : "DOMAIN_ERROR";
  const message = code === "DOMAIN_ERROR" ? "The request could not be completed." : error.message;
  const content = { error: { code, message, retryable: error?.retryable === true, next_action: typeof error?.nextAction === "string" ? error.nextAction : "Review the request and try again." } };
  return { isError: true, structuredContent: content, content: [{ type: "text", text: JSON.stringify(content) }] };
}

export function createToolServer({ commerce, userId }) {
  const server = new McpServer({ name: "twiggy-genie", version: "0.1.0" });
  const add = (name, description, schema, handler) => server.registerTool(name, { description, inputSchema: schema, outputSchema }, async (args) => {
    try { return result(await handler(args)); } catch (error) { return errorResult(error); }
  });
  add("search_restaurants", "Search restaurants and verifiable matching dish summaries.", searchInput, (args) => commerce.searchRestaurants(userId, args));
  add("get_menu", "Read all dishes and availability for one restaurant ID.", idInput, (args) => commerce.getMenu(userId, args));
  add("add_to_cart", "Add or edit the authenticated user's cart using server-side policy.", addInput, (args) => commerce.addToCart(userId, args));
  add("view_cart", "Read the authenticated user's current cart and blockers.", empty, () => commerce.viewCart(userId));
  add("preview_order", "Create an expiring quote; this does not place an order.", empty, () => commerce.previewOrder(userId));
  add("place_order", "Redeem a current confirmation capability; high-value orders require a second distinct capability.", placeInput, (args) => commerce.placeOrder(userId, args));
  add("track_order", "Read status and timeline for an owned order; omit order_id for the latest.", trackInput, (args) => commerce.trackOrder(userId, args));
  add("cancel_order", "Cancel an owned order only while its persisted state permits cancellation.", z.object({ order_id: z.string().min(1), reason: z.string().max(300).optional() }), (args) => commerce.cancelOrder(userId, args));
  return server;
}

export const toolNames = Object.freeze(["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"]);
