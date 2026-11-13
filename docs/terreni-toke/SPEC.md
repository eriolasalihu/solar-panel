# ACE Solar · Terreni — Ground projects ("Projekte në tokë")
## Build specification for Claude Code — v1 (10 Nov 2026)

You are a senior full-stack engineer joining an existing codebase. You will build the **Terreni module for ground-mounted solar parks** (phases, sub-steps, quantities, field reports with photos, review flow, Harta, Plani, Fazat e punës) plus the **platform base it needs** (Supabase auth, roles, projects, row-level security, PWA offline queue) into the existing ACE Solar admin app, with the **back end and the front end built in parallel** against a contract that is agreed first.

Read this whole document before writing any code. Where this document and the existing code disagree, stop and ask. Where this document and the engineer's blueprint (`docs/terreni-toke/blueprint-toke.json`) disagree, the blueprint wins.

---

## 0. Inputs you are given

| File | What it is | How to use it |
|---|---|---|
| `docs/terreni-toke/blueprint-toke.json` | The 19 phases, 51 sub-steps, 51 engineer-check proposals, options, units, dependencies — transcribed from the ACE engineer's document | The **only** source of phase content. Seed the database from it. Never edit phase titles in code. |
| `docs/terreni-toke/prototype.html` | Clickable HTML prototype of the finished UI (desktop, light and dark) with demo data | The UI reference: layout, hierarchy, copy, states, interactions. Open it in a browser before building any screen. |
| `docs/terreni-toke/sketches.js` | The SVG sketch library (one flat illustration per phase and sub-step, brand palette, `sketch(id)` returns an SVG string) | Port it as-is into the front end (see §7.6). Do not redraw. |
| The existing repository | The ACE admin app (Albanian UI, navy sidebar, light page, white cards) | Discover it first (§2). Keep every existing page working. |

Terminology (Albanian, used in UI and code comments): *faza* = phase, *nënfaza* = sub-step, *tabela* = PV table (a mounting structure row segment), *pila* = pile, *kanali* = cable trench, *raport nga terreni* = field report, *raportuesi i terrenit* = field reporter (subcontractor worker), *Para terrenit* = office phases 1–7, *Në terren* = field phases 8.1–8.12, *porta e terrenit* = the gate between them.

---

## 1. Mission and scope

### In scope (this build)
1. **Auth and roles** on Supabase for the 6 team accounts (email + password) and the field reporter (phone + SMS code), with a `profiles` table and role-based access enforced by RLS.
2. **Projects**: list and record with `type` (`toke`, `kulm`, `fabrike`, `shtepi`). The blueprint instantiates **only for `toke`**. Other types show "Fazat për kulme: në përgatitje" and no phases.
3. **Terreni module** exactly as the prototype: list (Projektet në terren / Për shqyrtim), project blueprint view (two-section phase rail with gate, tabs Faza / Harta / Plani / Raportet / Fazat e punës), sub-step detail, report form, review and approval, options toggles, quantities, problems.
4. **Field reporter experience**: phone layout, installable PWA, own project only, big "Raporto" button, offline queue for reports and photos, sync when online.
5. **Progress engine** on the server (§5): quantities, sequential rules, status, rate and forecast, project totals, gate.
6. **Photos**: private storage bucket, client-side compression, signed URLs.
7. **Tests**: unit (progress engine), database (RLS), end-to-end (two critical flows).
8. **Docs**: README for running locally, env vars, migration order, how to add a blueprint for roofs later.

### Out of scope (do not build, do not stub beyond a placeholder page)
Stoku, Financat, Pasqyra redesign, Sot, Raporti javor, Takimet, Shënime, Kalkulo, weather, "Punëtorët", AI chat, native (Capacitor) builds, the roof/factory/house phase blueprints, Pro-Data integration, n8n agents. If existing pages for these exist, leave them untouched.

---

## 2. Phase 0 — Discovery (mandatory, before any change)

1. Inspect the repository: framework (Next.js App Router? Pages Router? React + Vite SPA?), router, state/data library, styling system and tokens, component library, i18n, auth, database client, ORM, migrations, hosting config (Vercel/Cloudflare), CI, tests, lint, TypeScript strictness, package manager, Node version.
2. Inspect the data layer: which database is live (Neon? Supabase? other), which tables exist, how users log in today, where secrets are read from.
3. Write `docs/terreni-toke/00-discovery.md` with: a one-page summary of the above, the integration plan (where the new routes, components and data layer go), the **migration plan if the live database is not Supabase** (see rule D-9), the list of existing pages you will touch (should be only: sidebar/nav, the current Terreni pages, login), and open questions.
4. **Stop and wait for approval** of `00-discovery.md` before Phase 1. Do not create the Supabase project, do not add dependencies, do not change files yet.

---

## 3. Rules — the system must follow these (Does and Don'ts)

