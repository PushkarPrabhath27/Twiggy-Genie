import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerStaticAssets } from "../src/static.mjs";

test("serves food photos and local fonts with browser-compatible MIME types", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "twiggy-static-"));
  const app = Fastify();
  t.after(async () => { await app.close(); await rm(directory, { recursive: true, force: true }); });
  registerStaticAssets(app, directory);

  const foodPhoto = await readFile(new URL("../../web/public/images/biryani.jpg", import.meta.url));
  const assets = [
    ["food.jpg", foodPhoto, "image/jpeg"],
    ["food.webp", Buffer.from("RIFF\0\0\0\0WEBP"), "image/webp"],
    ["display.woff", Buffer.from("wOFF"), "font/woff"],
    ["display.woff2", Buffer.from("wOF2"), "font/woff2"],
  ];
  for (const [name, bytes, expectedType] of assets) {
    await writeFile(join(directory, name), bytes);
    const response = await app.inject({ method: "GET", url: `/${name}` });
    assert.equal(response.statusCode, 200, name);
    assert.equal(response.headers["content-type"], expectedType, name);
    assert.deepEqual(response.rawPayload, bytes, name);
  }

  const protectedPath = await app.inject({ method: "GET", url: "/api/absent" });
  assert.equal(protectedPath.statusCode, 404);
});
