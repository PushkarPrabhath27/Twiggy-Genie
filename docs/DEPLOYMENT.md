# Deployment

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

No public endpoint has yet been verified. The local workstation has no Docker CLI, so the image build is being checked in hosted CI. Railway CLI sign-in succeeded on 2026-12-22, but `railway up -y` exited before project creation with: “Your trial has expired. Please select a plan to continue using Railway.” A Railway plan or another suitable hosting account is required before provisioning PostgreSQL and deploying. No plan was selected and no paid resource was created.
