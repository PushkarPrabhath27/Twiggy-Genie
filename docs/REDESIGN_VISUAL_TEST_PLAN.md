# Phase 1–2 visual verification plan

This plan covers the component split, design tokens, type, buttons and motion primitives (Phase 1), followed by the header, hero, onboarding and first-load experience (Phase 2). It is a verification plan, not evidence of a pass.

## Viewports and evidence labels

- Capture at **360, 390, 768, 1024 and 1440 CSS pixels** with a 900px viewport height. Retain 320px as an extra header overflow regression. Check `document.documentElement.scrollWidth <= innerWidth` at each width.
- Put new captures in `docs/screenshots/redesign-phase1/` and `docs/screenshots/redesign-phase2/`. Name each `<width>-<source>-<state>.png`, where source is `fixture` or `live`, for example `390-fixture-onboarding-diet.png` and `1440-live-landing.png`.
- A **fixture** capture uses intercepted API responses or synthetic events to exercise a UI state. Record its fixture file, status/response shape, viewport, and whether animation was enabled. It proves rendering and interaction only.
- A **live** capture uses the deployed API or a real authenticated local backend. Record the URL, commit, capture time, and which real request produced the state. Do not include tokens, addresses, invite codes or session identifiers in screenshots or metadata. Live evidence is needed before claiming deployment success.
- Inspect the image pixels after capture. A passing build or DOM assertion alone does not verify composition, legibility, overlap or visual continuity.

## Phase 1 checks

| Area | Test and review gate |
| --- | --- |
| Component split | Existing ordering, voice, group, auth and tracking Playwright cases still pass; no safety, API or approval behavior changes. |
| Palette | Verify specified ten tokens in computed styles. Measure normal text at **4.5:1** and large text at **3:1** minimum, including hover, disabled, photo badges and focus rings. Use ink on mango, mint, saffron and magenta. |
| Type | Confirm both font families load from local WOFF2 assets with no Google Fonts network request. Inspect missing glyphs, rupee symbol and Hinglish. Audit rendered text for **15px minimum** outside purely decorative marks. |
| Controls | Measure touch target boxes at **44×44px** minimum for ADD, steppers, chips, close, tab and bottom navigation controls; check pointer, keyboard, pressed and disabled states. |
| Motion | Verify tap, UI spring and page timing tokens; animate transform/opacity. Open and close each overlay, drawer, toast and popover to check exit motion, focus containment and focus return. No state should wait for decorative animation before reflecting a server result. |
| Reduced motion | Emulate `prefers-reduced-motion: reduce`. Assert no repeating shimmer, orbit, particle, parallax, typing or voice canvas loop; all controls and status changes remain usable. Hide the tab and verify active loops pause, then resume only if still visible. |

Phase 1 screenshots: `landing`, `buttons-states`, `account-open`, `cart-open`, `chat-open`, `toast`, `developer-open`, and `reduced-motion-landing` at 390px and 1440px. Capture any transition concern as before/after frames and record its observed duration rather than claiming a target as a result.

## Phase 2 checks

- **First load:** capture `first-load-splash`, `splash-skip` and `landing-after-splash`. Verify the inline splash appears before JavaScript, disappears within the specified 900ms after boot, runs once per session, and can be skipped. Use network throttling and a >4s API delay to inspect honest loading status and Retry behavior.
- **Header:** capture `header-top`, `header-scrolled`, `header-scroll-return`, `location-picker`, and `mobile-bottom-nav`. Check no content sits under the floating header or mobile bar, including safe-area insets. Confirm actual cart count/total, and avoid announcing animated digits repeatedly to assistive tech.
- **Hero:** capture `landing`, `search-focused`, `chip-selected`, and `voice-entry`. Verify display text and search remain legible over photos, the mic has keyboard focus, orbiting imagery pauses off-screen and in reduced motion, and typed input is never overwritten by cycling placeholder text.
- **Onboarding:** capture `onboarding-city`, `onboarding-city-error`, `onboarding-diet`, `onboarding-allergies`, `onboarding-budget`, `onboarding-checking`, and `onboarding-complete`. Use a real or fixture API response to verify safety choices persist between steps, validation errors are announced, loading reflects the actual request, and completion does not jump the page unexpectedly.

At both phase gates run `pnpm build`, server tests and Playwright; capture at 390px and 1440px, then inspect. Also spot-check 360/768/1024 for overflow, card clipping, focus visibility and control sizes. Log actual pass/fail/skip counts and fixes in `docs/REDESIGN_STATUS.md`; do not report target Lighthouse scores as measurements. The mobile Lighthouse pass belongs to final polish and must record the actual audited URL, device emulation and score.
