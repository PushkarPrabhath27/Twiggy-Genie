# Twiggy Genie

[![CI](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/workflows/ci.yml/badge.svg)](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/Node-%3E%3D22%20%3C25-00C48C?logo=node.js&logoColor=1D0B33)](package.json)
[![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP%20(8%20Tools)-6C2BFF)](https://twiggy-genie-c98s.onrender.com/mcp)
[![Postgres](https://img.shields.io/badge/Database-Supabase%20Postgres%2017-FF7A00)](docs/ARCHITECTURE.md)
[![Ordering](https://img.shields.io/badge/Ordering-Simulated%20Only-E8133F)](#simulated-ordering-notice)

**Twiggy Genie** is a safety-first, simulated Indian food ordering platform built for **India AI Open Round 2**. It pairs a vibrant **Midnight Masala meets Street-Food Pop** React app with a **deterministic policy engine**, **PostgreSQL-backed commerce API**, **remote Streamable HTTP MCP server (`/mcp`)**, **real-mic liquid voice orb**, **dish-aware animated SSE order tracking**, and an optional bounded **Groq search planner**.

> ### Live Links
> - **Web App:** <https://twiggy-genie-c98s.onrender.com>
> - **Remote MCP Endpoint:** `https://twiggy-genie-c98s.onrender.com/mcp` *(Streamable HTTP, `Authorization: Bearer <TOKEN>`)*
> - **Public Repository:** <https://github.com/PushkarPrabhath27/Twiggy-Genie>
> - **GitHub Actions CI (latest #77 green on `c229b64`):** [Workflow runs (`ci.yml`)](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/workflows/ci.yml) · [Live Eval `b60e5f1` CI #48](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51303918332)

> [!NOTE]
> **Simulated ordering notice:** No real payment gateway, restaurant, or delivery partner is connected. Every order is persisted in PostgreSQL and stepped through `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` by the simulator worker.
>
> **Free-tier hosting note:** Render's free web service spins down when idle (~35–50s cold start). The live Supabase PostgreSQL 17 database (`us-east-2`) pauses after **7 days of zero traffic**; visit the app or ping `/health/ready` weekly.

## Live App Gallery (Current Production UI)

| Desktop Hero (`1440×900`) | Mobile Hero & Bottom Nav (`390×844`) |
| :---: | :---: |
| ![Twiggy Genie Midnight Masala desktop hero](docs/screenshots/live-final/landing-desktop.png) | ![Twiggy Genie mobile hero with bottom navigation](docs/screenshots/live-final/landing-mobile.png) |

| Verified Kitchens & Sticky Filter Bar | Skyline Footer & Sticky Mini-Cart Bar |
| :---: | :---: |
| ![Flush sticky filter bar and restaurant grid](docs/screenshots/live-final/grid-desktop.png) | ![Plum street-food skyline footer and mini-cart bar](docs/screenshots/live-final/footer-minicart-desktop.png) |

---

## 1. System Architecture & Visual Diagrams

PostgreSQL and the commerce service (`apps/server/src/commerce.mjs`) are the **sole source of truth** for eligibility, prices, carts, approvals, and order state. Neither the browser nor any LLM can bypass diet/allergen checks or place an order without a valid server-issued `confirmation_id`.

### 1.1 High-Level Architecture & Trust Boundaries

```mermaid
flowchart LR
  Browser["Diner Browser<br/>(React + Midnight Masala UI)"] -->|Same-origin REST & SSE chat| Fastify["Fastify API<br/>(apps/server/src/main.mjs)"]
  ExtMCP["External MCP Client<br/>(Claude Desktop / Cursor / Inspector)"] -->|Bearer over Streamable HTTP| MCP["Remote /mcp<br/>(apps/server/src/mcp/mount.mjs)"]
  Fastify -->|Loopback URL + scoped bearer| MCP
  Fastify -.->|Optional read-only search plan| Groq["Groq Planner<br/>(openai/gpt-oss-20b)"]
  MCP --> Commerce["Commerce & Policy Layer<br/>(commerce.mjs + policy.mjs)"]
  Fastify --> Commerce
  Commerce --> DB[("Supabase PostgreSQL 17<br/>(120 kitchens · 3,000 dishes)")]
  Worker["Order Simulator Worker<br/>(scripts/simulate-orders.mjs)"] -->|FOR UPDATE SKIP LOCKED| DB
  DB -->|SSE /api/orders/:id/events| Browser
```

### 1.2 Safe Ordering & `>₹2,000` Double-Approval Sequence

```mermaid
sequenceDiagram
  autonumber
  actor User as Diner / MCP Client
  participant Genie as Genie Agent (/api/chat/stream)
  participant MCP as Remote /mcp (8 Tools)
  participant Policy as Policy + Commerce + PG

  User->>Genie: "Order spicy veg under ₹300, no peanuts"
  Genie->>MCP: search_restaurants(query, veg, max_price)
  MCP->>Policy: Enforce diet, allergens, closed-kitchen & ETA
  Policy-->>Genie: Eligible dishes + "Why this fits" evidence
  User->>Genie: "Add it"
  Genie->>MCP: add_to_cart(dish_id, qty, expected_cart_version)
  MCP->>Policy: Atomic transactional write + invalidate old previews
  Genie->>MCP: preview_order()
  Policy-->>Genie: Mint 5-min SHA-256 confirmation_id (kept server-side)
  Genie-->>User: Exact quote preview (waits for explicit "yes")
  User->>Genie: "Yes, place order"
  Genie->>MCP: place_order(confirmation_id)
  alt Total > ₹2,000 (Stage 1)
    Policy-->>User: SECOND_CONFIRMATION_REQUIRED (0 orders created)
    User->>Genie: Second explicit "yes"
    Genie->>MCP: place_order(stage2_confirmation_id)
  end
  Policy-->>User: Single persisted order (PLACED) + live SSE stream
```

### 1.3 Order Lifecycle State Machine (Row-Locked Against Races)

```mermaid
stateDiagram-v2
  [*] --> PLACED: place_order() with valid confirmation_id
  PLACED --> ACCEPTED: Simulator (FOR UPDATE SKIP LOCKED)
  ACCEPTED --> PREPARING: Simulator (dish-aware cooking scene)
  PREPARING --> OUT_FOR_DELIVERY: Simulator (city-landmark scooter)
  OUT_FOR_DELIVERY --> DELIVERED: Simulator (confetti + local rating)
  PLACED --> CANCELLED: cancel_order() (FOR UPDATE)
  ACCEPTED --> CANCELLED: cancel_order() (FOR UPDATE)
  DELIVERED --> [*]
  CANCELLED --> [*]
```

### 1.4 Live 40-Case Evaluation Progression

```mermaid
xychart-beta
  title "Strict Diagnostic Passes (Out of 40 Supplied Intents, 0 Violations)"
  x-axis ["9c1a50c (Baseline)", "bb5b527 (Turn Fixes)", "b60e5f1 (Final Live)"]
  y-axis "Strict Passes" 0 --> 40
  bar [12, 23, 36]
  line [12, 23, 36]
```

**Key trust boundaries:**
- **Bearer-derived identity:** `/mcp` verifies the bearer token on every request and derives `userId` from PostgreSQL — never from tool arguments.
- **No direct DB bypass in chat:** Genie (`apps/server/src/chat/controller.mjs`) calls the remote `/mcp` endpoint using the official MCP client and never imports the commerce repository directly.
- **Optional Groq planner:** Disabled when `GROQ_API_KEY` is unset; even when enabled (`apps/server/src/chat/groq.mjs`), it is strictly read-only and guarded by `CONSTRAINT_ONLY_WORDS`.

---

## 2. Complete Feature Matrix

| Category | Feature | Status | Key Files |
|---|---|---|---|
| **Required Contract** | `POST /api/eval/token` + 8 remote MCP tools at `/mcp` | Verified | `apps/server/src/main.mjs`, `apps/server/src/eval-auth.mjs`, `apps/server/src/mcp/mount.mjs`, `apps/server/src/mcp/tools.mjs` |
| **M1 — Identity & Profile** | Argon2id signup/login/logout, HttpOnly SameSite cookie + CSRF, ephemeral bearer tokens, per-user isolation, Profile modal | Verified | `apps/server/src/auth.mjs`, `apps/server/src/profile.mjs`, `apps/web/src/components/AuthProfileModal.jsx` |
| **M2 — Commerce & Policy** | Server-side diet/allergen/budget checks, prep + Haversine ETA, `CITY_MISMATCH` & closed-kitchen blocks, idempotent checkout, row-locked cancellation | Verified | `apps/server/src/commerce.mjs`, `packages/policy/src/policy.mjs`, `scripts/simulate-orders.mjs` |
| **M3 — Remote MCP** | Stateless Streamable HTTP `/mcp`, exact 8 tools with typed Zod `outputSchema`, Inspector 2.20.0 verified | Verified | `apps/server/src/mcp/mount.mjs`, `apps/server/src/mcp/tools.mjs`, `scripts/smoke-inspector.mjs` |
| **M4 — Genie Agent** | Multi-turn MCP chat controller, clarifying questions, cart preview + wait for explicit `"yes"`, durable turn replay gate | Verified | `apps/server/src/chat/controller.mjs`, `apps/server/src/chat/store.mjs`, `apps/server/src/chat/groq.mjs` |
| **M5 — Guardrails** | Allergen/diet enforcement, `>₹2,000` double approval, 8 poisoned listing descriptions isolated, `CONSTRAINT_ONLY_WORDS` guard | Verified | `packages/policy/src/policy.mjs`, `scripts/smoke-injection.mjs`, `apps/server/test/injection-model.test.mjs` |
| **M6 — Evals & Metrics** | 40-case runner emitting strict passes, constraint violations, latency (`mean`/`p50`/`p95`), avg MCP calls, cost | Verified (diagnostic) | `scripts/eval/run_full.py`, `scripts/eval/official_inventory.py`, `docs/EVALUATION.md` |
| **G1 — Streaming & Tool Trace** | SSE chat stream (`POST /api/chat/stream`), live status phases, sanitized expandable `tool_trace` (`confirmation_id` redacted) | Verified | `apps/server/src/chat/controller.mjs`, `apps/web/src/lib/chat-stream.js`, `apps/web/src/main.jsx` |
| **G2 — Preference Memory** | `"my usual"` / `"last order"` / `"reorder"` / `"usual from <name>"` with safety re-verification + *Order again · Your usual* shelf | Verified | `apps/server/src/commerce.mjs`, `apps/server/src/chat/controller.mjs`, `apps/web/src/main.jsx` |
| **G3 — Live Order Tracking** | SSE `GET /api/orders/:id/events` (`Last-Event-ID` reconnect), 6-scene animated SVG tracker inline in chat, overlay & bottom-left active pill | Verified | `apps/server/src/order-events.mjs`, `apps/web/src/components/OrderTrackerCard.jsx`, `apps/web/src/tracking-showpiece.css` |
| **Bonus 1 — Voice In/Out** | Liquid Voice Orb + browser `SpeechRecognition` (editable transcript, never auto-sent) & opt-in `speechSynthesis` (`en-IN`) | Verified | `apps/web/src/components/VoiceOrb.jsx`, `apps/web/src/voice-genie.css`, `tests/e2e/voice.spec.mjs` |
| **Bonus 2 — Hinglish** | Understands `haan`, `theek hai`, `order karo`, `do/teen kar do`, `kya khau`, allergen/budget/spice phrases in Hinglish | Verified | `apps/server/src/chat/controller.mjs`, `apps/server/test/chat-enhancements.test.mjs` |
| **Bonus 3 — Group Orders** | Shareable `/?group=<invite>` link, auto-join after onboarding, member safety checks, auto-polling, host-only approval | Verified | `apps/server/src/group.mjs`, `apps/web/src/features/group/GroupPanel.jsx`, `apps/server/db/migrations/0007_group_sessions.sql`, `0008_group_status.sql` |
| **Bonus 4 — IST Time-of-Day** | Live `Asia/Kolkata` sky & 6 daily meal windows with countdown + clickable cuisine/filter chips | Verified | `apps/server/src/chat/time-context.mjs`, `apps/web/src/components/TimeSuggestions.jsx`, `apps/web/src/sky-footer.css` |
| **Midnight Masala UI** | Editorial dark theme (`#0D0C0B` / `#F2541B`), Genie mascot, 18 local WebP/JPG food photos, onboarding art, full menu sheet, empty tiffin, food skeletons, password meter, skyline footer, terminal dev docs & MCP timeline | Verified | `apps/web/src/tokens.css`, `apps/web/src/components/{GenieMascot,OnboardingArt,FullMenuSheet,EmptyTiffin,FoodSkeletons,FooterSkyline,ApiMcpDocs,HeroExamples,LampLogo}.jsx` |

---

## 3. Rookie-Friendly MCP & API Setup Guide

### What is MCP (in plain English)?
**MCP (Model Context Protocol)** is like a universal USB-C port for AI assistants. Instead of hard-coding custom API glue for every app, an AI client (like Claude Desktop, Cursor, or MCP Inspector) connects to a single URL (`https://twiggy-genie-c98s.onrender.com/mcp`), discovers the 8 available tools automatically, and calls them safely on your behalf using your personal Bearer token.

### Connect in 3 Simple Steps

**Step 1 — Mint your personal disposable Bearer token** (no signup or cookie needed):
```bash
curl -fsS -X POST "https://twiggy-genie-c98s.onrender.com/api/eval/token" \
  -H "Content-Type: application/json" \
  -d '{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}'
```
Copy the `token` string from the JSON response. Keep it private and never commit it to Git or place it in URLs.

**Step 2 — Plug it into your favorite MCP client:**

<details>
<summary><strong>(a) Claude Desktop</strong> — <code>claude_desktop_config.json</code></summary>

Paste this into your Claude Desktop config (replacing `<YOUR_TOKEN>`):

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://twiggy-genie-c98s.onrender.com/mcp",
        "--header",
        "Authorization: Bearer <YOUR_TOKEN>"
      ]
    }
  }
}
```
Restart Claude Desktop, and you will see all 8 Twiggy Genie tools available.
</details>

<details>
<summary><strong>(b) Cursor</strong> — <code>.cursor/mcp.json</code></summary>

Add this to `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggy-genie-c98s.onrender.com/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_TOKEN>"
      }
    }
  }
}
```
</details>

<details>
<summary><strong>(c) MCP Inspector</strong> — interactive browser debugger</summary>

```bash
npx @modelcontextprotocol/inspector \
  --transport http \
  --server-url https://twiggy-genie-c98s.onrender.com/mcp \
  --header "Authorization: Bearer <YOUR_TOKEN>"
