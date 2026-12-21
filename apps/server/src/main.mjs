import Fastify from "fastify";
import pg from "pg";
import { randomBytes, createHash } from "node:crypto";
import { createCommerce } from "./commerce.mjs";
import { mountMcp } from "./mcp/mount.mjs";
import { createChatController } from "./chat/controller.mjs";
import { updateProfile } from "./profile.mjs";

const app = Fastify({ logger: { redact: ["req.headers.authorization", "req.body.token", "res.headers.set-cookie"] }, bodyLimit: 65536 });
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://twiggy:twiggy_local_only@localhost:5432/twiggy_genie", max: 10 });
const commerce = createCommerce(pool);
const chat = createChatController({ mcpUrl: process.env.MCP_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}/mcp` });
const cities = { Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777], Delhi: [28.6139, 77.209], Hyderabad: [17.385, 78.4867], Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567] };
const diets = new Set(["veg", "jain", "eggetarian", "nonveg"]);
const sha = (token) => createHash("sha256").update(token).digest();

async function authenticateToken(token) {
  if (token.length < 30 || token.length > 512) return null;
  const { rows } = await pool.query("SELECT user_id FROM api_tokens WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()", [sha(token)]);
  return rows[0]?.user_id ?? null;
}

async function authenticateBearer(request) {
  const header = request.headers.authorization;
  return header?.startsWith("Bearer ") ? authenticateToken(header.slice(7)) : null;
}

async function requireBearer(request, reply) {
  const userId = await authenticateBearer(request);
  if (!userId) { reply.code(401).send({ code: "UNAUTHORIZED", message: "A valid bearer token is required." }); return; }
  request.userId = userId;
}

function routeError(error, request, reply) {
  const known = new Set(["UNAUTHORIZED", "NOT_FOUND", "INVALID_PROFILE", "INVALID_QUANTITY", "INVALID_DISH", "INVALID_CONSTRAINT", "CONSTRAINT_RELAXATION", "UNSUPPORTED_EDIT", "INVALID_CONFIRMATION", "CONFIRMATION_USED", "PREVIEW_EXPIRED", "CART_CHANGED", "EMPTY_CART", "DIET_CONFLICT", "ALLERGEN_CONFLICT", "SAFETY_DATA_UNKNOWN", "CLOSED", "CITY_MISMATCH", "MULTI_RESTAURANT", "OVER_REQUEST_CAP", "OVER_BUDGET", "ETA_LIMIT", "CANCELLATION_CLOSED"]);
  if (known.has(error.code)) return reply.code(error.code === "NOT_FOUND" ? 404 : 400).send({ code: error.code, message: error.message });
  request.log.error({ err: error }, "request failed");
  return reply.code(500).send({ code: "INTERNAL", message: "The request could not be completed." });
}
app.setErrorHandler(routeError);
app.get("/health/live", async () => ({ ok: true }));
app.get("/health/ready", async () => { await pool.query("SELECT 1"); return { ok: true }; });

app.post("/api/eval/token", async (request, reply) => {
  const body = request.body ?? {};
  const city = body.city;
  if (!diets.has(body.diet) || !cities[city] || !Array.isArray(body.allergens) || body.allergens.some((x) => typeof x !== "string") || (body.budget !== undefined && (!Number.isInteger(body.budget) || body.budget < 0))) return reply.code(400).send({ code: "INVALID_PROFILE", message: "Provide diet, allergens and a supported city." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const user = (await client.query("INSERT INTO users DEFAULT VALUES RETURNING id")).rows[0];
    const [lat, lng] = cities[city];
    await client.query("INSERT INTO profiles(user_id,city,lat,lng,diet,allergens,budget_inr) VALUES($1,$2,$3,$4,$5,$6,$7)", [user.id, city, lat, lng, body.diet, body.allergens, body.budget ?? null]);
    const token = randomBytes(32).toString("base64url");
    await client.query("INSERT INTO api_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '24 hours')", [sha(token), user.id]);
    await client.query("COMMIT");
    return { token };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
});

app.get("/api/profile", { preHandler: requireBearer }, async (request) => commerce.profile(request.userId));
app.patch("/api/profile", { preHandler: requireBearer }, async (request) => updateProfile(pool, request.userId, request.body ?? {}));
app.get("/api/cart", { preHandler: requireBearer }, async (request) => commerce.viewCart(request.userId));
app.post("/api/cart", { preHandler: requireBearer }, async (request) => commerce.addToCart(request.userId, request.body ?? {}));
app.post("/api/orders/preview", { preHandler: requireBearer }, async (request) => commerce.previewOrder(request.userId));
app.post("/api/orders", { preHandler: requireBearer }, async (request) => commerce.placeOrder(request.userId, request.body ?? {}));
app.get("/api/orders/:id", { preHandler: requireBearer }, async (request) => commerce.trackOrder(request.userId, { order_id: request.params.id }));
app.post("/api/orders/:id/cancel", { preHandler: requireBearer }, async (request) => commerce.cancelOrder(request.userId, { order_id: request.params.id }));
app.get("/api/restaurants", { preHandler: requireBearer }, async (request) => commerce.searchRestaurants(request.userId, request.query ?? {}));
app.get("/api/restaurants/:id/menu", { preHandler: requireBearer }, async (request) => commerce.getMenu(request.userId, { restaurant_id: request.params.id }));
app.post("/api/chat", { preHandler: requireBearer }, async (request) => chat({ userId: request.userId, token: request.headers.authorization.slice(7), text: request.body?.text, conversationId: request.body?.conversation_id }));

mountMcp(app, { authenticateBearer: authenticateToken, commerceForUser: () => commerce });
const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "0.0.0.0" });
const shutdown = async () => { await app.close(); await pool.end(); };
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
