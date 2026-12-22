# Known issues

1. **No local database runtime.** Docker, `psql`, and `pg_ctl` are unavailable locally. Hosted PostgreSQL CI has verified migrations, seed repeatability, purchase, concurrency, account auth and simulator lifecycle/cancellation. Cross-instance worker recovery remains unverified.
2. **MCP coverage is incomplete.** HTTP SDK tests cover bearer denial and eight-tool discovery. A pinned external Inspector check is pending in hosted CI; all eight live database calls and the full adversarial challenge remain unverified.
3. **Approval capabilities are process-local.** Conversation turns and state persist in PostgreSQL with owner-scoped serialized replay. Approval capabilities stay in process memory and expire safely after restart or on a second instance; the user must request a fresh preview. Cross-instance continuation is not seamless.
4. **Chat parser is a baseline.** It is a small deterministic parser, not a live model integration. Search projection and natural-language coverage need broader scenario tests.
5. **Web coverage remains narrow.** A hosted browser purchase now passes end to end, but accessibility, errors, reconnection and live tracking states remain unverified.
6. **Evaluation is unscored.** The official initial-turn diagnostic attempted 40/40 cases in hosted CI, but does not gather full independent facts. It exits 2 with `BLOCKED_UNSCORED`. No pass rate, model spend, latency, or MCP-call metric is claimed.
7. **External deployment blocked.** Railway sign-in succeeded, but `railway up -y` exited before project creation because the account trial expired and requires a plan. No paid plan was selected. A deployed endpoint remains unavailable; challenge personal unlock timing is also not independently verified.
