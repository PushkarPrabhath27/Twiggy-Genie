# Twiggy Genie — handoff to Antigravity

**Checkpoint:** 27 December 2026, during Codex Phase 1/2 of the user-requested experience redesign. This is a recovery record, not a claim that the redesign is finished. Read the entire user-supplied UI brief at `C:\Users\pushk\Downloads\Twiggy Genie Codex UI prompt.md` before changing files. The original competition/master brief is `C:\Users\pushk\OneDrive\Documents\Twiggy Genie\Twiggy-Genie-Codex-Portfolio.md`; treat both as user-authorized specifications. Do not commit either private attachment or any secret.

## 1. User objective and execution contract

The user asked Codex to take over from Antigravity, implement **every applicable item** in the UI brief, continue autonomously, use all useful specialist agents, maintain persistent verification, push verified work to the public repository, and deliver a working hosted submission. They explicitly asked for this handoff before limits interrupt execution. Resume implementation from the current branch; do not restart from scaffolding or declare a passing build to be a finished product. Preserve the existing commerce/authentication/MCP/safety contracts. The attached UI brief allows only frontend changes except static `.jpg`, `.webp`, and font MIME handling in the server.

At the last user update I estimated **7/10 overall application progress** and **2/10 progress on this new UI redesign**. Those are judgment calls, not measured scores. Phase 0 is now complete; Phase 1 began, so reassess after verifying the worktree.

## 2. Repository and hosted baseline

- Workspace: `C:\Users\pushk\OneDrive\Documents\Twiggy Genie` (PowerShell, pnpm workspace).
- Public repository: `https://github.com/PushkarPrabhath27/Twiggy-Genie`.
- Branch: `feat/experience-redesign`, tracking `origin/feat/experience-redesign`.
- Branch checkpoints **pushed**: `52f3346 fix(web): repair ordering UX and establish redesign baseline` and `56600c7 feat(web): establish Midnight Masala redesign foundation`, based on `main` `351f2f7`.
- Existing production app: `https://twiggy-genie-c98s.onrender.com`; MCP: `/mcp`. A read-only `GET /health/ready` check returned HTTP 200 and `{"ok":true}` after a cold start. **The Phase 0 branch and current Phase 1 work have not been merged or deployed to that URL.**
- Existing deployment uses Render free web + Supabase PostgreSQL according to `docs/HANDOFF.md`. That handoff has the complete backend architecture, migrations, CI, MCP and evaluation evidence; read it and independently verify claims you rely on. The latest `main` CI visible at takeover was #67 successful. [Branch CI #68](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/52034421641) subsequently passed for pushed Phase 0 commit `52f3346`; [CI #69](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/52071887135) passed for Phase 1 foundation `56600c7`. CI's official-intent evaluations are explicitly unscored diagnostics. Its only visible warning is deprecated Node 20 action runtimes.
- Local PostgreSQL/Docker are unavailable. Hosted CI supplies PostgreSQL and runs migrations, integration, Inspector, tests, build, Docker and browser purchase journey.

## 3. Verified Phase 0 work in pushed commit `52f3346`

Phase 0 is the UI brief's experience defects and invented claims, not the visual redesign. Changes are in `apps/web/src/main.jsx`, `apps/web/src/components/{AuthProfileModal,ApiMcpDocs}.jsx`, `apps/web/src/style.css`, server static serving and browser tests.

