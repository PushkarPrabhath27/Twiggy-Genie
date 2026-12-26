import Fastify from "fastify";
import pg from "pg";
import { randomBytes, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createCommerce } from "./commerce.mjs";
import { mountMcp } from "./mcp/mount.mjs";
import { createChatController } from "./chat/controller.mjs";
import { createConversationStore } from "./chat/store.mjs";
import { createOrderEventsHandler } from "./order-events.mjs";
import { updateProfile } from "./profile.mjs";
import { signup, login, logout, authenticateSession, sessionCookie, clearSessionCookie, validateCookieMutation } from "./auth.mjs";
import { consumeEvalRateLimit, revokeEvalToken } from "./eval-auth.mjs";
import { consumeAccountRateLimit } from "./account-rate.mjs";
import { createGroupService } from "./group.mjs";
import { normalizeAllergens } from "../../../packages/policy/src/policy.mjs";

const app = Fastify({ logger: { redact: ["req.headers.authorization", "req.headers.cookie", "req.body.token", "res.headers.set-cookie"] }, bodyLimit: 65536 });
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgres://twiggy:twiggy_local_only@localhost:5432/twiggy_genie", max: 10 });
const commerce = createCommerce(pool);
const groups = createGroupService(pool, commerce);
const chat = createChatController({ mcpUrl: process.env.MCP_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}/mcp`, store: createConversationStore(pool) });
const cities = { Bengaluru: [12.9716, 77.5946], Mumbai: [19.076, 72.8777], Delhi: [28.6139, 77.209], Hyderabad: [17.385, 78.4867], Chennai: [13.0827, 80.2707], Pune: [18.5204, 73.8567] };
const diets = new Set(["veg", "jain", "eggetarian", "nonveg"]);
const sha = (token) => createHash("sha256").update(token).digest();
const port = Number(process.env.PORT ?? 3000);
const webOrigin = process.env.WEB_ORIGIN ?? process.env.RENDER_EXTERNAL_URL ?? (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : "http://localhost:5173");
const allowedAuthOrigins = new Set([webOrigin, `http://127.0.0.1:${port}`, `http://localhost:${port}`]);
const cookieValue = (request) => {
  const match = /(?:^|;\s*)(?:__Host-twiggy_session|twiggy_session)=([^;]+)/.exec(request.headers.cookie ?? "");
  return match ? decodeURIComponent(match[1]) : null;
};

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
  let userId = await authenticateBearer(request);
  let authMode = userId ? "bearer" : null;
  if (!userId) {
    const sessionToken = cookieValue(request);
    if (sessionToken) {
      userId = await authenticateSession(pool, sessionToken);
      if (userId) authMode = "cookie";
      if (userId && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        const safe = await validateCookieMutation(pool, { sessionToken, csrfToken: request.headers["x-csrf-token"], origin: request.headers.origin, expectedOrigin: webOrigin });
        if (!safe) return reply.code(403).send({ code: "CSRF_DENIED", message: "This session request could not be verified." });
      }
    }
  }
  if (!userId) { reply.code(401).send({ code: "UNAUTHORIZED", message: "A valid bearer token is required." }); return; }
  request.userId = userId;
  request.authMode = authMode;
}

function routeError(error, request, reply) {
  const known = new Set(["UNAUTHORIZED", "NOT_FOUND", "INVALID_ORDER_ID", "INVALID_ACCOUNT", "INVALID_CREDENTIALS", "ACCOUNT_EXISTS", "INVALID_PROFILE", "INVALID_QUANTITY", "INVALID_DISH", "INVALID_CONSTRAINT", "CONSTRAINT_RELAXATION", "TURN_ID_REUSED", "TURN_IN_PROGRESS", "TURN_SUPERSEDED", "UNSUPPORTED_EDIT", "INVALID_CONFIRMATION", "CONFIRMATION_USED", "PREVIEW_EXPIRED", "CART_CHANGED", "EMPTY_CART", "DIET_CONFLICT", "ALLERGEN_CONFLICT", "SAFETY_DATA_UNKNOWN", "CLOSED", "CITY_MISMATCH", "MULTI_RESTAURANT", "OVER_REQUEST_CAP", "OVER_BUDGET", "ETA_LIMIT", "CANCELLATION_CLOSED", "INVALID_GROUP_INVITE", "GROUP_FULL", "GROUP_CLOSED", "GROUP_HOST_REQUIRED", "INVALID_GROUP_PROPOSAL", "GROUP_PROPOSAL_LIMIT", "GROUP_DISH_UNAVAILABLE", "GROUP_PROPOSAL_USED", "GROUP_MEMBER_CONFLICT"]);
  if (known.has(error.code)) return reply.code(error.code === "NOT_FOUND" ? 404 : error.code === "GROUP_HOST_REQUIRED" ? 403 : 400).send({ code: error.code, message: error.message });
  request.log.error({ err: error }, "request failed");
  return reply.code(500).send({ code: "INTERNAL", message: "The request could not be completed." });
}
app.setErrorHandler(routeError);
app.get("/health/live", async () => ({ ok: true }));
app.get("/health/ready", async () => { await pool.query("SELECT 1"); return { ok: true }; });

