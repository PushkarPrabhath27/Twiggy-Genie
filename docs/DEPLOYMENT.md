# Deployment

## Live Render deployment

- Web: https://twiggy-genie-c98s.onrender.com
- MCP: https://twiggy-genie-c98s.onrender.com/mcp (requires a bearer token)
- Readiness: https://twiggy-genie-c98s.onrender.com/health/ready
- Verified deployed revision: `d398b44` (browser purchase on `ea4bb91`; initial revision: `48ceea8`).

The Render web service builds the repository Dockerfile on the Free compute plan in Ohio. The Free Render PostgreSQL 18 instance is in the same region. `DATABASE_URL` and `GROQ_API_KEY` are configured as service environment variables; their values are never committed. Render supplies `RENDER_EXTERNAL_URL`, which the app uses for same-origin cookie protection. `scripts/start-production.mjs` runs idempotent migrations and catalogue seeding before starting the API and simulator, because Free web services cannot use a pre-deploy command. `/health/ready` is the configured Render health check.

An external SDK smoke passed HTTPS readiness, page load, unauthenticated MCP denial, eight-tool discovery and calls, two isolated bearers, placement, tracking and cancellation against `d398b44` (14 checks in 7,575 ms). A browser journey on `ea4bb91` added D2114, previewed its ₹272 cart, placed a simulated order, and displayed `PLACED`. Run the smoke after every release with `TWIGGY_BASE_URL=https://twiggy-genie-c98s.onrender.com node scripts/smoke-public.mjs`. The repository is connected as a public Git URL, so deploy newer commits through the Render service's **Manual Deploy → Deploy latest commit** control. Check the deployed commit and health result before calling a rollout complete.

Free Render web services spin down after 15 minutes of inactivity and can take about a minute to wake. The Free Render database expires on **2027-01-21** and has no backup; migrate it to a durable plan or another PostgreSQL host before that date. See [Render's free-tier limits](https://render.com/docs/free). No payment method or paid plan was selected for this deployment.

## Railway packaging

The repository has a Dockerfile and Railway config for one HTTP origin. The Docker build installs pinned dependencies, downloads the official archive with SHA-256 verification, audits it, and builds the web app. Railway pre-deploy commands migrate PostgreSQL and seed the catalogue before traffic moves to the new container. Repeated seeds update catalogue rows without deleting users or orders.

## Required Railway resources and variables

Create one PostgreSQL service and one app service in the same Railway project. Set the app's `DATABASE_URL` to a Railway reference to the PostgreSQL service's connection URL. Set `WEB_ORIGIN` to the app's exact public `https://` origin so cookie writes can enforce Origin and CSRF. Railway provides `PORT`. The app derives its fixed loopback MCP URL from that port unless `MCP_URL` is explicitly set. Do not set it from inbound request headers.

The Dockerfile includes the order simulator alongside the API. Both are started by `scripts/start-production.mjs`; if either exits unexpectedly, the container exits and Railway restarts it. `/health/ready` checks the database. A public domain and TLS must be enabled in Railway before sharing the demo.

## Verification after deploy

1. `GET /health/ready` must return `{"ok":true}`.
2. Open `/` and verify the web bundle loads from the same origin.
3. Create a demo profile, add D2114, preview ₹272, approve once and track the resulting simulated order.
4. Exercise `/mcp` with an authenticated external MCP client. A request without a bearer must return 401.
5. Record the deployed URL, exact revision, migration/seed output, health result and browser evidence in `docs/TEST_RESULTS.md`.

The local workstation has no Docker CLI; the image build is verified in hosted CI and on Render. Railway CLI sign-in succeeded on 2026-12-22, but `railway up -y` exited before project creation with: “Your trial has expired. Please select a plan to continue using Railway.” No Railway plan was selected or resource created. Render now hosts the live service above.
