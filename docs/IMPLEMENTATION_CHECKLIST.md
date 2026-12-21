# Implementation checklist

## M1 — identity and isolation

- [x] Evaluation token route implemented in source (runtime verification pending)
- [ ] Login/logout/session rotation and profile editing
- [ ] Token revocation, expiry, owner-scoped reads and cross-user denial tests

## M2 — policy and commerce

- [x] Pure dish/cart policy baseline
- [x] Dataset integrity auditor
- [ ] Real DB seed and repeated-seed preservation
- [ ] Atomic cart edits, constraints persistence, preview snapshots and idempotency
- [ ] Durable simulator, cancel/progression race and SSE replay

## M3 — remote MCP

- [x] Eight named tools registered in source
- [x] Bearer middleware in source
- [ ] HTTP client/Inspector round trip and all tool contracts
- [ ] Auth denial, isolation, expiry, stale preview, replay and concurrency

## M4 — Genie

- [x] Deterministic MCP client controller baseline
- [ ] Persistent multi-turn states, clarification and streaming events
- [ ] Model adapter, real-model comparison and measured fallback

## M5 — web experience

- [x] Responsive UI shell, onboarding and API adapter source
- [x] Vite production bundle build
- [ ] Live order flow, browser inspection, mobile/keyboard/a11y evidence

## M6 — evaluation

- [x] Official case inventory and eight-key scorer groundwork
- [x] Scorer sensitivity tests (6/6)
- [ ] Authenticated live runner and JSONL traces for original scenarios
- [ ] Honest aggregate, template macro-average and independent scorer sensitivity against real traces

## G1–G3 and bonuses

- [ ] G1: repeatable seeded DB and clean install evidence (audit alone is partial)
- [ ] G2: replay/race/double-confirmation tests
- [ ] G3: Docker/CI/deployment and public repository timing verification
- [ ] Hinglish, voice, time-aware suggestions, group ordering only after core checks
