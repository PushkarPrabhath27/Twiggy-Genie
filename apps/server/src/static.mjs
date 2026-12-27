import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

export function registerStaticAssets(app, webDist) {
  const root = resolve(webDist);
  app.get("/*", async (request, reply) => {
    const relative = request.params["*"] || "index.html";
    if (/^(?:api|mcp|health)(?:\/|$)/.test(relative)) return reply.code(404).send({ code: "NOT_FOUND", message: "Route not found." });
    const target = resolve(root, relative);
    if (target !== root && !target.startsWith(root + sep)) return reply.code(404).send();
    try {
      const body = await readFile(target);
      reply.type(contentTypes[extname(target).toLowerCase()] ?? "application/octet-stream");
      return reply.send(body);
    } catch (cause) {
      if (cause.code !== "ENOENT" && cause.code !== "EISDIR") throw cause;
      return reply.code(404).send({ code: "NOT_FOUND", message: "Asset not found." });
    }
  });
}