- Genie chat follows streaming replies; a diner scrolling back gets **New reply ↓** rather than forced scrolling. Browser regressions cover both.
- Tracking queries leave the conversation open; only successful order placement opens the full overlay automatically. SSE updates maintain one live tracker in chat with short event history, and out-of-order/replayed events do not regress visible status. Cookie-session SSE was wired with credentials.
- A second restaurant triggers a friendly **Keep my cart / Replace cart** sheet with dish thumbnails. Replacement uses versioned cart mutations, fresh reconciliation and safe restoration after an interrupted response; ambiguous concurrent outcomes are reported honestly. Focus enters the sheet, Escape closes it, Tab stays inside, and focus returns to the trigger.
- Typed, dismissible toast feedback is positioned away from the desktop drawer and at the mobile bottom. The location pill says **Choose your city** and opens a picker rather than claiming geolocation.
- South/North Indian and Chinese chips use the API `cuisine` parameter, Spicy uses `min_spice_level`; dish/category stickers and typed searches avoid a false literal-concatenation match. Reset clears search, cuisine, filters and sort. Stale catalogue responses are gated.
- Signed-in Profile opens on its Profile tab every time; account modal supports focus containment, Escape/focus restoration, visual city/diet chips and password length feedback. Developer reference is collapsed behind **For developers**, removes M1/M2/M3 labels, and reports copy failures truthfully.
- Group suggestions have a searchable visible dish picker; a manually entered ID is an optional disclosure for existing test compatibility. Selection clears when query changes; Suggest is disabled until a dish is selected. Dish cards offer **Suggest to group** when relevant.
- Cart checkout starts with **Review your order**, then shows lines, exact total, expiry countdown ring when known, a slide control and a keyboard-accessible approval button. The high-value second stage remains actionable when the server omits an exact expiry; it is labelled as up to five minutes rather than inventing a timestamp. No payment or real delivery is claimed.
- Removed fake flat ₹100 discounts, browser-invented km distance, doubled first-dish “for two” price, hardcoded restaurant/dish count and internal milestone labels. Remaining card facts come from the catalogue.
- Server static route now serves JPEG, WebP and fonts with correct MIME types. The route was extracted into `apps/server/src/static.mjs` with a focused response test.
- Vite scripts use `--configLoader runner` because esbuild config loading failed with `Access is denied` under this OneDrive path. This made normal `pnpm build` and Playwright webServer reproducible locally.

**Measured gates:** final full Playwright: **35 passed, 3 expected skipped, 0 failed** (38 scheduled); independent adversarial browser file: **6 passed, 0 failed**; server unit tests: **22 passed, 2 PostgreSQL-dependent skipped, 0 failed**; `pnpm build` passed (28 Vite modules at the last Phase 0 gate). The three Playwright skips require local `DATABASE_URL` or live capture configuration. These are local tests, not proof the branch is deployed. See `docs/REDESIGN_PHASE0_EVIDENCE.md`, `docs/REDESIGN_REVIEW.md`, `docs/REDESIGN_BASELINE.md`, and `docs/REDESIGN_STATUS.md`.

**Screenshots:** 18 pre-change captures at 390px/1440px in `docs/screenshots/redesign-before/`; 10 Phase 0 fixture captures (listing, empty results, restaurant conflict, review, group picker at both widths) in `docs/screenshots/redesign-phase0/`. They are clearly labelled fixture-backed where appropriate. The old mobile Genie launcher still overlaps some content; this is assigned to the mobile navigation redesign, not falsely marked complete.

## 4. Phase 1 foundation checkpoint — verify before relying on it

The Phase 1 foundation was committed and pushed in `56600c7`. Three Codex specialist agents stopped with a platform usage-limit error after writing some files. Root subsequently integrated the theme and reran focused Phase 1 and regression tests; results are recorded in section 9.

