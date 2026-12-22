import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";

const port = 3107;
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["apps/server/src/main.mjs"], {
  env: { ...process.env, PORT: String(port), MCP_URL: `${base}/mcp` },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverError = "";
server.stderr.on("data", (chunk) => { serverError += chunk.toString().slice(0, 500); });

async function inspector(token, method, extra = []) {
  const executable = process.platform === "win32" ? "npx.cmd" : "npx";
  const args = ["-y", "@modelcontextprotocol/inspector@2.20.0", "--cli", `${base}/mcp`, "--transport", "http", "--method", method, "--header", `Authorization: Bearer ${token}`, ...extra];
  const child = spawn(executable, args, { stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  let errors = "";
  const limit = 512 * 1024;
  child.stdout.on("data", (chunk) => { if (output.length < limit) output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { if (errors.length < limit) errors += chunk.toString(); });
  const timeout = setTimeout(() => child.kill("SIGTERM"), 90000);
  try {
    const [code] = await once(child, "exit");
    assert.equal(code, 0, `Inspector ${method} failed: ${errors.replaceAll(token, "[redacted]").slice(-1200)}`);
    return output;
  } finally { clearTimeout(timeout); }
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) throw new Error(`server exited: ${serverError}`);
    try { ready = (await fetch(`${base}/health/ready`, { signal: AbortSignal.timeout(1000) })).ok; } catch {}
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal(ready, true, `server not ready: ${serverError}`);
  const newToken = async () => {
    const response = await fetch(`${base}/api/eval/token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ city: "Bengaluru", diet: "veg", allergens: [], budget: 500 }) });
    assert.equal(response.status, 200);
    return (await response.json()).token;
  };
  const first = await newToken();
  const second = await newToken();
  const listed = await inspector(first, "tools/list");
  for (const name of ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"]) assert.ok(listed.includes(name), `Inspector omitted ${name}`);
  const searched = await inspector(first, "tools/call", ["--tool-name", "search_restaurants", "--tool-args-json", '{"query":"D2114"}']);
  assert.ok(searched.includes("D2114"), "Inspector search did not return exact dish ID");
  const otherCart = await inspector(second, "tools/call", ["--tool-name", "view_cart", "--tool-args-json", "{}"]);
  assert.ok(otherCart.includes("lines"), "Inspector second bearer could not view its cart");
  process.stdout.write(JSON.stringify({ status: "pass", inspector_version: "2.20.0", transport: "http", verified: ["eight-tool discovery", "exact-ID search", "second-bearer cart"] }) + "\n");
} finally {
  server.kill("SIGTERM");
  if (server.exitCode === null) await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
}
