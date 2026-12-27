# Build status and verification matrix

This is the persistent execution record. `Pending` means no implementation or evidence is claimed yet.

## Current takeover checkpoint (2026-12-26)

The table below is an earlier implementation checkpoint. For the current deployment, database and CI claims use `docs/HANDOFF.md`; for the active UI brief, see `docs/REDESIGN_STATUS.md` and `docs/REDESIGN_BASELINE.md`. The previous Render PostgreSQL expiry and local edge probe notes below describe an older hosting arrangement and should not be treated as the current Supabase configuration.

- Branch: `feat/experience-redesign` from clean `main` commit `351f2f7`.
- Existing production readiness check: `/health/ready` returned HTTP 200 with `{ "ok": true }` before this branch was deployed.
- Phase 0 baseline: 15 Playwright passed, 3 skipped; 21 server unit passed, 2 PostgreSQL dependent skipped. OneDrive blocked default Vite esbuild config loading; web scripts now use Vite's runner config loader and `pnpm build` passes.
- Phase 0 corrections passed local gates: `pnpm build` (28 Vite modules), server tests (22 passed, 2 PostgreSQL dependent skips), full Playwright (35 passed, 3 expected skips, 0 failed), and independent adversarial browser cases (6 passed). Ten fixture screenshots at 390px and 1440px are in `docs/screenshots/redesign-phase0/`; see `docs/REDESIGN_PHASE0_EVIDENCE.md`.
- Phase 1–8 visual and motion work, release merge, CI and live deployment verification remain pending.

| Requirement | Owner | State | Evidence | Next action / blocker |
|---|---|---|---|---|
| M1 identity and isolated persistence | Lead + data | Eval auth, profile invalidation, isolation and account auth basics verified | Hosted runs through `ee5252e` passed cookie signup/login/logout, CSRF denial and token isolation | Add expiry and revocation tests |
| M2 policy and commerce | Lead | Purchase, concurrency, idempotency, high-value and lifecycle basics verified | Hosted `f7d2704` passed price-change requote and expiry denial; prior runs passed two approvals, 20-way single placement, idempotent retry and lifecycle | Add deterministic race barriers and advanced edit paths |
| M3 remote MCP | Lead | HTTP SDK contract and full external Inspector journey verified | Public Inspector 2.20.0 invoked all eight tools with two bearers, purchase/cancellation, cross-user denial and allergen denial; hosted `d398b44` CI repeated it | Extend direct adversarial schema tests |
| M4 Genie conversation | Lead | SSE, durable turn gate and optional model search verified; explicit cart edits locally verified | Hosted `1965362` passed turn replay, second-instance expiry, owner-scoped order SSE and browser journey; live Groq `openai/gpt-oss-20b` typed search call succeeded; local `node --test apps/server/test/chat.test.mjs` passed set/remove, duplicate-name clarification and version fence at `0256552` plus working tree | Full intent coverage, atomic swaps and provider comparison pending |
| M5 product experience | Lead | Streamed purchase, profile edit and mobile cart keyboard paths verified | Six local Playwright viewport/focus tests passed; browser purchase selector fixed after CI exposed hidden mobile price match | Verify repaired purchase test in hosted CI, live tracking and failure recovery |
| M6 evaluation | Lead | Forty public multi-turn diagnostics observed; strict scoring blocked | Public run on `9c1a50c` observed 40/40, zero HTTP errors; 19 scorer tests pass; constrained delegated order case now passes a provisional check after a preview and approval | Add paired injection traces, reliable refusal/alternative judgment, model cost telemetry and broader task repair |
| G1 source data integrity | Data worker | Verified in hosted CI | Audit passes 120/3,000, CSV parity, IDs and spice histogram; hosted PostgreSQL migrations (`0001–0008`), repeated seeding and count checks pass through CI #48 (`b60e5f1`) | Add checksum/idempotency checks against persisted rows |
| G2 transaction safety | Lead | Verified in hosted CI | Hosted CI #48 (`b60e5f1`) passed `smoke-races.mjs`, `smoke-injection.mjs`, paired counterfactuals, turn replay, restart expiry, price-change requote, preview expiry, 20-way single placement and distinct ₹2,860 second approval | Add deterministic race barriers and concurrent cancel/advance test |
| G3 release/reproducibility | Lead | Verified on Render & CI | Public repo, clean CI #48 (`b60e5f1`), Docker image build and HTTPS Render hosting at `https://twiggy-genie-c98s.onrender.com`; `smoke-public.mjs` passed 15/15 checks with 0 retries | Replace expiring free DB (2027-01-21) for lasting availability |
| Bonus: Hinglish | Chat worker | Verified in CI & local tests | Authenticated MCP chat tests cover veg, strict budget, known and unknown allergen phrases, and quantity edit; `pnpm test` passed in CI #48 | Expand phrasing coverage and public browser checks |
| Bonus: time-aware suggestions | Lead | Implemented | Pure `mealTimeContext` (`apps/server/src/chat/time-context.mjs`, `Asia/Kolkata`) wired into `apps/server/src/chat/controller.mjs` for IST time-of-day suggestions | Add dedicated unit/E2E time-window assertions |
| Bonus: voice | UI | Implemented & locally verified | Browser `SpeechRecognition` input (editable, never auto-sent, continuous listening) and `speechSynthesis` reply playback; mocked Playwright tests and web build pass | Verify native browser permission/transcription on deployed HTTPS app; accuracy remains unmeasured |
| Bonus: group ordering | Commerce + UI | Verified in CI (migrations `0007–0008`) | CI #48 (`b60e5f1`) passed migrations `0007–0008` and DB-backed group tests; UI supports `/?group=<invite>` shareable link auto-join and host/member proposal safety checks | Run live two-browser end-to-end check on deployed Render URL |

## Current blockers

- Docker, `psql`, and `pg_ctl` are unavailable on this machine; hosted CI PostgreSQL verifies migrations, two seeds, purchases and concurrency, but local DB testing remains unavailable.
- The full Inspector journey passed on the public service and in hosted CI. Strict official scoring is blocked by incomplete independent evidence and observed task misses. The paired deterministic description test establishes state invariance only; it does not exercise a model consuming poisoned content. Render's free PostgreSQL instance expires 2027-01-21 and its free web service spins down when idle.
- A post-deploy public reliability probe observed intermittent Cloudflare 502 responses with `x-render-routing: no-deploy` on MCP initialization even while Render reported live and `/health/ready` returned 200. A later 10-request initialization sample had one such 502; an eight-attempt SDK sample had four. The successful 14-check external smoke remains valid for its run, but the live edge instability is open and requires repeat observation or an alternate host. Safe smoke retries report their count and never retry an ambiguous cart increment.
