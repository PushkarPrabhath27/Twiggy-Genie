import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { createOrderEventsHandler } from "../src/order-events.mjs";

const id = "00000000-0000-4000-8000-000000000001";
const events = [
  { sequence: 1, status: "PLACED", occurred_at: "2026-12-22T00:00:00Z" },
  { sequence: 2, status: "CANCELLED", occurred_at: "2026-12-22T00:00:01Z" },
];

test("order SSE replays ordered events only to the owner", async (t) => {
  let eventQueries = 0;
  const pool = { query: async (sql, values) => {
    if (sql.startsWith("SELECT status FROM orders")) return { rows: values[0] === id && values[1] === "owner" ? [{ status: "CANCELLED" }] : [] };
    if (sql.startsWith("SELECT sequence,status")) { eventQueries++; return { rows: events.filter((event) => event.sequence > values[1]) }; }
    throw new Error("Unexpected SQL");
  } };
  const app = Fastify();
  app.get("/api/orders/:id/events", { preHandler: async (request, reply) => {
    const token = request.headers.authorization;
    if (!token) return reply.code(401).send({ code: "UNAUTHORIZED" });
    request.userId = token === "Bearer own" ? "owner" : "someone-else";
  } }, createOrderEventsHandler({ pool, pollMs: 10, maxDurationMs: 100 }));
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const base = `http://127.0.0.1:${app.server.address().port}`;

  assert.equal((await fetch(`${base}/api/orders/${id}/events`)).status, 401);
  const foreign = await fetch(`${base}/api/orders/${id}/events`, { headers: { Authorization: "Bearer foreign" } });
  assert.equal(foreign.status, 404);
  assert.equal(eventQueries, 0);
  const own = await fetch(`${base}/api/orders/${id}/events`, { headers: { Authorization: "Bearer own" } });
  assert.equal(own.status, 200);
  assert.match(own.headers.get("content-type"), /text\/event-stream/);
  const body = await own.text();
  assert.match(body, /id: 1\nevent: order_status/);
  assert.match(body, /id: 2\nevent: order_status/);
  assert.equal(body.includes("password"), false);

  const replay = await fetch(`${base}/api/orders/${id}/events`, { headers: { Authorization: "Bearer own", "Last-Event-ID": "1" } });
  const replayText = await replay.text();
  assert.equal(replayText.includes("id: 1\n"), false);
  assert.match(replayText, /id: 2\nevent: order_status/);
  const invalid = await fetch(`${base}/api/orders/${id}/events`, { headers: { Authorization: "Bearer own", "Last-Event-ID": "-1" } });
  assert.equal(invalid.status, 400);
});

test("order SSE stops polling after a client disconnects", async (t) => {
  let reads = 0;
  const pool = { query: async (sql) => {
    if (sql.startsWith("SELECT status FROM orders")) return { rows: [{ status: "PLACED" }] };
    reads++;
    return { rows: [] };
  } };
  const app = Fastify();
  app.get("/events/:id", async (request, reply) => { request.userId = "owner"; return createOrderEventsHandler({ pool, pollMs: 50, maxDurationMs: 1000 })(request, reply); });
  await app.listen({ host: "127.0.0.1", port: 0 });
  t.after(() => app.close());
  const controller = new AbortController();
  const response = await fetch(`http://127.0.0.1:${app.server.address().port}/events/${id}`, { signal: controller.signal });
  await response.body.getReader().read();
  controller.abort();
  const before = reads;
  await new Promise((resolve) => setTimeout(resolve, 140));
  assert.ok(reads <= before + 1, `polling continued after disconnect: ${before} → ${reads}`);
});
