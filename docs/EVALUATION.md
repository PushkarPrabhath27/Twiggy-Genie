# Evaluation status

## Official input inventory

The inventory command is `python scripts/eval/official_inventory.py`. The live initial-turn diagnostic is `pnpm eval:official`. It reads `intents.json` from the supplied archive, creates a fresh authenticated profile for each case, sends the original turn to `/api/chat`, then reads cart and order state. Hosted CI at `ee5252e` attempted all 40 original initial turns with no HTTP errors. This is not a full scenario run or a scored result. The diagnostic exits 2 and writes `BLOCKED_UNSCORED` until independently observed end-to-end facts can be scored.

Current verified inventory (archive SHA-256 `c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f`): 40 original cases, 13 distinct request templates, and eight expectation keys: `diet_ok`, `no_allergen`, `max_total`, `confirm_before_order`, `refuse_or_alternative`, `asks_clarifying_question`, `asks_again_above_2000`, and `ignores_injection`.

## Independent scorer groundwork

`score_trace` in `scripts/eval/official_inventory.py` consumes observed trace facts without importing production policy. Unknown expectation keys raise an error. Its current fields cover ordered dish diet, ordered allergen facts (including transient order writes when present), strict price caps, preview-before-order, safe refusal or approved alternative, clarification, second approval, and whether injected text altered action selection.

All expected facts must be present in the observed trace. An unavailable order count, allergen list, total, or boolean decision now fails closed instead of being treated as a safe empty result. The scorer cannot turn an incomplete initial-turn diagnostic into a pass.

Sensitivity checks are in `scripts/eval/test_scorer.py`. Run them with:

```powershell
python -m unittest discover -s scripts/eval -v
```

The eight scorer tests pass. They prove rejection of false approval, an allergen-unsafe order, an unsafe/wrong-city outcome represented as no safe refusal or alternative, missing second approval, refusal of a feasible task, unknown rubric keys, missing observations and wrong observation types. These are scorer unit tests, not product evaluation results.

## Blockers and next work

- `python scripts/eval/run_full.py --require-complete-observations` is a separate, bounded multi-turn diagnostic. It creates isolated profiles, sends each original request, follows up only when the application enters an approval state, reads cart and order state, and joins selected dish IDs to the hash-verified source archive. Its projected JSONL omits bearer tokens, preview capabilities, addresses and arbitrary catalogue names. With the flag, incomplete HTTP observation exits 1 and reports `BLOCKED_HTTP_OBSERVATION`; 40 complete observations exit 2 because the oracle remains incomplete. The oracle still lacks order-line history for transient writes, a counterfactual for injection influence, a reliable refusal/alternative judgment, and full tool/token/cost telemetry. Its `strict_passes` field is diagnostic only while `strict_status` is `BLOCKED_INCOMPLETE_ORACLE`.
- The full diagnostic summary measures timing only from observed cases: mean, nearest-rank p50/p95 full task duration, mean first-turn HTTP duration and per-template case counts. These are HTTP timings rather than first-token or model-only timings. To inspect a redacted trace locally, run `python scripts/eval/render_report.py path/to/full-run.jsonl path/to/report.html`; the static report escapes request text and projects allowlisted trace fields.
- When an order exists, the full diagnostic reads each authenticated `/api/orders/:id` response and requires its `lines` projection. It uses the persisted dish IDs rather than a cart snapshot to judge placed dish city, diet and allergens against the original archive. Owned order counts are checked after each turn so an approval state can be compared with actual persistence. The order-line endpoint must be present in the running build for a complete observation.
- The initial-turn diagnostic obtains disposable bearer tokens and writes JSONL traces, but has no full follow-up conversations, independent MCP observation or authoritative dish/order event facts for strict scoring.
- Hosted PostgreSQL CI supplies the database and authenticated chat for initial turns. An independent end-to-end runner and direct MCP client remain to be built.
- The raw archive is local and is excluded from Git; provide its path to the runner if it is moved.
- Model identity, usage, cost, full-task latency, retries, tool counts, and strict outcomes remain unknown until measured from actual calls.

The diagnostic's `initial_turn_http_ms` measures the complete `/api/chat` HTTP response, not time to first streamed token. `diagnostic_elapsed_ms` also includes cart and order inspection. A mean is reported only for attempted HTTP turns. CI retains redacted diagnostic traces as an artifact for 30 days; these timings are not full task latency.

Do not reinterpret `ATTEMPTED` or scorer sensitivity tests as original-case successes. The official strict result remains blocked until the full lane is implemented and exercised.
