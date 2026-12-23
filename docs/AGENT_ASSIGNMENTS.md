# Agent assignments

Current checkpoint: `247bef2` pushed; subsequent work is in the shared working tree. The lead reviews and integrates every contribution. Agent availability does not persist across sessions.

| Role | Exclusive current write scope | State | Evidence / handoff |
|---|---|---|---|
| Lead | Integration, chat controller, release records and Git | Active | `0256552` adds explicit versioned cart edits; local chat test passes. A further `two more` and short tracking edit is uncommitted. |
| Handoff writer | `docs/HANDOFF.md` | Active | Portable A–R handoff and exact checkpoint in progress. |
| Group backend | `apps/server/src/group.mjs`, `commerce.mjs`, migration and group tests | Active correction | `247bef2` introduced host-only proposal acceptance. Independent review found missing participant diet/allergen enforcement and stale preview invalidation on join; fixing with regression tests. |
| Group UI | `apps/web/src/main.jsx`, `style.css`, focused browser tests | Active | Voice interface passed four stubbed browser tests and build; group interface in progress. |
| Independent security reviewer | Read-only group audit | Completed | Found participant safety and membership-version gaps; host-only atomic acceptance path reviewed as sound. |
| Database and MCP specialists | No active writer | Completed prior waves | Hosted CI and public Inspector verified the core database and all eight remote tools. |
| Evaluation and QA specialists | No active writer | Pending reassignment | Strict 40-case oracle, model-side injection, native voice, group browser and concurrency checks remain open. |

Dependency order: group backend correction → PostgreSQL CI regression → group browser flow and external review. Handoff can proceed independently. The lead should assign idle capacity to the next unverified acceptance criterion after each completion.