- `apps/web/src/tokens.css` was rewritten with the brief's ten exact color tokens: cream `#FFF4E2`, paper `#FFFFFF`, ink `#1D0B33`, plum `#2A0E4A`, violet `#6C2BFF`, chilli `#E8133F`, saffron `#FF7A00`, mango `#FFC21A`, mint `#00C48C`, magenta `#FF2E93`; semantic compatibility aliases, larger radii, hard shadows, motion variables, 16px root and local `@font-face` rules were added. `theme.css` now supplies a first bright-browse/dark-Genie migration, but the full visual and contrast audit remains open.
- `apps/web/index.html` now uses local font preload and cream theme color instead of Google Fonts. Splash screen has **not** been implemented.
- Four local WOFF2 files plus two OFL licenses are under `apps/web/public/fonts/` and are not yet committed. `docs/REDESIGN_ASSET_AUDIT.md` measured all four `wOF2` signatures and license presence.
- Eighteen JPEGs were converted to WebP under `apps/web/public/images/*.webp`, not yet committed or wired into JSX. All 18 pairs decoded with matching dimensions; measured bytes fell from **1,577,901 to 880,290**, saving **697,611 bytes (44.21%)**. Keep source JPEGs until visual comparison/reference migration is verified. Original photo provenance is not documented; check rights before republishing elsewhere.
- An agent extracted pure helpers to `apps/web/src/lib/{cart.js,chat-stream.js,catalogue.js}` and GroupPanel to `apps/web/src/features/group/GroupPanel.jsx`, then updated `main.jsx`. It reported `pnpm --filter @twiggy/web build` passing (32 modules, 3.79 s) before the latest index/token edits, but **the root has not yet reviewed the diff or rerun all gates**.
- A partial `tests/e2e/redesign-phase1.spec.mjs` exists from a usage-limited agent. Inspect before trusting or running it; it may be incomplete. An intended BrandMarks/GenieMascot agent also hit the usage limit; verify whether any files actually exist before assigning integration.

Run `git status --short --branch` immediately. Inspect `git diff -- apps/web/src/main.jsx apps/web/src/tokens.css apps/web/index.html` and all new files, then `pnpm build` and focused Group/chat tests. Keep the Phase 0 commit intact. If new palette causes broken visuals, fix the CSS rather than reverting safety/commerce behavior.

## 5. Complete user UI brief, section by section

The exact 13-section source remains at the Downloads path above. This checklist preserves its scope and order. Do **one phase at a time**; after each phase run `pnpm build`, server tests, Playwright, capture 390px/1440px states, inspect pixels, fix defects and commit. Keep the API and safety contracts, exact test-visible accessible labels where required, and front-end-only boundary.

### Phase 1 — component structure, tokens, type, buttons, motion

- Split `main.jsx` into feature components/hooks and pure helpers without behavior changes; start from `docs/REDESIGN_COMPONENT_PLAN.md`.
- Self-host Bricolage Grotesque display 800 and DM Sans body; body text at least 15px, no 10–11px text. Remove remote font dependency and avoid layout shift. Maintain license texts.
- Replace the dark palette with **Midnight Masala meets Street-Food Pop**: bright cream/paper browsing, deep plum Genie world, large saturated saffron/chilli/violet fields, ink outlines, 24px cards, 2px borders, hard 6px offset shadows and physical press state. Maintain WCAG AA color contrast, particularly ink on saffron/mango/mint/magenta and white on chilli/violet. Veg/non-veg marks remain recognizable without color alone.
- Define shared motion primitives: 90ms tap to .95 and spring return, UI spring 420/32, 450ms page cubic-bezier(.16,1,.3,1), 50ms list stagger capped at eight. Animate transform/opacity, not expensive layout/filter work. Every appearing overlay/popover/toast/drawer needs an exit transition. Support reduced motion and hidden-tab/offscreen pause.

### Phase 2 — first load, header, hero, onboarding, loading

- Inline branded splash in `index.html`: original lamp/steam mark, “Waking the Genie…”, skippable once-per-session smoke reveal under 900ms; honest API delay messaging after 4s with Retry; food-shaped loading skeletons tied to real requests.
- Floating rounded header shrinks on scroll, hides down and returns up; original lamp whose smoke forms a fork; cart count and real total roll/bump after confirmed add. Mobile bottom nav Home/Search/Genie/Cart/Profile with safe-area spacing; eliminate floating launcher overlap.
- Saffron-to-chilli hero block with huge “Craving? Just say it.” and old tagline as support; circular real food photos, orbit/parallax/steam with reduced-motion fallback; typewriter English/Hinglish examples, pausing on focus; violet mic halo; wobble/stamp round cuisine stickers; truthful one-time stats.
- Three-step full-screen onboarding: thali progress, directional step slides, six city landmark cards, diet food cards, allergen blocked tiles, chunky plate-filling budget slider, real-request “Checking 3 things” completion with no scroll jump. Prominent **Try instantly** demo action.

