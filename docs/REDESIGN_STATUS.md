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
| Phase 0: experience bugs and factual claims | Verified locally; Git checkpoint pending | Branch CI and later live redeploy |
| Design tokens, fonts, motion, component split | Pending | Build, contrast, reduced motion, browser inspection |
| Header, hero, onboarding, loading | Pending | Responsive screenshots and interactions |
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

## Current assignments

- Root: integration, CSS, assets, status and release.
- Phase 0 main fix agent: transaction recovery, SSE sequence, scroll, group selection and search composition in `main.jsx`.
- Phase 0 tests agent: browser regressions and 390px/1440px fixture captures.
- Independent review agent: adversarial browser tests and review record.

## Next executable action

Inspect refreshed group-picker screenshot, then review/stage Phase 0 files, scan for secrets, commit, push the feature branch, and inspect branch CI. Begin the component split and token migration only after the checkpoint.
