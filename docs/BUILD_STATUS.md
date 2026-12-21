# Build status and verification matrix

This is the persistent execution record. `Pending` means no implementation or evidence is claimed yet.

| Requirement | Owner | State | Evidence | Next action / blocker |
|---|---|---|---|---|
| M1 identity and isolated persistence | Lead + data | Eval auth, profile invalidation and isolation basics verified; account auth testing | Hosted smoke on `bf220c9` verified profile edit invalidation; signup/login/logout with hashed sessions and CSRF guard now implemented | Run account cookie/CSRF smoke in hosted CI; add expiry and revocation tests |
| M2 policy and commerce | Lead | Purchase, concurrency and high-value basics verified; full scope in progress | Hosted smoke on `bf220c9` passed ₹2,860 two-stage approval and profile invalidation; `ca5a73e` passed 20 competing placements with one order | Test constraints, simulator, idempotency and other edit paths |
| M3 remote MCP | MCP worker | Local HTTP contract verified, Inspector pending | `pnpm test:mcp` passes 1/1: no bearer denied, all eight tools invoked, two bearer identities separated, malformed input and allergen denial checked | Verify external Inspector and live database tool behavior |
| M4 Genie conversation | Product worker | Implemented baseline, unverified | MCP client controller in `apps/server/src/chat/controller.mjs` | Persist conversation/approval state, add streaming and model adapter, test dialogs |
| M5 product experience | Product worker | Implemented shell, unverified | `pnpm build` passes Vite bundle | Inspect browser and wire complete live flow/accessibility |
| M6 evaluation | Lead | Pending | — | Audit official intents and implement independent scorer |
| G1 source data integrity | Data worker | Seed verified in hosted CI | Audit passes 120/3,000, CSV parity, IDs and spice histogram; hosted PostgreSQL migration, two seeds and count checks pass on `5eddfc1` | Add checksum/idempotency checks against persisted rows |
| G2 transaction safety | Lead | Pending | — | Test replay, stale snapshot, double approval and concurrency |
| G3 release/reproducibility | Lead | Pending | Local `main` initialized; GitHub remote configured | Build clean install, CI and deployment evidence |
| Bonus: Hinglish | Lead | Pending | — | After core flows pass |
| Bonus: time-aware suggestions | Lead | Pending | — | After core flows pass |
| Bonus: voice | Lead | Pending | — | Only if browser support can be verified |
| Bonus: group ordering | Lead | Pending | — | Only if host/member isolation can be verified |

## Current blockers

- Docker, `psql`, and `pg_ctl` are unavailable on this machine; hosted CI PostgreSQL verifies migrations, two seeds and one purchase smoke, but local DB testing remains unavailable.
- Initial `pnpm test:mcp` hang was fixed by mounting the SDK handler through `toNodeHandler`; the one-case HTTP test now passes. Broad MCP behavior remains unverified.
- One hosted HTTP purchase is verified. External MCP Inspector, deployment, full dialogue and official evaluation are not yet verified.
- Public release timing must be checked against authoritative challenge information before publication.
