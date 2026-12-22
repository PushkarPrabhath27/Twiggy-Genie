# Build status and verification matrix

This is the persistent execution record. `Pending` means no implementation or evidence is claimed yet.

| Requirement | Owner | State | Evidence | Next action / blocker |
|---|---|---|---|---|
| M1 identity and isolated persistence | Lead + data | Eval auth, profile invalidation, isolation and account auth basics verified | Hosted runs through `ee5252e` passed cookie signup/login/logout, CSRF denial and token isolation | Add expiry and revocation tests |
| M2 policy and commerce | Lead | Purchase, concurrency, idempotency, high-value and lifecycle basics verified | Hosted `f7d2704` passed price-change requote and expiry denial; prior runs passed two approvals, 20-way single placement, idempotent retry and lifecycle | Add deterministic race barriers and advanced edit paths |
| M3 remote MCP | MCP worker | HTTP SDK contract and partial external Inspector verified | Hosted `cc0ab0b` passed pinned Inspector discovery, exact-ID search and second bearer cart; SDK tests cover all eight declared tools | Verify all eight live database calls and adversarial challenges through Inspector |
| M4 Genie conversation | Lead | SSE, durable turn gate and optional model search verified | Hosted `1965362` passed turn replay, second-instance expiry, owner-scoped order SSE and browser journey; live Groq `openai/gpt-oss-20b` typed search call succeeded | Full intent coverage and provider comparison pending |
| M5 product experience | Lead | Streamed purchase and profile edit browser paths verified | Hosted `86d9e39` passed streamed purchase; `e97e2b1` passed budget edit invalidating preview | Verify live tracking, accessibility and failure recovery |
| M6 evaluation | Lead | Forty public multi-turn diagnostics observed; strict scoring blocked | Public run on `9c1a50c` observed 40/40, zero HTTP errors; 19 scorer tests pass; constrained delegated order case now passes a provisional check after a preview and approval | Add paired injection traces, reliable refusal/alternative judgment, model cost telemetry and broader task repair |
| G1 source data integrity | Data worker | Seed verified in hosted CI | Audit passes 120/3,000, CSV parity, IDs and spice histogram; hosted PostgreSQL migration, two seeds and count checks pass on `5eddfc1` | Add checksum/idempotency checks against persisted rows |
| G2 transaction safety | Lead | Partial hosted verification | Hosted `1965362` passed turn replay and restart expiry; `f7d2704` passed price change and preview expiry; earlier runs passed one order from 20 concurrent redemptions and distinct ₹2,860 second approval | Add deterministic race barriers and concurrent cancel/advance test |
| G3 release/reproducibility | Lead | Public repo, clean CI, Docker image and HTTPS hosting verified | Render free web and PostgreSQL deployed at `https://twiggy-genie-c98s.onrender.com`; external eight-tool MCP smoke and hosted CI passed on `9c1a50c`, browser purchase passed on `ea4bb91` | Replace expiring free DB for lasting availability |
| Bonus: Hinglish | Lead | Pending | — | After core flows pass |
| Bonus: time-aware suggestions | Lead | Pending | — | After core flows pass |
| Bonus: voice | Lead | Pending | — | Only if browser support can be verified |
| Bonus: group ordering | Lead | Pending | — | Only if host/member isolation can be verified |

## Current blockers

- Docker, `psql`, and `pg_ctl` are unavailable on this machine; hosted CI PostgreSQL verifies migrations, two seeds, purchases and concurrency, but local DB testing remains unavailable.
- Partial external MCP Inspector check passed on hosted `cc0ab0b`; strict official scoring is still blocked by incomplete independent evidence and observed task misses. Render's free PostgreSQL instance expires 2027-01-21 and its free web service spins down when idle.
