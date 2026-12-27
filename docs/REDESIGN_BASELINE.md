# UI redesign baseline

Captured on branch `feat/experience-redesign` before redesign source edits, at commit `351f2f7`.

## Verification

| Check | Result |
| --- | --- |
| `pnpm test:e2e -- --reporter=line` | 15 passed, 3 skipped, 0 failed (30.3 s). The skipped cases require `TWIGGY_PUBLIC_BASE` (two live captures) or `DATABASE_URL` (purchase). |
| `pnpm --filter @twiggy/web build` | Blocked before compilation: esbuild config loader reports `Cannot read directory "../../../..": Access is denied` and cannot resolve the Vite config in the OneDrive workspace. |
| `pnpm --filter @twiggy/web exec vite build --configLoader runner` | Passed: 28 modules transformed, 1.92 s. The runner loader avoids the esbuild config bundling failure; no app source changed for this workaround. |
| Baseline Vite dev server | Started with `pnpm --filter @twiggy/web exec vite --host 127.0.0.1 --port 5173 --strictPort --configLoader runner`. Playwright reused the running server. |

## Captures

The `docs/screenshots/redesign-before/` directory contains a 390px and 1440px viewport capture for each state: landing, onboarding city, onboarding city error, onboarding diet, onboarding budget, empty cart, empty Genie chat, auth login, and developer section. Each is a viewport screenshot at 900px height. The capture script deliberately showed no session token or invite code.

Other requested states need a working authenticated API session, transaction fixture, active voice permission, or live simulator: loading, listings, sort, hover, add, mini-cart, restaurant conflict, empty results, full cart, review, high-value review, each order status, minimised tracker, chat thinking/results/error, voice listening/transcript/denied, group host/member. They were not captured in this unauthenticated baseline; later phase captures should cover them when reachable.

## Observations

- Document width matched viewport at 390px and 1440px for every captured state. At 320px, `document.documentElement.scrollWidth` was 374px, 54px wider than the viewport. The narrow-screen developer table and filter/control rows contain wide descendants.
- The unauthenticated public page measured 4,015px tall at 390px and 2,873px at 1440px. The claimed ~11,000px authenticated listing height could not be measured without a session.
- The location pill says “Detecting your city…” indefinitely before a profile exists, yet its click action opens personalization instead of detection.
- The mobile header omits the visible API & MCP navigation link. The fixed Ask Genie launcher overlaps the onboarding card at 390px.
- Cart empty state is a static icon and text, with no immediate suggestion actions. The cart occupies the full mobile viewport and has substantial unused space.
- Both chat backdrop and close control expose the same `aria-label="Close Genie chat"`; a role/name locator matches two controls. The actual dialog close control remained operable.
- The hero counts showed 120 restaurants and 3,000 verified dishes before authenticated catalogue loading. These numbers should be checked against actual catalogue data rather than treated as measured counts.

These observations reflect only the pre-change UI. The baseline suite does not prove authenticated ordering or visual quality of states it did not reach.
