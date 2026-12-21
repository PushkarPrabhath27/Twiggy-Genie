import { createMcpHandler } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { createToolServer } from "./tools.mjs";

/**
 * Mounts stateless Streamable HTTP. Bearer verification must resolve a user from
 * the token on every request; no user identity is accepted from MCP arguments.
 * authenticateBearer(token) returns a userId or null.
 */
export function mountMcp(app, { authenticateBearer, commerceForUser }) {
  if (typeof authenticateBearer !== "function" || typeof commerceForUser !== "function") {
    throw new TypeError("mountMcp requires authenticateBearer and commerceForUser functions.");
  }

  const handler = createMcpHandler(async (context) => {
    const userId = context.authInfo?.extra?.userId;
    if (typeof userId !== "string") throw new Error("Authenticated MCP context is missing user identity.");
    const commerce = await commerceForUser(userId);
    return createToolServer({ commerce, userId });
  });
  const nodeHandler = toNodeHandler(handler);
  app.all("/mcp", async (request, reply) => {
      const authorization = request.headers.authorization;
      const match = typeof authorization === "string" ? /^Bearer ([A-Za-z0-9._~-]+)$/.exec(authorization) : null;
      const userId = match ? await authenticateBearer(match[1]) : null;
      if (!userId) return reply.code(401).header("WWW-Authenticate", "Bearer").send({ error: "Unauthorized" });
      request.raw.auth = { token: match[1], clientId: "bearer-client", scopes: [], extra: { userId } };
      await nodeHandler(request.raw, reply.raw, request.body);
      return reply;
  });
}