function searchFilters(query = {}) {
  const filters = { ...query };
  for (const key of ["min_rating", "max_price", "max_eta_minutes", "min_spice_level", "max_spice_level", "quantity", "limit", "offset"]) {
    if (filters[key] === undefined) continue;
    if (typeof filters[key] !== "string" && typeof filters[key] !== "number") throw Object.assign(new Error(`Invalid ${key} filter.`), { code: "INVALID_CONSTRAINT" });
    const value = Number(filters[key]);
    if (!Number.isFinite(value) || (key !== "min_rating" && !Number.isSafeInteger(value))) throw Object.assign(new Error(`Invalid ${key} filter.`), { code: "INVALID_CONSTRAINT" });
    filters[key] = value;
  }
  return filters;
}

app.post("/api/auth/signup", async (request, reply) => {
  if (!allowedAuthOrigins.has(request.headers.origin)) return reply.code(403).send({ code: "ORIGIN_DENIED", message: "Use the configured web origin." });
  if (!await consumeAccountRateLimit(pool, request.ip, "signup")) return reply.header("Retry-After", "3600").code(429).send({ code: "RATE_LIMITED", message: "Please try again later." });
  const created = await signup(pool, request.body ?? {});
  reply.header("Set-Cookie", sessionCookie(created.session_token));
  return { csrf_token: created.csrf_token, expires_in_seconds: created.expires_in_seconds };
});
app.post("/api/auth/login", async (request, reply) => {
  if (!allowedAuthOrigins.has(request.headers.origin)) return reply.code(403).send({ code: "ORIGIN_DENIED", message: "Use the configured web origin." });
  if (!await consumeAccountRateLimit(pool, request.ip, "login")) return reply.header("Retry-After", "3600").code(429).send({ code: "RATE_LIMITED", message: "Please try again later." });
  const created = await login(pool, request.body ?? {});
  reply.header("Set-Cookie", sessionCookie(created.session_token));
  return { csrf_token: created.csrf_token, expires_in_seconds: created.expires_in_seconds };
});
app.post("/api/auth/logout", async (request, reply) => {
  const sessionToken = cookieValue(request);
  const safe = sessionToken && await validateCookieMutation(pool, { sessionToken, csrfToken: request.headers["x-csrf-token"], origin: request.headers.origin, expectedOrigin: webOrigin });
  if (!safe) return reply.code(403).send({ code: "CSRF_DENIED", message: "This session request could not be verified." });
  await logout(pool, sessionToken);
  reply.header("Set-Cookie", clearSessionCookie());
  return { ok: true };
});

