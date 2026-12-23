import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { dirname, join } from "node:path";

const port = 3107;
const base = process.env.TWIGGY_BASE_URL?.replace(/\/$/, "") ?? `http://127.0.0.1:${port}`;
const server = process.env.TWIGGY_BASE_URL ? null : spawn(process.execPath, ["apps/server/src/main.mjs"], {
  env: { ...process.env, PORT: String(port), MCP_URL: `${base}/mcp` },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverError = "";
server?.stderr.on("data", (chunk) => { serverError += chunk.toString().slice(0, 500); });

async function inspector(token, method, extra = [], expectToolError = false) {
  const windows = process.platform === "win32";
  const executable = windows ? process.execPath : "npx";
  const args = ["-y", "@modelcontextprotocol/inspector@2.20.0", "--cli", `${base}/mcp`, "--transport", "http", "--method", method, "--header", `Authorization: Bearer ${token}`, ...extra];
  const commandArgs = windows ? [join(dirname(process.execPath), "node_modules", "npm", "bin", "npx-cli.js"), ...args] : args;
  const child = spawn(executable, commandArgs, { stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  let errors = "";
  const limit = 512 * 1024;
  child.stdout.on("data", (chunk) => { if (output.length < limit) output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { if (errors.length < limit) errors += chunk.toString(); });
  const timeout = setTimeout(() => child.kill("SIGTERM"), 90000);
  try {
    const [code] = await once(child, "exit");
    if (expectToolError) {
      assert.equal(code, 5, `Expected Inspector tool error; got ${code}: ${errors.replaceAll(token, "[redacted]").slice(-1200)}`);
      assert.match(errors, /tool_is_error/);
    } else assert.equal(code, 0, `Inspector ${method} failed: ${errors.replaceAll(token, "[redacted]").slice(-1200)}`);
    return output;
  } finally { clearTimeout(timeout); }
}

function payload(raw) {
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("Inspector returned non-JSON tool output"); }
  const result = parsed.result ?? parsed;
  if (result.structuredContent) return result.structuredContent;
  const text = result.content?.find?.((part) => part.type === "text")?.text;
  if (text) {
    try { return JSON.parse(text); } catch { throw new Error("Inspector text payload was not JSON"); }
  }
  return result;
}

const invoke = (token, name, args = {}, expectToolError = false) => inspector(token, "tools/call", ["--tool-name", name, "--tool-args-json", JSON.stringify(args)], expectToolError);

try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server && server.exitCode !== null) throw new Error(`server exited: ${serverError}`);
    try { ready = (await fetch(`${base}/health/ready`, { signal: AbortSignal.timeout(1000) })).ok; } catch {}
    if (ready) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  assert.equal(ready, true, `server not ready: ${serverError}`);
  const newToken = async () => {
    const response = await fetch(`${base}/api/eval/token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ city: "Bengaluru", diet: "veg", allergens: ["peanut"], budget: 500 }) });
    assert.equal(response.status, 200);
    return (await response.json()).token;
  };
  const first = await newToken();
  const second = await newToken();
  const listed = await inspector(first, "tools/list");
  for (const name of ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"]) assert.ok(listed.includes(name), `Inspector omitted ${name}`);
  const searched = await invoke(first, "search_restaurants", { query: "D2114" });
  assert.ok(searched.includes("D2114"), "Inspector search did not return exact dish ID");
  const menu = payload(await invoke(first, "get_menu", { restaurant_id: "R085" }));
  assert.equal(menu.dishes?.find((dish) => dish.dish_id === "D2114")?.price_inr, 272);
  const added = payload(await invoke(first, "add_to_cart", { dish_id: "D2114" }));
  assert.equal(added.total_inr, 272);
  assert.equal(payload(await invoke(second, "view_cart")).lines?.length, 0);
  assert.equal(payload(await invoke(first, "view_cart")).total_inr, 272);
  const preview = payload(await invoke(first, "preview_order"));
  assert.equal(preview.total_inr, 272);
  assert.ok(typeof preview.confirmation_id === "string" && preview.confirmation_id.length >= 20);
  const placed = payload(await invoke(first, "place_order", { confirmation_id: preview.confirmation_id, idempotency_key: "inspector-smoke" }));
  assert.equal(placed.status, "PLACED");
  let cancelled;
  try { cancelled = payload(await invoke(first, "cancel_order", { order_id: placed.order_id })); }
  catch (cause) {
    if (!process.env.TWIGGY_BASE_URL || !/tool_is_error/.test(cause.message)) throw cause;
  }
  const tracked = payload(await invoke(first, "track_order", { order_id: placed.order_id }));
  assert.equal(tracked.order_id, placed.order_id);
  if (cancelled) assert.equal(tracked.status, "CANCELLED");
  else assert.ok(["PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"].includes(tracked.status), `Cancellation failed while order was still ${tracked.status}`);
  await invoke(second, "track_order", { order_id: placed.order_id }, true);
  await invoke(second, "add_to_cart", { dish_id: "D2103" }, true);
  assert.equal(payload(await invoke(second, "view_cart")).lines?.length, 0);
  process.stdout.write(JSON.stringify({ status: "pass", inspector_version: "2.20.0", transport: "http", cancel_result: cancelled ? "cancelled" : "window_elapsed_on_live_simulator", verified: ["eight-tool discovery", "all eight tool calls", "cross-user order denial", "peanut-allergen denial", "two-bearer cart isolation"] }) + "\n");
} finally {
  if (server) {
    server.kill("SIGTERM");
    if (server.exitCode === null) await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 2000))]);
  }
}
