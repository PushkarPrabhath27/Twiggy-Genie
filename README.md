# Twiggy Genie

Twiggy Genie is a simulated Indian food ordering assistant. The source audit, pure policy and remote MCP contract tests, PostgreSQL transaction and concurrency suites, streamed chat controller, bounded Groq search planner, group ordering safety checks, and desktop/mobile browser journeys pass. The [live demo](https://twiggy-genie-c98s.onrender.com) and [remote MCP endpoint](https://twiggy-genie-c98s.onrender.com/mcp) run on Render with PostgreSQL.

> **Hosting note:** Render's free PostgreSQL instance expires **2027-01-21** without a backup, and the free web service spins down when idle.

## Measured results (verified 2026-12-23)

- **Hosted PostgreSQL CI:** [CI #48](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51303918332) (`b60e5f1`) passed all migrations (`0001–0008`), `smoke-races.mjs`, `smoke-injection.mjs`, paired injection counterfactuals, `pnpm test` (including DB-backed group tests), Python eval 21/21, Docker image build, and Playwright browser suite.
- **Public MCP & API smoke (live Render `b60e5f1`, deploy `dep-dclpqsq9lscs73cls3e0`):** `node scripts/smoke-public.mjs` passed **15/15 checks** in **9,823 ms** with **0 transport retries** (including bearer self-revocation, cross-user cart isolation, and foreign-order denial).
- **40-case live evaluation (`scripts/eval/run_full.py` on Render `b60e5f1`):** **40/40 observed, 0 HTTP errors, 0 policy/allergen/duplicate-order violations, 36/40 strict diagnostic passes** (progression: **12/40** on `9c1a50c` → **23/40** on stale Render → **36/40** live on `b60e5f1`!). Mean full-task latency **2,018.23 ms** (p50 **1,483.29 ms**, p95 **3,665.44 ms**), mean initial turn **872.73 ms**, mean first-visible **867.35 ms**, mean MCP calls **2.8/case** (reflecting real `search → add → preview → place` flows on all 14 feasible meal orders).
  - The remaining **4/40** are mathematically infeasible/trap archive cases: `#05` (Pune has 0 paneer biryanis), `#06` (`Spice House 7` absent; `R007` is `Dosa Junction 7`), `#20` (Mumbai has 0 desserts < ₹150), and `#34` (Hyderabad has 0 desserts < ₹150).
  - Model cost is reported as **0.0 USD** (`deterministic-only / not reported by server`) wherever provider token usage is absent. Strict status remains `BLOCKED_INCOMPLETE_ORACLE` until full model-side cost/comparison telemetry is collected.
  - **Post-`b60e5f1` note:** Later commits improved the editorial dark UI, MCP tool schemas, G1–G3 hardening, and all four Bonus features while keeping the core commerce and approval trust boundaries intact.
- **Before-and-after failure analysis:** See [FAILURE.md](docs/FAILURE.md) for the canonical `CART_CHANGED` snapshot serialization fix, plus the live eval progression from **12/40** (`9c1a50c`) → **23/40** (stale pre-`3929d50` Render) → **36/40** (live `b60e5f1`), and the `validateSearchQuery` stop-word guard preventing generic diet/meal words (e.g. `"jain food"`, `"light jain lunch"`) from becoming literal dish-name filters.

![Inspected mobile onboarding](docs/screenshots/empty-mobile.png)

See [build status](docs/BUILD_STATUS.md), [test results](docs/TEST_RESULTS.md), [architecture](docs/ARCHITECTURE.md), and [handoff](docs/HANDOFF.md) for full evidence and open items.

## Feature Status

| Area | Status | Notes |
|---|---|---|
| M1 Identity & isolated persistence | Verified | Eval bearer tokens, account signup/login/logout, CSRF protection, and per-user data isolation |
| M2 Policy & commerce | Verified | Authoritative server-side diet/allergen/budget checks, preview capability tokens, ₹2,000+ double approval, idempotency, and order lifecycle |
| M3 Remote MCP | Verified | Streamable HTTP `/mcp` with 8 tools, bearer-derived identity, and full external Inspector 2.20.0 journey |
| M4 Genie conversation | Verified | SSE chat controller via `/mcp`, durable turn replay gate, explicit cart edits, and optional bounded Groq search planner |
| M5 Product experience | Verified | Editorial dark React UI with local photography, responsive desktop/mobile flows, live tracking, and keyboard support |
| M6 Evaluation | Observed (strict blocked) | 40/40 live observed, 36/40 strict diagnostic passes, 0 violations; `scripts/eval/run_full.py` now reports `constraint_violations`, `token_usage`, and `estimated_cost_usd` |
| G1 Source data integrity | Verified | 120 restaurants / 3,000 dishes, SHA-256 archive check, CSV parity, and repeatable idempotent seeding in CI |
| G2 Transaction safety | Verified | Profile→cart→preview locking, 20-way concurrent redemption yields 1 order, price-change requote, expiry denial, and distinct ₹2,000+ second approval |
| G3 Release / reproducibility | Verified | Public GitHub repo, clean hosted PostgreSQL CI, Docker image build, and live Render deployment |
| Bonus: Voice in/out | Implemented & locally verified | Browser `SpeechRecognition` input (editable, never auto-sent) and `speechSynthesis` reply playback; tested with mocked Playwright journeys |
| Bonus: Hinglish | Implemented & verified | Veg, strict budget, known/unknown allergen phrases, and quantity edits covered by authenticated MCP chat tests |
| Bonus: Group orders (shareable link) | Implemented & verified | Migrations `0007–0008`, `/?group=<invite>` auto-join flow, host/member proposal safety checks, and DB-backed tests in CI |
| Bonus: Time-of-day IST suggestions | Implemented | Pure `mealTimeContext` (`Asia/Kolkata`) integrated into Genie controller and UI prompts |

## Test Logins

No hardcoded production password is committed to this repository. Use either an ephemeral evaluator bearer token or register a disposable account locally/on the demo:

### Ephemeral bearer token (automated / MCP testing)

```bash
BASE=https://twiggy-genie-c98s.onrender.com   # or http://127.0.0.1:3000 locally
TOKEN="$(curl -fsS -X POST "$BASE/api/eval/token" \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}' | jq -er .token)"
```

### Account signup / login flow (cookie + CSRF)

```bash
BASE=https://twiggy-genie-c98s.onrender.com   # or http://127.0.0.1:3000 locally

# 1. Create a disposable test account (choose your own password)
curl -fsS -c cookies.txt -X POST "$BASE/api/auth/signup" \
  -H "Origin: $BASE" \
  -H 'Content-Type: application/json' \
  -d '{"email":"tester+demo@example.com","password":"<your-test-password>"}'

# 2. Or sign in to an existing account
curl -fsS -c cookies.txt -X POST "$BASE/api/auth/login" \
  -H "Origin: $BASE" \
  -H 'Content-Type: application/json' \
  -d '{"email":"tester+demo@example.com","password":"<your-test-password>"}'
```

## AI Usage Log

During Round 2 development, **Codex** and **Antigravity** were used as AI coding assistants for architecture reviews, targeted code changes, frontend redesign/polish, evaluation scripting, and documentation updates. Every change was verified before merging through automated checks: hosted PostgreSQL CI (migrations `0001–0008`, repeatable seeding, DB-backed tests), concurrency/race and prompt-injection smoke suites (`smoke-races.mjs`, `smoke-injection.mjs`, paired counterfactuals), Playwright E2E browser journeys, unit tests (`pnpm test`, `python -m unittest discover -s scripts/eval -v`), and the live 40-case evaluation (`scripts/eval/run_full.py`).

## Evaluator Token & Remote MCP Connection

Mint an isolated disposable profile token (no cookie or prior login required):

```bash
BASE=https://twiggy-genie-c98s.onrender.com   # or http://127.0.0.1:3000 locally
TOKEN="$(curl -fsS -X POST "$BASE/api/eval/token" \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}' | jq -er .token)"
```

Connect any Streamable HTTP MCP client (such as MCP Inspector) to:

- **URL:** `https://twiggy-genie-c98s.onrender.com/mcp`
- **Transport:** Streamable HTTP
- **Header:** `Authorization: Bearer <TOKEN>` (never place tokens in URLs or logs)
- **Tools (8):** `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`
- **Example lookup:** `get_menu` with `{"restaurant_id":"R001"}`, or `search_restaurants` with `{"query":"D2114"}`
- **Revoke when done:** `POST $BASE/api/eval/revoke` with `Authorization: Bearer <TOKEN>`

## Local setup

Requires Node 24, pnpm 11.25, Python 3.12+ and PostgreSQL 18 (Docker Compose configuration included).

```bash
pnpm install --frozen-lockfile
pnpm data:fetch
pnpm data:audit
docker compose up -d db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

The dataset archive is downloaded and hash checked locally; it is excluded from Git. Docker is unavailable on this workstation; hosted CI has verified PostgreSQL 18.1 migration and repeated seeding. Configure `DATABASE_URL`, `PORT`, and `MCP_URL` using `.env.example` as a guide.

## Checks completed here

```bash
pnpm test
pnpm test:mcp
python -m unittest discover -s scripts/eval -v
pnpm build
pnpm test:e2e
```

The MCP test uses the official client over HTTP to check bearer denial, eight tool calls, two user identities and malformed input. A pinned Inspector 2.20.0 journey passed all eight tools and ownership/allergen challenges in hosted CI and on the public service. A separate external smoke exercised all eight tools against the live Render service. `pnpm eval:official` and `pnpm eval:full` gather diagnostics but exit 2 because strict scenario scoring still lacks independent observations.
