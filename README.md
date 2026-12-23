# Twiggy Genie

Twiggy Genie is a simulated Indian food ordering assistant. The source audit, pure policy and remote MCP contract tests, PostgreSQL transaction and concurrency suites, streamed chat controller, bounded Groq search planner, group ordering safety checks, and desktop/mobile browser journeys pass. The [live demo](https://twiggy-genie-c98s.onrender.com) and [remote MCP endpoint](https://twiggy-genie-c98s.onrender.com/mcp) run on Render with PostgreSQL.

> **Hosting note:** Render's free PostgreSQL instance expires **2027-01-21** without a backup, and the free web service spins down when idle.

## Measured results (verified 2026-12-23)

- **Hosted PostgreSQL CI:** [CI #48](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51303918332) (`b60e5f1`) passed all migrations (`0001–0008`), `smoke-races.mjs`, `smoke-injection.mjs`, paired injection counterfactuals, `pnpm test` (including DB-backed group tests), Python eval 21/21, Docker image build, and Playwright browser suite.
- **Public MCP & API smoke (live Render `b60e5f1`, deploy `dep-dclpqsq9lscs73cls3e0`):** `node scripts/smoke-public.mjs` passed **15/15 checks** in **9,823 ms** with **0 transport retries** (including bearer self-revocation, cross-user cart isolation, and foreign-order denial).
- **40-case live evaluation (`scripts/eval/run_full.py` on Render `b60e5f1`):** **40/40 observed, 0 HTTP errors, 0 policy/allergen/duplicate-order violations, 36/40 strict diagnostic passes** (progression: **12/40** on `9c1a50c` → **23/40** on stale Render → **36/40** live on `b60e5f1`!). Mean full-task latency **2,018.23 ms** (p50 **1,483.29 ms**, p95 **3,665.44 ms**), mean initial turn **872.73 ms**, mean first-visible **867.35 ms**, mean MCP calls **2.8/case** (reflecting real `search → add → preview → place` flows on all 14 feasible meal orders).
  - The remaining **4/40** are mathematically infeasible/trap archive cases: `#05` (Pune has 0 paneer biryanis), `#06` (`Spice House 7` absent; `R007` is `Dosa Junction 7`), `#20` (Mumbai has 0 desserts < ₹150), and `#34` (Hyderabad has 0 desserts < ₹150).
  - Model cost is reported as **unknown** wherever provider token usage is absent. Strict status remains `BLOCKED_INCOMPLETE_ORACLE` until full model-side cost/comparison telemetry is collected.
- **Before-and-after failure analysis:** See [FAILURE.md](docs/FAILURE.md) for the canonical `CART_CHANGED` snapshot serialization fix, plus the live eval progression from **12/40** (`9c1a50c`) → **23/40** (stale pre-`3929d50` Render) → **36/40** (live `b60e5f1`), and the `validateSearchQuery` stop-word guard preventing generic diet/meal words (e.g. `"jain food"`, `"light jain lunch"`) from becoming literal dish-name filters.

![Inspected mobile onboarding](docs/screenshots/empty-mobile.png)

See [build status](docs/BUILD_STATUS.md), [test results](docs/TEST_RESULTS.md), [architecture](docs/ARCHITECTURE.md), and [handoff](docs/HANDOFF.md) for full evidence and open items.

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
