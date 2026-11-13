# Terreni · Projekte në tokë — Phase 0 discovery

12 Nov 2026 · for Eriola's approval (checkpoint 1)

## 1. What the repository is today

| Area | What exists |
|---|---|
| Front end | React 18 + Vite SPA (`apps/web`), React Router (lazy routes), TanStack Query, Mantine + Tailwind, Albanian UI, hosted on Vercel |
| Back end | NestJS API (`apps/api`), Prisma 6 (relationJoins), hosted on Render (Frankfurt, free plan) |
| Database | **Neon Postgres** (us-east-1), Prisma migrations in `apps/api/prisma/migrations`, applied by the Render build |
| Auth | Own JWT auth: staff log in with email + password; field workers ("Raportuesi i terrenit") with **phone + PIN** (`POST /auth/pin-login`), limited to `/field/my/*` routes |
| Roles | One field `User.stockRole` (VIEWER/REQUESTER/MANAGER/ADMIN) + `User.kind` (STAFF/FIELD_WORKER); owner = job title "Pronar" |
| Files | `ProjectFilesStorage`: local disk or Cloudflare R2; signed links (12 h); type checked by content |
| Undo / audit | Trigger-based change history (`ChangeSet`/`ChangeRow`, 31 days), "Zhbëj", Koshi (30 days) |
| Live updates | SSE stream `/field/events` (report submitted / reviewed / phase updated) |
| Tests | Jest unit (46) + integration against a throwaway Postgres (20); Playwright scripts used ad hoc |
| Offline | Field report drafts in localStorage + IndexedDB; no service worker, no send queue |

## 2. Today's Terreni (what the new one replaces)

- 9 fixed field phases (`FieldPhaseKey`: SURVEY, SITE, PILES, STRUCTURE, TRENCHES, PANELS, INVERTERS, TESTING, HANDOVER) with sub-phases and checks (`FieldPlan`, `FieldPhase`, `FieldSubphase`, `FieldCheck`).
- Field reports (`FieldReport`, `FieldReportFile`) with `SUBMITTED → APPROVED/RETURNED`, photos, voice, material needs, problems → project issues.
- Field workers (`FieldAssignment`), PIN login, daily 17:00 missing-report reminder, weather, site map, schedule, calculator, "Raport i shpejtë", "Punëtorët".
- Linked to the 5 project stages: field phases tick checklist steps and move the stage (stage 4 "Instalimi", 5.3 "Dorëzimi" wins the deal).
- Projects have `siteType` (HOME, BUSINESS, INDUSTRY, …) but **no ground vs roof field**.

## 3. The gap to the pack

| Pack expects | Today |
|---|---|
| 19 phases / 51 sub-steps / 51 checks from `blueprint-toke.json`, only for ground projects | 9 own phases for every project |
| Project `type`: toke / kulm / fabrike / shtepi | `siteType` (use), no mounting type |
| Quantities per project (panele, tabela, pila…), options (kontejneri, rrethoja, trafostacioni) | not stored |
| Tables (A1…C12) and trench segments for the Harta | not stored |
| Server progress engine: caps, sequential order, rate, forecast, gate | phase progress from sub-phases, no caps/forecast |
| Idempotent reports with client UUID, offline send queue, PWA | drafts only |
| Supabase auth + RLS + SMS code | own JWT auth + API guards + PIN |

## 4. Recommended integration plan (instead of SPEC D-9)

**Keep the current stack** (NestJS + Prisma + Neon + own auth + R2) and build the module on it. Every rule in the spec still holds, implemented the same way the rest of the app works:

- RLS matrix → enforced in the API (guards + per-query project scoping), tested in integration tests (§9.2 becomes API tests).
- SQL RPC functions → NestJS endpoints, each in one DB transaction; progress engine as one pure TypeScript module used by both the API and the web (one source of truth, unit-tested with the §5.8 fixtures).
- Supabase storage → existing R2 storage with signed links.
- SMS code → existing phone + PIN login (no SMS provider, no cost).
- Audit log → the existing change history plus an explicit `TerreniAudit` row for review decisions, option toggles, quantity edits, proposal decisions and overrides (kept, not deleted after 31 days).

Why: moving to Supabase means moving every login, every table and every module, or running two sources of truth. It is weeks of risk for no visible gain to the team.

## 5. Files that will change

- New: `apps/api/prisma/schema/terreni.prisma` + migrations; `apps/api/src/modules/terreni/*`; `apps/web/src/features/terreni/*` (screens, sketches, api); `docs/terreni-toke/*` (pack files, rls-matrix.md, api.md, build report); seed from `blueprint-toke.json`.
- Changed: `projects.prisma` (mounting type), the Terreni routes and sidebar entry, the field worker home (`/terren`), login only if needed.
- Untouched: Stoku, Pasqyra, Sot, Raporti javor, Takimet, Shënime, Kalkulo, Koshi.

## 6. Decisions (Eriola, 12 Nov 2026) — these override the SPEC where they differ

1. **Stack: only Terreni changes.** No Supabase. Build on NestJS + Prisma + Neon + the current JWT login + the current file storage. SPEC rules are implemented in this stack (see §4).
2. **Old Terreni is removed completely**, code and data: the 9-phase system (`FieldPlan`, `FieldPhase`, `FieldSubphase`, `FieldCheck`, `FieldReport*`, drafts, reminders, weather, site map, schedule, calculator, "Raport i shpejtë", old field pages). A Neon backup is taken before the drop migration runs in production. Field-worker logins (`User.kind = FIELD_WORKER`, phone + PIN) stay: they are how the `raportues` logs in.
3. **Every project uses the new Terreni.** Projects get a mounting type (`toke`, `kulm`, `fabrike`, `shtepi`). Only `toke` instantiates the blueprint; the others show "Fazat për kulme: në përgatitje" exactly like the prototype.
4. **Phases drive the project stage** for ground projects (replacing the old field → stage link): phase completion moves the 5-stage project forward and ticks the matching checklist steps; 8.12 Komisionimi done → handover.
5. **Build exactly the prototype**, ignore old features the prototype does not show.
6. **Reviewers**: Rroni (inxhinier), Agoni (inxhinier_asistent) and the owners/admins.
7. **Workdays** for the forecast: Monday–Saturday (per project, default `{1,2,3,4,5,6}`).
8. **Offline sending is in scope**: PWA + IndexedDB queue + idempotent submit.
9. Table counts as finished only after the bolt test (8.3.6) — stated by the blueprint itself.
10. Photos: minimum 1 per report, 3 for 8.7 (SPEC default; confirm with the engineer later).
11. Reporter login: phone + PIN (existing), no SMS provider.

### Role mapping (SPEC roles → this app)
| SPEC role | Here |
|---|---|
| admin | `stockRole = ADMIN` or owner (job title "Pronar") |
| inxhinier | Rroni — engineer; decided via a new explicit Terreni role on the user (see contract) |
| inxhinier_asistent | Agoni |
| logjistike | `stockRole = MANAGER` (read-only in Terreni) |
| finance | no Terreni access |
| raportues | `User.kind = FIELD_WORKER`, member of exactly one live project |
