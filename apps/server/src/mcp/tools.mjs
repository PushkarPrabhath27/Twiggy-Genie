import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/server";

const empty = z.object({});
const searchInput = z.object({ query: z.string().optional(), cuisine: z.string().optional(), city: z.string().optional(), veg: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(), min_rating: z.number().min(0).max(5).optional(), max_price: z.number().int().nonnegative().optional(), max_eta_minutes: z.number().int().positive().optional(), min_spice_level: z.number().int().min(0).max(5).optional(), max_spice_level: z.number().int().min(0).max(5).optional(), quantity: z.number().int().positive().max(100).optional(), allergens: z.array(z.string()).optional(), limit: z.number().int().positive().max(30).optional(), offset: z.number().int().nonnegative().optional() });
const idInput = z.object({ restaurant_id: z.string().regex(/^R\d{3}$/) });
const addInput = z.object({ dish_id: z.string().regex(/^D\d{4}$/).optional(), quantity: z.number().int().nonnegative().max(99).optional(), operation: z.enum(["add", "set", "remove", "constraints_only"]).optional(), expected_cart_version: z.number().int().nonnegative().optional(), max_total_inr: z.number().int().nonnegative().optional(), max_eta_minutes: z.number().int().positive().optional(), request_diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(), excluded_allergens: z.array(z.string()).optional() });
const trackInput = z.object({ order_id: z.string().uuid().optional() });
const placeInput = z.object({ confirmation_id: z.string().min(16).max(256), idempotency_key: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/).optional() });

function result(value) {
  const normalized = value && typeof value === "object" ? JSON.parse(JSON.stringify(value)) : { value };
  return { structuredContent: normalized, content: [{ type: "text", text: JSON.stringify(normalized) }] };
}
// Tool-specific output contracts matching commerce.mjs return shapes while
// permitting additional metadata safely.
const eligibilityOutput = z.object({
  eligible: z.boolean(),
  reason_codes: z.array(z.string()).optional(),
  evidence: z.object({
    diet: z.string().optional(),
    listed_allergens: z.array(z.string()).optional(),
    requested_exclusions: z.array(z.string()).optional(),
    restaurant_open: z.boolean().optional(),
  }).catchall(z.unknown()).optional(),
}).catchall(z.unknown());
const dishOutput = z.object({
  dish_id: z.string(),
  name: z.string(),
  veg_type: z.string().optional(),
  jain_friendly: z.boolean().optional(),
  allergens: z.array(z.string()).optional(),
  spice_level: z.number().nullable().optional(),
  price_inr: z.number().int().optional(),
  prep_minutes: z.number().int().optional(),
  rating: z.number().optional(),
  eta_minutes: z.number().int().optional(),
  eligibility: eligibilityOutput.optional(),
}).catchall(z.unknown());
const cartLineOutput = z.object({
  dish_id: z.string(),
  name: z.string(),
  restaurant_id: z.string().optional(),
  restaurant_name: z.string().optional(),
  city: z.string().optional(),
  is_open: z.boolean().optional(),
  veg_type: z.string().optional(),
  jain_friendly: z.boolean().optional(),
  allergens: z.array(z.string()).optional(),
  spice_level: z.number().nullable().optional(),
  quantity: z.number().int(),
  price_inr: z.number().int().optional(),
  prep_minutes: z.number().int().optional(),
  travel_minutes: z.number().int().optional(),
  eta_minutes: z.number().int().optional(),
}).catchall(z.unknown());
const orderEventOutput = z.object({
  sequence: z.number().int(),
  status: z.string(),
  occurred_at: z.string().optional(),
}).catchall(z.unknown());
const orderLineOutput = z.object({
  dish_id: z.string(),
  dish_name: z.string(),
  restaurant_id: z.string(),
  quantity: z.number().int(),
  unit_price_inr: z.number().int(),
}).catchall(z.unknown());
const searchRestaurantsOutput = z.object({
  restaurants: z.array(z.object({
    id: z.string(),
    name: z.string().optional(),
    city: z.string().optional(),
    cuisine: z.string().optional(),
    rating: z.number().optional(),
    is_open: z.boolean().optional(),
    dishes: z.array(dishOutput),
  }).catchall(z.unknown())).optional(),
  count: z.number().int().nonnegative().optional(),
  city: z.string().optional(),
}).catchall(z.unknown());
const getMenuOutput = z.object({
  restaurant: z.object({
    id: z.string(),
    name: z.string().optional(),
    city: z.string().optional(),
    cuisine: z.string().optional(),
    rating: z.number().optional(),
    is_open: z.boolean().optional(),
  }).catchall(z.unknown()).optional(),
  dishes: z.array(dishOutput).optional(),
}).catchall(z.unknown());
const cartOutput = z.object({
  cart_version: z.number().int().nonnegative().optional(),
  lines: z.array(cartLineOutput).optional(),
  total_inr: z.number().int().nonnegative().optional(),
  eta_minutes: z.number().int().nonnegative().optional(),
  blockers: z.array(z.string()).optional(),
}).catchall(z.unknown());
const previewOrderOutput = z.object({
  cart_version: z.number().int().nonnegative().optional(),
  lines: z.array(cartLineOutput).optional(),
  total_inr: z.number().int().nonnegative().optional(),
  eta_minutes: z.number().int().nonnegative().optional(),
  blockers: z.array(z.string()).optional(),
  confirmation_id: z.string().optional(),
  expires_at: z.string().optional(),
  approval_stage: z.number().int().optional(),
}).catchall(z.unknown());
const placeOrderOutput = z.object({
  order_id: z.string().optional(),
  status: z.string().optional(),
  total_inr: z.number().int().nonnegative().optional(),
  code: z.string().optional(),
  confirmation_id: z.string().optional(),
  approval_stage: z.number().int().optional(),
}).catchall(z.unknown());
const trackOrderOutput = z.object({
  order_id: z.string().optional(),
  status: z.string().optional(),
  total_inr: z.number().int().nonnegative().optional(),
  events: z.array(orderEventOutput).optional(),
  lines: z.array(orderLineOutput).optional(),
}).catchall(z.unknown());
const cancelOrderOutput = z.object({
  order_id: z.string().optional(),
  status: z.string().optional(),
}).catchall(z.unknown());

