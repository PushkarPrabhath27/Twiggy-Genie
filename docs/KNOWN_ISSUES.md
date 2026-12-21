# Known issues

1. **No verified database runtime.** Docker, `psql`, and `pg_ctl` are unavailable locally. Migrations, persistence, concurrency, simulator recovery, and seed repeatability are unverified.
2. **MCP coverage is incomplete.** `pnpm test:mcp` now passes one real HTTP round trip, including bearer denial and eight-tool discovery. Inspector and all tool behaviors remain unverified.
3. **Chat pending state is volatile.** `apps/server/src/chat/controller.mjs` stores preview approval capabilities in process memory, keyed by user and conversation. Persist state and fences before relying on restart or multiple instances.
4. **Chat parser is a baseline.** It is a small deterministic parser, not a live model integration. Search projection and natural-language coverage need broader scenario tests.
5. **Web integration is unverified.** UI assumes line fields including `dish_id`, `quantity`, `name`, and `price_inr`; compare DTOs with backend. No live browser API flow has passed.
6. **Evaluation is not run.** The inventory runner records 40 `NOT_RUN` cases and exits 2. No score, model spend, latency, or MCP-call metric is claimed.
7. **External release prerequisites.** Challenge unlock/publication timing, hosting credentials, and a deployed endpoint are not verified.
