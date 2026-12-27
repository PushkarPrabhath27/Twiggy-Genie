# Redesign design notes

This is a preparation record for the user-supplied **Midnight Masala meets Street-Food Pop** UI brief. It records the current implementation and decisions for the visual work. The UI brief is a task specification, not an authority to change commerce, authentication, or MCP behavior.

## Current baseline

- `apps/web/src/tokens.css` defines a charcoal editorial theme, 14px root type, Plus Jakarta Sans display type, and DM Sans body type. `index.html` loads both fonts from Google Fonts. The new fonts must be self-hosted before removing those links.
- `apps/web/src/style.css` uses the old semantic custom properties throughout: `--bg`, `--surface`, `--card`, `--text`, `--accent`, and others. Replacing the token file with only the ten new color names would leave these selectors unresolved. Introduce compatibility aliases during migration, then replace legacy references feature by feature.
- The CSS contains many 10–13px labels and controls as short as 20–32px. The redesign needs a type audit and 44px minimum touch controls, including cart steppers, filter chips, modal actions, and mobile navigation.
- Eighteen local JPEG food photos total 1,577,901 bytes. Restaurant grid photos use `loading="lazy"`; chat result photos do not. Image provenance and redistribution terms are not recorded in the repo. Verify source rights before reusing in a public hero or converting and publishing WebP derivatives.
- Existing CSS has a global reduced-motion override, but feature-specific JavaScript/canvas animation will also need to observe the preference and visibility state.

## Implementation sequence

1. Capture the requested desktop/mobile baseline and run tests before source changes. Keep existing accessible names and test-visible labels.
2. Fix behavior and unsupported claims from the brief: chat scrolling, live tracker reuse, restaurant cart conflict, reset/filter mapping, city picker, auth tab, visible dish selection, truthful prices/stats, and clearer checkout review.
3. Split `main.jsx` by feature without changing server contracts. Introduce the new palette, type, spacing, radii, surface, text, and motion tokens. Retain temporary compatibility aliases while migrating CSS. Scope bright browse surfaces and dark Genie surfaces explicitly instead of assuming a single global `color-scheme`.
4. Implement the original lamp/fork mark and steam-genie mascot as small, accessible inline SVG components. Create a shared motif vocabulary (steam curls, scallops, perforations, rounded outlines) without copying existing food brands. Use the mascot's same basic silhouette for its six states so transitions remain legible.
5. Build responsive header, hero, onboarding and loading flow, then cards/cart/checkout, then Genie/voice, then tracking, then the remaining group/developer/footer surfaces. Run build, server and browser tests plus 390px/1440px visual checks at each phase, as requested.
6. Complete keyboard, reduced-motion, safe-area, mobile overflow, and performance passes at 360, 390, 768, 1024 and 1440px. Report measured Lighthouse scores only after running the audit.

## Color and contrast

The following ratios were calculated from the specified sRGB hex values using WCAG relative luminance. Normal text needs at least 4.5:1 for AA.

| Pair | Ratio | Decision |
| --- | ---: | --- |
| Paper on chilli | 4.57:1 | AA, but thin/small text has little margin; keep it bold and test rendered states. |
| Paper on violet | 6.13:1 | AA. |
| Paper on plum | 16.66:1 | AA. |
| Ink on cream | 16.80:1 | AA. |
| Ink on saffron | 7.00:1 | AA. |
| Ink on mango | 11.31:1 | AA. |
| Ink on mint | 8.08:1 | AA. |
| Paper on magenta | 3.46:1 | Fails normal text; use ink. |
| Ink on magenta | 5.28:1 | AA. |

Define semantic foreground tokens for each saturated surface and test hover/disabled/secondary text, badges, links, and focus rings separately. The standard veg/non-veg mark must also have a text or shape cue: color alone cannot express diet. Avoid transparent muted text over photography or animated gradients without a solid contrast plate.

## Fonts and images

- Use WOFF2 files in `apps/web/public/fonts/` with `@font-face` and `font-display: swap`. Preload only the critical display and body cuts; lazy-load other weights. Keep a system fallback with comparable metrics to limit layout shift. Include the upstream license text with redistributed binaries.
- Bricolage Grotesque's [official project](https://github.com/ateliertriay/bricolage) identifies the SIL Open Font License 1.1. DM Sans has an [OFL license in Google's font source](https://github.com/google/fonts/blob/main/ofl/dmsans/OFL.txt). Use those upstream sources for the actual files and license notices, not an unverified font mirror.
- English and romanized Hinglish are covered by Latin subsets. If UI copy can contain Devanagari, verify glyph coverage and use an appropriate self-hosted fallback rather than silently showing tofu.
- Convert existing food photos to WebP only after provenance is confirmed; preserve the JPEGs until visual comparisons and references pass. Use responsive `srcset`/sizes for card and hero variants, dimensions to prevent layout shift, and lazy decoding below the fold. Do not turn a semantically approximate cuisine photo into a claim about a specific dish.

## SVG and motion

- Draw the lamp from simple closed SVG paths, with smoke forming the fork through negative space or a small fork-shaped path. The genie mascot should have a single recognizable face/steam outline plus expression layers. Give informative instances a label and mark redundant decorative instances `aria-hidden`.
- Share motion tokens: tap 90ms to scale .95, UI spring 420/32, page 450ms with `cubic-bezier(.16,1,.3,1)`, and 50ms list stagger capped at eight items. CSS transitions suit simple controls; a motion library is justified for exit and shared-element transitions. Avoid animating layout dimensions, box-shadow, large filters, or complex SVG paths continuously on mobile.
- Implement explicit enter and exit states for overlays, drawers, popovers and toasts. Keep focus in dialogs during exit, then restore the trigger focus. Do not delay real data or server-confirmed state to wait for animation.
- Treat `prefers-reduced-motion` as a functional mode: static state changes, no orbit/parallax/shimmer/typing/particle loop, and no canvas animation. Also stop animation on `visibilitychange` and pause off-screen loops with an observer. Limit `requestAnimationFrame` work to the visible voice orb/tracking scene and dispose media, listeners, observers, and frames on close/unmount.
- Animated order scenes are illustrative. Status and timing must come only from server SSE; animation may never imply an unreceived state. Skip transitions on reload and catch up promptly if events arrive in a burst.

## Verification gates

For each phase, capture its relevant states at 390px and 1440px and inspect the actual screenshots. Run `pnpm build`, server tests, and Playwright tests. Check no horizontal scroll, clipped focus, modal escape/focus behavior, touch target size, contrast, reduced motion, hidden-tab pause, console errors, and genuine server-backed labels. Record mobile Lighthouse performance/accessibility scores as measurements, not targets reported as results.
