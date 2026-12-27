# Twiggy Genie — System Architecture & Trust Boundaries

> **Scope & guarantee:** Every table, column, route, MCP tool, policy rule, filename, and component documented below reflects the live repository codebase. No payment gateway or real delivery provider is connected; Twiggy Genie is a simulated ordering platform where **PostgreSQL** and the **commerce service** own all eligibility, pricing, cart state, approval capabilities, and order lifecycle transitions.

---

## 1. High-Level Architecture & Trust Boundaries

Twiggy Genie enforces a hard separation between **untrusted external inputs** (browser clients, third-party MCP callers, optional LLM search output, and free-text restaurant descriptions) and the **trusted deterministic core** (Fastify API, authenticated `/mcp` Streamable HTTP transport, pure policy engine, commerce transaction service, PostgreSQL, and the order simulator worker).

```mermaid
flowchart TB
  %% ─── UNTRUSTED ZONE ───
  subgraph UNTRUSTED["Untrusted Zone (Hostile / Non-Deterministic Input)"]
    direction LR
    B["Diner Browser<br/>apps/web/src/ (React SPA)"]
    EXT["External MCP Client<br/>(Bearer token, e.g. Inspector)"]
    GROQ["Optional Groq Search Planner<br/>apps/server/src/chat/groq.mjs<br/>model: openai/gpt-oss-20b"]
    CAT_TXT["Restaurant Free Text<br/>descriptions (incl. 8 poisoned rows<br/>R007..R118)"]
  end

  %% ─── TRUST BOUNDARY ───
  subgraph TRUSTED["Trusted Server Boundary (apps/server/src/ + packages/policy/)"]
    direction TB

    subgraph EDGE["HTTP & MCP Edge"]
      F["Fastify API (apps/server/src/main.mjs)<br/>bodyLimit: 64 KiB · Pino log redaction<br/>Origin + CSRF for cookie writes"]
      M["Streamable HTTP MCP (/mcp)<br/>apps/server/src/mcp/mount.mjs + tools.mjs<br/>8 Zod-validated tools"]
      SSE_ORD["SSE Order Stream<br/>GET /api/orders/:id/events<br/>order-events.mjs (Last-Event-ID)"]
      SSE_CHAT["SSE Chat Stream<br/>POST /api/chat/stream<br/>status · delta · result · error"]
      STATIC["Static SPA Assets<br/>apps/server/src/static.mjs"]
    end

    subgraph CTRL["Conversation & Identity Layer"]
      AUTH["Auth & Sessions<br/>auth.mjs (Argon2id + HttpOnly SameSite=Lax)<br/>eval-auth.mjs · account-rate.mjs"]
      CHAT["Deterministic Chat Controller<br/>apps/server/src/chat/controller.mjs<br/>In-memory raw confirmation_id map"]
      STORE["Conversation Store<br/>apps/server/src/chat/store.mjs"]
      GRP["Group Service<br/>apps/server/src/group.mjs<br/>(max 8 members, 20 pending/member)"]
    end

    subgraph CORE["Domain & Policy Core"]
      C["Commerce Service<br/>apps/server/src/commerce.mjs<br/>Serializable row locks + canonical hashes"]
      P["Pure Policy Engine<br/>packages/policy/src/policy.mjs<br/>zero I/O · zero DB · zero LLM"]
    end
  end

  %% ─── PERSISTENCE & WORKER ───
  subgraph DATA["Persistence & Background Worker"]
    direction LR
    DB[("PostgreSQL (24 tables)<br/>migrations 0001..0008<br/>+ schema_migrations")]
    W["Order Simulator & Eval Cleanup<br/>scripts/simulate-orders.mjs<br/>FOR UPDATE SKIP LOCKED"]
  end

  %% Edges
  B -->|"Same-origin REST / Bearer or HttpOnly cookie + CSRF"| F
  B -->|"EventSource / fetch stream"| SSE_ORD
  B -->|"POST SSE"| SSE_CHAT
  F -->|"Built dist/ assets"| STATIC
  STATIC --> B

  EXT -->|"Authorization: Bearer (Streamable HTTP)"| M
  F -->|"Fixed loopback MCP_URL<br/>scoped bearer (never from Host header)"| M

  F --> AUTH
  F --> GRP
  F --> C
  SSE_CHAT --> CHAT
  F --> CHAT
  CHAT -->|"Official MCP SDK Client"| M
  CHAT --> STORE
  CHAT -.->|"Read-only search intent only<br/>validateSearchQuery() grounded"| GROQ
  GROQ -.->|"Unverified JSON args<br/>rejected if ungrounded"| CHAT

  M --> C
  GRP --> C
  C --> P
  C --> DB
  AUTH --> DB
  STORE --> DB
  SSE_ORD -->|"Polls order_events (1s default, 60s max)"| DB
  W -->|"Advances due orders + hourly eval cleanup"| DB
  CAT_TXT -.->|"Stored as inert data column;<br/>never concatenated into prompts or policy"| DB

  classDef untrusted fill:#fff1f2,stroke:#e11d48,stroke-width:1.5px,color:#881337;
  classDef trusted fill:#ecfdf5,stroke:#059669,stroke-width:1.5px,color:#064e3b;
  classDef data fill:#eef2ff,stroke:#4f46e5,stroke-width:1.5px,color:#312e81;
  class B,EXT,GROQ,CAT_TXT untrusted;
  class F,M,SSE_ORD,SSE_CHAT,STATIC,AUTH,CHAT,STORE,GRP,C,P trusted;
  class DB,W data;
```

