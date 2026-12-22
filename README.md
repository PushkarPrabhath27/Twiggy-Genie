# Twiggy Genie

Twiggy Genie is an in-progress simulated Indian food ordering assistant. The source audit, policy and MCP tests, hosted PostgreSQL transaction smoke, streamed chat transport, and a browser purchase journey pass. Full transaction coverage, a provider-backed agent, strict official evaluation, and deployment are **not yet verified**. There is no live demo URL or public MCP endpoint yet.

Hosted CI verifies repeated seeding, one-order results under 20 concurrent redemptions, stale preview denial, two approvals for a ₹2,860 order, cookie and CSRF basics, and a browser journey from profile creation to tracking. [Browser CI evidence](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50972989256) and [failure analysis](docs/FAILURE.md) show the tests and a checkout bug corrected along the way.

![Inspected mobile onboarding](docs/screenshots/empty-mobile.png)

See [build status](docs/BUILD_STATUS.md) and [test results](docs/TEST_RESULTS.md) for current evidence and blockers.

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

The MCP test uses the official client over HTTP to check bearer denial, eight tool calls, two user identities and malformed input. The hosted smoke validates actual purchases through the commerce API; external Inspector verification remains pending. `pnpm eval:official` attempted 40 initial turns in CI, exits 2, and marks the run `BLOCKED_UNSCORED` because it does not yet score full scenarios independently.
