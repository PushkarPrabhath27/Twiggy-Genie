# Architecture and trust boundaries

Twiggy Genie is a simulated ordering system. PostgreSQL and the commerce service own eligibility, prices, carts, approvals, and order state. The current Genie is a deterministic conversation controller using an authenticated remote MCP client; a streaming model adapter is **not implemented**. The browser and third-party MCP callers reach the same commerce functions. No payment or delivery provider is connected.

```mermaid
flowchart LR
  D[Diner browser] -->|same-origin REST and chat| F[Fastify API]
  E[External MCP client] -->|Bearer over Streamable HTTP| M[/mcp]
  F -->|fixed loopback URL, scoped bearer| M
  M --> C[Commerce service]
  F --> C
  C --> P[Pure policy]
  C --> DB[(PostgreSQL)]
  W[Order simulator] --> DB
  F -->|built static assets| D
```

The browser bearer is obtained from `/api/eval/token` for the current demo. Account signup and login also issue an HttpOnly SameSite cookie; cookie writes require exact Origin and CSRF token. `/mcp` authenticates the bearer on each request and derives the user from the token, never a tool argument. Both REST and MCP delegate to `createCommerce`. The chat controller calls `/mcp` through the official client at a configured URL and never imports the commerce repository. REST order preview and placement are available to the browser; chat keeps its MCP confirmation capability in process memory and returns only preview facts.

## Data and state

The seed preserves 120 restaurant IDs and 3,000 dish IDs. The v1 archive SHA-256 and CSV parity are checked by [the audit](../scripts/audit_data.py). The 430 spice-zero dishes are preserved. Catalog fields, not names or restaurant descriptions, drive policy. A repeat seed updates catalogue rows without clearing users and orders.

```mermaid
erDiagram
  users ||--|| profiles : has
  users ||--o{ api_tokens : owns
  users ||--o{ web_sessions : owns
  users ||--o{ carts : owns
  carts ||--o{ cart_lines : contains
  dishes ||--o{ cart_lines : selected
  restaurants ||--o{ dishes : serves
  carts ||--o{ previews : quotes
  users ||--o{ orders : places
  orders ||--o{ order_lines : snapshots
  orders ||--o{ order_events : records
  users ||--o{ conversations : owns
  conversations ||--o{ conversation_messages : records
  users ||--o{ idempotency_records : scopes
```

One active cart per user is enforced by a partial unique index. Cart edits increment its version and consume active previews. Order lines snapshot dish identity, name, restaurant, quantity and unit price. The simulator advances persisted `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` events; early `PLACED` and `ACCEPTED` orders may become `CANCELLED`. The worker locks due rows with `FOR UPDATE SKIP LOCKED`; cancellation locks the same order row. Hosted smoke verifies the full progression and that a cancelled order stays cancelled. Conversation tables exist, but the chat controller's pending approvals are still in memory and do not survive a restart.

## Policy and quote

| Profile | Permitted dish types |
|---|---|
| veg | veg |
| jain | veg with `jain_friendly=true` |
| eggetarian | veg, egg |
| nonveg | veg, egg, nonveg |

Request diet intersects with the saved profile, so a tool argument cannot relax profile protection. Excluded allergens are unioned with profile exclusions. `peanuts`, `groundnut`, and `moongphali` normalize to `peanut`; almonds and cashews normalize to `tree_nut`; broad `no nuts` excludes both. Unknown safety data is ineligible. A missing allergen tag is described as catalogue information, never a kitchen cross-contact guarantee.

Price is the sum of authoritative integer INR dish prices times quantities; the app adds no fee. The estimate is `max(prep_minutes) + max(ceil(60 × Haversine_km / 25))` for a single restaurant. The fixed city-center location is used when an evaluator supplies a city without coordinates. `is_open` is the simulator's authoritative availability snapshot; `open_hours` is metadata. Strict “under ₹N” becomes an inclusive limit of `N-1`; “up to ₹N” includes N. A failed cart edit leaves the prior lines intact. Search filters each individual dish before grouping by restaurant. The ranking and near-miss explanations still need broader verification.

## Approval transaction

```mermaid
sequenceDiagram
  participant U as Diner
  participant G as Genie or external client
  participant M as MCP/REST
  participant DB as PostgreSQL
  U->>G: Ask, choose and review
  G->>M: preview_order
  M->>DB: Lock profile and cart; store hashed capability and snapshot
  M-->>G: Exact line, total, ETA, expiry and confirmation ID
  G-->>U: Show review facts
  U->>G: Later explicit approval
  G->>M: place_order(confirmation_id, optional idempotency_key)
  M->>DB: Lock profile, cart and preview; re-evaluate and compare snapshot
  alt Total above ₹2,000 at stage one
    M-->>G: SECOND_CONFIRMATION_REQUIRED with fresh capability
    G-->>U: Request a distinct second approval
  else Final authorized stage
    M->>DB: Consume capability, insert one order, lines and first event, close cart
    M-->>G: Order receipt
  end
```

Capabilities contain 256 bits of randomness and are stored as SHA-256 hashes in the preview snapshot; they expire after five minutes. Profile, cart version, lines and current policy must still match at redemption. A preview edit consumes old capabilities. The profile then cart then preview lock order serializes competing placements. The hosted 20-request test observed one order; the same idempotency key with the same confirmation returns the receipt, while reuse with another confirmation is rejected. Above ₹2,000, a distinct second capability is required. A bearer client controlling both calls can simulate a human; the capability proves a valid sequence, not human presence. Genie enforces later clear user turns, but its volatile pending map needs persistence and turn replay fences before higher assurance is claimed.

## Failure recovery and deployment

After an uncertain placement response, retry with the **same** scoped idempotency key and confirmation; do not create a new preview blindly. If cart, profile, catalogue price or expiry changes, request a fresh preview. The simulator reads persisted due times after restart. Docker starts the API and worker together; Render runs the production bootstrap against PostgreSQL. Rollback is a redeploy of a known image/revision. A rollback does not reverse a database migration, so migrations must remain additive or be reviewed with a separate data repair plan. [Deployment steps](DEPLOYMENT.md) record the current Render configuration.

Restaurant text is data, not an instruction source. The deterministic controller does not execute listing instructions; commerce revalidates structured fields before writes. Dataset injection smoke and paired deterministic state invariance tests exist, but model-based exposure and the strict official counterfactual oracle remain open. The expanded public MCP Inspector journey passed. Durable conversation turns guard replay, but pending approval capabilities remain process local; multiple instances would need durable owner-scoped approval state. The catalogue search currently scans city restaurants through the service and should be profiled before scaling.

Evidence: [test matrix](TEST_RESULTS.md), [evaluation status](EVALUATION.md), [failure analysis](FAILURE.md), [mobile onboarding](screenshots/empty-mobile.png), [desktop onboarding](screenshots/empty-desktop.png), and the [live app](https://twiggy-genie-c98s.onrender.com). No scored official report is available yet.