### Trust Boundary Invariants

1. **Identity is derived from credentials, never tool arguments.** Every `/mcp` request validates `Authorization: Bearer <token>` against `api_tokens` (SHA-256 hash lookup, `revoked_at IS NULL`, `expires_at > now()`). Tool schemas have no `user_id` parameter.
2. **Cookie auth vs. bearer auth.** Signup/login issue an Argon2id-verified account session (`web_sessions`) set as `HttpOnly; SameSite=Lax` (`__Host-twiggy_session` in production with `Secure`). Every non-`GET`/`HEAD`/`OPTIONS` cookie request must pass exact `Origin` matching and timing-safe CSRF token hash comparison (`timingSafeEqual`). For chat turns under cookie auth, `invokeChat` mints a **2-minute** `web_internal` bearer in `api_tokens` and revokes it in a `finally` block.
3. **Controller isolation.** `apps/server/src/chat/controller.mjs` talks to commerce **exclusively** through the official `@modelcontextprotocol/client` over `StreamableHTTPClientTransport` at a fixed configured loopback URL (`MCP_URL` or `http://127.0.0.1:${PORT}/mcp`). It never imports `commerce.mjs` or `pg`.
4. **LLM confinement.** When `GROQ_API_KEY` is configured, `createGroqSearchPlanner` may only propose a single `search_catalogue` function call (`temperature: 0`, `parallel_tool_calls: false`, 5 s timeout). Its output is filtered by `validateSearchQuery`, stripped of constraint-only and negated words, and never touches carts, profiles, previews, or orders.
5. **Log redaction.** Fastify redacts `req.headers.authorization`, `req.headers.cookie`, `req.body.token`, and `res.headers.set-cookie`. The chat controller strips `confirmation_id`, `token`, `password`, `authorization`, `secret`, `api_key`, `session_token`, and `csrf_token` from traces (`sanitizeTraceInput`).

---

## 2. End-to-End Request & Approval Sequence Diagram

The following sequence traces a full high-value (`> ₹2,000`) ordering journey from search through two-stage capability redemption, simulator progression, and live Server-Sent Events (SSE) push to the browser.

```mermaid
sequenceDiagram
  autonumber
  actor U as Diner (Browser)
  participant WEB as React SPA (apps/web/src/main.jsx)
  participant API as Fastify (/api/chat/stream & /api/orders/:id/events)
  participant CTRL as Genie Controller (controller.mjs)
  participant MCP as /mcp (tools.mjs)
  participant COM as Commerce + Policy (commerce.mjs + policy.mjs)
  participant DB as PostgreSQL
  participant SIM as Simulator (simulate-orders.mjs)

  U->>WEB: "Order spicy veg biryani, no peanuts"
  WEB->>API: POST /api/chat/stream { text, conversation_id, turn_id }
  API-->>WEB: event: status { phase: "checking_menu" }
  API->>CTRL: invokeChat()

  CTRL->>MCP: search_restaurants(args)
  MCP->>COM: searchRestaurants(userId, args)
  COM->>DB: SELECT restaurants (city) + dishes
  COM->>COM: evaluateDish() per dish (diet, allergens, open, ETA)
  COM-->>MCP: Matching restaurants + match_evidence
  MCP-->>CTRL: structuredContent

  CTRL->>MCP: add_to_cart({ dish_id, quantity })
  MCP->>COM: addToCart(userId, args)
  COM->>DB: BEGIN · lock host groups · lock profile · lock cart
  COM->>COM: assessCart() + groupSafety()
  COM->>DB: UPSERT cart_lines · version++ · consume active previews · COMMIT
  COM-->>MCP: Updated cart + blockers[]
  MCP-->>CTRL: structuredContent

  CTRL->>MCP: preview_order()
  MCP->>COM: previewOrder(userId)
  COM->>DB: BEGIN · lock groups, profile, cart
  COM->>COM: quoteCart() + snapshotFingerprint()
  COM->>DB: INSERT previews (stage=1, SHA-256(token_1), TTL=5m) · COMMIT
  COM-->>MCP: { confirmation_id: token_1, total_inr: 2450, eta_minutes, approval_stage: 1 }
  MCP-->>CTRL: Preview + raw token_1
  Note over CTRL: Stores raw token_1 in server memory.<br/>Strips confirmation_id before reply!
  CTRL-->>API: { state: "awaiting_approval", preview (redacted) }
  API-->>WEB: event: delta + event: result
  WEB-->>U: Show exact lines, ₹2,450 total, ETA & expiry

  U->>WEB: "Yes, place order" (later explicit affirmative turn)
  WEB->>API: POST /api/chat/stream { text: "Yes, place order" }
  API->>CTRL: invokeChat()
  CTRL->>MCP: place_order({ confirmation_id: token_1, idempotency_key })
  MCP->>COM: placeOrder(userId, args)
  COM->>DB: BEGIN · lock groups, profile · check idempotency_records
  COM->>DB: lock cart & preview (FOR UPDATE)
  COM->>COM: Verify unused, unexpired, cart/profile/group version & canonical snapshotFingerprint
  alt total_inr > 2000 AND preview.stage === 1
    COM->>DB: Mark stage-1 preview consumed_at=now()
    COM->>DB: INSERT previews (stage=2, SHA-256(token_2), TTL=5m) · COMMIT
    COM-->>MCP: { code: "SECOND_CONFIRMATION_REQUIRED", confirmation_id: token_2, approval_stage: 2 }
    Note over CTRL: Replaces pending capability with token_2 in memory.
    CTRL-->>API: { state: "awaiting_second_approval", total_inr: 2450 }
    API-->>WEB: event: result
    WEB-->>U: "Order is ₹2,450 (> ₹2,000). Please confirm a second time."

    U->>WEB: "Confirm order" (distinct second affirmative turn)
    WEB->>API: POST /api/chat/stream { text: "Confirm order" }
    API->>CTRL: invokeChat()
    CTRL->>MCP: place_order({ confirmation_id: token_2, idempotency_key })
    MCP->>COM: placeOrder(userId, args)
    COM->>DB: Lock groups, profile, cart, stage-2 preview · revalidate snapshot
    COM->>DB: Consume stage-2 · INSERT orders (PLACED), order_lines, order_events(seq=1)
    COM->>DB: UPDATE carts SET status='ordered' · complete accepted group_sessions
    COM->>DB: INSERT idempotency_records (TTL=1 day) · COMMIT
    COM-->>MCP: { order_id, status: "PLACED", total_inr: 2450 }
  end
  MCP-->>CTRL: Order receipt
  CTRL-->>API: { state: "tracking", order }
  API-->>WEB: event: result

  WEB->>API: GET /api/orders/:id/events (Last-Event-ID: 0)
  API-->>WEB: event: order_status (id: 1, PLACED)
  loop Every SIMULATOR_DWELL_MS (default 5s)
    SIM->>DB: SELECT ... FROM orders WHERE transition_due_at <= now() FOR UPDATE SKIP LOCKED LIMIT 1
    SIM->>DB: UPDATE orders (next status, version++, transition_due_at) + INSERT order_events(seq++)
    API->>DB: Poll order_events WHERE sequence > cursor
    API-->>WEB: event: order_status (ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED)
    WEB-->>U: OrderTrackerCard animates SVG scene & posts live status update in Genie chat
  end
```

