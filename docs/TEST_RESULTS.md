# Test results

| Command / check | Observed result | Classification |
|---|---|---|
| `pnpm install --frozen-lockfile` | Passed after enabling esbuild build scripts | VERIFIED locally |
| `pnpm data:audit` | Passed: hash, 120 restaurants, 3,000 dishes, 40 intents, six cities, IDs, 25/restaurant, CSV parity, spice histogram | VERIFIED locally |
| `pnpm --filter @twiggy/policy test` | 5/5 passed | VERIFIED locally |
| `pnpm exec vite build` in `apps/web` | Passed | VERIFIED locally |
| `node --check apps/server/src/chat/controller.mjs` | Passed | VERIFIED locally |
| MCP SDK imports | `Client` and `StreamableHTTPClientTransport` loaded | VERIFIED locally |
| `pnpm test:mcp` | 1/1 real HTTP SDK test passed: no bearer 401, eight-tool list, authenticated search | VERIFIED locally for this scope |
| PostgreSQL migration + seed | Hosted CI migrated PostgreSQL 18.1, seeded twice and verified 120/3,000 rows | VERIFIED hosted; unavailable locally |
| Official initial-turn diagnostic, `ee5252e` | 40/40 turns attempted, 0 HTTP errors; strict score NOT_COMPUTABLE because full outcomes were not independently scored | BLOCKED_UNSCORED; no pass rate claimed |
| Browser onboarding viewport | 4/4 Playwright checks at 320, 390, 768 and 1440 px | VERIFIED for onboarding only |
| PostgreSQL CI smoke, `79344a5` | Migration, seed twice and 120/3,000 counts passed; placement failed `CART_CHANGED` on unchanged ₹272 preview | FAILED; root cause and local fix in `docs/FAILURE.md` |
| Snapshot regression | 2/2 passed: key order stable, equal-price ID swap invalidates preview | VERIFIED locally and hosted CI |
| PostgreSQL CI smoke, `5eddfc1` | Migration, seed twice, 120/3,000 counts, HTTP purchase, replay denial, cross-user denial, all checks and build passed | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50880045360) |
| Browser onboarding viewport | 4/4 Playwright checks at 320, 390, 768, 1440 px; desktop/mobile captures visually inspected | VERIFIED locally for empty/onboarding state |
| PostgreSQL CI smoke, `ca5a73e` | 20 simultaneous placement attempts persisted one order; previous purchase and seed gates passed | VERIFIED hosted for stated scope |
| Profile edit and high-value checkout, `bf220c9` | Hosted smoke passed: profile update invalidated preview; ten D0417 totalled ₹2,860, stage one replay denied and distinct stage two placed one order | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50881680480) |
| Account auth and cookie CSRF | Signup/login/logout, cookie rotation, CSRF denial and logout passed hosted run `50882513034` | VERIFIED hosted for stated scope |
| Baseline chat safety | 1 HTTP-backed MCP chat test passed mixed consent, allergy exclusion, strict cap, missing item, quantity words and vegan clarification | VERIFIED locally for stated scope |
| Workspace test command | `pnpm test` passed after data audit path correction; server 5/5 and policy 5/5 | VERIFIED locally |
| Constraint and diet hosted smoke, `80e4e78` | PostgreSQL run passed preview invalidation on constraint edit and rejected profile diet relaxation | VERIFIED hosted; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50972540626) |
| Browser purchase journey, `adb3d7a` | Hosted Playwright passed profile creation, chat add D2114, ₹272 preview, explicit approval and tracking; onboarding viewports 4/4 | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50972989256) |
| Idempotent placement and latest-order chat, `eb42fcf` | Hosted smoke passed same-key receipt retry, changed-payload denial and authenticated MCP chat tracking of the latest owned order | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50973657710) |
| Deployment image, `d5e054c` | Hosted CI built the Dockerfile after fresh checkout, frozen install, hash-verified archive download and web build | VERIFIED hosted image build; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50974218986) |
| Simulator lifecycle, `9af3c42` | Hosted PostgreSQL smoke passed PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED with event sequence 1–5 | VERIFIED hosted; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50974597365) |
| Cancellation survival, `d1a9b83` | Hosted smoke cancelled an early order twice and verified the worker left its status and two-event history unchanged | VERIFIED hosted; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50974713223) |
| Profile edit browser path, `e97e2b1` | Hosted Playwright changed budget after preview, saw approval clear, made a fresh preview and placed the order | VERIFIED hosted; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50975108996) |
| SSE chat stream and mixed consent, `86d9e39` | Hosted HTTP smoke received status, delta and result events; Playwright purchased through streamed chat; mixed “yes, but make it two” edited cart with zero orders | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50975804674) |
| Preview price drift and expiry, `f7d2704` | Hosted PostgreSQL changed D2114 from ₹272 to ₹273 before redemption and received `CART_CHANGED`; forced expiry returned `PREVIEW_EXPIRED` | VERIFIED hosted; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50976319272) |
| Durable conversation turns and order SSE, `1965362` | Hosted PostgreSQL passed serialized turn replay, second-instance stale approval expiry, owner-scoped SSE replay, eight injection rows, tests, build, Docker image and browser journey | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51022579864) |
| External MCP Inspector, `cc0ab0b` | Hosted pinned Inspector 2.20.0 CLI passed eight-tool discovery, exact-ID search and second bearer cart; remaining Docker and browser steps also passed | VERIFIED for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51023395959) |
| Live Groq search planner | One `openai/gpt-oss-20b` tool-call extraction returned “vegetarian paneer biryani Bengaluru” in 723 ms on the workstation; prior model ID returned HTTP 404 | VERIFIED single live provider call; no accuracy, usage or full-task metric claimed |
| Acceptance commands, `85cdf46` | `accept:offline` passed catalogue audit, checks, tests, scorer sensitivity and build; `accept:release` exited 1 with four missing external gates | VERIFIED local gate behavior; release remains blocked |
