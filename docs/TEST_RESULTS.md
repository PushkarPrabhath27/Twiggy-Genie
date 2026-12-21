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
| PostgreSQL migration + seed | Not run; Docker/psql/pg_ctl unavailable | BLOCKED |
| Official evaluation | 0/40 attempted, all NOT_RUN | BLOCKED; no score claimed |
| Browser E2E / accessibility | Not run | TODO |
| PostgreSQL CI smoke, `79344a5` | Migration, seed twice and 120/3,000 counts passed; placement failed `CART_CHANGED` on unchanged ₹272 preview | FAILED; root cause and local fix in `docs/FAILURE.md` |
| Snapshot regression | 2/2 passed: key order stable, equal-price ID swap invalidates preview | VERIFIED locally and hosted CI |
| PostgreSQL CI smoke, `5eddfc1` | Migration, seed twice, 120/3,000 counts, HTTP purchase, replay denial, cross-user denial, all checks and build passed | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50880045360) |
| Browser onboarding viewport | 4/4 Playwright checks at 320, 390, 768, 1440 px; desktop/mobile captures visually inspected | VERIFIED locally for empty/onboarding state |
| PostgreSQL CI smoke, `ca5a73e` | 20 simultaneous placement attempts persisted one order; previous purchase and seed gates passed | VERIFIED hosted for stated scope |
| Profile edit and high-value checkout, `bf220c9` | Hosted smoke passed: profile update invalidated preview; ten D0417 totalled ₹2,860, stage one replay denied and distinct stage two placed one order | VERIFIED hosted for stated scope; [run](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50881680480) |
| Account auth and cookie CSRF | Signup/login/logout and session module added; hosted HTTP smoke now includes cookie access, CSRF denial and logout | PENDING hosted result |
