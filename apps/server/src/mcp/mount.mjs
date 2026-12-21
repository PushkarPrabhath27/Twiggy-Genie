import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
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

  app.route({
    method: ["POST", "GET", "DELETE"],
    url: "/mcp",
    handler: async (request, reply) => {
      const authorization = request.headers.authorization;
      const match = typeof authorization === "string" ? /^Bearer ([A-Za-z0-9._~-]+)$/.exec(authorization) : null;
      const userId = match ? await authenticateBearer(match[1]) : null;
      if (!userId) return reply.code(401).header("WWW-Authenticate", "Bearer").send({ error: "Unauthorized" });

      const commerce = await commerceForUser(userId);
      const server = createToolServer({ commerce, userId });
      const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      await server.connect(transport);
      reply.raw.on("close", () => {
        void transport.close();
        void server.close();
      });
      await transport.handleRequest(request.raw, reply.raw, request.body);
      return reply;
    },
  });
}