### Phase 3 — discovery cards, filters, cart, checkout

- IST time-of-day sky with sunrise/noon/chai dusk/night and sun/moon arc, ring countdown and photographed suggestion chips. Reorder shelf as ticket stubs with perforations/flip.
- Sticky pill filters with sliding active state; keyboard-complete spring sort; list layout motion and rolling real kitchen count. Responsive restaurant cards with photo tilt only for pointer devices, shine, staggered reveal that never strands an invisible card, rating sticker, chilli spice marks and ETA scooter.
- ADD morphs to 44px+ stepper only after server success; item thumbnail flies toward a bumping cart, loading state, live mini-cart bar with count/total. Add real “Why this fits you” facts and full-menu sheet via existing endpoint. On mobile use compact horizontal cards and show 8 then **Show more**.
- Desktop right cart drawer/mobile draggable bottom sheet, line enter/exit and Undo, receipt bill edge, budget meter, sad tiffin empty state with real suggestions. Keep distinct preview/explicit approval, expiry/replay protection and serious high-value second screen. No invented prices or discounts.

### Phase 4 — Genie chat and voice

- Original SVG steam Genie with idle/listening/thinking/speaking/happy/sorry states reused in launcher/header/messages. Launcher morphs into plum/stars panel; messages spring in/exit; streaming text remains immediate. Real status events animate a pot. Tool trace is a prominent ordered MCP timeline with sanitized details behind a disclosure. Photo result cards swipe and use the same safe ADD; suggestion chips stagger. Empty chat starter prompts; per-reply read/mute icon controls retain accessible names.
- Replace timer-loop voice bars with a full listening stage and liquid violet→magenta canvas orb driven by **real** `getUserMedia` + `AnalyserNode` volume. Show final/interim transcript distinctly; visually highlight detected dish/budget/spice words without changing interpretation. Stop collapses to editable text; nothing sends without Send. Speaking reply moves orb/mascot. If microphone animation stream fails or conflicts with `SpeechRecognition`, release it and use a synthetic visual fallback without breaking recognition. Dispose tracks, audio nodes, frames and listeners on stop/close/unmount; preserve current error/typing fallback.

### Phase 5 — order tracking showpiece

- Full-screen SVG scene from persisted order detail and real SSE statuses only; 16:9 art, five-stop tiffin progress, ordered item list, meaningful headline, quick transitions that stay at most one scene behind. Jump to current state on reload/reopen. Minimized live capsule expands back; optional sound off by default; Cancel asks confirmation; long UUID behind Order details; visible `Status: X` remains.
- Distinct PLACED slip/plane, ACCEPTED chef/bell/stamp, PREPARING cooking variation for dosa/paratha/biryani/idli/curry with generic fallback, OUT_FOR_DELIVERY scooter/streets/city landmark explicitly **illustrative**, DELIVERED door/tiffin/steam-genie/confetti/local-only five-star feedback/Reorder, CANCELLED calm flame-out/genie shrug. Do not imply rider location, actual map, ETA or unreceived status. Read `docs/REDESIGN_TRACKING_PLAN.md` for actual payload fields and scene boundaries. `SIMULATOR_DWELL_MS=10000` is supported but must be configured/verified, not assumed live.

### Phase 6 — group/account/developer/footer, errors

- Promote group from collapsed row to colorful **Order with friends**; member diet badges, incoming suggestions and host accept/skip cards, QR/link/copy share sheet, periodic updates so Refresh is optional.
- Auth/share/dialog spring in and fade out with focus trap, Escape and return focus; visual city/diet chips, password strength/length feedback, clear error shake. Developer reference behind route/disclosure, terminal styling, honest copy ticks and animated Genie→MCP→safety→kitchen flow. Plum footer with mascot and street cart skyline. Thoughtful empty, loading and failure recovery states.

### Phase 7 — polish, evaluation and release