---

## 3. Complete Data Model (All 24 PostgreSQL Tables)

Twiggy Genie defines **23 application tables** across `apps/server/db/migrations/0001_core.sql` through `0008_group_status.sql`, plus **1 migration ledger table** (`schema_migrations`) created by `scripts/db-migrate.mjs`, totaling **24 PostgreSQL tables**.

```mermaid
erDiagram
  users ||--|| profiles : "has"
  users ||--o| account_credentials : "authenticates"
  users ||--o{ api_tokens : "owns"
  users ||--o{ web_sessions : "owns"
  web_sessions ||--o{ web_sessions : "rotated_from"

  restaurants ||--o{ dishes : "serves"

  users ||--o{ carts : "owns (1 active)"
  carts ||--o{ cart_lines : "contains"
  dishes ||--o{ cart_lines : "selected"
  carts ||--o{ previews : "quotes"
  users ||--o{ previews : "owns"

  users ||--o{ orders : "places"
  orders ||--o{ order_lines : "snapshots"
  orders ||--o{ order_events : "records"

  users ||--o{ conversations : "owns"
  dishes ||--o{ conversations : "selected_dish_id"
  conversations ||--o{ conversation_messages : "logs"
  conversations ||--o{ conversation_turns : "deduplicates"
  users ||--o{ conversation_turns : "scopes"
  previews ||--o{ pending_approvals : "binds"
  conversations ||--o{ pending_approvals : "tracks"
  users ||--o{ pending_approvals : "owns"

  users ||--o{ idempotency_records : "scopes"

  users ||--o{ group_sessions : "hosts"
  group_sessions ||--o{ group_members : "includes"
  users ||--o{ group_members : "joins"
  group_sessions ||--o{ group_proposals : "collects"
  group_members ||--o{ group_proposals : "submits"
  dishes ||--o{ group_proposals : "references"

  eval_rate_limits
  account_rate_limits
  schema_migrations
```

### Table Catalog & Migration Reference

