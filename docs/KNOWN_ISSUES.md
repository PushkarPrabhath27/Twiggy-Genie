# Known issues

1. **No local database runtime.** Docker, `psql`, and `pg_ctl` are unavailable locally. Hosted PostgreSQL CI has verified migrations, seed repeatability, purchase, concurrency and account auth. Simulator recovery remains unverified.
2. **MCP coverage is incomplete.** `pnpm test:mcp` now passes one real HTTP round trip, including bearer denial and eight-tool discovery. Inspector and all tool behaviors remain unverified.
3. **Chat pending state is volatile.** `apps/server/src/chat/controller.mjs` stores preview approval capabilities in process memory, keyed by user and conversation. Persist state and fences before relying on restart or multiple instances.
4. **Chat parser is a baseline.** It is a small deterministic parser, not a live model integration. Search projection and natural-language coverage need broader scenario tests.
5. **Web coverage remains narrow.** A hosted browser purchase now passes end to end, but accessibility, errors, reconnection and live tracking states remain unverified.
6. **Evaluation is unscored.** The official initial-turn diagnostic attempted 40/40 cases in hosted CI, but does not gather full independent facts. It exits 2 with `BLOCKED_UNSCORED`. No pass rate, model spend, latency, or MCP-call metric is claimed.
7. **External deployment blocked.** Railway sign-in succeeded, but `railway up -y` exited before project creation because the account trial expired and requires a plan. No paid plan was selected. A deployed endpoint remains unavailable; challenge personal unlock timing is also not independently verified.