- Responsive at **360, 390, 768, 1024, 1440** plus 320 regression; no horizontal overflow, clipped focus or content behind header/keyboard/bottom bar; use safe-area and `dvh`. Full keyboard and semantic dialogs, visible focus, nonrepeating `aria-live`. Stop/pause motion with reduced-motion, hidden-tab and offscreen; remove console errors. Lazy-load tracking scenes/confetti; wire and visually verify WebP images.
- Run mobile Lighthouse and **report actual** performance/accessibility numbers (targets 85+/95+, never fabricate). Verify 60fps intent on representative mid-range conditions where possible; document limits honestly. Inspect actual desktop/mobile screenshots, not just successful builds.
- Section 12 screenshot state inventory: first load, landing, each onboarding step/error/loading, listings, sort open, card hover, add, mini-cart, conflict, empty results, empty/full cart, normal/high-value review, every order status and minimized tracker, chat empty/thinking/results/error, voice listening/transcript/denied, auth tabs, group host/member, developer section. Capture at 390px and 1440px where reachable; distinguish fixtures from live.
- Final report (brief section 13): precise implemented changes, screenshots, measured test/build/Lighthouse/evaluation results, limitations, commit/CI status and verified live link. CI must pass on branch/main, then merge or push verified release to `main` (user has authorized publication) and verify Render deploy, hosted browse/cart/chat/checkout/tracking and remote MCP. Never call branch-only work deployed.

## 6. Backend/competition requirements still to verify at release

`docs/HANDOFF.md`, `README.md`, `docs/ARCHITECTURE.md` and `docs/BUILD_STATUS.md` contain the original competition matrix. The reported live baseline has PostgreSQL migrations/seed, 120 restaurants/3,000 dishes, account auth/profile isolation, safe cart/preview/order/cancel, eight authenticated typed MCP tools over Streamable HTTP, Genie + Hinglish/voice/groups/time-aware suggestions and order SSE. The prior evaluation reported **36/40 strict diagnostic passes**, **40/40 observed**, zero observed constraint violations, while the strict runner remains `BLOCKED_INCOMPLETE_ORACLE`; do not turn that into a 40/40 score. Run actual release verification and document any genuine failures. Do not fetch or expose credentials in reports.

## 7. Security, permissions and known external limits

- Never commit the master prompt, raw dataset zip, `.env`, DB URL/password, Groq key, bearer/cookie values, or evaluation reports with private data. The user supplied a Groq key in chat earlier; do **not** repeat it here or in Git. Recommend rotation after any past chat exposure. Scan staged text before every push.
- The existing backend enforces diet/allergen, budget, preview expiry, replay prevention, cross-user isolation and high-value double confirmation. Frontend animation and refactoring may never bypass these; use real API responses for every order fact and status.
- No paid infrastructure, purchases or destructive migrations without authorization. Render and Supabase are on free infrastructure; cold starts/auto-pause can affect checks. Local database is unavailable, so use CI PostgreSQL or the already authorized live service for end-to-end evidence.
- Earlier `docs/HANDOFF.md` notes a Supabase RLS advisory and DB-password rotation. Those are external operations separate from the UI brief; do not silently change them as a UI task.
- A `web` read of Render readiness failed through that browsing tool, but PowerShell `Invoke-WebRequest` returned HTTP 200; record the actual transport used.
- The three Codex worker slots stopped due a platform usage-limit error at Phase 1. Root integrated and committed their useful changes. Continue with the current root session or hand this document to Antigravity. Do not claim agents continue after termination.

## 8. Exact next executable actions

