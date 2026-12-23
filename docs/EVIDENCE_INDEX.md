# Evidence index

This index separates implementation evidence from remaining acceptance work. Run IDs refer to GitHub Actions in the public [repository](https://github.com/PushkarPrabhath27/Twiggy-Genie).

| Claim | Repeatable evidence | Status |
|---|---|---|
| Source archive integrity: SHA-256, 120 restaurants, 3,000 dishes, 40 intents, CSV parity and spice zero | `pnpm data:fetch && pnpm data:audit`; [audit source](../scripts/audit_data.py) | Verified locally and in CI |
| Repeated PostgreSQL seed and basic purchase | [Hosted run 50880045360](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50880045360); `scripts/smoke.mjs` | Verified hosted |
| Twenty competing redemptions yield one order | [Hosted run 50881170160](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50881170160); `scripts/smoke.mjs` | Verified hosted |
| ₹2,860 requires two distinct approvals | [Hosted run 50881680480](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50881680480); `scripts/smoke.mjs` | Verified hosted |
| Account cookie, CSRF denial, logout and login | [Hosted run 50882513034](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50882513034); `scripts/smoke.mjs` | Verified hosted |
| Constraint edit invalidates approval and saved diet cannot be relaxed | [Hosted run 50972540626](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50972540626) | Verified hosted |
| Browser profile → chat add D2114 → ₹272 preview → approval → tracking | [Hosted run 50972989256](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50972989256); `tests/e2e/purchase.spec.mjs` | Verified hosted |
| Same-key placement retry and latest-order chat tracking | [Hosted run 50973657710](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50973657710) | Verified hosted |
| Docker deployment image from clean checkout | [Hosted run 50974218986](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50974218986); [Dockerfile](../Dockerfile) | Verified hosted image build |
| Order simulator progression and cancelled-order survival | [Hosted run 50974713223](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/50974713223); `scripts/smoke-simulator.mjs` | Verified hosted |
| MCP authentication and eight tool calls | `pnpm test:mcp`; `apps/server/test/mcp.test.mjs`; `node scripts/smoke-inspector.mjs` | Verified local SDK and public Inspector 2.20.0, including ownership and allergen denials |
| Deterministic safety policy | `pnpm --filter @twiggy/policy test` | Five local tests pass |
| Original 40 scenarios | `pnpm eval:official`; [evaluation status](EVALUATION.md) | 40 initial turns attempted, strict score blocked |
| Responsive onboarding and mobile cart focus | `pnpm test:e2e`; [mobile](screenshots/empty-mobile.png), [desktop](screenshots/empty-desktop.png) | Seven local viewport/keyboard checks pass; full accessibility audit pending |
| Functioning live cart on desktop and mobile | [desktop cart](screenshots/live-cart-desktop.png), [mobile cart](screenshots/live-cart-mobile.png); `tests/e2e/public-capture.spec.mjs` | Captured from public `d398b44` after D2114 was added; no checkout capability shown |
| Real defect and correction | [snapshot failure analysis](FAILURE.md) | Recorded failure and regression |

The [public web app](https://twiggy-genie-c98s.onrender.com) and [authenticated MCP endpoint](https://twiggy-genie-c98s.onrender.com/mcp) passed external smoke checks. The expanded public Inspector script passed all eight calls. Strict official scoring and model cost remain open; [deployment notes](DEPLOYMENT.md) record the active revision and free-tier limits.
