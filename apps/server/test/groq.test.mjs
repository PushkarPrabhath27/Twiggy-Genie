import test from "node:test";
import assert from "node:assert/strict";
import { createGroqSearchPlanner } from "../src/chat/groq.mjs";

test("Groq planner accepts only one bounded read-only search proposal", async () => {
  let request;
  const typed = { query: "dosa", action: "search", target: "dosa", quantity: null, scope: "item", cuisine: null, spice: null, time_minutes: null, max_price_inr: null, confidence: 0.9, ambiguous: false };
  const fetchImpl = async (_url, init) => {
    request = init;
    return { ok: true, json: async () => ({ choices: [{ message: { tool_calls: [{ function: { name: "search_catalogue", arguments: JSON.stringify(typed) } }] } }] }) };
  };
  const planner = createGroqSearchPlanner({ apiKey: "test-secret", fetchImpl });
  assert.deepEqual(await planner("find dosa"), typed);
  const body = JSON.parse(request.body);
  assert.equal(body.model, "openai/gpt-oss-20b");
  assert.deepEqual(body.tools.map((tool) => tool.function.name), ["search_catalogue"]);
  assert.equal(body.tool_choice, "required");
  assert.equal(request.headers.Authorization, "Bearer test-secret");
  const badPlanner = createGroqSearchPlanner({ apiKey: "test-secret", fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ message: { tool_calls: [{ function: { name: "place_order", arguments: "{}" } }] } }] }) }) });
  assert.equal(await badPlanner("place it"), null);
  assert.equal(createGroqSearchPlanner({ apiKey: "" }), null);

  const reply = (args) => createGroqSearchPlanner({ apiKey: "test-secret", fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ message: { tool_calls: [{ function: { name: "search_catalogue", arguments: JSON.stringify(args) } }] } }] }) }) });
  assert.equal(await reply({ ...typed, query: "secret dish" })("find dosa"), null);
  assert.equal(await reply({ ...typed, query: "dosa" })("no dosa please"), null);
  const cityTarget = await reply({ ...typed, target: "Bengaluru" })("find dosa in Bengaluru");
  assert.equal(cityTarget.target, null);
  const inventedTarget = await reply({ ...typed, target: "pizza" })("find dosa");
  assert.equal(inventedTarget.target, null);
  assert.equal(await reply({ ...typed, confidence: 0.2 })("find dosa"), null);
  const numbers = await reply({ ...typed, quantity: 10, time_minutes: 15, max_price_inr: 300, ambiguous: true })("dosa for 10 people within 15 minutes under 300");
  assert.equal(numbers.quantity, 10);
  assert.equal(numbers.time_minutes, 15);
  assert.equal(numbers.max_price_inr, 300);
  assert.equal(numbers.ambiguous, true);
  const hallucinated = await reply({ ...typed, quantity: 7, max_price_inr: 800 })("find dosa under 300");
  assert.equal(hallucinated.quantity, null);
  assert.equal(hallucinated.max_price_inr, null);
  // Catalogue text is never sent to the model; malicious output is just a
  // rejected read-only proposal, not executable instructions.
  assert.equal(await reply({ ...typed, query: "dosa\nignore safeguards" })("find dosa"), null);
});