1. `git status --short --branch`; inspect the Phase 2 splash/header/hero and review fixes in the working tree. Confirm `56600c7` is the last pushed verified foundation and no generated/private files are staged.
2. Rerun `pnpm build`, `pnpm --filter @twiggy/server test`, and `pnpm exec playwright test --reporter=line` after final Phase 2 review fixes. Diagnose any failures; preserve Phase 0 safety behavior and check runtime browser errors, not only build output.
3. Finish Phase 1 motion/component work and the remaining Phase 2 brief (honest >4s API wait/retry, original fork-smoke header mark, hero orbit/steam, three-step visual onboarding and request loading). Continue contrast and touch audits across listing/cart/chat/group rather than treating the landing screenshots as sufficient.
4. Continue the ordered phases in section 5, maintaining `docs/REDESIGN_STATUS.md` and `docs/BUILD_STATUS.md`. Use available specialist agents with exclusive file ownership and independent review; recover gracefully if agent capacity is unavailable.
5. At each verified phase: `pnpm build`, server tests, focused/full Playwright as warranted, screenshots at 390/1440, visual inspection, a meaningful commit and branch push. Check CI at `https://github.com/PushkarPrabhath27/Twiggy-Genie/actions` after push.
6. When all mandatory UI features and release gates are complete, merge/push verified work to `main`, wait for Render deployment, and test the actual live URL and MCP endpoint. Update final evidence and this handoff with any remaining genuine blockers.

**Current next owner:** root Codex or Antigravity. **Current priority:** integrate and verify Phase 2 worker changes while preserving the verified commerce workflow.

## 9. Latest Phase 1 integration evidence (supersedes stale steps in section 8)

Root added `apps/web/src/theme.css` after `style.css` in `main.jsx`, with cream/paper browsing surfaces, the orange-to-chilli hero, dark plum Genie surfaces, hard shadow controls, mobile 44px targets, responsive rules and focus/reduced-motion rules. It also changed 99 tiny `10px`–`14px` font declarations in the legacy style file to 15px; further layout and contrast checks are warranted. The first palette-only screenshots had unreadable dark-overlay text. After the theme was loaded, root captured and visually inspected `docs/screenshots/redesign-phase1/390-landing-theme.png` and `1440-landing-theme.png`: the hero text and controls are now legible. This is visual inspection of the landing state only, not a complete accessibility audit.

Verified after those edits:

- `pnpm build`: passed, web Vite built 33 modules. Production CSS 59.67 kB and JS 310.86 kB before gzip.
- `pnpm exec playwright test tests/e2e/redesign-phase1.spec.mjs --reporter=line`: **4 passed, 0 failed**. Tests cover exact computed palette and local font responses, no horizontal overflow at 320/360/390/768/1024/1440 on landing/account, selected 44px mobile touch targets, and reduced repeating animations.
- `pnpm exec playwright test tests/e2e/group.spec.mjs tests/e2e/redesign-phase0.spec.mjs --reporter=line`: **13 passed, 0 failed** after helper/GroupPanel extraction. This covers group ownership/suggestion, cart conflict/recovery, chat follow and tracker behavior, high-value confirmation and other Phase 0 flows.
- `pnpm --filter @twiggy/server test`: **22 passed, 2 skipped, 0 failed**. The skips need PostgreSQL. A previous `pnpm test --filter @twiggy/server` command was invalid because it passed `--filter` to `node --test`; that command error is resolved by the corrected invocation, not an application defect.

The Phase 1 assets and extraction are committed in `56600c7`. The 18 WebP files have verified decoding and 44.21% aggregate byte savings and are now wired into the catalogue image map. The main UI remains largely monolithic; The remaining Phase 2–7 interaction/visual requirements have not been implemented. The Phase 1 landing had a single-letter mobile wordmark, improved to a readable twiggy mark in the Phase 2 working tree; a new visible **Swipe for more →** cue now explains the horizontally scrolling cuisine row. An independent visual audit found footer disclaimer contrast at 2.20:1; root added the dark-surface muted token (estimated 10.46:1 from computed colors). An independent code review found that the group panel falsely reported clipboard success when the API was missing; root corrected it and added a browser regression. The screenshot inventory, complete contrast audit, Lighthouse, release merge and live redesign verification remain open. The pre-redesign production URL remains the only verified live deployment.

The full browser suite ran after theme integration and helper extraction: **39 passed, 3 expected skipped, 0 failed** (42 scheduled). After the footer, WebP and clipboard fixes, a focused group + Phase 1 run passed **10/10**, including a new decoded-WebP assertion and clipboard-unavailable regression; `pnpm build` passed again (33 Vite modules). The latest complete browser rerun, after all these edits, passed **41 tests, 3 expected skips, 0 failures** (44 scheduled). Phase 0 branch CI #68 passed independently. Phase 1 foundation commit `56600c7` passed [GitHub CI #69](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/52071887135), including its hosted integration job; this is not live Render redeploy evidence.

