# Build status and verification matrix

This is the persistent execution record. `Pending` means no implementation or evidence is claimed yet.

| Requirement | Owner | State | Evidence | Next action / blocker |
|---|---|---|---|---|
| M1 identity and isolated persistence | Lead + data | Eval auth, profile invalidation, isolation and account auth basics verified | Hosted runs through `ee5252e` passed cookie signup/login/logout, CSRF denial and token isolation | Add expiry and revocation tests |
| M2 policy and commerce | Lead | Purchase, concurrency and high-value basics verified; full scope in progress | Hosted smoke on `bf220c9` passed ₹2,860 two-stage approval and profile invalidation; `ca5a73e` passed 20 competing placements with one order | Test constraints, simulator, idempotency and other edit paths |
| M3 remote MCP | MCP worker | Local HTTP contract verified, Inspector pending | `pnpm test:mcp` passes 1/1: no bearer denied, all eight tools invoked, two bearer identities separated, malformed input and allergen denial checked | Verify external Inspector and live database tool behavior |
| M4 Genie conversation | Lead | Baseline HTTP MCP dialogue tested; SSE streaming gate pending | Chat safety test passes mixed-consent, allergen, strict cap, missing item, quantity and vegan assertions; SSE endpoint and web reader added locally | Verify hosted streaming, persist conversation/approval state, add model adapter and full dialogs |
| M5 product experience | Lead | Purchase and profile edit browser paths verified | Hosted `e97e2b1` passed budget edit invalidating open preview, then fresh preview and purchase; earlier viewport checks pass | Verify SSE in browser; add accessibility, live tracking, failure and recovery states |
| M6 evaluation | Lead | 40 initial turns attempted; strict scoring blocked | Hosted `ee5252e` ran 40/40 initial turns; runner now exits 2 and marks `BLOCKED_UNSCORED` because it does not collect full independent facts | Implement full scenario traces and independent scoring; never report attempted as passed |
| G1 source data integrity | Data worker | Seed verified in hosted CI | Audit passes 120/3,000, CSV parity, IDs and spice histogram; hosted PostgreSQL migration, two seeds and count checks pass on `5eddfc1` | Add checksum/idempotency checks against persisted rows |
| G2 transaction safety | Lead | Partial hosted verification | Hosted `9af3c42` passed all five ordered simulator statuses; `eb42fcf` passed same-key retry, changed-payload rejection, constraint invalidation, one order from 20 concurrent redemptions, replay denial and distinct ₹2,860 second approval | Add deterministic race barriers, expiry and price-change cases |
| G3 release/reproducibility | Lead | Public repo, clean CI and Docker image verified; external hosting blocked | Hosted `d5e054c` Docker image build passed; Railway sign-in succeeded but `railway up -y` stopped because the trial expired before project creation | External deploy needs a Railway plan or another hosting account |
| Bonus: Hinglish | Lead | Pending | — | After core flows pass |
| Bonus: time-aware suggestions | Lead | Pending | — | After core flows pass |
| Bonus: voice | Lead | Pending | — | Only if browser support can be verified |
| Bonus: group ordering | Lead | Pending | — | Only if host/member isolation can be verified |

## Current blockers

- Docker, `psql`, and `pg_ctl` are unavailable on this machine; hosted CI PostgreSQL verifies migrations, two seeds, purchases and concurrency, but local DB testing remains unavailable.
- Initial `pnpm test:mcp` hang was fixed by mounting the SDK handler through `toNodeHandler`; the one-case HTTP test now passes. Broad MCP behavior remains unverified.
- External MCP Inspector, deployment, full dialogue and strict official scoring are not yet verified.
