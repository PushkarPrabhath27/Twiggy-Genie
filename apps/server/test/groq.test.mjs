import test from "node:test";
import assert from "node:assert/strict";
import { createGroqSearchPlanner } from "../src/chat/groq.mjs";

test("Groq planner accepts only one bounded read-only search proposal", async () => {
  let request;
  const fetchImpl = async (_url, init) => {
    request = init;
    return { ok: true, json: async () => ({ choices: [{ message: { tool_calls: [{ function: { name: "search_catalogue", arguments: '{"query":"dosa"}' } }] } }] }) };
  };
  const planner = createGroqSearchPlanner({ apiKey: "test-secret", fetchImpl });
  assert.equal(await planner("find dosa"), "dosa");
  const body = JSON.parse(request.body);
  assert.equal(body.model, "openai/gpt-oss-20b");
  assert.deepEqual(body.tools.map((tool) => tool.function.name), ["search_catalogue"]);
  assert.equal(body.tool_choice, "required");
  assert.equal(request.headers.Authorization, "Bearer test-secret");
  const badPlanner = createGroqSearchPlanner({ apiKey: "test-secret", fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ message: { tool_calls: [{ function: { name: "place_order", arguments: "{}" } }] } }] }) }) });
  assert.equal(await badPlanner("place it"), null);
  assert.equal(createGroqSearchPlanner({ apiKey: "" }), null);
});