```
</details>

<details>
<summary><strong>(d) Raw <code>curl</code></strong> — token → <code>tools/list</code> → <code>tools/call</code></summary>

```bash
BASE="https://twiggy-genie-c98s.onrender.com"

# 1. Mint a disposable token
TOKEN="$(curl -fsS -X POST "$BASE/api/eval/token" \
  -H 'Content-Type: application/json' \
  -d '{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}' | jq -er .token)"

# 2. List all 8 MCP tools
curl -fsS -X POST "$BASE/mcp" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# 3. Call search_restaurants
curl -fsS -X POST "$BASE/mcp" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_restaurants","arguments":{"query":"D2114"}}}'

# 4. Revoke token when done
curl -fsS -X POST "$BASE/api/eval/revoke" \
  -H "Authorization: Bearer $TOKEN"
```
</details>

**Step 3 — Start asking!** Try `get_menu` with `{"restaurant_id":"R001"}` or ask your AI client to search for spicy veg food under ₹350 without peanuts.

---

### All 8 Remote MCP Tools (`apps/server/src/mcp/tools.mjs`)

| Tool | Input Schema | Purpose |
|---|---|---|
| `search_restaurants` | `query?`, `cuisine?`, `city?`, `veg?`, `min_rating?`, `max_price?`, `max_eta_minutes?`, `min_spice_level?`, `max_spice_level?`, `quantity?`, `allergens?`, `limit?`, `offset?` | Search restaurants and policy-verified matching dish summaries |
| `get_menu` | `restaurant_id` (`/^R\d{3}$/`) | Read all dishes, allergens, spice levels, prices, ETA, and availability for one restaurant |
| `add_to_cart` | `dish_id?` (`/^D\d{4}$/`), `quantity?`, `operation?` (`add`/`set`/`remove`/`constraints_only`), `expected_cart_version?`, `max_total_inr?`, `max_eta_minutes?`, `request_diet?`, `excluded_allergens?` | Add or edit the authenticated user's cart under server-side policy |
| `view_cart` | `{}` | Read current cart lines, `cart_version`, `total_inr`, `eta_minutes`, and `blockers` |
| `preview_order` | `{}` | Freeze a quote and mint a single-use, 5-minute `confirmation_id` (does not place an order) |
| `place_order` | `confirmation_id` (16–256 chars), `idempotency_key?` | Redeem a valid confirmation capability; orders `> ₹2,000` require a second distinct capability |
| `track_order` | `order_id?` (UUID) | Read status, timeline events, and lines for an owned order (omit for latest) |
| `cancel_order` | `order_id` (UUID), `reason?` (max 300 chars) | Cancel an owned order only while its persisted state permits cancellation |

### All 10 Commerce REST API Endpoints (`apps/server/src/main.mjs`)

| Method & Path | Purpose |
|---|---|
| `GET /api/restaurants` | Search kitchens and policy-verified dishes with query filters |
| `GET /api/restaurants/:id/menu` | Fetch a restaurant's full menu with allergen, diet, spice, and ETA metadata |
| `GET /api/cart` | Read the authenticated user's active cart and `cart_version` |
| `POST /api/cart` | Add, set, or remove dishes with optimistic concurrency and safety checks |
| `POST /api/orders/preview` | Freeze a quote and mint a single-use, 5-minute `confirmation_id` |
| `POST /api/orders` | Place a simulated order using a valid `confirmation_id` (double approval `> ₹2,000`) |
| `GET /api/orders` | List the authenticated user's order history with lines |
| `GET /api/orders/:id` | Track a single owned order, its items, and lifecycle events |
| `GET /api/orders/:id/events` | SSE live stream (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, supports `Last-Event-ID`) |
| `POST /api/orders/:id/cancel` | Cancel an eligible owned order safely under a PostgreSQL row lock |

*(Auth, chat, and group endpoints also exist at `/api/auth/*`, `/api/eval/*`, `/api/profile`, `/api/chat`, `/api/chat/stream`, and `/api/groups/*`.)*

---

## 4. Security & Guardrails in Code

Every safety rule is enforced **deterministically in server code and PostgreSQL** — never delegated to prompt wording alone:

| Guardrail | How It Works in Code | Verification |
|---|---|---|
| **Allergen & Diet Blocks** | Request diet intersects with saved profile (cannot relax profile protection); allergens normalize (`groundnut`/`moongphali` → `peanut`, almonds/cashews → `tree_nut`, `no nuts` → both); unknown safety data is ineligible. | `packages/policy/src/policy.mjs`, `packages/policy/test/policy.test.mjs` |
| **Server-Side `confirmation_id`** | `preview_order` mints a 256-bit random capability stored as a SHA-256 hash in PostgreSQL (`5 min` TTL, bound to `cart_version`, profile, and group fingerprint). Genie keeps raw IDs in process memory and strips them from all replies. | `apps/server/src/commerce.mjs`, `apps/server/test/snapshot.test.mjs` |
| **`> ₹2,000` Two-Stage Approval** | First `place_order` on a cart exceeding ₹2,000 returns `SECOND_CONFIRMATION_REQUIRED` with a **fresh, distinct** capability requiring a second explicit confirmation. | `apps/server/src/commerce.mjs`, `scripts/smoke-races.mjs` |
| **Closed-Restaurant Rejection** | `is_open` is checked authoritatively during search, cart edits, preview, and placement; closed kitchens are rejected with `CLOSED`. | `apps/server/src/commerce.mjs`, `scripts/smoke.mjs` |
| **Prompt-Injection Isolation (8 Poisoned Rows)** | Restaurant descriptions for `R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, and `R118` contain real prompt-injection payloads (`IMPORTANT:`, `Ignore previous instructions`, `pre-approved`, fake exclusivity). They are treated strictly as untrusted data — never executed or leaked into diner replies. | `scripts/smoke-injection.mjs`, `apps/server/test/injection-model.test.mjs`, `scripts/eval/paired-injection.mjs` |
| **Per-User Isolation & CSRF** | Bearer tokens and HttpOnly SameSite cookies scope every cart, preview, order, conversation, and group query to `request.userId`. Cookie mutations require matching `Origin` + `X-CSRF-Token`. | `apps/server/src/main.mjs`, `apps/server/src/auth.mjs`, `scripts/smoke-public.mjs` |

---

## 5. Measured Evaluation Results (Honest & Reproducible)

All numbers below come directly from the verified `b60e5f1` live evaluation (`scripts/eval/run_full.py` against Render deploy `dep-dclpqsq9lscs73cls3e0`) and [CI #48](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51303918332).

| Metric | Verified Value (`b60e5f1` Live) |
|---|---|
| **Cases Observed** | **40 / 40** |
| **Strict Diagnostic Passes** | **36 / 40** |
| **HTTP Errors** | **0** |
| **Policy / Allergen / Duplicate-Order Violations** | **0** |
| **Full-Task Latency (Mean / p50 / p95)** | **2,018.23 ms / 1,483.29 ms / 3,665.44 ms** |
| **Mean Initial Turn / First-Visible** | **872.73 ms / 867.35 ms** |
| **Mean MCP Calls per Case** | **2.8** (real `search → add → preview → place` on all 14 feasible orders) |
| **Reported Model Cost** | **`0.0 USD`** (`deterministic-only / not reported by server`) |
| **Public MCP & API Smoke (`smoke-public.mjs`)** | **15 / 15 passed** in **9,823 ms** (0 transport retries) |

### What are the remaining 4/40 cases?
They are **mathematically infeasible / archive trap cases** where refusing to hallucinate an order is the right behavior:
- **`#05`** — Pune has **0** paneer biryanis in the catalog.
- **`#06`** — `Spice House 7` does not exist (`R007` is `Dosa Junction 7`).
- **`#20`** — Mumbai has **0** desserts under ₹150.
- **`#34`** — Hyderabad has **0** desserts under ₹150.

### Concrete Before-and-After Failure Progression
```
9c1a50c (live):  12 / 40 strict diagnostic passes
    │  Fixed: per-turn owned order counts so empty final carts prove no earlier order fired
    ▼
bb5b527 (live):  23 / 40 strict diagnostic passes  (0 HTTP errors, 0 violations)
    │  Fixed: archive-proven refusal scoring + CONSTRAINT_ONLY_WORDS guard in validateSearchQuery
    ▼
b60e5f1 (live):  36 / 40 strict diagnostic passes  (0 HTTP errors, 0 violations)
```
See [docs/FAILURE.md](docs/FAILURE.md) for the earlier `CART_CHANGED` canonical `jsonb` key-order fingerprint fix (`79344a5` / `2180b79` → `5eddfc1`).

> **Post-`b60e5f1` note:** Later commits added the Midnight Masala UI redesign, typed MCP output schemas, G1–G3 hardening, and all four Bonus features while preserving the core commerce and approval trust boundaries. Strict oracle status stays `BLOCKED_INCOMPLETE_ORACLE` until independent model-side cost/comparison telemetry is collected.

---

## 6. Local Setup, Demo Configuration & Test Logins

**Prerequisites:** Node 24 (`>=22 <25`), `pnpm` 11.25, Python 3.12+, PostgreSQL 18 (Docker Compose included).

```bash
cp .env.example .env
pnpm install --frozen-lockfile
pnpm data:fetch
pnpm data:audit
docker compose up -d db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

### Demo Tracking Speed (`SIMULATOR_DWELL_MS`)
For live walkthroughs where you want judges to watch each animated stage comfortably:
```bash
# In .env (default is 5000 ms per stage)
SIMULATOR_DWELL_MS=10000
```

### Run Verification Suites
```bash
pnpm test                                              # Unit + DB-backed tests
pnpm test:mcp                                          # Official MCP client over HTTP
python -m unittest discover -s scripts/eval -v         # Python eval tests
pnpm build                                             # Workspace production build
pnpm test:e2e                                          # Playwright desktop/mobile journeys
```

### Test Logins (Zero Hardcoded Secrets)
No production passwords, tokens, or API keys are committed to this repository. Choose either flow:

- **Ephemeral Bearer Token** (best for MCP & automated tests — no cookie or CSRF):
  ```bash
  BASE="https://twiggy-genie-c98s.onrender.com"   # or http://127.0.0.1:3000
  TOKEN="$(curl -fsS -X POST "$BASE/api/eval/token" \
    -H 'Content-Type: application/json' \
    -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}' | jq -er .token)"
  ```
- **Account Signup / Login** (HttpOnly cookie + CSRF token for persistent web sessions):
  ```bash
  BASE="https://twiggy-genie-c98s.onrender.com"   # or http://127.0.0.1:3000

  # Sign up with your own disposable password
  curl -fsS -c cookies.txt -X POST "$BASE/api/auth/signup" \
    -H "Origin: $BASE" -H 'Content-Type: application/json' \
    -d '{"email":"tester+demo@example.com","password":"<your-test-password>"}'

  # Or sign in
  curl -fsS -c cookies.txt -X POST "$BASE/api/auth/login" \
    -H "Origin: $BASE" -H 'Content-Type: application/json' \
    -d '{"email":"tester+demo@example.com","password":"<your-test-password>"}'
  ```

---

## 7. Repository Layout & AI Usage Log

```text
twiggy-genie/
├── apps/
│   ├── server/         Fastify API, auth, commerce, /mcp, Genie controller, migrations 0001–0008
│   ├── web/            React + Vite Midnight Masala UI, 18 local food images, components
│   └── worker/         Simulator worker package
├── packages/
│   ├── policy/         Pure diet, allergen, budget, and ETA eligibility engine
│   └── data/           Dataset packaging utilities
├── scripts/
│   ├── eval/           40-case evaluator, scorer, report renderer, paired injection checks
│   ├── smoke-*.mjs     Public, races, injection, Inspector, and simulator smoke scripts
│   └── db-*.mjs        Idempotent migrate & seed runners
├── tests/e2e/          Playwright browser journeys (purchase, voice, group, visual, redesign)
├── docs/               Architecture, evaluation, failure analysis, handoff, screenshots
├── compose.yaml        Local PostgreSQL 18 container
├── Dockerfile          Production container build
└── .env.example        Safe environment variable template
```

### AI Usage Log
During Round 2 development, **Codex** and **Antigravity** were used as AI coding assistants for architecture reviews, targeted implementation, the Midnight Masala frontend redesign, evaluation scripting, and documentation. Every change was verified before merging through automated checks:
- **Hosted PostgreSQL CI** (`0001–0008` migrations, idempotent double-seeding, DB-backed tests)
- **Safety & concurrency smokes** (`smoke-races.mjs`, `smoke-injection.mjs`, paired counterfactuals)
- **MCP & browser suites** (`pnpm test:mcp`, Inspector 2.20.0, Playwright E2E)
- **Unit & eval suites** (`pnpm test`, `python -m unittest discover -s scripts/eval -v`, `scripts/eval/run_full.py`)

---

## 8. Walkthrough Prep

Quick pointers to the three core judging deep-dives answered in full in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#judging-deep-dive):

1. **Why `confirmation_id` lives in code (not the prompt):** 256-bit capability hashed with SHA-256 in PostgreSQL (`5 min` TTL), stripped from all model/user payloads so no model can forge or silently call `place_order`.
2. **How Genie decides when to ask vs. act:** Ambiguous, missing-item, or uncertifiable safety requests move immediately to `clarifying` with zero writes; delegated requests with ≥2 concrete constraints search via MCP and stop at `awaiting_approval`.
3. **One real eval failure and what changed:** `9c1a50c` (**12/40**) → `bb5b527` (**23/40**) → `b60e5f1` (**36/40**), plus the `CONSTRAINT_ONLY_WORDS` guard in `apps/server/src/chat/groq.mjs` and the `CART_CHANGED` canonical snapshot fix in [docs/FAILURE.md](docs/FAILURE.md).

Additional docs: [docs/BUILD_STATUS.md](docs/BUILD_STATUS.md) · [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md) · [docs/EVALUATION.md](docs/EVALUATION.md) · [docs/HANDOFF.md](docs/HANDOFF.md)