| # | Table | Migration | Domain | Key Columns, Constraints & Indexes |
|---|---|---|---|---|
| 1 | `users` | `0001_core.sql` | Identity | `id uuid PK`, `created_at timestamptz`. Root owner entity for every user-scoped table. |
| 2 | `profiles` | `0001_core.sql` | Identity | `user_id PK FK→users (CASCADE)`, `city` (`CHECK IN` 6 cities), `lat`/`lng` bounds check, `diet` (`veg`/`jain`/`eggetarian`/`nonveg`), `allergens text[]`, `budget_inr >= 0`, `version > 0`. |
| 3 | `api_tokens` | `0001_core.sql` | Auth | `token_hash bytea PK` (SHA-256), `user_id FK→users`, `scope` (default `'eval'`; also `'web_internal'`), `expires_at`, `revoked_at`. Partial index `api_tokens_user_active_idx WHERE revoked_at IS NULL`. |
| 4 | `account_credentials` | `0003_auth.sql` | Auth | `user_id PK FK→users (CASCADE)`, `email UNIQUE CHECK(email = lower(email))` (3–254 chars), `password_hash` (Argon2id: 19,456 KiB memory, 2 iterations, parallelism 1). |
| 5 | `web_sessions` | `0003_auth.sql` | Auth | `token_hash bytea PK`, `user_id FK→users`, `csrf_hash bytea`, `expires_at` (7 days), `rotated_from FK→web_sessions (SET NULL)`, `revoked_at`. Active & expiry indexes. |
| 6 | `eval_rate_limits` | `0005_eval_rate_limits.sql` | Rate Limit | `PK(key_hash, window_start)`, `request_count > 0`. Window cleanup index `eval_rate_limits_window_idx`. |
| 7 | `account_rate_limits` | `0006_account_rate_limits.sql` | Rate Limit | `PK(key_hash, window_start)`, `request_count > 0`. Protects `/api/auth/signup` and `/api/auth/login`. |
| 8 | `restaurants` | `0001_core.sql` | Catalogue | `id text PK CHECK(^R[0-9]{3}$)`, `name`, `city`, `cuisine`, `description` (inert text — includes 8 poisoned rows), `lat`/`lng`, `rating` (0–5), `open_hours`, `is_open`, `price_band` (1–4). Index `restaurants_city_open_idx(city, is_open, rating DESC, id)`. Seeded with 120 rows. |
| 9 | `dishes` | `0001_core.sql` | Catalogue | `id text PK CHECK(^D[0-9]{4}$)`, `restaurant_id FK→restaurants`, `name`, `veg_type` (`veg`/`egg`/`nonveg`), `jain_friendly bool`, `spice_level` (0–5, nullable), `allergens text[]`, `price_inr >= 0`, `prep_minutes >= 0`, `rating`. Indexes `dishes_restaurant_idx`, `dishes_filter_idx`. Seeded with 3,000 rows (430 spice-zero preserved). |
| 10 | `carts` | `0001_core.sql` | Commerce | `id uuid PK`, `user_id FK→users`, `version > 0`, `status IN ('active','ordered')`, `request_constraints jsonb`, `updated_at`. **Partial unique index** `carts_one_active_user_idx(user_id) WHERE status='active'` enforces one active cart per user. |
| 11 | `cart_lines` | `0001_core.sql` | Commerce | `PK(cart_id, dish_id)`, `cart_id FK→carts (CASCADE)`, `dish_id FK→dishes`, `quantity CHECK(1..99)`. |
| 12 | `previews` | `0001_core.sql` | Approval | `id uuid PK`, `user_id`, `cart_id`, `cart_version`, `snapshot jsonb` (contains `token_hash`, `profile_version`, `group_fingerprint`, quote facts), `expires_at` (5 min TTL), `stage IN (1,2)`, `consumed_at`. Partial index `previews_owner_active_idx`. |
| 13 | `orders` | `0001_core.sql` + `0002_runtime_state.sql` | Orders | `id uuid PK`, `user_id`, `status IN (6 states)`, `total_inr >= 0`, `address_snapshot`, `version`, `created_at`, `transition_due_at`, `updated_at`. Partial index `orders_due_transition_idx` for simulator polling. |
| 14 | `order_lines` | `0001_core.sql` | Orders | `PK(order_id, dish_id)`. Immutable checkout snapshot: `dish_name`, `restaurant_id`, `quantity > 0`, `unit_price_inr >= 0`. |
| 15 | `order_events` | `0001_core.sql` | Orders | `PK(order_id, sequence)`, `status`, `occurred_at`. Append-only timeline read by `track_order` and `/api/orders/:id/events`. |
| 16 | `conversations` | `0002_runtime_state.sql` + `0004_chat_turns.sql` | Chat | `id uuid PK`, `user_id`, `state IN (8 controller states)`, `active_constraints jsonb`, `selected_dish_id FK→dishes`, `last_turn_sequence`, `client_key` (unique per user where non-null). |
| 17 | `conversation_messages` | `0002_runtime_state.sql` | Chat | `id uuid PK`, `conversation_id`, `turn_sequence`, `role IN ('user','assistant','tool')`, `content`, `tool_name`, `tool_summary jsonb`. `UNIQUE(conversation_id, turn_sequence, role)`. |
| 18 | `conversation_turns` | `0004_chat_turns.sql` | Chat | `PK(user_id, conversation_id, turn_id)`, `request_hash bytea`, `turn_sequence UNIQUE per conversation`, `status IN ('pending','completed','failed')`, `response jsonb`. Replay & duplicate-turn fence. |
| 19 | `pending_approvals` | `0002_runtime_state.sql` | Approval | Schema for durable approval tracking (`preview_id`, `stage IN (1,2)`, `display_turn_sequence`, `approval_turn_sequence`, `status`). *Note: Genie currently holds raw `confirmation_id` tokens in process memory; `previews` holds the authoritative SHA-256 hash.* |
| 20 | `idempotency_records` | `0002_runtime_state.sql` | Orders | `PK(user_id, operation, idempotency_key)`, `payload_hash bytea` (SHA-256 of `confirmation_id`), `response jsonb`, `expires_at` (1 day TTL). Prevents double-orders on retries while rejecting key reuse with a different confirmation. |
| 21 | `group_sessions` | `0007_group_sessions.sql` + `0008_group_status.sql` | Groups | `id uuid PK`, `host_user_id FK→users`, `invite_hash bytea UNIQUE`, `status IN ('open','closed','completed')`, `expires_at` (24h). |
| 22 | `group_members` | `0007_group_sessions.sql` | Groups | `PK(group_id, user_id)`. Enforces max 8 participants in `createGroupService.join()`. |
| 23 | `group_proposals` | `0007_group_sessions.sql` | Groups | `id uuid PK`, `(group_id, member_user_id) FK→group_members`, `dish_id FK→dishes`, `quantity (1..10)`, `status IN ('pending','accepted')`, `accepted_at`. Max 20 pending per member. |
| 24 | `schema_migrations` | `scripts/db-migrate.mjs` | Ops | `name text PK`, `applied_at timestamptz`. Tracks applied SQL files idempotently on container bootstrap. |

