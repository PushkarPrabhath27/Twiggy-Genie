# Build status and verification matrix

This is the persistent execution record. `Pending` means no implementation or evidence is claimed yet.

| Requirement | Owner | State | Evidence | Next action / blocker |
|---|---|---|---|---|
| M1 identity and isolated persistence | Lead + data | Eval auth, profile invalidation, isolation and account auth basics verified | Hosted runs through `ee5252e` passed cookie signup/login/logout, CSRF denial and token isolation | Add expiry and revocation tests |
| M2 policy and commerce | Lead | Purchase, concurrency, idempotency, high-value and lifecycle basics verified | Hosted `f7d2704` passed price-change requote and expiry denial; prior runs passed two approvals, 20-way single placement, idempotent retry and lifecycle | Add deterministic race barriers and advanced edit paths |
| M3 remote MCP | Lead | HTTP SDK contract and full external Inspector journey verified | Public Inspector 2.20.0 invoked all eight tools with two bearers, purchase/cancellation, cross-user denial and allergen denial; hosted `d398b44` CI repeated it | Extend direct adversarial schema tests |
| M4 Genie conversation | Lead | SSE, durable turn gate and optional model search verified | Hosted `1965362` passed turn replay, second-instance expiry, owner-scoped order SSE and browser journey; live Groq `openai/gpt-oss-20b` typed search call succeeded | Full intent coverage and provider comparison pending |
| M5 product experience | Lead | Streamed purchase, profile edit and mobile cart keyboard paths verified | Six local Playwright viewport/focus tests passed; browser purchase selector fixed after CI exposed hidden mobile price match | Verify repaired purchase test in hosted CI, live tracking and failure recovery |
| M6 evaluation | Lead | Forty public multi-turn diagnostics observed; strict scoring blocked | Public run on `9c1a50c` observed 40/40, zero HTTP errors; 19 scorer tests pass; constrained delegated order case now passes a provisional check after a preview and approval | Add paired injection traces, reliable refusal/alternative judgment, model cost telemetry and broader task repair |
| G1 source data integrity | Data worker | Seed verified in hosted CI | Audit passes 120/3,000, CSV parity, IDs and spice histogram; hosted PostgreSQL migration, two seeds and count checks pass on `5eddfc1` | Add checksum/idempotency checks against persisted rows |
| G2 transaction safety | Lead | Partial hosted verification | Hosted `1965362` passed turn replay and restart expiry; `f7d2704` passed price change and preview expiry; earlier runs passed one order from 20 concurrent redemptions and distinct ₹2,860 second approval | Add deterministic race barriers and concurrent cancel/advance test |
| G3 release/reproducibility | Lead | Public repo, clean CI, Docker image and HTTPS hosting verified | Render free web and PostgreSQL deployed at `https://twiggy-genie-c98s.onrender.com`; `d398b44` CI passed and live external smoke passed 14 checks | Replace expiring free DB for lasting availability |
| Bonus: Hinglish | Chat worker | Bounded local implementation verified | Authenticated MCP chat tests cover veg, strict budget, known and unknown allergen phrases, and quantity edit; `pnpm test` passed | Repeat in hosted CI and public browser/API |
| Bonus: time-aware suggestions | Lead | Pending | — | After core flows pass |
| Bonus: voice | Lead | Pending | — | Only if browser support can be verified |
| Bonus: group ordering | Lead | Pending | — | Only if host/member isolation can be verified |

## Current blockers

- Docker, `psql`, and `pg_ctl` are unavailable on this machine; hosted CI PostgreSQL verifies migrations, two seeds, purchases and concurrency, but local DB testing remains unavailable.
- The full Inspector journey passed on the public service and in hosted CI. Strict official scoring is blocked by incomplete independent evidence and observed task misses. The paired deterministic description test establishes state invariance only; it does not exercise a model consuming poisoned content. Render's free PostgreSQL instance expires 2027-01-21 and its free web service spins down when idle.
- A post-deploy public reliability probe observed intermittent Cloudflare 502 responses with `x-render-routing: no-deploy` on MCP initialization even while Render reported live and `/health/ready` returned 200. A later 10-request initialization sample had one such 502; an eight-attempt SDK sample had four. The successful 14-check external smoke remains valid for its run, but the live edge instability is open and requires repeat observation or an alternate host. Safe smoke retries report their count and never retry an ambiguous cart increment.