### A. Fidelity to the engineer's blueprint
- A-1 Phase and sub-step **titles, numbering, order and references** come from `blueprint-toke.json`. Never invent a phase, sub-step or unit. Never rename one.
- A-2 Everything marked `isProposal: true` (engineer checks, responsible defaults, results, descriptions) is shown with the orange **Propozim** tag until an engineer or admin approves it (§4 `template_checks.status`). Approving or deleting a proposal is a logged action.
- A-3 The three options (`kontejneri`, `rrethoja`, `trafostacioni`) are per project. A phase or sub-step whose `optionKey` is off shows **Nuk aplikohet**, is excluded from counts and cannot receive reports. Turning an option off never deletes data; turning it back on restores it.
- A-4 "Etj." sub-steps (`isEditableSlot`) are free slots: the engineer can rename them per project; the template keeps "Etj.".
- A-5 Roof / factory / house projects **never** get the ground blueprint. The API refuses to instantiate it for `type != 'toke'` with a clear error; the UI shows the "në përgatitje" notice (see prototype).
- A-6 Keep the engineer's distinction: sub-steps marked `isEngineerCheck` (8.3.6, 8.4.1) are sub-steps *and* quality gates; they appear in the Nënfazat list with the **Kontroll** tag, not in the Propozim list.

### B. Data integrity
- B-1 **Progress is computed on the server** (§5) from approved reports. The client never writes `done_qty`, `pct`, status or forecast directly. The client sends deltas; the server applies them.
- B-2 A report moves `derguar → miratuar | refuzuar`. Approved reports are **immutable**. Rejected reports are kept; a corrected report is a new report with `supersedes_report_id`.
- B-3 `done_qty` can never exceed the target quantity, and sequential steps can never run ahead of the previous step (§5.3). Violations are rejected with a human-readable Albanian message; an engineer may override with a reason, which is audited.
- B-4 Every report has a **client-generated UUID** (`id`) and `client_id` (device + local sequence). Submitting the same report twice is a no-op (idempotent) — this is what makes the offline queue safe.
- B-5 Times are stored in UTC (`timestamptz`); dates of work (`report_date`) are `date` in the project's timezone (`Europe/Belgrade`). Display in Albanian: `9 nën 2026`, `16:40`, numbers `2.080` / `1,2`.
- B-6 Soft delete (`deleted_at`) for projects, reports, problems. Hard delete only via admin tooling, never from the app.
- B-7 Audit log for: report review decisions, option toggles, quantity edits, proposal approve/delete, phase status changes, overrides. Store actor, before, after, timestamp.
- B-8 Migrations are files in `supabase/migrations`, applied in order, never edited after they are applied to a shared environment. Seeds are idempotent (`on conflict do nothing` / upsert by `code`).

