# Execution queue

Updated 2026-12-23. `VERIFIED` means the stated evidence passed; remaining acceptance work stays open in [BUILD_STATUS](BUILD_STATUS.md).

| Priority | Task | Owner | State | Evidence / exact next action |
|---|---|---|---|---|
| P0 | PostgreSQL, seed and lifecycle | Lead | VERIFIED hosted | `d398b44` CI migrated 0001–0006, seeded 120/3,000 and passed purchase/simulator tests; keep monitoring free DB expiry. |
| P0 | Eight authenticated MCP tools | Lead | VERIFIED hosted and external | Pinned Inspector 2.20.0 called all eight tools and denial cases; add Inspector expiry, stale edit and second-stage challenge. |
| P0 | Direct policy and transaction security | Lead | VERIFIED for tested scope | CI passes 20-way one-order race, price drift, expiry, replay and cross-user denial; add deterministic cancel/advance race and stage-two restart check. |
| P0 | Genie conversation and approval | Lead | PARTIAL | Durable turn replay, streaming and explicit approvals pass; pending capability remains process local. Expand contextual swaps and no-match negotiation. |
| P1 | Frontend purchase and mobile accessibility | UI | PARTIAL | Hosted browser purchase and seven local viewport/dialog tests pass; inspect live tracking, errors and offline recovery. |
| P1 | Official 40-case evaluation | Evaluation | BLOCKED_INCOMPLETE_ORACLE | Public `9c1a50c` run observed 40/40, zero HTTP errors; run latest revision after deployment, complete independent counterfactual/refusal judgments and report only measured scores. |
| P1 | Paired dataset injection checks | Evaluation | PARTIAL | Hosted deterministic state invariance passes all eight rows; model exposure and strict official injection expectation remain unverified. |
| P1 | Render routing reliability | Lead | OPEN | Intermittent Cloudflare 502 carried `x-render-routing: no-deploy` after deployment; successful later smoke had zero retries. Repeat bounded public probes and consider another free host if persistent. |
| P2 | Voice ordering | UI | PARTIALLY_VERIFIED | Four stubbed speech-recognition Playwright tests and web build pass; verify native permission and transcript on deployed HTTPS. |
| P2 | Group ordering | Commerce + UI | IMPLEMENTED_UNVERIFIED | CI #43 passed initial DB test; reviewer found participant-policy and stale-preview gaps. Correction now has 0008, shared safety checks and a compact UI; 2 group DB tests skip locally, 2 stubbed browser tests pass. Require hosted CI and real two-browser test before claiming bonus. |
| P2 | Model usage and comparison | AI | PARTIAL | Provider tokens are now captured when reported; cost and full-task comparison remain unknown. |
| P2 | Release documentation and evidence | Lead | PARTIAL | CI, Render, screenshots and test matrix are published; update final revision, run acceptance gate and verify repository timing against authoritative unlock evidence. |
