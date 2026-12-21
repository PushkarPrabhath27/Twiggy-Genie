# Twiggy Genie

Twiggy Genie is an in-progress simulated Indian food ordering assistant. The source archive audit, pure policy checks, local MCP HTTP discovery test, hosted PostgreSQL seed and one purchase flow, and production web build currently pass. Full transaction coverage, official evaluation, and deployment are **not yet verified**. There is no live demo URL or public MCP endpoint yet.

The first hosted PostgreSQL flow is verified: a Bengaluru veg profile added D2114, previewed ₹272, placed once, rejected replay, and denied another user's order lookup. [CI evidence](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50880045360) and [failure analysis](docs/FAILURE.md) show the test and a checkout bug corrected along the way.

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

The dataset archive is downloaded and hash checked locally; it is excluded from Git. The `docker` command is unavailable in the current development environment, so the database setup sequence above remains to be verified in a fresh environment. Configure `DATABASE_URL`, `PORT`, and `MCP_URL` using `.env.example` as a guide.

## Checks completed here

```bash
pnpm --filter @twiggy/policy test
pnpm test:mcp
python -m unittest discover -s scripts/eval -v
pnpm build
```

The MCP test uses a disposable bearer and the official client over HTTP to verify unauthorized rejection, discovery of eight tools, and one authenticated search call. It does not yet validate a purchase. The official 40-case runner currently inventories all cases as `NOT_RUN` and exits nonzero until the live evaluation path exists.