### C. Security
- C-1 **RLS on every table**, enabled before the first row of real data. Default deny. Policies per role (§6). Test them (§9.2).
- C-2 The field reporter can read and write **only** the project(s) in `project_members` for his user. He never sees users, prices, other projects, the review screen or the engineer checks' approve buttons.
- C-3 The Supabase **service role key is never shipped to the browser**. Only the anon key + user JWT in the client. Privileged logic lives in `security definer` SQL functions with `set search_path = public` and explicit permission checks, or in Edge Functions reading the service key from secrets.
- C-4 Validate every input twice: `zod` schemas in the shared package on the client **and** `check` constraints / function guards on the server. Reject negative quantities, unknown step codes, photos over 10 MB or not `image/jpeg|png|webp|heic`.
- C-5 Photos go to a **private** bucket `field-photos`; the app shows them through signed URLs (1 hour). Storage policies mirror table RLS (§6). Read `taken_at` from EXIF on the client before compression (compression strips EXIF); never store GPS coordinates unless the project setting `photo_gps` is on (default off).
- C-6 Phone OTP: Supabase Auth with an SMS provider; rate limit logins (Supabase settings + a `login_attempts` guard); reporter accounts are created by an admin with a phone number and attached to one project; no self sign-up anywhere.
- C-7 Roles are assigned only by admins, stored in `profiles.role`, mirrored into the JWT via a Supabase **custom access token hook** (so policies can read `auth.jwt() ->> 'role'` without recursive table reads). Changing a role revokes sessions.
- C-8 No secrets in git. `.env.example` lists every variable with a comment. CI fails if a key pattern is committed (simple grep step is enough).
- C-9 Security headers on the web app (CSP that allows Supabase and the app origin only, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`). HTTPS only.
- C-10 Never log tokens, phone numbers or photo URLs in plain text in server logs.

### D. Engineering process
- D-1 TypeScript `strict: true`. Shared types are **generated** from the database (`supabase gen types typescript`) and committed. Hand-written types only for the UI.
- D-2 Contract first (§4, §8). The front end is built against the contract through a `TerreniApi` interface with two adapters: `mock` (fixtures from `prototype.html`'s demo data) and `supabase`. Parallel work is only possible because of this.
- D-3 Work in **two git worktrees** off `main`: `feat/terreni-backend` and `feat/terreni-frontend`. Use subagents in parallel for the two streams after the contract commit lands on `main`. Rebase daily. Integration happens on `feat/terreni-integration`.
- D-4 Small, conventional commits (`feat(db): …`, `feat(web): …`, `test(rls): …`). Every commit builds and passes lint + unit tests.
- D-5 Feature flag `TERRENI_TOKE_V2=true` guards the new routes in production until acceptance. The old Terreni pages stay reachable behind the flag being off.
- D-6 Do not add a dependency without a one-line reason in the commit message. Prefer what the repo already has. Allowed additions if missing: `@supabase/supabase-js`, `@tanstack/react-query`, `zod`, `dexie` (IndexedDB), `workbox`/`vite-plugin-pwa` or `next-pwa` (whichever matches the framework), `browser-image-compression`, `date-fns` + `date-fns-tz`, `vitest`, `@playwright/test`.
- D-7 Never run a destructive migration (drop, truncate, rename of a live column) without an explicit approval message in the chat. Never touch production data in tests; tests run against local Supabase (`supabase start`) or a dedicated dev project.
- D-8 Every screen has loading, empty and error states (see prototype). No `alert()`/`confirm()`; use the app's toast and modal components.
- D-9 If the live database is **not** Supabase (e.g. Neon with Prisma): create the Supabase project as the new system of record for auth, profiles, projects and everything in §4; write a one-time migration script for existing users/projects; switch the login screen; leave untouched modules on their current data source until their own migration. Never run two writable sources of truth for the same table. Present this plan in `00-discovery.md` for approval.
- D-10 All UI copy in Albanian with correct diacritics (ë, ç). Reuse the exact strings from `prototype.html`. Code, comments, commit messages in English.
- D-11 Ask when unsure. Checkpoints that require Eriola's approval: (1) discovery report, (2) contract (schema SQL + types + function signatures), (3) RLS policy matrix before enabling on real data, (4) any destructive migration, (5) before deploying the flag to production.

---

## 4. Data model (Supabase / Postgres)

Schema `public`. All tables: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz default now()`, `updated_at timestamptz` (trigger). Soft-delete tables add `deleted_at timestamptz`.

### 4.1 Enums
```sql
create type project_type   as enum ('toke','kulm','fabrike','shtepi');
create type user_role      as enum ('admin','inxhinier','inxhinier_asistent','logjistike','finance','raportues');
create type phase_section  as enum ('para','terren');
create type phase_status   as enum ('planifikuar','ne_pune','kryer','nuk_aplikohet');
create type step_kind      as enum ('unit','check');
create type report_status  as enum ('derguar','miratuar','refuzuar');
create type proposal_status as enum ('propozim','miratuar','fshire');
create type problem_status as enum ('hapur','zgjidhur');
```

### 4.2 Tables
**profiles** — `id uuid pk references auth.users on delete cascade`, `full_name text not null`, `role user_role not null default 'raportues'`, `phone text unique`, `email text unique`, `is_active bool default true`. Created by trigger on `auth.users` insert; role editable by admin only.

**projects** — `name text not null`, `location text`, `client text`, `type project_type not null`, `capacity_kwp numeric(10,2)`, `subcontractor text`, `timezone text default 'Europe/Belgrade'`, `workdays int[] default '{1,2,3,4,5,6}'` (ISO weekdays used by the forecast), `field_start date`, `planned_end date`, `is_live bool default true`, `created_by uuid`, `deleted_at`.

**project_members** — `project_id`, `user_id`, `member_role text check (member_role in ('raportues','mbikeqyres','inxhinier'))`, pk `(project_id, user_id)`. A `raportues` user may be a member of exactly one live project (partial unique index).

**blueprint_templates** — `code text unique` (`toke-v1`), `project_type project_type`, `name`, `source text`, `version int`, `is_active bool`. Seeded from the JSON `template`.

**template_phases** — `template_id`, `code text` (`P1`…`F12`), `section phase_section`, `nr text` (`8.3`), `ref text` (`8c`), `sort int`, `title`, `short_title`, `subtitle`, `document_note text`, `option_key text`, `responsible_default text`, `responsible_is_proposal bool`, `unit_code text` (`tabela`, `m`, … or null), `unit_label text`, `unit_quantity_key text`, `is_sequential bool`, `is_gate bool`, `risks jsonb`, `results jsonb`, `depends_on text[]`, `enables text[]`, `document_remark text`. Unique `(template_id, code)`.

**template_steps** — `template_phase_id`, `code` (`F3.1`), `nr`, `ref`, `sort`, `title`, `short_title`, `description`, `kind step_kind`, `unit_code`, `unit_quantity_key`, `is_engineer_check bool`, `is_editable_slot bool`, `document_note`, `option_key`. Unique `(template_phase_id, code)`.

**template_checks** — `template_phase_id`, `sort`, `text`, `is_proposal bool`, `status proposal_status default 'propozim'`, `decided_by uuid`, `decided_at`. (Approving a proposal here makes it a real gate for every project using the template.)

**project_blueprints** — `project_id pk`, `template_id`, `options jsonb not null default '{}'` (`{"kontejneri":true,"rrethoja":true,"trafostacioni":true}`), `quantities jsonb not null default '{}'` (`{"panele":2080,"tabela":40,"pila":280,"invertere":10,"kanale":850,"rrethoja":620,"senzore":3,"stringje":80}`), `quantities_note text`, `blocks jsonb not null default '[]'` (`[{"id":"A","tables":14},{"id":"B","tables":14},{"id":"C","tables":12}]`), `piles_per_table numeric generated always as ((quantities->>'pila')::numeric / nullif((quantities->>'tabela')::numeric,0)) stored`, `panels_per_table numeric generated …` (same pattern with `panele`). Check constraint: every value in `quantities` is a non-negative number; keys ⊆ the blueprint's `quantityKeys`.

**project_phases** — `project_id`, `template_phase_id`, `status phase_status default 'planifikuar'`, `plan_start date`, `plan_end date`, `actual_start date`, `actual_end date`, `done_qty numeric default 0` (server-maintained), `responsible_user_id uuid`, `responsible_text text`, `notes text`. Unique `(project_id, template_phase_id)`.

**project_steps** — `project_phase_id`, `template_step_id`, `title_override text` (only for editable slots), `done_qty numeric default 0`, `is_done bool default false`, `done_at`, `done_by`. Unique `(project_phase_id, template_step_id)`.

**project_phase_checks** — `project_phase_id`, `template_check_id`, `is_done bool default false`, `done_by`, `done_at`, `note`. Unique pair.

**project_tables** — `project_id`, `block text` (`A`), `nr int`, `label text` (`A7`), `structure_step int default 0 check (0..6)`, `panels_mounted int default 0`, `clamps_checked bool default false`. Unique `(project_id,label)`. Generated at blueprint instantiation from `blocks jsonb` on `project_blueprints` (`[{"id":"A","tables":14},…]`).

**project_trench_segments** — `project_id`, `seg_index int`, `from_m numeric`, `to_m numeric`, `is_open bool default false`, `layers_done int default 0 check (0..7)`. Segments of 50 m generated from `quantities.kanale`.

**field_reports** — `id uuid pk` (client-generated), `client_id text`, `project_id`, `project_phase_id`, `reporter_id`, `report_date date not null`, `submitted_at timestamptz default now()`, `status report_status default 'derguar'`, `note text`, `has_problem bool default false`, `problem_text text`, `supersedes_report_id uuid`, `reviewed_by`, `reviewed_at`, `review_note`, `device jsonb`, `deleted_at`. Unique `(reporter_id, client_id)`.

**field_report_lines** — `report_id`, `project_step_id uuid null` (null = phase-level quantity), `qty_delta numeric check (qty_delta >= 0)`, `check_done bool default false`, `table_label text null`, `segment_index int null`, `override_reason text null`. At least one of `qty_delta > 0`, `check_done = true` per line.

**field_report_photos** — `report_id`, `storage_path text unique`, `taken_at timestamptz`, `width int`, `height int`, `size_bytes int`, `caption text`.

**problems** — `project_id`, `project_phase_id`, `report_id`, `text`, `status problem_status default 'hapur'`, `opened_by`, `resolved_by`, `resolved_at`, `resolution text`, `deleted_at`.

**audit_log** — `table_name`, `row_id uuid`, `action text`, `actor_id uuid`, `before jsonb`, `after jsonb`, `at timestamptz default now()`. Insert-only; readable by admins.

**notifications** — `user_id`, `kind text` (`report_submitted`, `report_reviewed`, `problem_opened`, `no_report_today`), `payload jsonb`, `read_at`, `created_at`.

Indexes: every FK; `field_reports (project_id, status, report_date desc)`; `field_report_lines (project_step_id)`; `project_phases (project_id)`; `notifications (user_id, read_at)`.

### 4.3 Views (read models for the UI)
- `v_phase_progress` — one row per `project_phases` with: `target_qty` (from `quantities` by `unit_quantity_key`), `done_qty`, `pct`, `applicable` (option on and status ≠ `nuk_aplikohet`), `steps_total`, `steps_done`, `rate_7d`, `forecast_date`, `is_late`, `open_problems`, `last_report_at`. Computed by functions in §5.
- `v_project_progress` — per project: `pct`, `phases_done`, `phases_applicable`, `phases_in_progress text[]`, `gate_open` (P6 and P7 `kryer`), `has_report_today`, `open_problems`.
- `v_review_queue` — reports with `status = 'derguar'` joined with project, phase, reporter, photo count, line summary.

### 4.4 Functions (RPC — the API surface, all `security definer`, all check the caller's role)
| Function | Who | What |
|---|---|---|
| `instantiate_blueprint(p_project_id)` | admin, inxhinier | Creates `project_blueprints`, `project_phases`, `project_steps`, `project_phase_checks`, `project_tables`, `project_trench_segments` from the active template for the project's type. Refuses for non-`toke`. Idempotent. |
| `set_project_option(p_project_id, p_key, p_value bool)` | admin, inxhinier | Updates `options`, flips affected phases/steps between `nuk_aplikohet` and `planifikuar` (never touches `kryer`), audits. |
| `set_project_quantities(p_project_id, p_quantities jsonb, p_note)` | admin, inxhinier | Validates keys and numbers, refuses a target lower than current `done_qty`, audits. |
| `submit_field_report(p_report jsonb)` | raportues (member), inxhinier, inxhinier_asistent, admin | Validates membership, phase applicability, step codes, quantities (§5.3 caps as a *pre-check*, returning warnings), inserts report + lines + photo rows in one transaction, idempotent on `(reporter_id, client_id)`. Returns `{report_id, status, warnings[]}`. |
| `review_field_report(p_report_id, p_decision, p_note)` | admin, inxhinier, inxhinier_asistent | `miratuar`: applies lines (§5.2) in one transaction, recomputes phase, updates tables/segments, opens a problem if `has_problem`, notifies reporter. `refuzuar`: stores note, notifies reporter. Audits. |
| `set_phase_status(p_project_phase_id, p_status, p_reason)` | admin, inxhinier | Manual `kryer` / reopen with guard: `kryer` only when `pct = 1` and all `miratuar` checks are done, unless `p_reason` is given (override, audited). |
| `toggle_phase_check(p_project_phase_check_id, p_done, p_note)` | admin, inxhinier, inxhinier_asistent | Marks an engineer check done/undone. |
| `decide_template_check(p_template_check_id, p_status)` | admin, inxhinier | Approves or deletes a Propozim (template level). |
| `rename_editable_step(p_project_step_id, p_title)` | admin, inxhinier | Only for `is_editable_slot` steps. |
| `resolve_problem(p_problem_id, p_resolution)` | admin, inxhinier, inxhinier_asistent | Closes a problem. |
| `my_context()` | any authenticated | Returns the caller's profile, role, member projects — one call at app start. |

Triggers: `set_updated_at` on every table; `audit_*` on the tables in B-7; `create_profile_on_signup`; `profiles_role_changed → revoke sessions`.

Scheduled (pg_cron or Edge Function on a schedule): daily at 17:05 Europe/Belgrade, insert `no_report_today` notifications for live `toke` projects with a phase `ne_pune` and no report dated today (powers the "Ende pa raport sot" banner).

Realtime: enable for `field_reports` (review badge) and `notifications`.

### 4.5 Storage
Bucket `field-photos` (private). Path: `{project_id}/{report_id}/{uuid}.{ext}`. Limits: 10 MB, `image/*` only. Client compresses to max 1600 px on the long side, JPEG quality 0.8, before upload. Policies: insert if the caller is a member or staff of that `project_id` (parsed from the path); select if member or staff; delete only staff and only while the report is `derguar`.

---

## 5. Progress engine (server, pure SQL functions with unit-tested TypeScript twins)

Implement the rules once in SQL (`recompute_phase`) and once as pure TypeScript in `packages/shared/progress.ts` (used by the UI for optimistic display and for unit tests). Both must give identical results on the fixtures.

### 5.1 Targets
`target(phase) = quantities[phase.unit_quantity_key]`; `target(step) = quantities[step.unit_quantity_key]`. Office phases (1–7) and checklist field phases (8.1, 8.9, 8.11, 8.12) have no unit.

### 5.2 Applying an approved report
For each line: if `project_step_id` is set and the step is `unit`: `step.done_qty += qty_delta`; if `check`: `step.is_done = check_done`. If `project_step_id` is null: `phase.done_qty += qty_delta` (only allowed for unit phases that are **not** sequential). Then recompute the phase. Then update the Harta models: a line with `table_label` sets `project_tables.structure_step` (F3: the step's sort index), `panels_mounted` (F4) or `clamps_checked` (F4.1); a line with `segment_index` sets `is_open` (F6) or `layers_done` (F7). A line with neither advances the next incomplete tables/segments in order — show this rule in the UI ("shpërndahet automatikisht në tabelat e radhës").

### 5.3 Caps and order (validate on submit as warnings, enforce on approve as errors)
- `done_qty ≤ target` for the phase and every step.
- Sequential phases (`is_sequential`: F3, F5, F7): for consecutive steps with the same unit, `done(step k) ≤ done(step k−1)`. For F3.1 (pila) vs F3.2 (tabela): `done(F3.2) × piles_per_table ≤ done(F3.1)`.
- A step can receive quantities only while its phase is applicable and not `kryer`.
- An override (`override_reason` on the line) lets an engineer exceed a cap once; it is audited and shown in the report.

### 5.4 Phase `done_qty` and `pct`
- Sequential unit phase: `done_qty = done_qty of the last step` (F3 → tables with bolts tested; F5 → inverter positions with trays; F7 → metres backfilled).
- Non-sequential unit phase (F2, F4, F6, F8, F10): `done_qty` is the phase-level quantity (reported directly); steps are tracked separately.
- `pct = done_qty / target` for unit phases; `steps_done / steps_applicable` for checklist phases with steps; `status = kryer ? 1 : 0` for phases with no steps and no unit; always `1` when status is `kryer`.

### 5.5 Status
- `planifikuar → ne_pune` automatically on the first approved line.
- `kryer` is set only by `set_phase_status` (engineer), allowed when `pct = 1` and all template checks with status `miratuar` are done; override with reason.
- `nuk_aplikohet` only via options.
- `is_late = today > plan_end and status ≠ kryer`.

### 5.6 Rate and forecast (unit phases in `ne_pune`)
- `rate_7d` = sum of approved `qty_delta` on the phase's unit in the last 7 calendar days ÷ number of distinct `report_date`s in that window (min 1). Null if no approved report in the window.
- `forecast_date` = the date reached after `ceil(remaining / rate_7d)` project workdays from today (skip non-workdays from `projects.workdays`). Null if no rate.
- Late forecast: `forecast_date > plan_end` → UI shows the red "Me këtë ritëm faza mbaron … — N ditë pas planit" banner.

### 5.7 Project
`pct = avg(pct over applicable phases)`; `phases_done`; `gate_open = P6 kryer and P7 kryer`. The field section cannot receive reports while the gate is closed (submit returns the Albanian error "Porta e terrenit është e mbyllur…").

### 5.8 Fixtures (must pass; they are the prototype's demo numbers)
- F3 with steps 196/280 pila, 24/40, 20/40, 18/40, 16/40, 12/40 tabela → phase `done_qty 12`, `pct 0.30`; order check passes (24 × 7 = 168 ≤ 196).
- F7 with layers 180,180,120,120,90,60,60 m of 850 → `done_qty 60`, `pct ≈ 0.07`; rate 30 m/day, remaining 790 → 27 workdays.
- F4 416/2080 panels → `pct 0.20`.
- F1 with 4/4 checks → `pct 1`.
- Project with 7 office phases `kryer`, F1 and F2 `kryer`, the above in progress, F9 applicable → `phases_done 9`, `phases_applicable 19`, `pct ≈ 0.52`; with `trafostacioni` off → `19 → 18` applicable.
- Submitting F3.2 = 30 tabela when F3.1 = 196 pila (30 × 7 = 210 > 196) → rejected with the order message.

---

## 6. Roles and access (RLS matrix)

| Table / action | admin (Edon, Vigan) | inxhinier (Rroni) | inxhinier_asistent (Agoni) | logjistike (Besi) | finance (Erza) | raportues |
|---|---|---|---|---|---|---|
| profiles read | all | all staff | all staff | all staff | own | own |
| profiles write role | yes | no | no | no | no | no |
| projects read | all | all | all | all | **none in this module** | own (member) |
| projects write | yes | yes | no | no | no | no |
| project_blueprints / options / quantities write | yes | yes | no | no | no | no |
| phases, steps, checks read | all | all | all | all (read-only) | none | own project |
| template_checks decide (Propozim) | yes | yes | no | no | no | no |
| field_reports insert | yes | yes | yes | no | no | own project only, `reporter_id = auth.uid()` |
| field_reports read | all | all | all | all | none | own reports |
| field_reports review | yes | yes | yes | no | no | no |
| problems read/write | all | all | all | read | none | read own project, open via report |
| audit_log read | yes | no | no | no | no | no |
| storage `field-photos` | all | all | all | read | none | own project |

Implement with a `security definer` helper `app_role()` reading the JWT claim, and `is_project_member(project_id)`. Write the matrix as a markdown table in `docs/terreni-toke/rls-matrix.md` and keep it in sync with the policies (checkpoint 3).

Navigation by role: sidebar shows only allowed modules; a `raportues` lands on `/raportuesi` and cannot open any other route (guard + RLS, both).

---

## 7. Front end

### 7.1 Routes (adapt the syntax to the discovered framework; keep these URLs)
```
/terreni                                   list · tabs: Projektet në terren | Për shqyrtim
/terreni/:projectId                        blueprint view (rail + tab) · ?tab=faza|harta|plani|raportet|blueprint&faza=F3
/terreni/:projectId/faza/:phaseCode        same view with the phase selected (deep link)
/terreni/:projectId/raporto/:phaseCode     report form (full page on phone, modal on desktop)
/terreni/shqyrtim/:reportId                review a report (desktop side panel, phone full page)
/raportuesi                                field reporter home (own project, today, big Raporto button, queue)
/raportuesi/raporto/:phaseCode             reporter report form
/login  /login/telefon                     staff login · reporter phone + code
```
Rules: every URL is shareable; back button restores tab and phase; the rail keeps scroll position; tab changes don't refetch what is cached; prefetch the project when hovering a row; 404 and "nuk ke qasje" pages; an unsaved report form warns before leaving; the active sidebar item follows the URL.

### 7.2 Screens — build each exactly as in `prototype.html`
- **Terreni list**: title + Drejtpërdrejt chip; tabs; "Ende pa raport sot" info banner (from `has_report_today`); the warning banner about ground-only phases; filter chips (Të gjitha / Në tokë / Në kulm / Pa raport / Probleme); table with type chip, progress bar, active phases text, problems chip, last report; roof rows open the "në përgatitje" notice.
- **Për shqyrtim**: queue from `v_review_queue`; "Shqyrto" opens the report with photos, lines, warnings; "Mirato" / "Refuzo" (with note) call `review_field_report`; optimistic removal from the queue; realtime refresh.
- **Project header**: name, capacity, location, client, subcontractor; chips (type, "Në punë: fazat …", live); progress ring `pct · done/applicable faza`; quantities strip; the Propozim note.
- **Rail**: two sections, collapsible "Para terrenit" summary when all done, gate card (open/closed), phase cards with thumbnail sketch, status line, mini progress, warning icon on open problems, "Nuk aplikohet" dimmed state.
- **Tab Faza**: hero (large sketch, Faza nr, document note tag, "radhë e detyrueshme", title, subtitle, facts grid: Përgjegjësi with Propozim tag and edit, Statusi, Afati/Data, Njësia e raportimit, Ref. në dokument, Opsionale); progress card (big number, pct, bar, stats Ritmi/Fillimi · Mbeten · Mbarimi, timeline with plan/today/forecast markers and the message banner); open problems card; Nënfazat (sketch thumb, nr tag, title, tags, 2-line description, right side count + mini bar or check box; click → detail modal; "Shto nënfazë" only for engineers); Kontrolli i inxhinierit (0/n, Propozim tags, Mirato/Fshi for engineers, check boxes); Rezultati i fazës (office phases); Varësitë and Rreziqet; Raportet e fazës (field phases); CTA "Raporto për këtë fazë" and "Shëno fazën të kryer" (engineers).
- **Tab Harta**: F3 table grid coloured by `structure_step` (legend 0–6); F4 panel fill per table + clamp dot; F6/F7 trench segments by layer; other phases: info banner + neutral grid.
- **Tab Plani**: options switches (call `set_project_option`, re-render rail and ring); quantities inputs (engineers; `set_project_quantities`; validation messages); milestones row for phases 1–7; Gantt for 8.1–8.12 with plan bars, progress fill, today line, late and nuk-aplikohet styles; "Ndrysho" for plan dates (engineers; inline date editing); team card (members).
- **Tab Raportet**: all reports of the project, newest first, with status chips (Dërguar / Miratuar / Refuzuar), photos count, lines, note, problem chip; filter by phase; empty state.
- **Tab Fazat e punës**: legend, the flow of 19 nodes with the gate, two reference tables (as in prototype); read-only.
- **Sub-step detail modal**: large sketch, codes, tags, description with the "Përshkrim ndihmës — Propozim" note, "Si raportohet", progress, related checks, photos from approved reports for that step, CTA.
- **Report form**: date (default today), reporter (prefilled, locked for `raportues`), phase select (applicable field phases only; gate must be open), per-step quantity inputs with "deri tani x / y", check boxes for check steps, optional table/segment picker (chips A1…C12 or 0–50 m…), photos (camera on phone, min 1; min 3 for F7), note, "Ka problem" switch with text, submit → toast "Raporti u dërgua për shqyrtim". Shows cap/order warnings from the server before submit.
- **Reporter home** (`/raportuesi`): project name, today's date, the phases `ne_pune` as big cards with sketch and "Raporto", queued/unsent reports with retry, last 5 reports with status, phone-first layout, bottom action bar.
- **Roof notice modal**: as prototype.

### 7.3 Design system
Reuse the app's existing tokens if present; otherwise create `tokens.css` from the prototype (`--sidebar #12143A`, `--accent #2558F7`, `--bg #F1F0EB`, cards white, radius 18/12, Inter). Dark theme derived from the same tokens (prototype `:root[data-theme=dark]`), never the old saturated dark look. Status colours: green done, blue in progress, amber warning/proposal, red late/problem. Tags: `Propozim` amber, `Kontroll` blue, option tags dashed grey.

### 7.4 Data layer
- `TerreniApi` interface in `src/features/terreni/api/` with `mock` and `supabase` adapters; React Query for caching (`['project', id]`, `['phase-progress', projectId]`, `['review-queue']`, `['reports', projectId]`); invalidate after every RPC; optimistic updates for option toggles, check toggles, review decisions.
- Generated DB types + `zod` schemas for RPC payloads in `packages/shared` (or `src/shared` if the repo is not a monorepo).
- Dates: `date-fns` with `sq` locale for month names (`jan, shk, mar, pri, maj, qer, kor, gush, sht, tet, nën, dhj`), `Europe/Belgrade`.

### 7.5 PWA and offline (reporter and staff)
- Installable manifest (name "ACE Terreni", icons, `display: standalone`, theme colour navy).
- Service worker: precache the app shell; runtime cache for the reporter's project data (stale-while-revalidate) and signed photo thumbnails.
- Offline queue in IndexedDB (`dexie`): `queued_reports` (full payload with client UUID) and `queued_photos` (blobs). Submitting offline → stored, shown as "Në pritje për dërgim" with count badge; a sync worker retries on `online`, on app focus, and via Background Sync where supported; uploads photos first, then calls `submit_field_report`; on success removes the queue item; on a validation error (4xx) marks the item "Kërkon korrigjim" and shows the server message; never duplicates (idempotent id).
- Conflict rule: server is authoritative; the client never merges numbers.
- Staff pages work online; cached reads show a "Të dhëna të ruajtura · offline" ribbon when offline.

### 7.6 Sketches
Copy `sketches.js` into `src/features/terreni/sketches/` (convert to an ES module exporting `sketch(id): string` and the `SKICAT` registry). Render through a `<Sketch id="F3.1" />` component that injects the string into an inline `<svg>` wrapper via `dangerouslySetInnerHTML` — acceptable because the source is static application code, never user content. Memoize by id. Keep the palette constants in one place. Add a Storybook-free `/dev/sketches` route (behind the dev flag) that renders all 64 for visual checks.

### 7.7 Quality bar
Lighthouse ≥ 90 for performance/accessibility/best practices on `/terreni/:id` and `/raportuesi` (phone); all interactive elements keyboard reachable with visible focus; colour contrast AA; no layout shift on data load (skeletons sized like the content); no horizontal scroll at 390 px; `prefers-reduced-motion` respected.

---

## 8. The contract commit (Phase 1 — before parallel work)

On `main`, in one PR:
1. `supabase/migrations/0001_terreni_schema.sql` — everything in §4.1–4.3 (types, tables, indexes, views as `create or replace`).
2. `supabase/migrations/0002_terreni_functions.sql` — function **signatures** with bodies that `raise exception 'not implemented'`, plus triggers.
3. `supabase/migrations/0003_terreni_rls.sql` — enable RLS on all tables + the policies from §6.
4. `supabase/seed/terreni_blueprint.sql` generated by `scripts/seed-blueprint.ts` from `blueprint-toke.json` (idempotent upserts by `code`).
5. `packages/shared/` — generated DB types, `zod` schemas for every RPC payload and return, `progress.ts` (pure engine), `fixtures.ts` (§5.8 and the prototype demo data).
6. `src/features/terreni/api/TerreniApi.ts` — the interface, and `mock` adapter returning fixtures.
7. `docs/terreni-toke/rls-matrix.md`, `docs/terreni-toke/api.md` (every RPC with payload example and error messages in Albanian).

Checkpoint 2 — wait for approval. Then start the two streams in parallel.

**Backend stream** (`feat/terreni-backend`): implement function bodies, progress engine in SQL, scheduled job, storage policies, custom access token hook, Edge Function for the OTP rate guard (if needed), pgTAP/SQL tests for RLS and the engine fixtures, seed runner, `supabase gen types` script, migration docs.

**Frontend stream** (`feat/terreni-frontend`): routes, screens, components, sketches, PWA, offline queue, mock adapter wiring, unit tests for formatting and the TS engine, Playwright tests against the mock adapter.

**Integration** (`feat/terreni-integration`): swap mock → supabase adapter behind an env switch, run Playwright against local Supabase with the seed, fix contract drift (the contract files change only via a PR touching both streams), flag `TERRENI_TOKE_V2`, preview deploy.

---

## 9. Tests (required to pass before each checkpoint after Phase 1)

### 9.1 Unit (vitest)
`progress.ts` with the §5.8 fixtures; formatters (`2.080`, `1,2 tabela/ditë`, `9 nën 2026`); offline queue reducer (enqueue, retry, idempotent success, validation error state).

### 9.2 Database (SQL or pgTAP, run against local Supabase)
- `raportues` of project A: can select project A phases, cannot select project B; can insert a report for A with `reporter_id = auth.uid()`, cannot for B, cannot set another reporter; cannot update a report after submit; cannot read `profiles` of others.
- `finance`: cannot select `projects`, `field_reports`, storage objects of `field-photos`.
- `inxhinier_asistent`: can review a report, cannot change `quantities`, cannot decide proposals.
- `instantiate_blueprint` on a `kulm` project raises the Albanian error; on a `toke` project creates 19 phases / 51 steps / 51 checks / 40 tables / 17 segments for the demo quantities.
- `review_field_report` twice on the same report applies once.
- Cap and order violations from §5.8 are rejected; override with reason is accepted and audited.

### 9.3 End to end (Playwright, phone and desktop viewports)
1. Engineer: log in → Terreni → open Drenas → F3 → progress 12/40 → Për shqyrtim → approve the "+14 pila" report → F3.1 shows 210/280 → Harta updates → audit row exists.
2. Reporter: log in with phone + code → `/raportuesi` → go offline (route-level network block) → submit a report with a photo → badge "Në pritje (1)" → go online → synced once → appears in the engineer's queue; a second submit of the same queued item does not duplicate.
3. Roof project row → notice modal, no phases; `trafostacioni` off → 8.9 "Nuk aplikohet", ring 9/18.

---

## 10. Deliverables and the final report

When done, open one PR per stream plus the integration PR, and write `docs/terreni-toke/01-build-report.md` with: what was built (routes, tables, functions), how to run locally (`supabase start`, seed, dev server, test accounts), env vars, test results (counts and any skips), known gaps, the exact steps to switch the flag on in production, and the next-round list (mobile polish, roof blueprint, Stoku link for 8.1.3/8.1.4, notifications by WhatsApp).

Definition of done for this build: all §9 tests green on CI; the six staff accounts and one reporter can log in; the Drenas demo project reproduces the prototype numbers; the reporter flow works offline on a real Android phone (Chrome) and on iPhone Safari (installed PWA); no existing page broke; `00-discovery.md`, `rls-matrix.md`, `api.md`, `01-build-report.md` exist and are current.

---

## 11. Open decisions (ask Eriola; do not guess)
1. Existing database and auth: migrate to Supabase now (D-9) or keep the old modules on the old database until their rewrite?
2. SMS provider for the phone code (Twilio / MessageBird / Vonage) and the ACE sender name.
3. Workdays for the forecast: Mon–Sat (default) or Mon–Fri?
4. Does a table count as finished only after the bolt test (8.3.6)? (Spec assumes yes.)
5. Who reviews reports by default: Rroni only, or also Agoni? (Spec allows both.)
6. Minimum photos per report: 1 everywhere, 3 for the trench phase (spec) — confirm with the engineer.
