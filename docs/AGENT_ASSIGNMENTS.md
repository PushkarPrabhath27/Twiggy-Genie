# Agent assignments

| Role | Scope | State | Evidence / handoff |
|---|---|---|---|
| Lead | Integration, architecture, shared contracts and release | Active | Owns `main.mjs`, commerce and BUILD_STATUS |
| Data/persistence | Schema, migrations and deterministic seed | Implemented, unverified | `apps/server/db/migrations/0001_core.sql`, `scripts/db-seed.mjs`; PostgreSQL unavailable for verification |
| MCP | Authenticated Streamable HTTP and eight tools | Implemented, testing | `apps/server/src/mcp/*`; live HTTP test hangs |
| Web | Onboarding, chat, cart and order UI | Implemented, unverified | `apps/web/src/*`; Vite build passed, integration not run |
| Chat controller | Deterministic MCP client controller | Implemented, unverified | `apps/server/src/chat/controller.mjs`; process-local pending state is a release blocker |
| Evaluation | Independent inventory and scorer sensitivity | Implemented groundwork | `scripts/eval/*`, `docs/EVALUATION.md`; all original cases NOT_RUN |
| Dataset review | Archive and contract review | Completed | Archive hash and data inventory verified; MCP peer ranges inspected |

Single-writer scopes were used for files above. No worker has signed off a production integration.
