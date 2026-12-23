# Twiggy Genie

Twiggy Genie is a simulated Indian food ordering assistant. The source audit, pure policy and remote MCP contract tests, PostgreSQL transaction and concurrency suites, streamed chat controller, bounded Groq search planner, group ordering safety checks, and desktop/mobile browser journeys pass. The [live demo](https://twiggy-genie-c98s.onrender.com) and [remote MCP endpoint](https://twiggy-genie-c98s.onrender.com/mcp) run on Render with PostgreSQL.

> **Hosting note:** Render's free PostgreSQL instance expires **2027-01-21** without a backup, and the free web service spins down when idle.

## Measured results (verified 2026-12-23)

- **Hosted PostgreSQL CI:** [CI #45](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51294348614) (`3929d50`) and [CI #44](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51292139487) (`c9192e8`, migrations `0001–0008` + both DB-backed group tests) passed.
- **Public MCP & API smoke:** `node scripts/smoke-public.mjs` against Render passed **15/15 checks** in **7,591 ms** with **0 transport retries** (including bearer self-revocation, cross-user cart isolation, and foreign-order denial).
- **40-case live evaluation (`scripts/eval/run_full.py`):** **40/40 observed, 0 HTTP errors, 0 policy/allergen/duplicate-order violations, 23/40 strict diagnostic passes** (up from 12/40 on `9c1a50c`). Mean full-task latency **1,606.53 ms** (p50 **1,369.86 ms**, p95 **2,261.77 ms**), mean initial turn **831.13 ms**, mean MCP calls **1.57/case**. Strict status remains `BLOCKED_INCOMPLETE_ORACLE` until the live Render deploy catches up with post-`9c1a50c` controller fixes and full model-side cost/comparison telemetry is collected. Model cost is reported as **unknown** wherever provider token usage is absent.
- **Before-and-after failure analysis:** See [FAILURE.md](docs/FAILURE.md) for the canonical `CART_CHANGED` snapshot serialization fix, plus the live eval progression from **12/40** (`9c1a50c`) → **23/40** (`3929d50` eval run) and the `validateSearchQuery` stop-word guard preventing generic diet/meal words (e.g. `"jain food"`, `"light jain lunch"`) from becoming literal dish-name filters.

![Inspected mobile onboarding](docs/screenshots/empty-mobile.png)

See [build status](docs/BUILD_STATUS.md), [test results](docs/TEST_RESULTS.md), [architecture](docs/ARCHITECTURE.md), and [handoff](docs/HANDOFF.md) for full evidence and open items.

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
