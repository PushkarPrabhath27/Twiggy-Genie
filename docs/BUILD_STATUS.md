# Build status and verification matrix

This is the persistent execution record. `Pending` means no implementation or evidence is claimed yet.

| Requirement | Owner | State | Evidence | Next action / blocker |
|---|---|---|---|---|
| M1 identity and isolated persistence | Lead | Implemented, unverified | Eval token and bearer lookup in `apps/server/src/main.mjs`; schema in `apps/server/db/migrations/0001_core.sql` | Run against PostgreSQL; add accounts, sessions, profile edits and isolation tests |
| M2 policy and commerce | Lead | Implemented, unverified | Five policy tests pass; `apps/server/src/commerce.mjs` builds | Run against PostgreSQL; implement complete edit/constraint/idempotency/lifecycle paths |
| M3 remote MCP | MCP worker | Local HTTP contract verified, broader checks pending | `pnpm test:mcp` passes 1/1: no bearer denied, eight tools listed, authenticated call preserves spice zero | Verify Inspector, all tool calls and direct adversarial cases |
| M4 Genie conversation | Product worker | Implemented baseline, unverified | MCP client controller in `apps/server/src/chat/controller.mjs` | Persist conversation/approval state, add streaming and model adapter, test dialogs |
| M5 product experience | Product worker | Implemented shell, unverified | `pnpm build` passes Vite bundle | Inspect browser and wire complete live flow/accessibility |
| M6 evaluation | Lead | Pending | — | Audit official intents and implement independent scorer |
| G1 source data integrity | Data worker | Audit verified; seed unverified | `pnpm data:audit` passes 120/3,000, CSV parity, IDs and spice histogram; ZIP SHA-256 matches expected `c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f` | Run migrations and seed twice against PostgreSQL |
| G2 transaction safety | Lead | Pending | — | Test replay, stale snapshot, double approval and concurrency |
| G3 release/reproducibility | Lead | Pending | Local `main` initialized; GitHub remote configured | Build clean install, CI and deployment evidence |
| Bonus: Hinglish | Lead | Pending | — | After core flows pass |
| Bonus: time-aware suggestions | Lead | Pending | — | After core flows pass |
| Bonus: voice | Lead | Pending | — | Only if browser support can be verified |
| Bonus: group ordering | Lead | Pending | — | Only if host/member isolation can be verified |

## Current blockers

- Docker, `psql`, and `pg_ctl` are unavailable on this machine; migration and commerce transactions have not run against PostgreSQL.
- Initial `pnpm test:mcp` hang was fixed by mounting the SDK handler through `toNodeHandler`; the one-case HTTP test now passes. Broad MCP behavior remains unverified.
- No end-to-end purchase, external MCP Inspector call, deployment, or evaluation metric is verified yet.
- Public release timing must be checked against authoritative challenge information before publication.