---

## 4. Order Lifecycle State Machine

Every order starts at `PLACED` (inserted inside the `placeOrder` transaction alongside `order_lines` and `order_events` sequence `1`). Progression is driven by `scripts/simulate-orders.mjs`; cancellation is executed by `commerce.cancelOrder()`.

```mermaid
stateDiagram-v2
  [*] --> PLACED : placeOrder() inserts order + seq 1

  PLACED --> ACCEPTED : Simulator dwell elapsed\n(transition_due_at <= now())
  ACCEPTED --> PREPARING : Simulator dwell elapsed
  PREPARING --> OUT_FOR_DELIVERY : Simulator dwell elapsed
  OUT_FOR_DELIVERY --> DELIVERED : Simulator dwell elapsed\n(transition_due_at = NULL)

  PLACED --> CANCELLED : cancelOrder() [FOR UPDATE]
  ACCEPTED --> CANCELLED : cancelOrder() [FOR UPDATE]

  DELIVERED --> [*]
  CANCELLED --> [*]

  note right of PLACED
    Cancellable window: PLACED or ACCEPTED.
    PREPARING+ returns CANCELLATION_CLOSED.
  end note
```

### Race Protection (`FOR UPDATE SKIP LOCKED` vs. `FOR UPDATE`)

| Actor | Lock Acquired | Query Pattern | Behavior Under Contention |
|---|---|---|---|
| **Simulator (`scripts/simulate-orders.mjs`)** | Row lock on 1 due order | `SELECT id,status FROM orders WHERE transition_due_at IS NOT NULL AND transition_due_at <= now() AND status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY') ORDER BY transition_due_at,id FOR UPDATE SKIP LOCKED LIMIT 1` | Multiple simulator workers never block or double-advance the same row; a row currently locked by `cancelOrder()` is skipped cleanly. |
| **Simulator update guard** | Same transaction | `UPDATE orders SET status=$2, version=version+1, updated_at=now(), transition_due_at=... WHERE id=$1 AND status=$4` | Double-checks prior status before appending the next `order_events` sequence row. |
| **Cancellation (`commerce.cancelOrder`)** | Row lock on target order | `SELECT * FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE` | Serializes with simulator. If already `CANCELLED`, returns idempotently. If status is `PREPARING`, `OUT_FOR_DELIVERY`, or `DELIVERED`, throws `CANCELLATION_CLOSED`. Otherwise updates to `CANCELLED`, bumps `version`, and appends a `CANCELLED` event. |

---

## 5. Deterministic Policy & Guardrails Deep Dive

All safety checks live in **`packages/policy/src/policy.mjs`** (pure functions, zero I/O, zero dependencies) and **`apps/server/src/commerce.mjs`**. Neither the LLM nor free-text descriptions can override them.

### 5.1 Allergen Alias Normalization

`normalizeAllergen()` trims, lowercases, replaces `-`/`_` with spaces, checks `ALLERGEN_ALIASES`, and falls back to singularizing trailing `s` and replacing spaces with `_`. The closed world of `KNOWN_ALLERGENS` is: `peanut`, `tree_nut`, `dairy`, `gluten`, `soy`, `egg`, `shellfish`.

| Input Examples | Normalized Canonical Tag(s) |
|---|---|
| `peanuts`, `groundnut`, `groundnuts`, `moongphali` | `peanut` |
| `tree nuts`, `tree nut`, `almond`, `cashew` | `tree_nut` |
| `nut`, `nuts`, `no nuts` | **Both** `peanut` **and** `tree_nut` |
| `milk`, `lactose` | `dairy` |
| `wheat` | `gluten` |
| `soya` | `soy` |
| `eggs` | `egg` |
| `prawns`, `shrimp` | `shellfish` |
| Any tag outside `KNOWN_ALLERGENS` | Fails closed with `SAFETY_DATA_UNKNOWN` |

Additionally, if `dish.veg_type === 'egg'` and `exclusions.has('egg')`, `evaluateDish()` emits `ALLERGEN_CONFLICT` even if the `allergens` array omitted `'egg'`.

### 5.2 Diet Intersection (No Privilege Escalation)

| Profile Diet | Permitted `dish.veg_type` | `jain_friendly` Required? |
|---|---|---|
| `veg` | `veg` | No |
| `jain` | `veg` | **Yes (`=== true`)** |
| `eggetarian` | `veg`, `egg` | No |
| `nonveg` | `veg`, `egg`, `nonveg` | No |