function errorResult(error) {
  const allowedCodes = new Set(["NOT_FOUND", "INVALID_ORDER_ID", "INVALID_QUANTITY", "INVALID_DISH", "INVALID_CONSTRAINT", "CONSTRAINT_RELAXATION", "UNSUPPORTED_EDIT", "INVALID_CONFIRMATION", "CONFIRMATION_USED", "PREVIEW_EXPIRED", "CART_CHANGED", "EMPTY_CART", "DIET_CONFLICT", "ALLERGEN_CONFLICT", "SAFETY_DATA_UNKNOWN", "CLOSED", "CITY_MISMATCH", "MULTI_RESTAURANT", "OVER_REQUEST_CAP", "OVER_BUDGET", "ETA_LIMIT", "CANCELLATION_CLOSED", "SECOND_CONFIRMATION_REQUIRED"]);
  const code = allowedCodes.has(error?.code) ? error.code : "DOMAIN_ERROR";
  const message = code === "DOMAIN_ERROR" ? "The request could not be completed." : error.message;
  const content = { error: { code, message, retryable: error?.retryable === true, next_action: typeof error?.nextAction === "string" ? error.nextAction : "Review the request and try again." } };
  return { isError: true, structuredContent: content, content: [{ type: "text", text: JSON.stringify(content) }] };
}

export function createToolServer({ commerce, userId }) {
  const server = new McpServer({ name: "twiggy-genie", version: "0.1.0" });
  const add = (name, description, schema, toolOutputSchema, handler) => server.registerTool(name, { description, inputSchema: schema, outputSchema: toolOutputSchema }, async (args) => {
    try { return result(await handler(args)); } catch (error) { return errorResult(error); }
  });
  add("search_restaurants", "Search restaurants and verifiable matching dish summaries.", searchInput, searchRestaurantsOutput, (args) => commerce.searchRestaurants(userId, args));
  add("get_menu", "Read all dishes and availability for one restaurant ID.", idInput, getMenuOutput, (args) => commerce.getMenu(userId, args));
  add("add_to_cart", "Add or edit the authenticated user's cart using server-side policy.", addInput, cartOutput, (args) => commerce.addToCart(userId, args));
  add("view_cart", "Read the authenticated user's current cart and blockers.", empty, cartOutput, () => commerce.viewCart(userId));
  add("preview_order", "Create an expiring quote; this does not place an order.", empty, previewOrderOutput, () => commerce.previewOrder(userId));
  add("place_order", "Redeem a current confirmation capability; high-value orders require a second distinct capability.", placeInput, placeOrderOutput, (args) => commerce.placeOrder(userId, args));
  add("track_order", "Read status and timeline for an owned order; omit order_id for the latest.", trackInput, trackOrderOutput, (args) => commerce.trackOrder(userId, args));
  add("cancel_order", "Cancel an owned order only while its persisted state permits cancellation.", z.object({ order_id: z.string().uuid(), reason: z.string().max(300).optional() }), cancelOrderOutput, (args) => commerce.cancelOrder(userId, args));
  return server;
}

export const toolNames = Object.freeze(["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"]);