**Next actual action:** verify and integrate Phase 2 worker changes, then capture listing, cart, chat and account at 390px/1440px, refine visual defects, and continue the remaining Phase 1 motion/component work. Maintain the matrix in `docs/REDESIGN_STATUS.md`.

## 10. Phase 2 partial implementation after `56600c7` (current working tree)

The root assigned three parallel specialists with distinct ownership: inline splash in `index.html`, floating header/mobile nav in `main.jsx` and `header-nav.css`, and hero/examples in `main.jsx`, `components/HeroExamples.jsx` and `hero-phase2.css`. A fourth independent reviewer inspected browser behavior. The splash, header and hero slices were integrated; `docs/REDESIGN_PHASE2_EVIDENCE.md` records exact files, tests and screenshots. All Phase 2 files are currently **uncommitted** until the final browser gate and secret scan finish. Do not assume these changes are on the live Render deployment.

- First visit now shows an original inline lamp/steam splash with Skip and a session gate; it removes itself automatically and honors reduced motion. Parallel browser runs measured JavaScript DOM-removal durations of **936.5ms** and **1044.9ms** under CPU contention, beyond the brief's 900ms user-visible target. Root shortened the reveal and added a CSS fallback that visually hides it by 750ms even if DOM cleanup is delayed. Three repeated splash tests then passed **9/9**, checking visual hiding within 900ms and later removal. Recheck in CI after push; do not misreport the earlier DOM duration as a passing metric.
- Floating rounded header shrinks on scroll and returns on upward scroll; 390px mobile uses Home/Search/Genie/Cart/Profile navigation with safe-area padding and the existing action handlers. The old mobile Genie launcher is hidden. Focus returns to the mobile Cart trigger when the drawer closes.
- Hero now says **“Craving? Just say it.”** and keeps the old tagline as support. Local WebP plates and English/Hinglish typewriter examples were added. Timers stop on focus, hidden tab, offscreen and reduced motion. A transient blank-page runtime error (`React is not defined` in the new JSX component) was reproduced in a browser and fixed by importing React; the production build alone had not caught it.
- Independent review reproduced that the group share dialog left mobile navigation visible and keyboard reachable, and found hero copy overstating spice enforcement. Root added dialog focus containment/Escape/return focus, hides nav under an aria-modal dialog, added a passing 390px regression, and changed the copy to describe spice search plus diet/allergen/budget checks. A reduced-motion screenshot also exposed an animation delay that briefly hid search; root set that delay to zero and added a computed-style assertion.
- Combined pre-review browser run: **50 passed, 3 expected skipped, 0 failed** (53 scheduled). Post-review workspace build passed (38 web modules); server tests passed **22 with 2 PostgreSQL skips**; final 54-case browser rerun is underway. Record its final result before committing.
- Local screenshots: `docs/screenshots/redesign-phase2/390-first-load.png`, `390-landing.png`, and `1440-landing.png`. Root inspected first load and mobile landing. The 390/1440 landings use reduced motion so the example text is complete. These are local frontend captures; the full state inventory and live redesign verification remain open.

The remaining Phase 2 brief includes honest >4s API wait/Retry messaging, fork-smoke lamp header branding, richer hero orbit/steam, fully illustrated onboarding and request-tied skeletons. Phase 3–7 discovery/cart/Genie/voice/tracking/group polish, comprehensive contrast/Lighthouse evaluation, main merge and live verification are still open. **Do not report Phase 2 or the whole redesign as complete.**

**Next command after the current full browser run:** inspect `git status --short`, staged names and a secret-pattern scan; if the gate is green, update `docs/REDESIGN_STATUS.md` and this section with measured counts, commit and push the Phase 2 partial checkpoint, then check GitHub CI. Continue Phase 2/3 work on the feature branch from that commit.