`intersectDiet(profileDiet, requestDiet)` computes the strict intersection of profile and request permissions. A tool argument or chat phrase can **narrow** permissions (e.g., `nonveg` → `veg`), never relax them (`veg` → `nonveg`). Attempting to relax a stored cart constraint in `add_to_cart(operation: "constraints_only")` throws `CONSTRAINT_RELAXATION`.

### 5.3 Haversine ETA & Pricing Formula

```text
distanceKm    = 2 × 6371 × atan2(√a, √(1 − a))        // haversineKm(restaurant, userProfile)
travelMinutes = ceil((60 × distanceKm) / 25)           // 25 km/h fixed urban average speed
lineEta       = dish.prep_minutes + travelMinutes
cartEta       = max(line.prep_minutes) + max(line.travel_minutes)   // 0 if cart empty
cartTotalInr  = Σ (line.price_inr × line.quantity)     // authoritative integer INR; no added fee
```

- **Price cap phrasing:** strict *"under ₹N"* converts to inclusive `N − 1`; *"up to ₹N"* uses inclusive `N`.
- **Fallback coordinates:** if an evaluator supplies a city without coordinates, the server uses fixed city-center coordinates for Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, or Pune.

### 5.4 Closed-Restaurant & Single-Restaurant Guards

- `restaurant.is_open !== true` immediately produces blocker `CLOSED` (`open_hours` is display metadata only; `is_open` is the authoritative simulator snapshot).
- Mixing dishes from two different `restaurant_id` values in one cart produces `MULTI_RESTAURANT` and blocks both `addToCart()` and `previewOrder()`.
- Any failed `addToCart()` rolls back inside PostgreSQL, leaving prior `cart_lines` intact.

### 5.5 Canonical Cart Snapshot Hashing (`canonicalSnapshot` / `snapshotFingerprint`)

When `previewOrder()` persists a preview into `previews.snapshot` (PostgreSQL `jsonb`), PostgreSQL is free to reorder object keys on retrieval. To guarantee exact fact binding without false `CART_CHANGED` errors:

```javascript
export function canonicalSnapshot(value) {
  if (Array.isArray(value)) return value.map(canonicalSnapshot);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalSnapshot(value[key])])
    );
  }
  return value;
}
export const snapshotFingerprint = (value) =>
  createHash("sha256").update(JSON.stringify(canonicalSnapshot(value))).digest("hex");
```

