# Architecture and trust boundaries

Twiggy Genie is a simulated ordering system. PostgreSQL and the commerce service own eligibility, prices, carts, approvals, and order state. Genie is a deterministic conversation controller backed by an authenticated remote MCP client (`apps/server/src/chat/controller.mjs`) plus an optional, bounded read-only Groq search planner (`apps/server/src/chat/groq.mjs`, model `openai/gpt-oss-20b`). The browser and third-party MCP callers reach the same commerce functions. No payment or delivery provider is connected.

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
  users ||--o| account_credentials : authenticates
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
  users ||--o{ group_sessions : hosts
  group_sessions ||--o{ group_members : includes
  users ||--o{ group_members : joins
  group_sessions ||--o{ group_proposals : collects
  group_members ||--o{ group_proposals : submits
  dishes ||--o{ group_proposals : references
  eval_rate_limits
  account_rate_limits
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

Evidence: [test matrix](TEST_RESULTS.md), [evaluation status](EVALUATION.md), [failure analysis](FAILURE.md), [mobile onboarding](screenshots/empty-mobile.png), [desktop onboarding](screenshots/empty-desktop.png), and the [live app](https://twiggy-genie-c98s.onrender.com).

## Trade-offs

| Decision | Choice made | Alternative considered | Why / trade-off |
|---|---|---|---|
| `confirmation_id` storage | Server-side in-memory capability map in Genie; SHA-256 hash in PostgreSQL `previews` | Passing raw capability through prompt/client state | Prevents models or clients from forging/replaying approvals; trade-off is pending chat approvals do not survive a server restart |
| Conversation planning | Deterministic controller over MCP + optional bounded read-only Groq search planner | Full end-to-end LLM tool-calling agent | Guarantees diet/allergen/budget safety, zero-cost deterministic path, and prompt-injection resistance; less flexible phrasing than unrestricted LLM planning |
| Catalogue search | City-level restaurant/dish scan filtered in service logic | Composite PostgreSQL indexes / full-text search | Simple and exact for 120 restaurants / 3,000 dishes with complex allergen/veg filtering; must be profiled and indexed before multi-city scale |
| Deployment topology | Single free-tier Render web service (API + simulator + static SPA) + free PostgreSQL | Separate worker, API, CDN, and managed HA DB | Zero-cost reproducible demo with simple rollback; trade-off is cold starts on idle and expiring free DB (2027-01-21) |

## Judging deep-dive

1. **Why `confirmation_id` lives in code (not the prompt):** `preview_order` mints a 256-bit random capability stored as a SHA-256 hash in PostgreSQL with a 5-minute TTL, cart version, profile version, and group membership fingerprint. Genie keeps the raw `confirmation_id` in server-side memory and strips it from every response shown to the user or any model (`publicPreview`). A model can never forge, replay, or silently trigger `place_order`; redemption happens only when a later, explicit, unambiguous human affirmative turn arrives.
2. **How Genie decides when to ask a clarifying question vs. act:** Ambiguous requests (`"something nice"`), unknown/uncertifiable safety terms (`"lactose-free"`, `"vegan"`, unknown allergies), missing items (`"make it two"` on an empty cart), or duplicate-name references move immediately to `clarifying` with zero writes. Delegated requests carrying ≥2 concrete constraints (`"order something spicy under 300 in 30 minutes, no peanuts, I am vegetarian"`) search via MCP, add the top eligible dish, and stop at `awaiting_approval` — never auto-placing. When a quantity edit exceeds a cap (`"make it two"` on a ₹272 dish under ₹300), Genie reports the exact doubled total (`₹544`) and keeps the original cart intact. Milder-swap requests (`"one spice level milder"`) inspect the same restaurant menu and propose an exact lower-spice variant (`D0601` → `D0604`) without mutating the cart.
3. **One real eval failure and what changed to fix it:** On the live 40-case eval at `9c1a50c`, only **12/40** cases passed diagnostic scoring: empty-order cases failed `no_allergen` because a final empty cart did not prove no earlier turn placed an order, and generic diet/meal requests (e.g. `"jain food, gluten free"`) risked Groq proposing `"jain food"` as a literal dish-name query returning zero results in Delhi/Mumbai/Hyderabad/Pune/Chennai. Tracking per-turn owned order counts (`bb5b527`) and verifying archive-proven refusals raised the live score to **23/40** (`0` errors, `0` violations), and adding `CONSTRAINT_ONLY_WORDS` filtering in `validateSearchQuery` (`apps/server/src/chat/groq.mjs`) prevents constraint-only words from masking eligible dishes. See also [FAILURE.md](FAILURE.md) for the earlier `CART_CHANGED` canonical snapshot fix.
