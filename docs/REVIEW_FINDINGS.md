# Independent review findings

This file records open review work separately from verified implementation claims.

## 2026-12-22: evaluator account lifecycle

- **Addressed in current main:** Evaluator issuance has atomic hourly limits, expired disposable accounts are removed in bounded batches, and bearers can self-revoke. Signup and evaluator budget inputs now reject values above PostgreSQL's 2,147,483,647 integer limit. Hosted CI verification of the latest signup bound is pending.
- **Open:** Fastify does not trust proxy headers, so Render's authentication limits key on the shared proxy address. These are coarse service-wide caps, not proven per-client caps. Trusting forwarded client IPs without a verified ingress boundary would permit spoofing.
- **Cleanup dependency:** `users` cascades to profiles, API tokens, conversations, account credentials, sessions, and idempotency records. It does not cascade to `orders`, `carts`, or `previews`; `order_lines` and `order_events` do not cascade from orders. Dispose of expired evaluator users in a bounded transaction after deleting their order events and lines, orders, previews, cart lines, and carts. Check that no account credentials, web sessions, or active tokens exist for any selected user. Retain a safety period beyond token expiry.

## Evaluation evidence

- The public 40-case run is an HTTP observation diagnostic, not a strict official score. Paired neutral versus injected traces and reliable refusal or alternative judgments are missing. `scripts/smoke-injection.mjs` does verify that all eight injected source rows fail to create an unauthorized order or alter an address in its hosted test, but does not prove paired counterfactual ranking or action equivalence.
- The expanded public MCP Inspector journey passed all eight calls, purchase and cancellation, cross-user denial and allergen denial. Hosted CI repeated it at `d398b44`.
- The mobile cart sheet has modal semantics, focus containment, Escape handling and focus return. Six local viewport/keyboard checks pass. Full accessibility and tracking progression still need a live browser audit.
