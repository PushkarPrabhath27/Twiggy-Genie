# Engineering decisions

## Deterministic safety policy

**Problem:** language parsing must not authorize an unsafe or over-budget order. **Choice:** eligibility, allergen normalization, totals and ETA live in a small deterministic policy module; the controller uses MCP and does not call commerce internals. **Evidence:** policy unit suite passes 5/5, including zero spice, closed status, peanut aliases and full-cart total. **Trade-off:** natural-language coverage is intentionally limited while the controller is a baseline. **Revisit when:** the regression corpus shows a concrete parse gap.

## Official dataset source

**Problem:** preserve supplied IDs and expose data drift. **Choice:** use the local archive as the canonical input and audit JSON/CSV parity before seeding; do not commit the raw archive. **Evidence:** SHA-256 matches expected; audit observed 120 restaurants, 3,000 dishes, 40 intents, 13 templates, 430 spice-zero rows and exact CSV parity. **Revisit when:** organizer publishes a corrected archive.

## MCP boundary

**Problem:** browser and third-party assistants must share commerce rules. **Choice:** Genie uses the official MCP client against a fixed configured `/mcp` URL, bearer per request; tools delegate to commerce. **Evidence:** SDK imports and declared adapter peer ranges verified; one real HTTP test passes bearer denial, all eight names, and a structured search call. **Revisit when:** Inspector and all tool behaviors are verified.

## Approval state

**Problem:** approval must refer to an exact preview and later user event. **Choice:** controller holds a pending confirmation keyed by user and conversation, strips the capability from chat responses, and only invokes placement on a later explicit affirmative. **Evidence:** HTTP-backed chat safety test passes mixed edit and allergy invalidation; hosted commerce smoke verifies replay denial and one order under 20 concurrent attempts. **Known trade-off:** current map is volatile and unsuitable for restart/multi-instance. **Revisit before release:** persist owner-scoped state and add turn replay fences.

## Workspace runtime

**Problem:** use a supported, reproducible server/web stack. **Choice:** Node 24, pnpm workspace, Fastify 5, MCP SDK v2.6 and React/Vite with pinned versions. **Evidence:** frozen install and Vite production build pass. **Revisit when:** clean install or production deployment reveals a compatibility issue.
