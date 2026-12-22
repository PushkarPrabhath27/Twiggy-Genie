# Task queue

Status reflects evidence in the working tree as of 2026-12-21. `VERIFIED` is reserved for passed checks.

| Priority | Task | Owner | Status | Dependency / evidence |
|---|---|---|---|---|
| P0 | Start PostgreSQL, migrate, seed twice, verify 120/3,000 and stable IDs | Lead + data | VERIFIED hosted | GitHub Actions `ca5a73e` passed migrations, two seeds and exact counts; local Docker remains unavailable |
| P0 | Verify all MCP tool behaviors, Inspector and adversarial calls | MCP | IN_PROGRESS | One live HTTP SDK test passes with bearer denial, eight-tool discovery and authenticated search |
| P0 | Run direct API policy and transaction tests | Lead | TODO | Requires PostgreSQL |
| P0 | Integrate `/api/chat` with persisted conversation and approval state | Lead | IN_PROGRESS | Controller exists, in-memory pending state only |
| P1 | Connect frontend profile, cart, preview, place, tracking contracts | Lead | VERIFIED hosted for basic purchase | `adb3d7a` browser run passed profile → chat add → preview → place → track; expand state coverage |
| P1 | Implement live official 40-intent lane and emit per-case traces | Evaluation | BLOCKED | Evaluation inventory/scorer groundwork exists; DB/MCP lane absent |
| P1 | Complete deterministic regression and race suite | Assurance | TODO | Requires runnable service/database |
| P2 | Docker/CI and clean install verification | Lead | CI verified; clean clone pending | Hosted PostgreSQL 18.1 migration, seed twice, purchase and browser run passed |
| P2 | Browser, mobile, keyboard and accessibility inspection | Lead | PARTIAL | 4 viewport checks and one full browser purchase pass; keyboard, axe and recovery pending |
| P2 | Verify challenge publication timing and push reviewed repository | Lead | PARTIAL | Public GitHub repo is pushed; published challenge date window matches repo creation in IST, personal unlock timestamp remains unknown |
