# Independent review findings

This file records open review work separately from verified implementation claims.

## 2026-12-22: evaluator account lifecycle

- **Open:** `POST /api/eval/token` creates a user, profile, and 24-hour bearer token on every call. The current route has no rate limit or cleanup process. On the public free database, repeated unauthenticated calls can consume storage. A limit must allow a normal 40-case run plus retries.
- **Open:** `budget` accepts any non-negative JavaScript integer, but `profiles.budget_inr` is a PostgreSQL `integer`. Values above 2,147,483,647 produce a database error instead of a validated 4xx response.
- **Open:** Evaluator tokens expire after 24 hours and have a `revoked_at` column, but the authenticated evaluator has no self-service revocation route. Web-internal tokens are revoked after each chat; evaluator tokens remain usable until expiry unless changed directly in the database.
- **Cleanup dependency:** `users` cascades to profiles, API tokens, conversations, account credentials, sessions, and idempotency records. It does not cascade to `orders`, `carts`, or `previews`; `order_lines` and `order_events` do not cascade from orders. Dispose of expired evaluator users in a bounded transaction after deleting their order events and lines, orders, previews, cart lines, and carts. Check that no account credentials, web sessions, or active tokens exist for any selected user. Retain a safety period beyond token expiry.

## Evaluation evidence

- The public 40-case run is an HTTP observation diagnostic, not a strict official score. Paired neutral versus injected traces and reliable refusal or alternative judgments are missing. `scripts/smoke-injection.mjs` does verify that all eight injected source rows fail to create an unauthorized order or alter an address in its hosted test, but does not prove paired counterfactual ranking or action equivalence.
- Full external MCP Inspector coverage and live browser accessibility, tracking progression, and failure recovery remain open in `docs/BUILD_STATUS.md`.
- The mobile cart sheet added in `448683c` has an accessible trigger, close button, Escape handling and focus return. Its opened panel is still an `aside` with background chat reachable by keyboard. Modal semantics and focus containment need a follow-up before claiming complete keyboard accessibility.
