# Phase 1 component extraction map

This is a read-only map of `apps/web/src/main.jsx` after Phase 0. Extraction starts after the Phase 0 verification and commit. The objective is to shorten `App` without changing API calls, safety decisions, accessible names, or test-visible behavior.

## Current boundaries

| Source region | Candidate module | State and callbacks that must stay connected |
| --- | --- | --- |
| Lines 11–121: cities, cuisine constants, photo selection, SSE parser, reply and cart helpers | `lib/catalogue.js`, `lib/chat-stream.js`, `lib/cart.js` | Pure functions and constants; move first with unchanged exports. |
| Lines 122–291: `GroupPanel` | `features/group/GroupPanel.jsx` | Owns group/invite/search/proposal state. Props: authenticated `api`, `onCartChanged`, pending invite, `onInviteConsumed`, catalogue dishes, `onGroupChange`, `refreshKey`. Keep host-only mutation gates. |
| Lines 293–1020: `App` state, effects and handlers | `App.jsx` plus later hooks | Auth, profile, cart, order, chat and voice share transactions; keep orchestration in `App` until one feature at a time is verified. Avoid a global context migration during visual redesign. |
| Lines 1030–1065: header and city picker | `features/shell/Header.jsx` | Profile city, cart count/total, scroll state, location selector, auth/cart triggers; preserve `Twiggy Genie home`, `Edit delivery location`, `Cart` accessible names. |
| Lines 1067–1100: hero/search/chips | `features/discovery/Hero.jsx` | Search query, selected cuisine, microphone action, session-aware submit. Maintain cuisine API parameter mapping. |
| Lines 1102–1205: onboarding | `features/onboarding/Onboarding.jsx` | Form, step, city dropdown, error and save state, `startSession`; never weaken diet/allergen submission. |
| Lines 1207–1250: IST and reorder shelf | Existing `TimeSuggestions.jsx`, new `features/reorder/ReorderShelf.jsx` | Real past orders and current time; click actions invoke existing Genie/cart workflows. |
| Lines 1252–1396: filters, restaurant cards, group slot | `features/discovery/RestaurantSection.jsx` | Restaurants, sort/filter/search, cart quantity map, add and group proposal actions; use only catalogue-backed prices/ETA. |
| Lines 1414–1522: Genie launcher, sheet, voice | `features/genie/GenieSheet.jsx` | Messages, stream busy, tool trace, live order, manual scroll state, voice status/transcript, speech actions, cart actions. Extract after handler boundaries are stable. |
| Lines 1524–1605: cart, review, conflict sheet | `features/cart/CartSheet.jsx`, `RestaurantConflictDialog.jsx` | Versioned cart edits, preview expiry, second confirmation, replace recovery, placement. Keep confirmation capability and approval operation in `App`/hook; components receive safe callbacks. |
| Lines 1607–1633: tracking overlay and capsule | `features/tracking/TrackingExperience.jsx` | Server `order`/SSE status, refresh/cancel callbacks, modal state; build new scenes later from real order detail data. |
| Lines 1398–1412 and 1635 onward: developer docs, footer, account modal | Existing `ApiMcpDocs.jsx`, `AuthProfileModal.jsx`, new `Footer.jsx` | Docs and footer are independent; account receives auth/profile callbacks. |

## Safe order

1. Move pure helpers/constants verbatim. Run build and focused catalogue/chat/cart tests. Keep import paths explicit and avoid behavior edits in the same commit.
2. Move `GroupPanel` unchanged, retaining its prop contract and e2e group fixture. Then move footer and small reorder shelf.
3. Extract header/hero/onboarding presentation with state and handlers still owned by `App`. Introduce the new SVG mark and tokens in a separate visual commit after the extraction gate.
4. Extract discovery section, cart/review, Genie, then tracking. Each move should preserve DOM labels first; visual changes follow the passing extraction check.

Do not move authentication, order placement, cart restoration, or SSE effects into new modules merely to reduce line count. These cross-feature operations need explicit ownership and transaction tests before a handler refactor.

## Gates for every extraction

- `pnpm build` and `pnpm --filter @twiggy/server test`.
- `pnpm test:e2e -- --reporter=line` with the known database/live-only skips recorded, plus the Phase 0 fixture suite.
- 390px and 1440px screenshots of each touched region, checked for overflow, focus and usable actions.
- Inspect `git diff` for changed request payloads, auth headers, diet/allergen handling, confirmation IDs, accessible labels and duplicate network calls. A structural move should have no such changes.
