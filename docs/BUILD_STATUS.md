# Build status and verification matrix

This is the persistent execution record. `Pending` means no implementation or evidence is claimed yet.

| Requirement | Owner | State | Evidence | Next action / blocker |
|---|---|---|---|---|
| M1 identity and isolated persistence | Lead + data | Eval auth, profile invalidation, isolation and account auth basics verified | Hosted runs through `ee5252e` passed cookie signup/login/logout, CSRF denial and token isolation | Add expiry and revocation tests |
| M2 policy and commerce | Lead | Purchase, concurrency, idempotency, high-value and lifecycle basics verified | Hosted `f7d2704` passed price-change requote and expiry denial; prior runs passed two approvals, 20-way single placement, idempotent retry and lifecycle | Add deterministic race barriers and advanced edit paths |
| M3 remote MCP | MCP worker | HTTP SDK contract verified; Inspector check pending | `pnpm test:mcp` covers bearer denial, eight tools, two identities and malformed input; `cc0ab0b` adds a pinned external Inspector CI check | Verify Inspector run and every live database tool behavior |
| M4 Genie conversation | Lead | SSE and durable turn gate verified | Hosted `1965362` passed turn replay, second-instance expiry, owner-scoped order SSE and browser journey; streamed mixed consent passed earlier | Model adapter and full dialogs pending |
| M5 product experience | Lead | Streamed purchase and profile edit browser paths verified | Hosted `86d9e39` passed streamed purchase; `e97e2b1` passed budget edit invalidating preview | Verify live tracking, accessibility and failure recovery |
| M6 evaluation | Lead | 40 initial turns attempted; strict scoring blocked | Hosted `ee5252e` ran 40/40 initial turns; runner now exits 2 and marks `BLOCKED_UNSCORED` because it does not collect full independent facts | Implement full scenario traces and independent scoring; never report attempted as passed |
| G1 source data integrity | Data worker | Seed verified in hosted CI | Audit passes 120/3,000, CSV parity, IDs and spice histogram; hosted PostgreSQL migration, two seeds and count checks pass on `5eddfc1` | Add checksum/idempotency checks against persisted rows |
| G2 transaction safety | Lead | Partial hosted verification | Hosted `1965362` passed turn replay and restart expiry; `f7d2704` passed price change and preview expiry; earlier runs passed one order from 20 concurrent redemptions and distinct ₹2,860 second approval | Add deterministic race barriers and concurrent cancel/advance test |
| G3 release/reproducibility | Lead | Public repo, clean CI and Docker image verified; external hosting blocked | Hosted `d5e054c` Docker image build passed; Railway sign-in succeeded but `railway up -y` stopped because the trial expired before project creation | External deploy needs a Railway plan or another hosting account |
| Bonus: Hinglish | Lead | Pending | — | After core flows pass |
| Bonus: time-aware suggestions | Lead | Pending | — | After core flows pass |
| Bonus: voice | Lead | Pending | — | Only if browser support can be verified |
| Bonus: group ordering | Lead | Pending | — | Only if host/member isolation can be verified |

## Current blockers

- Docker, `psql`, and `pg_ctl` are unavailable on this machine; hosted CI PostgreSQL verifies migrations, two seeds, purchases and concurrency, but local DB testing remains unavailable.
- External MCP Inspector check is running in CI for `cc0ab0b`; deployment, full dialogue and strict official scoring are not yet verified.
