# Implementation checklist

Updated 2026-12-23. A checked item means the cited scope passed, not that its whole rubric category is complete. See [BUILD_STATUS](BUILD_STATUS.md), [TEST_RESULTS](TEST_RESULTS.md), and [HANDOFF](HANDOFF.md) for precise evidence and open tasks.

## M1 — identity and isolation

- [x] Evaluator token, account signup/login/logout, cookie CSRF, profile edits, token revocation and two-bearer isolation passed hosted/public checks.
- [ ] Expiry, rate-limit identity at Render's proxy, and full retention checks remain.

## M2 — policy and commerce

- [x] Original dataset seeded twice in PostgreSQL CI; deterministic diet/allergen/price/ETA policy, transaction preview/placement, high-value double approval and lifecycle passed hosted tests.
- [ ] Deterministic cancel/advance collision, advanced atomic swap and broader property checks remain.

## M3 — remote MCP

- [x] Eight bearer-authenticated Streamable HTTP tools passed direct SDK and pinned Inspector calls, including public owner/allergen denials.
- [ ] Per-tool strict output schemas and further adversarial direct calls remain.

## M4 — Genie

- [x] Genie uses the real remote MCP path, streams replies, persists turn replay, handles selected edits and requires a later explicit approval. One live Groq search proposal succeeded.
- [ ] Full typed planning, contextual swap, preference memory, provider comparison and model-side injection remain.

## M5 — web experience

- [x] Hosted browser purchase, responsive cart dialog, real cart captures, 13 current local group/voice/viewport browser checks and production build passed.
- [ ] Live tracking progression, error/offline/long-label audit, complete accessibility, native voice and real group browser journey remain.

## M6 — evaluation

- [x] All 40 original cases were observed in public multi-turn diagnostics with zero HTTP errors; 21 independent scorer/runner unit tests passed locally.
- [ ] Strict score remains `BLOCKED_INCOMPLETE_ORACLE`; paired model injection, reliable refusal/alternative judgment and full-task model/cost comparison remain.

## G1–G3 and bonuses

- [x] G1 hash/CSV audit, original IDs, two hosted seeds and clean CI installation passed.
- [x] G2 tested scope includes expiry, replay, price drift, 20-way single placement and high-value second approval.
- [x] G3 public repository, Docker image, CI and live HTTPS web/MCP passed for earlier release revisions.
- [ ] G2 remaining race/adversarial matrix and G3 current-revision deployment/release gate remain.
- [ ] Hinglish is bounded and locally tested; voice input is locally tested with a stub. Group correction and UI are unverified in hosted CI. Time-aware suggestions, spoken summaries and full group experience remain.
