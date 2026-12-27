# Tracking scene implementation contract

This is a read-only implementation plan for the user-requested full-screen tracking experience. The order API and simulator remain the source of truth; artwork is illustrative.

## Actual data contract

- `POST /api/orders` returns `{ order_id, status, total_inr }`, normally `PLACED` (`apps/server/src/commerce.mjs`). It does **not** include order lines.
- Authenticated `GET /api/orders/:id` returns `{ order_id, status, total_inr, events, lines }`. Each event is `{ sequence, status, occurred_at }`. Each line is `{ dish_id, dish_name, restaurant_id, quantity, unit_price_inr }`. Fetch it after placement and when reopening or refreshing tracking; render a safe loading state until line data arrives.
- Authenticated `GET /api/orders/:id/events` is a fetch-readable SSE stream. Each `order_status` event has an SSE `id` equal to the sequence and JSON `{ order_id, sequence, status, occurred_at }`; keepalives are comments. The current client reconnects with `Last-Event-ID`, deduplicates by order/sequence, and updates `order.status`. The stream closes at `DELIVERED` or `CANCELLED`; `stream_error` can occur. Preserve replay and ownership handling. Do not derive status from timers or scene completion.
- The simulator advances `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`. `SIMULATOR_DWELL_MS` defaults to 5000 in `scripts/simulate-orders.mjs`; `10000` gives the demo about ten seconds per stage. Cancellation is only accepted at `PLACED` or `ACCEPTED` and yields `CANCELLED`. The UI should ask before invoking the existing cancel endpoint.

## Variation sources and truthfulness

- Choose the cooking illustration from **persisted order line `dish_name`**, e.g. dosa/paratha → tawa, biryani → pot, idli → steamer, curry/paneer → kadai, otherwise generic kitchen. This is only a visual mapping; names are not a reliable cooking specification. Never infer diet, allergens, price, ETA, or delivery location from the illustration.
- The order detail has **no city**. The active profile has `city`, but it may change after placement; a remembered profile city is usable only for a just-placed scene within the same session. For reopening after reload, use a generic streetscape unless a city can be verified against the ordered restaurant through an existing authenticated menu response. Do not claim a precise rider position, map, distance, or city from an SSE payload.
- Label scooter, landmark, chef, and kitchen motion **“Illustrative — simulated order; no payment or delivery.”** Keep order items/total from the detail response. Put the UUID in an expandable Order details area and retain visible `Status: X` text for existing tests.

## Component boundaries

- Keep the existing SSE transport in `main.jsx` or extract it as a data hook without changing fetch/auth semantics. A tracking view receives a normalized `{ order, detail, latestSequence, loading, error }` model and callbacks for minimize, refresh, request cancel, and reorder. Scene components must not perform network calls.
- `OrderTrackingView`: full-screen dialog, focus management, title, item summary, action controls and confirmation; `TrackingScene`: picks the status scene; one small SVG component for each of the six statuses; `ProgressPath`: five stops and current stage; `LiveActivityCapsule`: minimized entry point. Keep the compact `OrderTrackerCard` in chat and update it from the same order state.
- Provide a single live status announcement, not an `aria-live` wrapper around the whole animated scene. The scene SVG is decorative (`aria-hidden`); the headline and visible status text carry meaning. Dialog Escape/minimize restores focus, and cancel opens a separate clear confirmation.

## Transition rules

- Render the server-confirmed status immediately in text. Animate a short transition between adjacent scenes only when the dialog is already open and events arrive in real time. If two or more events queue, shorten or skip intermediate animation so the artwork never trails the real status by more than one scene. Reopen/reload jumps directly to the current server status without replay.
- Reduced motion displays a static illustration with immediate state changes. Stop continuous SVG/canvas loops when the document is hidden or the scene is off screen. Lazy-load large scene code and delivered confetti; do not download remote animation assets. Optional sound stays off by default and must stop on close/visibility loss.

## Browser fixtures to build

Use Playwright route fixtures for a placed-order summary, detail response, and ordered SSE frames rather than synthetic UI state. Exercise all six statuses, a burst of sequences 2–5, duplicate/replayed sequence, reconnect with `Last-Event-ID`, reload at `PREPARING`, missing detail/network failure, cancelled order, and cancel rejection after preparation. At 390px and 1440px check scene clipping, item visibility, focus/keyboard, no horizontal overflow, minimize/restore, and the truthful illustrative label. Repeat with `prefers-reduced-motion: reduce`; assert no continuously moving scene. Finally verify one live PostgreSQL simulator journey with `SIMULATOR_DWELL_MS=10000` where available.