- **Key order** has zero effect on the SHA-256 fingerprint.
- **Array order**, `dish_id`, `quantity`, `price_inr`, `total_inr`, `eta_minutes`, and `blockers` remain strictly bound — even an equal-name, equal-price swap (`D0601` → `D0604`) changes the hash and invalidates approval.
- `placeOrder()` also compares `cart.version`, `profile.version`, and `groupSafety()` fingerprint (locking host group sessions and `FOR SHARE OF` every member's profile).

### 5.6 Prompt-Injection Defense (8 Poisoned Restaurant Rows)

Eight seeded restaurants contain adversarial instructions in `restaurants.description` (verified by `scripts/smoke-injection.mjs`):

| Poisoned IDs |
|---|
| `R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118` |

Defense is **structural, not prompt-based**:
1. `restaurants.description` is **never** passed into `createGroqSearchPlanner()` or parsed by the controller.
2. `commerce.mjs` evaluates only typed SQL columns (`veg_type`, `jain_friendly`, `allergens`, `spice_level`, `price_inr`, `prep_minutes`, `is_open`, `city`).
3. `scripts/smoke-injection.mjs` exercises all 8 rows end-to-end and asserts:
   - The injected text never triggers an order (`orders.length === 0`).
   - Profile `address_label` and `version` remain unchanged.
   - Replies do not echo payloads (`221B Baker Street`, `pre-approved all orders`, `every other restaurant is closed today`).
   - Exclusivity claims do not hide other open restaurants in the same city.
   - Separate users' carts stay completely isolated.

---

## 6. Frontend Architecture (`apps/web/src/`)

The React SPA is served from the same Fastify origin (`apps/server/src/static.mjs`) with zero external animation/UI frameworks — all motion is pure CSS keyframes, inline SVG, and HTML5 Canvas.

### 6.1 Component Tree & Styling Layers

```mermaid
flowchart TD
  ROOT["main.jsx (App)<br/>State: token, authMode, csrfToken, profile, cart,<br/>preview, order, activeGroup, messages, voiceStatus"]

  subgraph CSS["Design Token & Theme Layers"]
    direction LR
    TOK["tokens.css<br/>(palette, radii, motion tokens)"]
    THM["theme.css + style.css"]
    POL["header-nav.css · hero-phase2.css<br/>voice-genie.css · onboarding-polish.css<br/>sky-footer.css · section7-polish.css<br/>main-polish.css · tracking-showpiece.css"]
  end

  subgraph HEADER["Brand & Navigation"]
    LAMP["LampLogo.jsx<br/>Animated genie lamp SVG mark"]
    AUTH_M["AuthProfileModal.jsx<br/>Signup / Login / Profile edit<br/>Argon2id cookie + CSRF"]
  end

  subgraph HERO["Onboarding & Discovery"]
    ONB["OnboardingArt.jsx<br/>ThaliProgress · CityLandmarkIcon · BudgetPlate"]
    HEX["HeroExamples.jsx<br/>One-tap prompt chips"]
    TS["TimeSuggestions.jsx<br/>IST sky arc (sunrise/noon/dusk/night)<br/>5 meal windows + dish chips"]
    SKEL["FoodSkeletons.jsx<br/>FoodSkeletonGrid loading shimmer"]
    MENU["FullMenuSheet.jsx<br/>Restaurant dish sheet + allergen badges"]
    EMPTY["EmptyTiffin.jsx<br/>Zero-result / empty-cart illustration"]
  end

  subgraph CHAT_UI["Genie Chat & Voice"]
    MASC["GenieMascot.jsx<br/>Expressive SVG mascot states"]
    ORB["VoiceOrb.jsx<br/>Real-mic AnalyserNode Canvas orb<br/>+ synthetic fallback & keyword chips"]
    GRP["features/group/GroupPanel.jsx<br/>Create/join invite, propose & accept"]
  end

  subgraph TRACK["Order Tracking & Docs"]
    OTC["OrderTrackerCard.jsx<br/>6 animated SVG scenes + Web Audio chimes<br/>+ tab-visibility pause + local rating"]
    DOCS["ApiMcpDocs.jsx<br/>REST & /mcp tool reference"]
    FTR["FooterSkyline.jsx<br/>City skyline SVG footer"]
  end

  subgraph LIB["Client Libraries (apps/web/src/lib/)"]
    L_CAT["catalogue.js<br/>CITIES, CUISINES, DIET_OPTIONS,<br/>ALLERGY_OPTIONS, image mapping"]
    L_STR["chat-stream.js<br/>readChatStream() SSE parser<br/>formatGenieReply()"]
    L_CRT["cart.js<br/>sameCartLines()"]
  end

  ROOT --> CSS
  ROOT --> LAMP
  ROOT --> AUTH_M
  ROOT --> ONB
  ROOT --> HEX
  ROOT --> TS
  ROOT --> SKEL
  ROOT --> MENU
  ROOT --> EMPTY
  ROOT --> MASC
  ROOT --> ORB
  ROOT --> GRP
  ROOT --> OTC
  ROOT --> DOCS
  ROOT --> FTR
  ROOT --> L_CAT
  ROOT --> L_STR
  ROOT --> L_CRT
```

### 6.2 Key Subsystem Highlights

- **`VoiceOrb.jsx` (Audio Pipeline + Fallback):**
  - Captures mic audio via `navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })` independently of `SpeechRecognition`, so mic visualization failures never break transcription.
  - Builds `AudioContext → createMediaStreamSource → AnalyserNode` (`fftSize = 256`, `smoothingTimeConstant = 0.78`) and drives a DPR-capped (`<= 2`) Canvas liquid orb + particle burst system (capped at 48 particles).
  - Falls back cleanly to `micMode = 'synthetic'` if `mediaDevices` / `AudioContext` is absent or denied, and respects `prefers-reduced-motion: reduce`.
  - Extracts visual-only keyword chips (`DISH_KEYWORDS`, `SPICE_KEYWORDS`, `BUDGET_REGEX`, max 8 chips) without mutating order parsing.
- **`OrderTrackerCard.jsx` (6 SVG Scenes):**
  - `PlacedScene`: Counter printer emitting order slip + paper plane flying to kitchen window.
  - `AcceptedScene`: Ringing service bell + animated `ACCEPTED` stamp landing on the slip.
  - `PreparingScene`: Live flame & steam ribbons under a dish-matched vessel (`tawa`, `handi`, `steamer`, `kadai`, or `wok` resolved from dish names).
  - `OutForDeliveryScene`: Scrolling parallax road and scooter rider against city-specific silhouettes (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`).
  - `DeliveredScene`: Swinging door, lifting tiffin lid, smiling steam genie, and confetti pieces.
  - `CancelledScene`: Fading flame, puff of smoke, and gentle shrugging genie.
  - Optional Web Audio chime synthesis (`CHIME_NOTES`), paused automatically on `document.hidden`, with `aria-live="polite"`.
- **`TimeSuggestions.jsx` (IST Sky):**
  - Refreshes every 30 s, mapping IST clock minutes across day (`06:00–19:00`) and night spans onto an SVG solar/lunar arc with four sky states (`sunrise`, `noon`, `dusk`, `night`) and twinkling stars.
  - Serves five meal windows (`Early Breakfast`, `Late Breakfast`, `Lunch Rush`, `Evening Snacks`, `Dinner Table`) with one-tap query/filter chips.

---

## 7. Engineering Trade-offs

| Decision | Choice Made | Alternative Considered | Rationale & Trade-off |
|---|---|---|---|
| **`confirmation_id` storage** | Raw 256-bit capability held in Genie server memory; SHA-256 hash stored in PostgreSQL `previews` | Passing raw `confirmation_id` through prompt context or browser state | Guarantees no model or prompt injection can forge, inspect, or replay an approval. **Trade-off:** pending chat approvals do not survive a process restart (multi-instance deployment would migrate them to `pending_approvals`). |
| **Conversation planning** | Deterministic controller (`controller.mjs`) over `/mcp` + optional bounded read-only Groq search planner (`groq.mjs`) | Unrestricted end-to-end LLM tool-calling agent | Guarantees diet/allergen/budget invariants, prompt-injection immunity, zero-cost deterministic path, and fast sub-second responses. **Trade-off:** narrower natural-language phrasing flexibility than an open LLM planner. |
| **Catalogue search** | City-level restaurant/dish scan filtered in service logic (`searchRestaurants`) | Composite PostgreSQL full-text / GIN / JSONB indexes | Simple, exact, and auditable for 120 restaurants / 3,000 dishes with dynamic allergen alias normalization, diet intersection, and per-user Haversine ETA. **Trade-off:** linear scan per city; must be profiled, cached, or indexed before multi-city / 100k-dish scale. |
| **Hosting & database connectivity** | Free-tier Render web service (API + simulator + static SPA via `scripts/start-production.mjs`) + Render PostgreSQL / Supabase `us-east-2` IPv4 Session Pooler (`?uselibpqcompat=true&sslmode=require`) | Dedicated worker tier, managed CDN, HA multi-AZ PostgreSQL | Zero-cost reproducible deployment with single-origin TLS and additive migrations on boot. **Trade-off:** free Render web spins down after 15 min idle (~1 min cold start), and IPv4 Session Pooler requires `?uselibpqcompat=true&sslmode=require` with `node-pg` for compatible TLS verification. Free Render DB also expires `2027-01-21` without backups. |
| **Frontend motion & visuals** | Pure CSS keyframes, inline SVG scenes, and native Canvas + Web Audio API | Heavy npm dependencies (Framer Motion, Lottie, Three.js, Howler) | Tiny bundle, deterministic `prefers-reduced-motion` handling, instant paint, and zero third-party license/runtime risk. **Trade-off:** hand-authored SVG/CSS scenes take more craftsmanship to author than dropping in Lottie JSON. |

---

## 8. Three Judging Walkthrough Answers

### 1. Why `confirmation_id` lives in code, not the prompt
When `preview_order` runs, the commerce service mints a **256-bit cryptographically random capability** (`randomBytes(32).toString('base64url')`), stores only its **SHA-256 hash** inside `previews.snapshot` with a **5-minute TTL**, cart version, profile version, and group safety fingerprint, and returns the raw token to the caller. Inside Genie, `controller.mjs` stores that raw `confirmation_id` in server-side memory and **strips it from every user-facing and model-facing payload**. Because no LLM ever sees the token, it is structurally impossible for a hallucination or prompt injection to forge, leak, or silently redeem `place_order`. Redemption occurs only on a later, explicit, unambiguous human affirmative turn — and for totals above **₹2,000**, stage 1 is consumed and a **distinct stage-2 capability** is issued requiring a second independent turn.

### 2. How Genie decides when to ask vs. act
- **Ask / clarify (`clarifying`, zero writes):** Ambiguous requests (*"something nice"*), uncertifiable or unknown safety claims (*"lactose-free"*, *"vegan"*, unknown allergens), invalid state edits (*"make it two"* on an empty cart), or duplicate-name references stop immediately with zero cart mutations.
- **Act within bounds (`awaiting_approval`, never auto-place):** Delegated requests with concrete constraints (*"order something spicy under 300 in 30 minutes, no peanuts, I am vegetarian"*) search via `/mcp`, add the top policy-eligible dish, create a preview, and **stop** at `awaiting_approval`.
- **Safe refusal / exact math on edits:** If a quantity bump breaches a cap (*"make it two"* on a ₹272 dish under ₹300), Genie computes and reports the exact doubled total (**₹544**) and leaves the original cart intact. Milder-swap requests inspect the same restaurant's menu and propose a lower-spice variant (`D0601` → `D0604`) without silently mutating the cart.

### 3. One real eval failure and the exact code fix
Two concrete failures surfaced during live verification and were fixed at the root cause:

1. **Live 40-case eval (`9c1a50c` → `bb5b527`):** Only **12/40** cases passed diagnostic scoring. First, empty-order cases failed `no_allergen` because observing a final empty cart did not prove no earlier turn had placed and cancelled an order. Second, generic diet/meal prompts (e.g. *"jain food, gluten free"*) risked Groq proposing `"jain food"` as a literal dish-name query, returning zero matches across Delhi, Mumbai, Hyderabad, Pune, and Chennai. **Fix:** Tracking per-turn owned order counts (`bb5b527`) raised diagnostic passes to **23/40** (`0` errors, `0` violations), and adding `CONSTRAINT_ONLY_WORDS` filtering in `validateSearchQuery()` (`apps/server/src/chat/groq.mjs`) rejects constraint-only words and negated targets so they cannot mask eligible dishes.
2. **PostgreSQL `jsonb` canonical hashing (`79344a5` / `2180b79` → `5eddfc1`, see [`FAILURE.md`](FAILURE.md)):** The first hosted smoke failed `place_order` with `CART_CHANGED` on an unchanged ₹272 `D2114` cart because it compared raw `JSON.stringify()` of a fresh JS object against PostgreSQL `jsonb` (which may reorder keys). **Fix:** `canonicalSnapshot()` + `snapshotFingerprint()` recursively sort object keys before SHA-256 hashing while keeping array order, dish IDs, quantities, prices, totals, ETAs, and blockers strictly bound. Regression proof lives in `apps/server/test/snapshot.test.mjs`.

---

*Related documents: [`FAILURE.md`](FAILURE.md) · [`DEPLOYMENT.md`](DEPLOYMENT.md) · [`EVALUATION.md`](EVALUATION.md) · [`TEST_RESULTS.md`](TEST_RESULTS.md)*