app.post("/api/eval/token", async (request, reply) => {
  const body = request.body ?? {};
  const city = body.city;
  if (!diets.has(body.diet) || !cities[city] || !Array.isArray(body.allergens) || body.allergens.some((x) => typeof x !== "string") || (body.budget !== undefined && (!Number.isInteger(body.budget) || body.budget < 0 || body.budget > 2147483647))) return reply.code(400).send({ code: "INVALID_PROFILE", message: "Provide diet, allergens and a supported city." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (!await consumeEvalRateLimit(client, request.ip)) {
      await client.query("ROLLBACK");
      reply.header("Retry-After", "3600");
      return reply.code(429).send({ code: "RATE_LIMITED", message: "Please retry the demo token request later." });
    }
    const user = (await client.query("INSERT INTO users DEFAULT VALUES RETURNING id")).rows[0];
    const [lat, lng] = cities[city];
    const normalizedAllergens = [...normalizeAllergens(body.allergens)];
    await client.query("INSERT INTO profiles(user_id,city,lat,lng,diet,allergens,budget_inr) VALUES($1,$2,$3,$4,$5,$6,$7)", [user.id, city, lat, lng, body.diet, normalizedAllergens, body.budget ?? null]);
    const token = randomBytes(32).toString("base64url");
    await client.query("INSERT INTO api_tokens(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '24 hours')", [sha(token), user.id]);
    await client.query("COMMIT");
    return { token };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
});
app.post("/api/eval/revoke", { preHandler: requireBearer }, async (request) => {
  const token = request.headers.authorization?.slice(7);
  if (!token) return { revoked: false };
  return { revoked: await revokeEvalToken(pool, token, request.userId) };
});

app.get("/api/profile", { preHandler: requireBearer }, async (request) => commerce.profile(request.userId));
app.patch("/api/profile", { preHandler: requireBearer }, async (request) => updateProfile(pool, request.userId, request.body ?? {}));
app.get("/api/cart", { preHandler: requireBearer }, async (request) => commerce.viewCart(request.userId));
app.post("/api/cart", { preHandler: requireBearer }, async (request) => commerce.addToCart(request.userId, request.body ?? {}));
app.post("/api/orders/preview", { preHandler: requireBearer }, async (request) => commerce.previewOrder(request.userId));
app.post("/api/orders", { preHandler: requireBearer }, async (request) => commerce.placeOrder(request.userId, request.body ?? {}));
app.get("/api/orders", { preHandler: requireBearer }, async (request) => commerce.listOrders(request.userId));
app.get("/api/orders/:id", { preHandler: requireBearer }, async (request) => commerce.trackOrder(request.userId, { order_id: request.params.id }));
app.get("/api/orders/:id/events", { preHandler: requireBearer }, createOrderEventsHandler({ pool }));
app.post("/api/orders/:id/cancel", { preHandler: requireBearer }, async (request) => commerce.cancelOrder(request.userId, { order_id: request.params.id }));
app.get("/api/restaurants", { preHandler: requireBearer }, async (request) => commerce.searchRestaurants(request.userId, searchFilters(request.query)));
app.get("/api/restaurants/:id/menu", { preHandler: requireBearer }, async (request) => commerce.getMenu(request.userId, { restaurant_id: request.params.id }));
app.post("/api/groups", { preHandler: requireBearer }, async (request) => groups.create(request.userId));
app.post("/api/groups/join", { preHandler: requireBearer }, async (request) => groups.join(request.userId, request.body?.invite_code));
app.get("/api/groups/:id", { preHandler: requireBearer }, async (request) => groups.get(request.userId, request.params.id));
app.post("/api/groups/:id/proposals", { preHandler: requireBearer }, async (request) => groups.suggest(request.userId, request.params.id, request.body ?? {}));
app.post("/api/groups/:id/proposals/:proposalId/accept", { preHandler: requireBearer }, async (request) => groups.accept(request.userId, request.params.id, request.params.proposalId));
app.post("/api/groups/:id/close", { preHandler: requireBearer }, async (request) => groups.close(request.userId, request.params.id));
async function invokeChat(request) {
  const directToken = request.authMode === "bearer" ? request.headers.authorization.slice(7) : null;
  if (directToken) return chat({ userId: request.userId, token: directToken, text: request.body?.text, conversationId: request.body?.conversation_id, turnId: request.body?.turn_id });
  const scopedToken = randomBytes(32).toString("base64url");
  const tokenHash = sha(scopedToken);
  await pool.query("INSERT INTO api_tokens(token_hash,user_id,scope,expires_at) VALUES($1,$2,'web_internal',now()+interval '2 minutes')", [tokenHash, request.userId]);
  try { return await chat({ userId: request.userId, token: scopedToken, text: request.body?.text, conversationId: request.body?.conversation_id, turnId: request.body?.turn_id }); }
  finally { await pool.query("UPDATE api_tokens SET revoked_at=now() WHERE token_hash=$1", [tokenHash]); }
}
app.post("/api/chat", { preHandler: requireBearer }, invokeChat);
app.post("/api/chat/stream", { preHandler: requireBearer }, async (request, reply) => {
  reply.hijack();
  reply.raw.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" });
  const emit = (event, payload) => { if (!reply.raw.destroyed) reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`); };
  emit("status", { phase: "checking_menu" });
  try {
    const result = await invokeChat(request);
    const words = String(result.reply ?? "").match(/\S+\s*/g) ?? [];
    for (let index = 0; index < words.length; index += 8) emit("delta", { text: words.slice(index, index + 8).join("") });
    emit("result", result);
  } catch (cause) {
    const known = typeof cause.code === "string" && cause.code !== "INTERNAL";
    emit("error", { code: known ? cause.code : "INTERNAL", message: known ? cause.message : "The request could not be completed." });
  } finally { reply.raw.end(); }
});

mountMcp(app, { authenticateBearer: authenticateToken, commerceForUser: () => commerce });
const webDist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
const contentTypes = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2" };
app.get("/*", async (request, reply) => {
  const relative = request.params["*"] || "index.html";
  if (/^(?:api|mcp|health)(?:\/|$)/.test(relative)) return reply.code(404).send({ code: "NOT_FOUND", message: "Route not found." });
  const target = resolve(webDist, relative);
  if (target !== resolve(webDist) && !target.startsWith(resolve(webDist) + sep)) return reply.code(404).send();
  try {
    const body = await readFile(target);
    reply.type(contentTypes[extname(target)] ?? "application/octet-stream");
    return reply.send(body);
  } catch (cause) {
    if (cause.code !== "ENOENT" && cause.code !== "EISDIR") throw cause;
    return reply.code(404).send({ code: "NOT_FOUND", message: "Asset not found." });
  }
});
await app.listen({ port, host: "0.0.0.0" });
const shutdown = async () => { await app.close(); await pool.end(); };
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
