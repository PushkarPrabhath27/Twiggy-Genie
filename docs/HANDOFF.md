# Twiggy Genie — Engineering Handoff (Codex-Ready)

> **Checkpoint Date:** 2026-12-26 (India AI Open Round 2 deadline: **Sun 27 Dec, 11:59 PM IST**)
> **Repository:** `https://github.com/PushkarPrabhath27/Twiggy-Genie` (`main`, synced with `origin/main`)
> **Production Web URL:** `https://twiggy-genie-c98s.onrender.com`
> **Remote MCP URL:** `https://twiggy-genie-c98s.onrender.com/mcp`
> **Latest Verified App Commit:** `095f12d` (`095f12dad020339602cf9444a42115f2c53d5527`)
> **GitHub Actions CI:** [CI #66 (`51933755423`) — **SUCCESS**](https://github.com/PushkarPrabhath27/Twiggy-Genie/actions/runs/51933755423)
> **Live Render Deploy:** `dep-dcnpfj2vcj2c73eeah9g` — **Live** (`50.4s`, Ohio / `us-east-2`)
> **Live Database:** Supabase PostgreSQL 17 (`twiggy-genie`, ref `hodtlyazwcthzvuwiink`, region `us-east-2`) — **8 migrations applied, 24 tables, 120 restaurants, 3,000 dishes**

---

## 1. Strict Security & Exclusion Rules (Never Commit)

- **Excluded from Git (confirmed ignored by `.gitignore`):**
  - `Twiggy-Genie-Codex-Portfolio.md` (private brief)
  - `1797832421911-twiggy_genie_v1.zip` (raw dataset archive)
  - `.env`, `.env.*` (keep only `.env.example` with placeholders)
  - `scripts/eval/reports/`, `node_modules/`, `apps/web/dist/`, `test-results/`
- **Never commit or print:** Supabase DB password, `DATABASE_URL` with credentials, `GROQ_API_KEY`, bearer tokens, or session cookies.
- **Note for user / next agent:** The Supabase DB password was shared in chat during setup — recommend rotating it in Supabase **Database Settings → Reset database password** and updating Render's `DATABASE_URL` after submission.

---

## 2. Live Infrastructure & Environment

- **Render Web Service:** `Twiggy-Genie` (`srv-dcl4dn7lot8c73db7ai0`), Free tier, region `Ohio (US East)` (`us-east-2`).
  - Uses `DATABASE_URL` pointing to Supabase's **IPv4 Session Pooler** (`aws-1-us-east-2.pooler.supabase.com:5432/postgres?uselibpqcompat=true&sslmode=require`).
  - `?uselibpqcompat=true&sslmode=require` is required because Node `pg` v8 treats bare `?sslmode=require` as `verify-full`, which throws `SELF_SIGNED_CERT_IN_CHAIN` against Supabase's shared pooler CA chain.
  - On startup, `scripts/start-production.mjs` runs `scripts/db-migrate.mjs` and `scripts/db-seed.mjs` (both idempotent) before starting `apps/server/src/main.mjs` and `scripts/simulate-orders.mjs`.
  - Free-tier Render web services spin down after inactivity; cold start takes ~35–50s.
- **Supabase PostgreSQL:** `hodtlyazwcthzvuwiink` (`us-east-2`, co-located with Render Ohio).
  - Verified live via MCP SQL: `restaurants = 120`, `dishes = 3000`, `schema_migrations = 8` (`0001_core.sql` through `0008_group_status.sql`).
  - **Auto-pause caveat:** Supabase free projects pause after **7 days of zero traffic**. Ping `/health/ready` or visit the app at least once a week through **January 31, 2027**.
  - **Existing paused project untouched:** `oumxazyjctxorysmxmxo` (`ap-northeast-1`, `INACTIVE`).
- **Required Env Vars (names only — see `.env.example`):**
  - Required in prod: `DATABASE_URL`
  - Optional: `PORT`, `MCP_URL`, `WEB_ORIGIN`, `RENDER_EXTERNAL_URL`, `SIMULATOR_INTERVAL_MS`, `SIMULATOR_DWELL_MS`, `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_COMPARE_MODELS`, `INJECTION_TEST_DATABASE_URL`

---

## 3. Complete India AI Open Round 2 Requirement Matrix

| Area | Status | Key Files | Verified Evidence |
|---|---|---|---|
| **Required Contract** (`POST /api/eval/token` + 8 MCP tools at `/mcp`) | **VERIFIED** | `apps/server/src/main.mjs`, `apps/server/src/eval-auth.mjs`, `apps/server/src/mcp/mount.mjs`, `apps/server/src/mcp/tools.mjs` | Bearer auth (`401` when missing/invalid); `normalizeAllergens` applied on token creation; exact 8 tool names with typed per-tool Zod `outputSchema`; `cancel_order` requires `.uuid()`. |
| **M1 — Auth & Profile** | **VERIFIED** | `apps/server/src/auth.mjs`, `apps/server/src/profile.mjs`, `apps/web/src/components/AuthProfileModal.jsx` | Argon2id signup/login/logout, HttpOnly cookie + CSRF, per-user isolation, same-origin localhost auth allowed. Tabbed UI modal (**Log in / Sign up / Quick Demo / Profile**) with `address_label`, city, diet, allergens, default budget, logout. |
| **M2 — Commerce API** | **VERIFIED** | `apps/server/src/commerce.mjs`, `packages/policy/src/policy.mjs`, `scripts/simulate-orders.mjs`, `apps/web/src/components/ApiMcpDocs.jsx` | Filters (`query`, `cuisine`, `veg`, `min_spice_level`, `min_rating`, `max_price`, `max_eta_minutes`), prep + Haversine ETA, explicit `CITY_MISMATCH`, closed-kitchen block, `INVALID_ORDER_ID` → HTTP `400`, simulator lifecycle `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, row-locked cancel race tests. |
| **M3 — Remote MCP Server** | **VERIFIED** | `apps/server/src/mcp/{mount,tools}.mjs`, `scripts/smoke-inspector.mjs`, `apps/server/test/mcp.test.mjs` | Streamable HTTP `/mcp`, exact 8 tools (`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`), server-side `confirmation_id` enforcement, MCP Inspector smoke green in CI. |
| **M4 — Genie Agent** | **VERIFIED** | `apps/server/src/chat/{controller,store,groq}.mjs` | Multi-turn (`make it two/three`, `do/teen kar do`, multi-item named dish swap), clarifying questions, cart preview + wait for explicit `"yes"` (never auto-orders), punctuation-tolerant confirmations. |
| **M5 — Guardrails in Code** | **VERIFIED** | `packages/policy/src/policy.mjs`, `apps/server/src/commerce.mjs`, `apps/server/src/chat/groq.mjs`, `scripts/smoke-injection.mjs`, `apps/server/test/injection-model.test.mjs` | Allergen/diet blocks, `>₹2,000` two-stage confirmation, prompt injection isolation across all 8 injected restaurant descriptions (`R007..R118`), `CONSTRAINT_ONLY_WORDS` guard. |
| **M6 — Evals & Metrics** | **VERIFIED** | `scripts/eval/run_full.py`, `scripts/eval/official_inventory.py`, `README.md` | 40-case runner emitting `strict_passes`, `constraint_violations` (total + per-check), `token_usage`, `estimated_cost_usd`, latency (`mean`/`p50`/`p95`), avg MCP calls. Live `b60e5f1` report: **36/40 strict diagnostic passes**, `40/40` observed, `0` HTTP errors, `0` violations, mean `2,018.23 ms`, `2.8` MCP calls/case (4 remaining are proven archive traps `#05`, `#06`, `#20`, `#34`). |
| **G1 — Streaming + Readable Tool Trace** | **VERIFIED** | `apps/server/src/chat/controller.mjs`, `apps/web/src/main.jsx` | SSE chat stream + live status notes + sanitized per-tool `tool_trace` (`{ tool, input, summary }`, secret/`confirmation_id` redacted) rendered as expandable step cards. |
| **G2 — Preference Memory** | **VERIFIED** | `apps/server/src/commerce.mjs`, `apps/server/src/chat/controller.mjs`, `apps/web/src/main.jsx` | Enriched `listOrders` + `getOrderPreferences` SQL join; `"my usual"` / `"order my usual"` / `"last order"` / `"reorder"` / `"usual from <name>"` in Genie (re-verifies menu safety before previewing). **Order again · Your usual** UI shelf rendered above the restaurant grid when past orders exist. |
| **G3 — Live Order Tracking in Chat (SSE)** | **VERIFIED** | `apps/server/src/order-events.mjs`, `apps/web/src/components/OrderTrackerCard.jsx`, `apps/web/src/main.jsx` | Frontend subscribes directly to `GET /api/orders/:id/events` (`Authorization: Bearer` + `Last-Event-ID` reconnect). Custom animated SVG stage tracker (`PLACED`/`ACCEPTED` pulse ring, `PREPARING` simmering pot & steam, `OUT_FOR_DELIVERY` gliding scooter, `DELIVERED` checkmark) shown **inline in Genie chat**, in the **tracking overlay** (with `Status: PLACED · Reference <id>`), and in a **floating bottom-left active order pill**. |
| **Bonus 1 — Voice Ordering (in & out)** | **VERIFIED** | `apps/web/src/main.jsx`, `tests/e2e/voice.spec.mjs` | Continuous `SpeechRecognition` (`interimResults = true`, `no-speech` ignore, auto-restart on early `onend`, editable transcript before send) + opt-in `speechSynthesis` (`en-IN`, mute/stop). |
| **Bonus 2 — Hinglish** | **VERIFIED** | `apps/server/src/chat/controller.mjs`, `apps/server/test/chat-enhancements.test.mjs` | Expanded confirmations (`haan`, `ha`, `theek hai`, `order karo`, `kar do`), quantities (`do`/`teen kar do`), allergen/budget/spice patterns. |
| **Bonus 3 — Group Orders (Shared Link)** | **VERIFIED** | `apps/server/src/group.mjs`, `apps/web/src/main.jsx`, `tests/e2e/group.spec.mjs` | High-entropy invite, member safety policy, host-only approval, **Share group link** modal (`${origin}/?group=${invite}`, Copy Link, native Web Share API), URL auto-detection & auto-join after onboarding. |
| **Bonus 4 — Time-of-Day (IST) Suggestions** | **VERIFIED** | `apps/server/src/chat/time-context.mjs`, `apps/web/src/components/TimeSuggestions.jsx`, `apps/web/src/main.jsx` | Live `Asia/Kolkata` clock updating every 60s across 6 daily windows with next-slot countdown + clickable cuisine/filter chips; widened Genie trigger (`"something nice"`, `"what should I eat"`, `"kya khau"`, `"kuch accha"`) returning clickable `suggestions` chips. |
| **UI/UX & Assets** | **VERIFIED** | `apps/web/src/{tokens.css,style.css,main.jsx}`, `apps/web/public/images/*.jpg` | Editorial dark charcoal theme (`#0D0C0B` / `#151412` / `#1C1A17`, bone-white `#FAF7F2`, single `#F2541B` accent — zero neon/AI-slop tropes). **18 unique locally optimized Indian food photos** (39–144 KB each, zero external URLs) with non-repeating per-grid assignment. Custom accessible `Sort` dropdown (no native double-arrow glitch). Mobile `375px` & desktop `1440px` verified with 0 overflow. |
| **Docs & Submission Hygiene** | **VERIFIED** | `README.md`, `docs/ARCHITECTURE.md`, `docs/BUILD_STATUS.md`, `.env.example`, `docs/HANDOFF.md` | `README.md` has setup, live URLs, `POST /api/eval/token` + MCP steps, **Feature Status**, **Test Logins**, **AI Usage Log**, and honest eval results. `docs/ARCHITECTURE.md` has updated ER diagram, Trade-offs table, and the 3 judging walkthrough answers. |

---

## 4. Modular Frontend Map (`apps/web/src/`)

- `index.html` — fonts (`Plus Jakarta Sans` + `DM Sans`), theme color `#0d0c0b`.
- `tokens.css` — palette, spacing, radii, elevation, reduced-motion guard.
- `style.css` — editorial dark layout, custom sort dropdown, modal, animated tracker keyframes, IST section, G2 shelf, `#docs` reference styles, `375px` responsive rules.
- `main.jsx` — app shell, hero, 3-step onboarding wizard, restaurant grid with 18 unique local photos, `GroupPanel` + share modal, Genie chat sheet (streaming + `tool_trace` + voice + Hinglish + inline `OrderTrackerCard`), Cart drawer, SSE order listener, active order pill.
- `components/AuthProfileModal.jsx` — M1 tabbed **Log in / Sign up / Quick Demo / Profile** modal.
- `components/OrderTrackerCard.jsx` — G3 Swiggy-style animated 5-stage SVG order tracker.
- `components/TimeSuggestions.jsx` — Bonus 4 live IST time-window suggestion banner.
- `components/ApiMcpDocs.jsx` — M2 & M3 interactive `#docs` reference (tabs, copyable `curl`s, no README/eval clutter).
- `public/images/` — 18 unique optimized `.jpg` files (`biryani`, `butter_chicken`, `chinese`, `chole_bhature`, `chowmein`, `dal_makhani`, `dessert`, `dosa`, `idli`, `medu_vada`, `north`, `paneer`, `paratha`, `pav_bhaji`, `rasmalai`, `samosa`, `thali`, `tikka_masala`).

---

## 5. Recent Commit History (`main`)

```text
095f12d fix(web): show explicit Status text in live order tracking overlay
146b90b feat(web): add auth/profile UI, animated order tracker, IST suggestions, group share modal, and API/MCP docs
a733080 feat: complete G1-G3, Bonus 3-4, MCP typed schemas, and submission docs
15060b0 fix(web): replace native sort select with custom dropdown menu
9d2b6c7 feat(web): editorial dark redesign with 18 unique local food photos
204e393 suppress native select arrow, hide crowded mobile slider tick, lock html scroll
da3785a round 2 polish: fix all 10 Phase 0 audit defects across 375/768/1024/1440px
418438d replace emojis with real local Indian food photos and fix blank cards, city dropdown, scrollbars
```

---

## 6. Open / Optional External Items for Codex or User

1. **Supabase RLS Security Advisory (`rls_disabled`, priority 1):** All 24 tables in `public` currently have RLS disabled. Because Twiggy Genie connects *only* from the Render backend as the `postgres` role (and exposes no Supabase client/anon keys to the browser), enabling RLS with no permissive policies blocks public PostgREST access while keeping the backend working normally. **Awaiting explicit user approval before applying.**
2. **DB Password Rotation:** Rotate the `hodtlyazwcthzvuwiink` DB password after competition submission and update Render's `DATABASE_URL` (the initial password was shared in chat).
3. **Supabase 7-Day Auto-Pause:** Free projects pause after 7 days of zero traffic; ping `/health/ready` or visit the app periodically through **January 31, 2027**.
4. **Pre-Submission Manual Checks (Sun 27 Dec, 11:59 PM IST):**
   - Confirm `https://github.com/PushkarPrabhath27/Twiggy-Genie` is **Public**.
   - Open `https://twiggy-genie-c98s.onrender.com` in an **incognito window** and run a quick browse + chat + checkout flow.
5. **Minor Optional Polish (not blocking):**
   - Live browser QA noticed a brief visual frame lag on the `Commerce API (M2)` active tab highlight in `ApiMcpDocs.jsx` immediately after clicking (DOM state & content updated immediately).
   - `scripts/eval/run_full.py` keeps `strict_status = "BLOCKED_INCOMPLETE_ORACLE"` (exit `2`) by design until model-side paired injection counterfactuals are wired directly into the runner.

---

## 7. Quick Verification Commands for Codex

```bash
# Unit & Python eval tests (no local Postgres required)
node --test apps/server/test/*.test.mjs
python -m unittest discover -s scripts/eval -v

# Live production health check
curl -sS https://twiggy-genie-c98s.onrender.com/health/ready

# Live MCP token mint + public smoke
curl -sS -X POST https://twiggy-genie-c98s.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}'
node scripts/smoke-public.mjs

# Full CI-equivalent checks (requires PostgreSQL 18 / Docker)
pnpm install --frozen-lockfile && pnpm data:fetch && pnpm data:audit
pnpm db:migrate && pnpm db:seed && pnpm db:seed
pnpm test && pnpm build && pnpm test:e2e
```
