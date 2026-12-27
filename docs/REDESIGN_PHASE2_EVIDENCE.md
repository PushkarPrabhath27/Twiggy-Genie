# Phase 2 partial experience checkpoint

Phase 2 remains in progress. This record distinguishes the implemented splash/header/hero slice from the full UI brief. All captures below are local Vite browser renders, not evidence of a new Render deployment or live database ordering.

## Implemented in the working tree

- `apps/web/index.html`: original inline lamp/steam introduction, Skip control, one-time session gate, reduced-motion handling, and automatic dismissal. A compositor-friendly CSS fallback hides the overlay by 750ms even if JavaScript DOM cleanup is delayed under CPU load.
- `apps/web/src/header-nav.css` and `main.jsx`: rounded floating header that shrinks/yields/returns with scroll; safe-area five-item mobile navigation wired to the existing search, Genie, cart and account actions. The old mobile Genie launcher is hidden. Cart close restores focus to the mobile trigger.
- `apps/web/src/components/HeroExamples.jsx`, `hero-phase2.css`, and `main.jsx`: “Craving? Just say it.” hero, original support line, local WebP food plates and rotating English/Hinglish examples. The example timer pauses on focus, hidden tab, offscreen and reduced motion. Hero copy was corrected to describe spice **search** rather than claim universal spice enforcement.
- `GroupPanel.jsx` and `header-nav.css`: group share dialog now contains focus, closes on Escape, restores focus to Share group link and hides mobile navigation while a modal dialog is open. This corrects an independently reproduced keyboard/navigation defect.
- `tokens.css`: reduced-motion mode clears animation delay so a first-paint search control cannot remain briefly invisible.

## Measured checks

- Workspace `pnpm build`: passed with 38 web modules after the final Phase 2 partial fixes (web CSS 63.41 kB, JS 315.59 kB before gzip).
- Server tests: 22 passed, 2 PostgreSQL-dependent skipped, 0 failed.
- Combined browser suite before the final timing fix: 50 passed, 3 expected skipped, 1 failed (splash DOM-removal duration measured 936.5ms in one stressed run; another stressed run reached 1044.9ms). The brief's user-visible target drove a CSS visual-hide fallback and shorter JavaScript cleanup timer. DOM removal can still finish later when the main thread is busy.
- Splash tests after the correction: 9/9 passed across three repeats, including skip, visual hiding within the 900ms assertion window, later DOM cleanup, and reduced motion.
- Focused mobile group-share regression: passed after the dialog fix.
- Final full browser gate: **51 passed, 3 expected skipped, 0 failed** from 54 scheduled (1.7 min) after the splash fallback, 45px quantity control and dialog fixes.

## Visual evidence

- [First load at 390px](screenshots/redesign-phase2/390-first-load.png)
- [Landing at 390px](screenshots/redesign-phase2/390-landing.png)
- [Landing at 1440px](screenshots/redesign-phase2/1440-landing.png)

The landing captures use reduced motion to show the complete example text and avoid capturing a transitional frame. They were visually inspected. The full screenshot inventory for listing, cart, chat, checkout, every tracking state and voice/group states remains open.

## Remaining Phase 2 and broader brief

The brief still calls for an honest >4s API-delay/Retry state, original fork-smoke lamp header mark, richer hero orbit/steam motion, full-screen illustrated onboarding, request-tied food skeletons, and later discovery/cart/chat/voice/tracking/group polish. Nothing in this checkpoint changes the server's order, auth, policy or MCP contracts. The redesigned branch is not merged into `main` or deployed to the existing Render URL.
