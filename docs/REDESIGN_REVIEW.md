# Independent Phase 0 review

Scope: the user-requested experience repair before the visual redesign. This review reads the application and exercises browser fixtures independently of the implementation owner.

## Findings handed to the implementation owner

1. Cart replacement previously attempted restoration only when the latest cart version equalled the last acknowledged version. A server-side removal whose response was lost could leave a partial cart. Reconcile from a fresh cart snapshot and report uncertain outcomes truthfully.
2. Order SSE could apply an older replayed status after a newer event. Gate status changes on monotonic event sequence, and verify the visible tracker never goes backward.
3. Chat scroll detection handled wheel and touch gestures but not scrollbar dragging. Derive intentional scroll position from the actual container after excluding programmatic auto-follow.
4. Group dish search could retain the previously selected dish ID after the visible query changed. Clear selection on edit and require a new pick before submission.
5. Restaurant conflict dialog lacked keyboard focus entry, Escape and focus containment. Focus an action when it opens, keep Tab inside, and return focus on close.
6. Combining typed search with a dish sticker as one literal API query could return false empty results. The server matches a contiguous substring, so the client must avoid concatenating unrelated terms.

## Adversarial browser cases

`tests/e2e/redesign-phase0-adversarial.spec.mjs` contains fixtures for pointer-wheel scrollback, group selection invalidation, conflict keyboard handling, SSE replay ordering, typed search with a dish sticker, and a cart removal whose response is lost after the server applies it. These fixtures use the actual frontend and controlled API responses. Initial 6-case run while source and tests were changing produced 2 passes and 4 failures; two failures were faulty test timing/locators, and another coincided with Vite hot reload. The test method was corrected and source settled. Stable rerun: **6 passed, 0 failed, 0 skipped, 22.2 seconds** (`pnpm exec playwright test tests/e2e/redesign-phase0-adversarial.spec.mjs --reporter=line --workers=1`).
