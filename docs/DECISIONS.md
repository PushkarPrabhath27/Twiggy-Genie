# Engineering decisions

## Deterministic safety policy

**Problem:** language parsing must not authorize an unsafe or over-budget order. **Choice:** eligibility, allergen normalization, totals and ETA live in a small deterministic policy module; the controller uses MCP and does not call commerce internals. **Evidence:** policy unit suite passes 5/5, including zero spice, closed status, peanut aliases and full-cart total. **Trade-off:** natural-language coverage is intentionally limited while the controller is a baseline. **Revisit when:** the regression corpus shows a concrete parse gap.

## Official dataset source

**Problem:** preserve supplied IDs and expose data drift. **Choice:** use the local archive as the canonical input and audit JSON/CSV parity before seeding; do not commit the raw archive. **Evidence:** SHA-256 matches expected; audit observed 120 restaurants, 3,000 dishes, 40 intents, 13 templates, 430 spice-zero rows and exact CSV parity. **Revisit when:** organizer publishes a corrected archive.

## MCP boundary

**Problem:** browser and third-party assistants must share commerce rules. **Choice:** Genie uses the official MCP client against a fixed configured `/mcp` URL, bearer per request; tools delegate to commerce. **Evidence:** SDK HTTP tests cover bearer denial and tool contracts; hosted `cc0ab0b` ran pinned Inspector 2.20.0 for eight-tool discovery, exact-ID search and a second bearer cart. **Revisit when:** the full eight-call adversarial Inspector challenge is verified.

## Approval state

**Problem:** approval must refer to an exact preview and later user event. **Choice:** PostgreSQL serializes owner-scoped conversation turns and fences replays. The controller holds the actual confirmation capability only in process memory, strips it from chat responses, and invokes placement only on a later explicit affirmative. **Evidence:** hosted `1965362` passed replay, second-instance expiry and zero-order restart checks; earlier smoke passed one order under 20 concurrent redemption attempts. **Known trade-off:** cross-instance approval continuation asks for a fresh preview. **Revisit before release:** measure availability with multiple app instances and decide whether an encrypted durable capability store is warranted.

## Groq model choice

**Problem:** flexible food language needs a tool-capable provider without giving the model authority to place an order. **Choice:** the optional Groq adapter can propose only a bounded catalogue search; the controller validates it and makes the MCP call. The configured default is `openai/gpt-oss-20b`; the account's model-list endpoint returned that ID, and one live tool-call extraction succeeded in 723 ms. **Evidence:** the earlier `llama-3.3-70b-versatile` default returned `model_not_found` for this key; a targeted live call to `openai/gpt-oss-20b` returned a food phrase, and adapter unit tests pass. **Trade-off:** this is a narrow read-only model use, not yet full typed intent extraction or a measured official comparison. **Revisit when:** full scenario results and token/cost measurements permit a model selection based on quality, latency and spend.

## Workspace runtime

**Problem:** use a supported, reproducible server/web stack. **Choice:** Node 24, pnpm workspace, Fastify 5, MCP SDK v2.6 and React/Vite with pinned versions. **Evidence:** frozen install and Vite production build pass. **Revisit when:** clean install or production deployment reveals a compatibility issue.
