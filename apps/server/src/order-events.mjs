const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const terminal = new Set(["DELIVERED", "CANCELLED"]);

export function createOrderEventsHandler({ pool, pollMs = 1000, maxDurationMs = 60000 } = {}) {
  if (!pool || pollMs < 10 || maxDurationMs < pollMs) throw new TypeError("Order event stream requires a pool and valid bounds.");
  return async function orderEvents(request, reply) {
    const orderId = request.params.id;
    if (!uuidPattern.test(orderId)) return reply.code(404).send({ code: "NOT_FOUND", message: "Order not found." });
    const rawCursor = request.headers["last-event-id"] ?? "0";
    if (typeof rawCursor !== "string" || !/^(0|[1-9]\d*)$/.test(rawCursor) || !Number.isSafeInteger(Number(rawCursor))) {
      return reply.code(400).send({ code: "INVALID_CURSOR", message: "Last-Event-ID must be a non-negative event sequence." });
    }
    let cursor = Number(rawCursor);
    const owned = await pool.query("SELECT status FROM orders WHERE id=$1 AND user_id=$2", [orderId, request.userId]);
    if (!owned.rows[0]) return reply.code(404).send({ code: "NOT_FOUND", message: "Order not found." });

    reply.hijack();
    reply.raw.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" });
    let closed = false;
    const onClose = () => { closed = true; };
    reply.raw.once("close", onClose);
    const write = (value) => { if (!closed && !reply.raw.destroyed) reply.raw.write(value); };
    const deadline = Date.now() + maxDurationMs;
    try {
      while (!closed && Date.now() < deadline) {
        const order = await pool.query("SELECT status FROM orders WHERE id=$1 AND user_id=$2", [orderId, request.userId]);
        if (!order.rows[0]) break;
        const events = await pool.query("SELECT sequence,status,occurred_at FROM order_events WHERE order_id=$1 AND sequence>$2 ORDER BY sequence LIMIT 100", [orderId, cursor]);
        for (const event of events.rows) {
          if (closed) break;
          cursor = event.sequence;
          write(`id: ${cursor}\nevent: order_status\ndata: ${JSON.stringify({ order_id: orderId, sequence: cursor, status: event.status, occurred_at: event.occurred_at })}\n\n`);
        }
        if (terminal.has(order.rows[0].status)) break;
        write(": keepalive\n\n");
        await new Promise((resolve) => {
          const wake = () => { clearTimeout(timer); reply.raw.off("close", wake); resolve(); };
          const timer = setTimeout(wake, pollMs);
          reply.raw.once("close", wake);
        });
      }
    } catch (cause) {
      // Once headers are sent, surface a bounded error and allow the client to
      // reconnect with its last observed event sequence.
      write(`event: stream_error\ndata: ${JSON.stringify({ code: "STREAM_UNAVAILABLE" })}\n\n`);
      request.log?.error?.({ err: cause }, "order event stream failed");
    } finally {
      reply.raw.off("close", onClose);
      if (!closed) reply.raw.end();
    }
  };
}
