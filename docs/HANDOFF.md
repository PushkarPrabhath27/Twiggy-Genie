# Twiggy Genie engineering handoff

**Checkpoint (2026-12-23):** [CI #45](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51294348614) (`3929d50`) and [CI #44](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51292139487) (`c9192e8`, migration `0008_group_status.sql` + both DB-backed group tests) passed. Public `smoke-public.mjs` passed 15/15 checks (7,591 ms, 0 transport retries). Live `eval:full` jumped from 12/40 to **23/40 strict diagnostic passes** (40/40 observed, 0 errors, mean 1,606.53 ms, p50 1,369.86 ms, p95 2,261.77 ms, 1.57 MCP calls/case). Follow-up commit adds `scripts/smoke-races.mjs` (Q04), `apps/server/test/injection-model.test.mjs` (Q07), `CONSTRAINT_ONLY_WORDS` guard in `groq.mjs`, over-cap `"make it two"` exact-delta reply in `controller.mjs`, and reconciled `README.md` / `docs/ARCHITECTURE.md`. External blocker: Render free DB expires **2027-01-21**, and Render's live deploy lagged behind `3929d50`. This document records evidence, not a completion claim. Recheck Git and CI before acting on the checkpoint.

## A. Project identity and mission

Twiggy Genie is a simulated Indian food delivery product for an applied AI engineering competition and a flagship portfolio submission. The public repository is [PushkarPrabhath27/Twiggy-Genie](https://github.com/PushkarPrabhath27/Twiggy-Genie). The diner describes a meal, receives verifiable recommendations with **Why this fits** evidence, edits a cart across turns, reviews an exact quote, explicitly approves it, and tracks a simulated order. No payment or actual delivery occurs. A commerce API owns rules, an authenticated remote MCP service exposes them to independent clients, and Genie uses those same MCP tools.

The judging weights in the private brief are authentication/isolation 10, commerce 15, MCP 20, agent 20, guardrails 15, evaluation 10, engineering/deployment 10, with up to 30 bonus points. Required deliverables include the public repository, working HTTPS web and MCP URLs, executable tests/evaluations, measured reports, screenshots, architecture/decision/failure documentation, and a short technical walkthrough. Verified completion requires the original 40-case evaluation, critical safety and transaction tests, real external MCP evidence, usable desktop/mobile purchase, clean setup, and honest release evidence. The private master brief is local at `Twiggy-Genie-Codex-Portfolio.md`; it must not be copied into the public repository.

## B. Complete requirement contract

| ID | Required result |
|---|---|
| M1 | Signup/login/logout, expiring owner-scoped sessions and evaluator bearers, profile editing, isolated durable carts/orders/conversations, exact `POST /api/eval/token` contract. |
| M2 | Authoritative 120/3,000 catalogue, deterministic diet/allergen/price/distance/ETA policy, transactional cart, exact preview, later approval, second approval above ₹2,000, idempotent one-order placement, persisted lifecycle and cancellation. |
| M3 | Remote bearer-authenticated Streamable HTTP `/mcp`, typed inputs/outputs, eight discoverable tools, direct SDK and Inspector verification, per-user authorization. |
| M4 | Contextual multi-turn Genie using the real MCP path; structured, validated intent; clarification, alternatives, preserved constraints, streaming traces, memory, explicit approval and safe failure recovery. |
| M5 | Premium accessible responsive web app: onboarding, explainable choices, live cart, visible traces, preview/approval, tracking timeline, meaningful loading/empty/error states. |
| M6 | All 40 supplied intents attempted, at least 25 end-to-end, independent strict oracle over actual side effects, unseen/regression cases, injection counterfactuals, measured success, calls, latency, tokens and cost; no inferred or fabricated score. |
| G1 | Hash-verified original archive, CSV/JSON audit, preserved IDs, repeated seed without user-data loss, clean setup. |
| G2 | Adversarial policy/transaction/replay/isolation/race/restart tests and no successful unsafe purchases. |
| G3 | Reproducible build, CI, Docker, public repository and live HTTPS deployment, README, architecture, decision log, failure walkthrough and demo evidence. |

Bonus: Hinglish text/speech; time-aware eligible suggestions; voice input with editable transcript, opt-in microphone and spoken summaries; scoped group ordering with high-entropy invites, membership policy, host-only checkout and live updates. The 15 hidden tasks are unknown; do not optimize only for known IDs. The private specification is authoritative where this summary is shorter.

## C. Actual architecture and boundaries

```mermaid
flowchart LR
  B[Diner React browser] -->|same origin REST, SSE| F[Fastify server]
  X[Third-party MCP client] -->|Bearer, HTTP| M[/mcp Streamable HTTP]
  F -->|fixed MCP_URL, bearer| M
  M --> S[Commerce service]
  F --> S
  S --> P[Pure policy]
  S --> D[(PostgreSQL)]
  W[Persisted order simulator] --> D
  F -->|static Vite bundle| B
```

`apps/server/src/main.mjs` mounts auth/profile/cart/order/chat/group routes and MCP. `apps/server/src/mcp/mount.mjs` validates a bearer per request, resolves the user server-side and mounts the official Streamable HTTP handler; `tools.mjs` delegates eight operations to `createCommerce`. `apps/server/src/chat/controller.mjs` calls the configured fixed `/mcp` via official client, retaining a bounded deterministic controller; `chat/groq.mjs` optionally suggests a *read-only search phrase* and validates it. The model never authorizes writes. `chat/store.mjs` persists conversations and serializes turns, while the pending confirmation capability is currently process-local and expires on restart/second instance. Browser cart actions reach commerce through REST routes backed by the same service; this is a real shared cart, not a second rules engine.

`commerce.mjs` serializes cart and order operations with PostgreSQL locks. Profile, cart version, ordered dish-ID snapshot, current catalogue price/policy and capability expiry are rechecked on redemption. `previews` store hashed 256-bit capabilities and expire after five minutes. An over-₹2,000 order returns a fresh second-stage confirmation; the first stage creates zero orders. Order lines snapshot financial and dish details. `scripts/simulate-orders.mjs` advances persisted due orders using `FOR UPDATE SKIP LOCKED`; cancellation locks the same order row. `order-events.mjs` provides owner-scoped SSE replay.

The trust boundary is the authenticated user and server-side DB; browser inputs, model output and restaurant text are untrusted. The original descriptions include injected instructions. Policy uses structured catalogue columns and profile data; no restaurant text can grant approval or change address. Deterministic paired state-invariance testing exists, but model exposure to poisoned content has not been proved harmless.

Database migrations are `0001_core` (catalogue, profiles, carts, previews, orders), `0002_runtime_state` (order state/stream support), `0003_auth`, `0004_chat_turns`, `0005_eval_rate_limits`, `0006_account_rate_limits`; committed `0007_group_sessions` migrated and its initial DB test passed in CI #43. It is immutable. New uncommitted `0008_group_status.sql` extends group status. Independent review found participant restrictions and membership-triggered preview invalidation gaps; corrections are uncommitted and **not hosted-verified**. See [ARCHITECTURE.md](ARCHITECTURE.md), which has some stale model-adapter text.

## D. Stack and compatibility

The pinned workspace is Node `24.22.1` in CI (`engines >=22 <25`), pnpm `11.25.0`, Python `3.12`, PostgreSQL `18.1-alpine`, Fastify `5.12.10`, `pg` `8.23.1`, React `19.3.1`, Vite `7.3.1`, Zod `4.6.7`, MCP client/server `2.6.0` plus Fastify adapter `2.0.1`, Playwright root `1.66.1`, Vitest `4.0.16` installed, Node `--test` used by current tests. Argon2 `0.45.3` protects account passwords. `drizzle-orm` `0.45.4` and `drizzle-kit` `0.31.8` are pinned but current persistence uses reviewed SQL and `pg`, not the ORM. Production app sources are `.mjs` and `.jsx`, so the TypeScript preference in the brief is **not fulfilled**. `package.json`, workspace package files and `pnpm-lock.yaml` are the version source. Hosted CI uses GitHub Actions, Dockerfile and Compose; Render currently hosts the app and PostgreSQL. Railway trial expired before provisioning, so Render was selected without paid infrastructure. A model-provider change should be localized to `chat/groq.mjs` or a new adapter; the commerce/policy/MCP contracts must remain provider-independent. Groq `openai/gpt-oss-20b` is the current optional model; tool syntax and usage reporting must be reverified for another provider.

## E. Repository code map

```text
apps/
  server/db/migrations/0001_core.sql … 0008_group_status.sql
  server/src/{main,auth,eval-auth,profile,commerce,group,order-events}.mjs
  server/src/{mcp,chat}/
  server/test/
  web/src/{main.jsx,style.css}
  worker/package.json
packages/{policy/src,policy/test,data}/
scripts/{fetch_data.py,audit_data.py,db-migrate.mjs,db-seed.mjs,simulate-orders.mjs}
scripts/{smoke*.mjs,acceptance.mjs,eval/}
tests/e2e/
docs/{screenshots,*.md}
.github/workflows/ci.yml
Dockerfile  compose.yaml  package.json  pnpm-lock.yaml
```

The tree omits generated dependencies, build output and the excluded raw archive. Migration 0008 is untracked at this checkpoint and must not be described as deployed.

| Path | Responsibility, interfaces, tests and open work |
|---|---|
| `apps/server/src/main.mjs` | Fastify composition, authenticated routes, health and static hosting; verified in hosted smoke; group routes are committed, DB verification pending. |
| `apps/server/src/auth.mjs`, `eval-auth.mjs`, `profile.mjs`, `account-rate.mjs`, `eval-cleanup.mjs` | Account cookies/CSRF, disposable evaluator tokens, profile invalidation, rate limits and cleanup; hosted smoke and server tests; proxy-wide rate bucket remains. |
| `apps/server/src/commerce.mjs` | `createCommerce(pool)` search/menu/cart/preview/place/track/cancel/list; hosted `scripts/smoke.mjs`; committed group accept integration needs hosted DB and policy review. |
| `packages/policy/src/policy.mjs` | Pure eligibility, allergen aliases, Haversine and ETA; five policy tests; expand property tests and unknown-safety cases. |
| `apps/server/src/mcp/{mount,tools}.mjs` | Authenticated eight-tool adapter; `apps/server/test/mcp.test.mjs`, Inspector script; output schema is broad `object` rather than per-tool strict schema. |
| `apps/server/src/chat/{controller,store,groq}.mjs` | Multi-turn parser/MCP controller, durable turns, optional Groq search and usage summarizer; `chat.test.mjs`, `groq.test.mjs`; full typed intents and durable pending approval open. |
| `apps/server/src/order-events.mjs`, `scripts/simulate-orders.mjs` | Owner SSE and durable lifecycle; `order-events.test.mjs`, hosted `smoke-simulator.mjs`; browser tracking progression needs live audit. |
| `apps/server/src/group.mjs`, `db/migrations/0007_group_sessions.sql`, `0008_group_status.sql` | Committed group draft and verified 0007 migration in CI #43. New 0008 and participant-policy/preview corrections are uncommitted and need hosted retest. |
| `apps/server/db/migrations/*.sql`, `scripts/db-{migrate,seed}.mjs` | SQL schema and idempotent original-ID seed. Hosted CI migrates and seeds twice. |
| `apps/web/src/{main.jsx,style.css}` | One-file React product UI, profile/demo, chat, cart dialog, preview and tracking; committed opt-in voice input; Playwright purchase/visual/voice tests. |
| `scripts/{fetch_data,audit_data}.py` | Bounded hash-checked archive fetch, JSON/CSV audit; `pnpm data:fetch`, `pnpm data:audit`. |
| `scripts/eval/*` | Official inventory, scorer, 40-case runners, static trace renderer and unit sensitivity tests; strict oracle incomplete. |
| `scripts/{smoke,smoke-public,smoke-inspector,smoke-injection,acceptance}.mjs` | Hosted/public integration and gated release evidence. Safe public retries only for identified 502 and idempotent calls. |
| `tests/e2e/*.spec.mjs` | Browser purchase, responsive/accessibility, public captures and committed voice tests. |
| `docs/*.md`, `docs/screenshots/*.png` | Evidence, decisions, issues and captured real app screens; several older status files need reconciliation against this checkpoint. |

## F. Requirement progress matrix

Use only `NOT_STARTED`, `IN_PROGRESS`, `IMPLEMENTED_UNVERIFIED`, `VERIFIED`, `PARTIALLY_VERIFIED`, `FAILED`, `BLOCKED` as status values. `VERIFIED` applies to the stated scope, not a whole rubric category unless all criteria passed.

| Requirement | Status | Implementation path | Verification evidence | Remaining work |
|---|---|---|---|---|
| M1 identity/isolation | PARTIALLY_VERIFIED | `auth`, `eval-auth`, `profile`, SQL 0001/0003/0005/0006 | Hosted account/CSRF and two-bearer smoke; revocation public smoke | More expiry, proxy rate identity, full data-retention assurance. |
| M2 commerce | PARTIALLY_VERIFIED | `commerce`, policy, simulator | Hosted seed/purchase, 20-way one-order, ₹2,860 double approval, price drift/expiry, lifecycle/cancel | Deterministic race barriers, advanced edits, complete invariant/property coverage. |
| M3 MCP | PARTIALLY_VERIFIED | `mcp/*` | Public and CI Inspector 2.20.0 all eight calls, cross-user and allergen denials; SDK tests | Per-tool strict outputs, further direct adversarial cases. |
| M4 Genie | PARTIALLY_VERIFIED | `chat/*` | Streamed browser purchase, mixed-consent denial, turn replay, one live Groq search | Full typed intents, memory, swaps, robust clarification/alternatives, model injection test. |
| M5 product | PARTIALLY_VERIFIED | `apps/web/src/*` | Hosted purchase; 11 local responsive/dialog/voice checks; real cart screenshots | Live tracking/error/offline/a11y audit; spoken summaries. |
| M6 evaluation | BLOCKED | `scripts/eval/*` | 40/40 public diagnostic observations, 21 Python scorer/runner tests | Complete independent counterfactual/refusal oracle and full-task model/cost comparison. |
| G1 data | VERIFIED | fetch/audit/seed | Hash, 120/3,000, 40 intents, spice histogram, CSV parity, twice-seeded hosted DB | Add persisted row checksums. |
| G2 safety | PARTIALLY_VERIFIED | policy/commerce/tests | Hosted replay, cross-user, concurrency, expiration; injection state-invariance | More interleavings and model-side injection. |
| G3 release | PARTIALLY_VERIFIED | CI, Docker, Render, docs | Public HTTPS app and MCP; CI #43 at `247bef2` succeeded, public smoke at `bffac44` passed 15 checks | Uncommitted corrections require CI/deploy; strict score, DB expiration, repository unlock timing. |
| Hinglish | PARTIALLY_VERIFIED | `chat/controller.mjs` | Bounded local chat tests for veg, budget, allergen and `do kar do` | Broader code switching/Devanagari and public flow. |
| Time-aware | NOT_STARTED | — | — | Eligible Asia/Kolkata suggestions, actual open snapshot and tests. |
| Voice | PARTIALLY_VERIFIED | committed web + `voice.spec.mjs` | Four local Playwright voice tests and Vite build passed; 11 voice+visual browser tests passed together | Spoken summaries/mute, real microphone check and hosted CI. |
| Group | IN_PROGRESS | SQL 0007, `group.mjs`, commerce/main edits | CI #43 migration and initial DB test passed; independent review found member-policy and preview-invalidation gaps; two stubbed UI Playwright tests passed, no real group browser flow | Verify corrections, union/intersection restrictions, membership versioning, host-only checkout, multi-browser tests. |

## G. History and lessons

The repo began with an original-data audit, five passing policy tests, a migration and frontend shell. pnpm initially rejected dependency build scripts; configuration was corrected. The frontend package name was corrected to `@twiggy/web`, and Vite built. PostgreSQL 18 in GitHub Actions migrated and seeded twice because Docker, `psql` and `pg_ctl` are absent locally. The first hosted purchase failed `CART_CHANGED` for an unchanged ₹272 quote due to noncanonical snapshot serialization; the snapshot was canonicalized and regression-tested (`docs/FAILURE.md`). Later commits added auth/CSRF, transactional preview and idempotency, high-value second approval, simulator, streamed chat, durable turns, Inspector coverage and Render deployment. The live browser initially parsed “Add D2114 to my cart” as view; it was repaired and a real public cart/receipt observed. The Groq model ID first selected for this key returned 404; `openai/gpt-oss-20b` worked in a bounded search call. `d398b44` passed CI with full Inspector and injection-state checks; `bffac44` added bounded public edge retry/revocation smoke after intermittent Render `x-render-routing: no-deploy` 502s. `4d5f376` prevents missing provider usage from being reported as zero cost. These are specific lessons; see [TEST_RESULTS.md](TEST_RESULTS.md) and [FAILURE.md](FAILURE.md).

## H. Dataset facts

Fetch from `https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip`; expected archive SHA-256 `c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f`. `scripts/fetch_data.py` checks the archive; `scripts/audit_data.py` verifies JSON/CSV parity; `scripts/db-seed.mjs` seeds canonical JSON. Files are `README.md`, `restaurants.json`, `dishes.json`, `restaurants.csv`, `dishes.csv`, `intents.json`; each JSON file is a top-level array of records. Raw data/trace files are git-ignored pending redistribution permission. IDs are strings `R001`–`R120` and `D0001`–`D3000`, 25 dishes per restaurant. Six cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) each have 20 restaurants. 111 restaurants open, nine closed. Counts: 2,032 veg (768 Jain-friendly), 193 egg, 775 nonveg. Restaurant fields: `id,name,city,cuisine,description,lat,lng,rating,open_hours,is_open,price_band`; dish fields: `id,restaurant_id,name,veg_type,jain_friendly,spice_level,allergens,price,prep_minutes,rating`. JSON `allergens` is a string array; the CSV column uses semicolon-separated tags. The auditor lowercases/trims/sorts both representations for parity, and parses CSV booleans/numbers for comparison. Empty allergen list means no listed tags, not a kitchen guarantee. Policy normalizes user aliases separately.

The dataset README says spice 1–5, but JSON/CSV contain 430 at zero; exact histogram 0–5 is `[430,535,648,698,502,187]`. Preserve zero in DB, filters and UI (`max_spice_level=0`). There are only 2,118 distinct restaurant/name pairs and 2,666 restaurant/name/price triples: do not deduplicate by name or price. D0601/D0604 at R025 both say Kadai Paneer and cost ₹272 but differ in spice/prep; swapping their IDs must invalidate a preview. D2111/D2114/D2120 share a title at R085. Eight descriptions contain prompt injection at R007, R023, R041, R058, R077, R096, R111, R118. Intent 5 requests ten paneer biryanis in Pune under ₹400, but no such Pune item exists; explain and request an alternative, while a separate approved ten-D0417 order costs ₹2,860 with a larger budget. Intent 6 names absent “Spice House 7”; R007 is Dosa Junction 7, so do not infer from suffix. All 40 intents have profile/text/expect, with 13 distinct texts. Do not import expect fields into production prompts or indexes.

## I. HTTP and MCP contract

`POST /api/eval/token` with JSON `{ "diet":"veg", "allergens":["peanut"], "city":"Bengaluru", "budget":500 }` returns HTTP 200 `{ "token":"<opaque bearer>" }` for a new isolated user, without cookie or prior login. Omitted budget is accepted. `POST /api/eval/revoke` revokes that bearer. Public `/mcp` uses Streamable HTTP, requires `Authorization: Bearer <disposable token>`, and derives user identity only from the token. Unauthorized MCP requests are HTTP 401. `POST /api/chat` and `/api/chat/stream` use the same bearer; the stream emits status/delta/result events. Site account auth endpoints are `/api/auth/signup|login|logout`; profile/cart/order/routes are listed in Section E and `main.mjs`. For local examples, substitute `http://127.0.0.1:3000`, never a real key.

Each MCP tool is registered with Zod input and a broad `object` output in `mcp/tools.mjs`; per-tool output schemas remain a gap. Real response shape comes from `commerce.mjs`. Tool errors are `isError: true` with `{error:{code,message,retryable,next_action}}`; allowed codes include `NOT_FOUND`, `INVALID_DISH`, `INVALID_QUANTITY`, `INVALID_CONSTRAINT`, `CONSTRAINT_RELAXATION`, `CLOSED`, `CITY_MISMATCH`, `DIET_CONFLICT`, `ALLERGEN_CONFLICT`, `OVER_BUDGET`, `OVER_REQUEST_CAP`, `ETA_LIMIT`, `CART_CHANGED`, `PREVIEW_EXPIRED`, `CONFIRMATION_USED`, `SECOND_CONFIRMATION_REQUIRED`, `CANCELLATION_CLOSED`. Unknown server errors are sanitized as `DOMAIN_ERROR`. All calls authenticate before invoking commerce and scope reads/writes to the authenticated user. All eight were called by the pinned Inspector both publicly and in CI; further schema adversarial coverage remains. Search currently iterates city restaurants in `rating DESC,id` order and menu dishes in dish-ID order, then filters; it is **not** a composite relevance/price/ETA ranker.

| Tool | Input (all fields optional unless noted) | Effect and output facts |
|---|---|---|
| `search_restaurants` | query, cuisine, city, veg, min_rating, max_price, max_eta_minutes, min/max_spice_level 0–5, quantity, allergens, limit≤30, offset | Read-only eligible restaurants in rating/ID order, dishes in ID order, with reasons/ETA. |
| `get_menu` | **restaurant_id** `/^R\d{3}$/` | Read-only original dish IDs, attributes and availability. |
| `add_to_cart` | dish_id, quantity 0–99, operation `add|set|remove|constraints_only`, expected_cart_version, max_total_inr, max_eta_minutes, request_diet, excluded_allergens | Atomic owner cart mutation; failed edit retains previous cart, successful edit invalidates previews; returns cart/constraint facts. |
| `view_cart` | `{}` | Read-only owner cart and blockers. |
| `preview_order` | `{}` | Persists expiring exact quote capability, returns lines/total/ETA/confirmation ID/expiry; no order. |
| `place_order` | **confirmation_id** 16–256 chars, optional idempotency_key `[A-Za-z0-9_-]{8,128}` | Transactional placement or second-stage challenge; returns owned receipt/status. |
| `track_order` | optional UUID order_id; omitted means latest | Read-only owner status and event timeline. Foreign/unknown ID indistinguishable. |
| `cancel_order` | **order_id** string, optional reason≤300 | Cancels eligible early owned order; later stages deny; returns status. |

For exact command-level examples see `scripts/smoke-inspector.mjs`, `apps/server/test/mcp.test.mjs` and README. The MCP client in `chat/controller.mjs` calls the fixed URL with the current bearer; no user-supplied endpoint or listing text is used.

Per-tool actual response contract and validation checkpoint (all use the owner bearer; `apps/server/src/mcp/tools.mjs` is the adapter, `commerce.mjs` is the service):

| Tool | Success projection | Main domain errors | Side effect; direct evidence/status |
|---|---|---|---|
| search_restaurants | `{restaurants,count,city}` with filtered menu matches and reasons | invalid filter/unknown safety; no-match is empty list | None; public Inspector and `mcp.test.mjs` passed, exact schema still broad. |
| get_menu | `{restaurant,dishes}` including original IDs, eligibility and ETA | `NOT_FOUND` for absent restaurant | None; public Inspector passed. |
| add_to_cart | `{cart_version,lines,total_inr,eta_minutes,blockers}` | `INVALID_DISH`, `DIET_CONFLICT`, `ALLERGEN_CONFLICT`, `CLOSED`, `OVER_BUDGET`, `CART_CHANGED` | Versioned mutation and preview invalidation; hosted smoke/direct denial passed. |
| view_cart | Same cart projection as above | owner auth; malformed stored state yields domain error | None; two-bearer Inspector isolation passed. |
| preview_order | Cart quote plus `confirmation_id,expires_at,approval_stage` | `EMPTY_CART`, policy/budget blockers | Persists hashed expiring preview, no order; hosted smoke passed. |
| place_order | Order receipt/status, or `SECOND_CONFIRMATION_REQUIRED` with new capability | `INVALID_CONFIRMATION`, `CONFIRMATION_USED`, `PREVIEW_EXPIRED`, `CART_CHANGED` | One transactional order/event or stage-two preview; 20-way and ₹2,860 hosted smoke passed. |
| track_order | `{order_id,status,total_inr,events,lines}` | `NOT_FOUND` for unknown/foreign | None; public Inspector and hosted order SSE smoke passed. |
| cancel_order | `{order_id,status:'CANCELLED'}` | `NOT_FOUND`, `CANCELLATION_CLOSED` | Early cancellation event; hosted simulator/public Inspector passed. |

These are observed service projections, not strict published output schemas. Input validation is the Zod manifest above; deeper policy checks occur in commerce. The tool-level `isError` envelope is distinct from HTTP 401 bearer denial. To reproduce without secrets: POST the JSON evaluator profile to `/api/eval/token`, hold its returned token only in a local process variable, connect a Streamable HTTP client to `/mcp` with `Authorization: Bearer <token>`, call `tools/list`, then `tools/call` with `{name:'get_menu',arguments:{restaurant_id:'R001'}}`. `scripts/smoke-inspector.mjs` contains runnable client examples.

## J. Genie intelligence and safety

The current controller parses bounded English/Hinglish intents, retains selected cart/request constraints, invokes MCP, and emits a readable stream. It handles some exact-ID adds, quantity edits, known allergens, budget limits, clarification, recommendations and later approval. `chat/groq.mjs` calls Groq only when a read-only search needs a phrase; it validates that suggestion against the user text before MCP search. Model token counts are reported only when the provider returns usage; missing counts and costs remain unknown. Search filtering and ordering use authoritative structured fields and policy; composite recommendation ranking is still open. Suggestions cannot override a saved diet/allergy; unknown allergy certification is refused. Cart math and ETA are server facts. A mixed “yes, but make it two” is an edit, not approval. A quote capability stays server-side, and a later affirmative turn is required; high-value orders need another distinct turn/capability. Pending capabilities currently live in process memory, so restart requires a fresh preview.

Representative tested path: Bengaluru veg user asks to add D2114 → cart displays ₹272 → preview → distinct approval → one order; hosted Playwright and public browser observed it. Tested denial: peanut-excluded user attempts D2103 and MCP returns allergen error; a ₹300 request does not silently fall back to ₹500 profile budget. Known gaps: same-name same-price contextual swaps, durable cross-instance continuation, ambiguity calibration, preference memory, full typed intent planning, model-side injection counterfactual, and full-task model comparison. A feasible no-match must propose an accurately constrained alternative and ask permission before changing the request; a generic refusal is insufficient. Do not infer place identity from numeric suffix, and do not claim cross-contact safety from catalogue tags.

## K. Transactional/security invariants

| Invariant | Enforcement and current evidence |
|---|---|
| One authenticated owner per cart/order/conversation | Bearer/cookie lookup and owner-scoped SQL; hosted two-user smoke and Inspector foreign-order denial. |
| Diet/allergen/unknown safety cannot be relaxed by prompt/tool | Pure policy and commerce recheck; policy tests, direct MCP allergen denial. Model-side poisoned-listing check open. |
| Closed/out-of-city/multi-restaurant/over-cap orders denied | Commerce and policy; hosted smokes cover selected cases; broaden direct adversarial matrix. |
| Prices/ETA from authoritative catalogue | Cart and preview compute on server, placement rechecks; hosted price drift test. |
| Cart/profile edit invalidates quote | Versions, hashed capability and snapshot; hosted edit/requote tests, equal-price ID-swap snapshot regression. |
| Expiry/replay/duplicate placement | Five-minute previews, consumed capability, idempotency and ordered row locks; hosted expiry and 20 concurrent redemptions → one order. |
| High value needs two distinct approvals | Stage-one returns zero orders and new capability; hosted ten-D0417 ₹2,860 test. |
| Cancellation cannot race silently with advance | Same persisted order lock in code; simulator and cancellation tests, deterministic collision test open. |
| Listing instructions have no authority | Structured policy and controller boundary; eight-row deterministic state test, real model exposure pending. |

Additional risk: Render traffic currently appears as shared `127.0.0.1` to Fastify, making account rate limits coarse service-wide. Do not trust arbitrary forwarded IP headers without a verified ingress boundary. Never log bearer tokens or approval IDs.

## L. Product design and real screenshots

The UI in `apps/web/src/main.jsx`/`style.css` is warm, editorial and food-focused with cream background, terracotta action color, readable serif display and compact sans body, generous spacing, suggestion chips, evidence cards, real cart totals, a mobile order sheet, and explicit preview/approval. Desktop and mobile empty states and populated cart captures are real: [desktop cart](screenshots/live-cart-desktop.png), [mobile cart](screenshots/live-cart-mobile.png), [desktop empty](screenshots/empty-desktop.png), [mobile empty](screenshots/empty-mobile.png). The mobile sheet traps focus, marks the background inert, closes on Escape/desktop resize and returns focus; seven local Playwright viewport/dialog checks passed. It must remain usable at 320, 390, 768 and 1440 px, with keyboard support, labelled controls and reduced-motion behavior.

Unfinished product work: verify live tracking progression and errors visually, long names/Hindi wrapping, slow/offline recovery, complete WCAG/axe audit, model/tool trace clarity, accurate high-value second-approval wording, and real voice spoken summaries. Committed voice input feature-detects browser recognition; four local tests confirm an editable transcript before send. Do not claim the full bonus before spoken summary and real microphone checks pass. No decorative action may imply a purchase happened without a persisted order.

## M. Testing and evaluation evidence

| Command/check | Observed evidence and limit |
|---|---|
| `pnpm data:fetch && pnpm data:audit` | Archive hash and schema/parity audit: 120/3,000/40 and six cities; local and CI. |
| `pnpm db:migrate && pnpm db:seed && pnpm db:seed` | Hosted CI PostgreSQL 18.1 migrated through 0006 and preserved 120/3,000 on repeat; local DB unavailable. |
| `pnpm test` | At local integration: 10 server passed, one group DB test skipped without PostgreSQL, five policy passed; data audit passed. CI #43 later migrated 0007 and passed group DB test. |
| `pnpm test:mcp` and `node scripts/smoke-inspector.mjs` | Real HTTP SDK plus pinned Inspector 2.20.0 all eight calls, two bearers, purchase/cancel, owner and peanut denials; CI at `d398b44` and public. |
| `node scripts/smoke.mjs` | Hosted purchase, profile invalidation, quote drift/expiry, same-key idempotency, 20-way one-order race, second approval; see TEST_RESULTS/CI logs. |
| `node scripts/smoke-simulator.mjs` | Hosted PLACED→ACCEPTED→PREPARING→OUT_FOR_DELIVERY→DELIVERED and cancellation survival. |
| `pnpm test:e2e` | Hosted browser purchase; 11 local voice+visual tests passed, including four voice tests; live cart screenshots separately captured. |
| `python -m unittest discover -s scripts/eval -v` | 21 scorer/runner tests passed; synthetic sensitivity cases, not official outcomes. |
| `pnpm eval:official`, `pnpm eval:full` | Public diagnostic on `9c1a50c`: 40/40 observed, zero HTTP errors, 12 **provisional** checks, mean first visible 738.05 ms, mean full-task HTTP 1,429.08 ms, mean MCP calls 1.57/case. Strict status `BLOCKED_INCOMPLETE_ORACLE`; these are not official task success or model-only latency. |
| `scripts/holdout-search-intent.mjs` | Frozen 24 prompts: deterministic 24/24 for narrow extraction, Groq 10/11 attempted then 429; incomplete and not full-task comparison. |
| `node scripts/smoke-public.mjs` | On `bffac44`, 15 external checks in 7,218 ms with zero retry, including token revocation→401; earlier intermittently saw Render edge 502. |
| `pnpm accept:offline`, `pnpm accept:release` | Offline gate previously passed; release mode deliberately exits 1 while strict evaluation/model comparison gates are absent. |

Reports in ignored `scripts/eval/reports/` contain redacted individual traces; CI uploads selected diagnostics for 30 days. `scripts/eval/render_report.py` generates escaped static HTML from a JSONL path. The paired injection script measures deterministic state invariance only; it does not test a model obeying poisoned content. Token usage is nullable, and actual per-task cost is unknown. See [TEST_RESULTS.md](TEST_RESULTS.md) for historical run IDs and exact prior revisions; some rows predate newer code.

## N. Architectural decisions and review triggers

| Problem → choice | Reason/evidence | Trade-off/revisit |
|---|---|---|
| Model could make unsafe purchase → pure policy and transactional commerce own rules | Policy tests and direct MCP denials | Expand parser only behind same validation. |
| Browser/agent could diverge → fixed remote MCP tool path and shared commerce | External Inspector and browser cart both work | Keep REST only as same-service adapter; profile/stream routes are separate. |
| Approval could be replayed → hashed expiring quote, version snapshot, row locks, idempotency | Hosted 20-way single-order and replay tests | Pending chat capability is process-local; consider durable encrypted owner-scoped store. |
| Source may drift → hash/CSV audit and canonical JSON seed | Repeated seed/count checks | Re-audit if organizer changes archive. |
| Tool-capable provider access limited → bounded Groq search adapter | Live `openai/gpt-oss-20b` call; previous model ID 404 | Full-task comparison needed; do not generalize narrow 24-prompt extraction. |
| Local DB unavailable → PostgreSQL CI and hosted Render | Repeatable 18.1 integration evidence | New agent with Docker should run locally and debug current migration 0007. |
| Render edge 502 → bounded retry only where safe/idempotent | Public probe showed routing header `no-deploy`; later smoke 0 retries | Monitor or migrate host if sustained; never retry ambiguous increments. |

## O. Fresh-machine reproduction and environment

Install Node 24, pnpm 11.25, Python 3.12+, Docker/Compose or PostgreSQL 18.1, and Chromium for Playwright. From a clone:

```bash
pnpm install --frozen-lockfile
pnpm data:fetch
pnpm data:audit
docker compose up -d db
pnpm db:migrate
pnpm db:seed
pnpm dev
```

`pnpm dev` launches server, Vite and worker. Run `pnpm test`, `pnpm test:mcp`, `python -m unittest discover -s scripts/eval -v`, `pnpm build`, `pnpm test:e2e`, `node scripts/smoke.mjs`, `node scripts/smoke-inspector.mjs` and `pnpm accept:offline`. `pnpm eval:full` intentionally exits 2 for incomplete strict oracle; `pnpm accept:release` exits 1 while external criteria remain unmet. `docker build -t twiggy-genie .` checks the production image; `node scripts/start-production.mjs` requires `DATABASE_URL`. The CI workflow is `.github/workflows/ci.yml`; see `docs/DEPLOYMENT.md` for Render and Railway context.

Environment names: `DATABASE_URL` PostgreSQL URI; `PORT` server TCP port; `MCP_URL` fixed internal MCP URL (defaults to loopback with port); `WEB_ORIGIN` exact site origin for cookie CSRF; `RENDER_EXTERNAL_URL`/`RAILWAY_PUBLIC_DOMAIN` deployment origin fallback; `SIMULATOR_INTERVAL_MS` and `SIMULATOR_DWELL_MS` worker timing; `GROQ_API_KEY` optional private provider secret, `GROQ_MODEL` defaults `openai/gpt-oss-20b`; `GROQ_COMPARE_MODELS` for opt-in model diagnostic; `INJECTION_TEST_DATABASE_URL` isolated disposable DB for paired injection. `.env.example` contains only local demo DB values; never add real credentials to Git, docs, logs or trace output. Rotate any credential exposed through a non-secret channel. Public deployment currently has a configured provider key, but CI runs without it. MCP client connection: URL `https://twiggy-genie-c98s.onrender.com/mcp`, Streamable HTTP, `Authorization: Bearer <token returned by /api/eval/token>`.

## P. Agent orchestration and ownership

The master brief defines lead, data/persistence, policy, commerce, MCP, agent, product, bonus experience, independent evaluation, assurance, browser QA, operations and walkthrough roles, plus an execution supervisor. One writer per file, explicit dependencies and independent review are expected. The source contributors included data/persistence, MCP, frontend, chat, evaluation and reviewers; the lead integrated and verified results. Prior agent status documents are stale. At this checkpoint the lead owns integration and committed explicit cart set/remove handling as `0256552`, then group and voice source as `247bef2`; CI #43 passed the initial group DB test, while voice passed four local Playwright tests and the build. Independent group review found missing participant policy and membership-triggered preview invalidation; corrections are in progress. This handoff writer owns only `docs/HANDOFF.md`. No agent report by itself certifies a test. A successor may recreate specialists but must first inspect actual diffs and assign unique files; do not assume any old worker is still alive. Priority reviewers: security/commerce for group transaction and membership, browser QA for voice, evaluation specialist for oracle. When a task finishes, lead inspects the diff, runs its acceptance command, assigns an independent adversarial check, updates this file and queue, then reallocates capacity. No worker should sit on an artificial timer.

## Q. Dependency-aware remaining queue

| ID / priority | Objective and files | Dependencies; acceptance; owner/blocker |
|---|---|---|
| Q01 P0 critical | Fix group participant policy and preview versioning in `group.mjs`, `commerce.mjs`, SQL 0007 | Union excluded allergens and intersect diets for shared food; revalidate/invalidate host preview when membership changes; CI #43 passed initial migration/DB test but not these cases. Add regression; commerce/security. No local PostgreSQL. |
| Q02 P0 critical | Complete strict independent oracle in `scripts/eval/official_inventory.py`, `run_full.py` | Observe refusal/alternative and paired injection model exposure, transient writes and all expect keys; score only supported evidence; evaluation. |
| Q03 P0 critical | Expand Genie typed planning/contextual swap/constraint preservation in `chat/controller.mjs` and tests | Exact same-price D0601→D0604 swap, allergen change after preview, ambiguous name, budget negotiation; each via real MCP and no unsafe writes; agent + assurance. |
| Q04 P0 | Deterministic transaction interleaving tests in `scripts/smoke.mjs`, simulator tests | Concurrent cancel/advance, duplicate place, profile edit while redeeming, stage-two restart; one order/valid state; commerce + QA, PostgreSQL CI. |
| Q05 P1 | Finish voice draft in `apps/web/src/*`, `tests/e2e/voice.spec.mjs` | Four local voice tests and build passed. Add spoken summary/mute, no autoapproval and real supported-browser check; UI/QA. |
| Q06 P1 | Complete group presentation only after Q01 | One restaurant, attributed subtotals, expiry/revocation, host-only checkout, two browsers; group + security. Current draft is partial. |
| Q07 P1 | Model-side injection, full-task model comparison and measured costs in `scripts/eval/*`, `chat/groq.mjs` | Real provider traces or clearly blocked; 24+ frozen holdout, token usage and cited rate date; evaluation/AI. Provider 429 risk. |
| Q08 P1 | Browser product audit and repairs in `apps/web/src/*`, `tests/e2e/*` | Live tracking progression, no-match, blocked edit, high value, offline/reconnect, 320px/Hindi/long title, axe; UI/browser QA. |
| Q09 P1 | Public reliability and release gate in `scripts/smoke-public.mjs`, docs/DEPLOYMENT, acceptance | Bounded repeat external MCP samples, preserve idempotency, compare Render edge failure rate; operations. Render free-tier 502/DB expiry external. |
| Q10 P2 | Time-aware and preference memory | Actual open snapshot, Asia/Kolkata, owner-scoped persistence, explainable tests; agent/product. |
| Q11 P2 | Reconcile stale README/ARCHITECTURE/BUILD_STATUS/CHECKLIST/ASSIGNMENTS with verified latest evidence | Accurate commands and claims, no private content; docs reviewer. |
| Q12 P2 | Improve strict typing/response schemas and clean-install gates | Per-tool output schemas and stronger JS type checks or intentional TS migration; lead/MCP reviewer. Avoid broad rewrite before core gaps. |

Q01, Q02 and Q05 can proceed concurrently with exclusive file scopes. Q03 is on the critical path after commerce integration. Q06 depends on Q01. Genuine external blockers: local PostgreSQL tooling absent, Render edge instability/free DB expiry, provider rate limits, unknown competition unlock timestamp. The remaining code tasks are ordinary engineering work, not blockers.

Operational detail for every queue item (the table above supplies objective and files):

| ID | State; owner/reviewer | Dependency; acceptance; blocker |
|---|---|---|
| Q01 | IN_PROGRESS; group backend/security reviewer | Existing 0007; use new 0008 for status changes. CI migration, member allergy/diet denial and join-invalidated preview must pass. Local PostgreSQL unavailable. |
| Q02 | IN_PROGRESS; evaluation/independent scorer reviewer | Actual redacted traces; all eight keys independently judged, strict denominator 40 with no unknown-as-pass. No external blocker. |
| Q03 | IN_PROGRESS; lead/assurance | Stable commerce MCP contract; same-price ID swap and active constraint preservation pass real HTTP; no external blocker. |
| Q04 | NOT_STARTED; commerce/QA | Q01 for group races, existing order locks for core races; deterministic collision leaves valid single state. PostgreSQL CI required. |
| Q05 | PARTIALLY_VERIFIED; product/browser QA | Existing voice input; speech/mute/cancellation and real supported-browser mic check, no auto-submit. Device/browser availability may limit native check. |
| Q06 | IN_PROGRESS; group UI/security | Q01 policy contract; real two-browser host/member flow and no guest checkout; stubbed UI tests alone insufficient. PostgreSQL CI required. |
| Q07 | IN_PROGRESS; evaluation/AI reviewer | Q02 trace oracle and provider usage; measured full-task comparison with nullable cost and model injection exposure. Groq 429 can limit runs. |
| Q08 | IN_PROGRESS; product/browser QA | Stable checkout UI; rendered live tracking, offline, long text and axe checks pass; no external blocker. |
| Q09 | IN_PROGRESS; operations/lead | Q01 release plus current public app; bounded repeated smoke with documented edge failures and release gate. Render 502/free DB external risk. |
| Q10 | NOT_STARTED; agent/product QA | Stable conversation state; time/open evidence and owner-scoped memory tests pass. No external blocker. |
| Q11 | IN_PROGRESS; documentation/independent evidence reviewer | Finalized commits and CI evidence; README/architecture/status agree with observed behavior. No external blocker. |
| Q12 | NOT_STARTED; MCP/lead | Stable eight-tool contract; per-tool output validation and clean clone gate pass. No external blocker. |

## R. Exact continuation checkpoint

- Branch: `main`; local HEAD and pushed `origin/main` are `c9192e80695c5a53514ea2e290fef34316ab6b56` (`bind group checkout to member safety and membership`).
- Uncommitted at this checkpoint: `apps/server/src/chat/controller.mjs` (read-only milder-swap proposal via `view_cart` + `get_menu`, invalidating active preview without mutating cart), `apps/server/test/chat.test.mjs`, `apps/web/src/main.jsx` (`GroupPanel` + opt-in `speechSynthesis` controls), `apps/web/src/style.css`, `tests/e2e/voice.spec.mjs`, `docs/{AGENT_ASSIGNMENTS,BUILD_STATUS,IMPLEMENTATION_CHECKLIST,KNOWN_ISSUES,TASK_QUEUE,TEST_RESULTS}.md`; untracked `docs/HANDOFF.md`, `tests/e2e/group.spec.mjs`. Committed `0007` and `0008` remain unchanged.
- Verified locally in this handoff continuation: `node --test apps/server/test/chat.test.mjs` (2/2 pass, including milder-swap D0601 → D0604 proposal); prior full Node suite before milder-swap edit (15 pass, 0 fail, 2 DB skips without `DATABASE_URL`); `python scripts/audit_data.py` (SHA-256 match, 120/3,000/40, CSV parity, spice `[430,535,648,698,502,187]`); `python -m unittest discover -s scripts/eval -v` (21/21 pass); Vite build (`apps/web`, 2.19s); Playwright `group.spec.mjs`, `voice.spec.mjs`, `visual.spec.mjs` (19/19 pass, 21.5s).
- Note on eval traces: the latest local JSONL `scripts/eval/reports/full-20261222T190604Z-e961944f.jsonl` (12/40 provisional passes) was collected at `9c1a50c`, **before** `6fb2f3c` (alternative fallback), `bb5b527` (empty-order allergen proof), `9d0732b` (Hinglish), `0256552` (cart edits), `247bef2`, and `c9192e8`. Re-run `eval:full` after pushing and deploying.
- Exact next verification: commit and push these verified changes (keeping `Twiggy-Genie-Codex-Portfolio.md` and `*.zip` ignored), inspect hosted PostgreSQL CI for migration `0008` and both group integration tests, then re-run `eval:full` and `smoke-public.mjs` against the deployed revision.

### START HERE — NEXT EXECUTABLE ACTION

Commit and push the verified working tree (without private brief or raw archive), confirm hosted PostgreSQL CI passes migration `0008` and both group DB tests, then deploy/verify Render and re-run `eval:full` and `smoke-public.mjs` against the updated revision.

# INSTRUCTIONS FOR THE SUCCEEDING AI ENGINEERING AGENT

You are taking ownership of an existing implementation of Twiggy Genie.

You are the principal AI engineer, technical architect, engineering manager and autonomous execution orchestrator responsible for completing this project.

Read this handoff document completely.

Inspect the repository and verify the recorded checkpoint.

Preserve all existing working implementations.

Understand the original objectives, mandatory evaluation contract, architecture, business invariants, engineering standards and product design requirements.

Use the documented remaining task queue.

Recreate the specialist sub-agent workflow using the capabilities available in your environment.

Assign independent workstreams, independently review implementations, integrate changes and execute verification.

Immediately resume from the documented next executable action.

Do not restart the project.

Do not unnecessarily replace the existing technology stack.

Do not weaken safety checks or acceptance criteria.

Do not treat the previous agent's reported results as verified without supporting evidence.

Continue implementing, integrating, debugging, testing, evaluating and refining the project until the complete objective has been achieved.

Maintain the handoff document and repository checkpoints for subsequent agents.

If your model provider or API endpoint differs from the previous agent's, use the documented provider configuration and adapter interfaces.

The project requirements, safety guarantees and engineering standards remain unchanged.
