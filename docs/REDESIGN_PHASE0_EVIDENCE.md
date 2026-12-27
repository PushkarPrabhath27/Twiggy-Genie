# Phase 0 experience repair evidence

This phase fixes the user-supplied brief's interaction defects and unsupported restaurant claims before visual redesign. All screenshots here use isolated Playwright API fixtures, not production catalogue data or a live database. The fixtures exercise the real React interface and request paths without claiming production measurements.

## Screenshots

`docs/screenshots/redesign-phase0/` contains ten viewport captures at 390px and 1440px, each 900px high:

| State | 390px | 1440px |
| --- | --- | --- |
| Authenticated listing | `390-listing-fixture.png` | `1440-listing-fixture.png` |
| No search results | `390-empty-results-fixture.png` | `1440-empty-results-fixture.png` |
| Second restaurant conflict | `390-restaurant-conflict-fixture.png` | `1440-restaurant-conflict-fixture.png` |
| Cart review and quote timer | `390-cart-review-fixture.png` | `1440-cart-review-fixture.png` |
| Searchable group dish picker | `390-group-picker-fixture.png` | `1440-group-picker-fixture.png` |

The desktop listing was recaptured after positioning the complete cards and heading below the sticky filter bar. The group picker was recaptured after its option text layout fix; at both widths its document scroll width equals the viewport width. The mobile conflict capture shows both current and target dish thumbnails, the two choices, and the qualified restoration message. The mobile review capture shows the item, exact total, expiry countdown, slide control, keyboard approval button, and simulator notice. The interface is still the previous dark theme; the visual redesign follows in later phases.

## Browser verification

The final full Playwright gate scheduled 38 tests: **35 passed, 3 skipped, 0 failed** in 1.5 minutes. The three skips require a live capture URL or local PostgreSQL. Earlier runs exposed chat scroll, conflict focus, and an ambiguous test locator; those were fixed and the full gate rerun. The isolated adversarial suite also passed **6/6** before the final gate.

Browser fixtures passing in the final run cover the high-value second confirmation without a server expiry field, out-of-order SSE status replay, lost cart-removal response reconciliation, safe cart replacement, group dish selection, auth modal focus, chat auto-follow/new-reply, and voice fallback. The production readiness endpoint returned HTTP 200 in a separate check of the previously deployed version; this does not verify the redesign deployment.

## Remaining gate

The parent integration agent will rerun `pnpm build` and server tests, inspect the final captures, and commit Phase 0 before beginning the next design phase.
