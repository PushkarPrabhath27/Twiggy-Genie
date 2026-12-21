# Twiggy Genie

Twiggy Genie is an in-progress simulated Indian food ordering assistant. The source archive audit, pure policy checks, local MCP HTTP discovery test, and production web build currently pass. A complete purchase flow, live PostgreSQL migration/seed, official evaluation, and deployment are **not yet verified**. There is no live demo URL or public MCP endpoint yet.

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
