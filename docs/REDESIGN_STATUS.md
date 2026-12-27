# Experience redesign execution and verification

Branch: `feat/experience-redesign` (started from `351f2f7`). Source of truth: the user supplied UI redesign brief in the local attachment. The attachment itself is private and is not committed.

## Baseline

| Check | Observed result |
| --- | --- |
| Server unit tests | 21 passed, 2 PostgreSQL dependent tests skipped, 0 failed |
| Existing Playwright suite | 15 passed, 3 skipped, 0 failed, using a manually started Vite server with `--configLoader runner` |
| Frontend production build | Passed with `vite build --configLoader runner` (28 modules, 1.92 s) |
| Default Vite config loading | Fixed by using Vite's `--configLoader runner` in web package scripts; workspace `pnpm build` now passes |
| Before screenshots | 18 captures at 390px/1440px in `docs/screenshots/redesign-before/`; see `docs/REDESIGN_BASELINE.md` |
| Static asset MIME | Server test passes for JPEG, WebP, WOFF and WOFF2 |
| Production readiness before redesign deployment | `GET https://twiggy-genie-c98s.onrender.com/health/ready` returned HTTP 200 with `{ "ok": true }` after Render cold start; this is the existing deployed version |

## Execution matrix

| Area | State | Verification needed |
| --- | --- | --- |
| Phase 0: experience bugs and factual claims | Verified locally; pushed as `52f3346`; branch CI #68 passed | Later live redeploy |
| Design tokens, fonts, motion, component split | Phase 1 in progress; foundation and partial extraction pass focused gates | Full regression, contrast audit, remaining component split |
| Header, hero, onboarding, loading | Phase 2 partial: splash, floating header/mobile nav and hero verified locally; onboarding/loading remain | Branch CI after push, remaining Phase 2 work |
| Restaurants, cart, checkout | Pending | Safe order workflow and real catalogue data |
| Genie chat and voice | Pending | Streaming, scroll, microphone fallback, keyboard |
| Order tracking | Pending | Real SSE events, lifecycle, deduplication |
| Group ordering, account, API docs, footer | Pending | Functional and accessibility checks |
| Release and live deployment | Pending | Clean build, CI, live desktop/mobile and API verification |

## Initial audit findings

Initial defects are implemented as Phase 0 repairs. Independent review reopened edge cases around interrupted cart replacement, out-of-order SSE, scroll drag detection, dish picker selection, and conflict dialog keyboard behavior. They remain open until regression tests and final phase gates pass.

Latest full Phase 0 browser run scheduled 38 cases: 31 passed, 3 skipped, 4 failed. Two failures are chat follow/new-reply assertions; one is conflict initial focus; one is an ambiguous test locator for the Dosa sticker. The test-only locator and focus timing are under review. Independent SSE ordering and lost-response cart recovery tests passed in that run. This is an interim result, not a release gate.

After corrections, focused chat cases passed 2/2 and conflict keyboard focus passed 1/1. The complete workspace `pnpm build` passed again (28 Vite modules, 7.50 s). Independent adversarial and full browser suites then ran sequentially to avoid test artifact collisions.

Final local browser gate: **35 passed, 3 expected skips, 0 failed** from 38 scheduled cases (1.5 min). Independent adversarial suite: **6 passed, 0 failed**. Server tests: **22 passed, 2 PostgreSQL-dependent skips, 0 failed**. The skipped browser cases require live capture configuration or local `DATABASE_URL`; CI with PostgreSQL remains a required verification after push.

All 10 Phase 0 fixture captures (listing, empty results, conflict, cart review, group picker at 390px and 1440px) are saved under `docs/screenshots/redesign-phase0/`. Root visually inspected the listing, conflict and cart review captures. These are fixture-backed UI evidence, not live database screenshots.

## Asset preparation

Four self-hosted WOFF2 subsets and their OFL licenses were retrieved from official Google Fonts and upstream license sources. The 18 existing JPEGs were also converted to WebP without replacing the originals. Measured total image bytes decreased from 1,577,901 to 880,290 (44.2% fewer bytes); visual inspection and wiring are pending.

## Phase 1 foundation checkpoint (`56600c7`, pushed)

The ten brief palette tokens, locally hosted Bricolage Grotesque and DM Sans, bright browsing theme, plum Genie theme, and WebP derivatives were pushed in `56600c7`. Pure cart/chat/catalogue helpers and GroupPanel were extracted. Fresh 390px and 1440px landing captures are under `docs/screenshots/redesign-phase1/`. The WebP set is wired into the catalogue. The broader interface redesign remains incomplete.

Current local gates: `pnpm build` passed (33 Vite modules); latest full Playwright **41 passed, 3 expected skipped, 0 failed** from 44 scheduled, after the WebP and clipboard fixes; focused Phase 1 + group browser tests **10/10 passed**; server tests **22 passed, 2 PostgreSQL-dependent skipped, 0 failed**. Branch CI #68 passed for Phase 0, and CI #69 passed for committed Phase 1 foundation `56600c7`. A mistaken `pnpm test --filter @twiggy/server` invocation failed because the filter was forwarded to Node; the corrected `pnpm --filter @twiggy/server test` passed. See `HANDOFF_TO_ANTIGRAVITY.md` for complete recovery details.

## Current assignment and next action

Root owns integration, CSS, tests, documentation, and release. Specialist agents contributed Phase 0 reviews and Phase 1 extraction/assets/tests; their most recent turns reached platform limits. Run the full browser suite after the current style/component edits, inspect listing/cart/chat captures at 390px and 1440px, correct visual/behavioral defects, then checkpoint only verified Phase 1 work. Continue the remaining phases from the user UI brief and verify deployment after merge.

## Phase 2 partial gate

Three additional specialists implemented the splash, floating header/mobile navigation and hero; a fourth independently reviewed browser behavior. The reviewer found an accessible group share modal defect and unsupported spice-enforcement copy. Both were corrected and the modal regression passed. A blank-page runtime error from a new JSX import was also caught in the browser and corrected. The initial splash DOM removal exceeded 900ms under parallel CPU load; the current CSS fallback visibly hides by 750ms, with DOM cleanup later. See `docs/REDESIGN_PHASE2_EVIDENCE.md`.

Latest gates after all fixes: `pnpm build` passed (38 web modules), server tests **22 passed, 2 PostgreSQL-dependent skipped**, full Playwright **51 passed, 3 expected skipped, 0 failed** (54 scheduled). Repeated splash checks passed **9/9**. First-load and landing captures at 390px/1440px are under `docs/screenshots/redesign-phase2/`. Phase 2 work is still in the working tree until the next commit; no new live deployment has been verified.
