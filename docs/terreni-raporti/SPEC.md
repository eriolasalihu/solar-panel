# ACE Solar · Terreni — Raporti nga terreni
## Build specification for Claude Code — v1 (1 Dec 2026)

Doc for the team: https://claude.ai/artifact/BAmXA5oktApQ4ej5XoHRpy
Logic: `claude/terreni-raporti-logjika-v1.md` · Design canvas: https://claude.ai/artifact/Na78JNyRx6FSR5z9h6H3Dt

Make the daily field report trustworthy and findable: the reporter can only report work that is really open, the engineer reads exceptions instead of everything, and every report is kept so any work day can be opened again months later.

---

## 0. Inputs

| Input | What it is | How to use it |
|---|---|---|
| `claude/terreni-raporti-logjika-v1.md` | The agreed logic of 24 Nov 2026: report contents, lifecycle, six checks, three decisions, archive, form | Source of truth for **behaviour** |
| Design canvas (7 artboards) | Review queue, saved report, archive by day, form desktop + phone, reporter home, sidebar | Reference for **content, order, copy, layout**. Colours there were matched by eye — use the app's own tokens |
| Live app `admin.acesolar-ks.info` → Terreni | "Për shqyrtim", the report form, the project's "Raportet" tab | What exists today and must keep working |
| `claude/terreni-toke-claude-code-spec.md`, `claude/terreni-kulm-claude-code-spec.md` | The modules this extends: data model, progress engine, roles | The patterns to follow |
| `ACE UI/ace-ui-live-screens-2026-11-24.md` | Written record of the live screens | Context |

Precedence: existing code wins on *how*; this document wins on *what*; the logic doc wins over the canvas on behaviour; the canvas wins on layout and Albanian wording; still unclear → stop and ask Eriola.

---

## 1. Scope

**In scope:** the extended report record (number, crew, problem level, no-work day, check results, accepted quantity per line); the six automatic checks; the three decisions including *Mirato me korrigjim*; the review queue sorted by urgency with a split view; one report-sheet component used everywhere; **Arkivi i raporteve** as a third Terreni tab organised by work day; the report form rebuilt (tap units, photos per sub-phase, crew, problem levels, offline); reporter home after sending; PDF export of one report and of one day; tests and docs.

**Out of scope:** ground and roof phase templates and content, the phase page and its tabs, the "Afatet e fazave" planner, Stoku, Financa, Pasqyra, Sot, Raporti javor, Kalkulo, Takimet, Shënime, the ten additions, the five new pages, n8n. Two exceptions: the phase page's "Raportet e fazës" card opens the new sheet, and the Terreni tab bar gains the third tab.

---

## 2. Phase 0 — discovery (mandatory)

Inspect and write down: the `field_reports` tables and everything attached; `submit_field_report` / `review_field_report` and what they already validate; the progress engine and its fixtures; the Harta models and how reports update them; the live form, photo upload and any offline queue; the Terreni list, tabs and the project "Raportet" tab; roles and RLS for reports and photos; how PDFs are produced today (Raporti javor); Albanian date/number formatting and the project timezone.

Then `docs/terreni-raporti/00-discovery.md` — one page: what is generic, what is hard-coded, files to touch, migrations needed, how existing reports get their numbers, open questions. **Stop and wait for approval.**

---

## 3. Rules

**A · Additive only.** A-1 Every existing report still opens, shows its quantities and counts the same after migration; old reports have no crew, no problem level, no checks — show empty, never invent. A-2 Existing project percentages identical before and after; progress tests stay green unedited. A-3 Extend components with optional props; do not rename, move or restyle. A-4 Feature flag `TERRENI_RAPORTI_V2`; with it off, the live screens are untouched.

**B · Fidelity.** B-1 A decided report is immutable; a correction is a new report with `supersedes_report_id`, the old one marked *Zëvendësuar*. B-2 Nothing enters progress before an engineer accepts it, and what enters is the **accepted** quantity. B-3 The report number is permanent, per project, never reused. B-4 Everything in §10 is **Propozim** until Rroni agrees. B-5 A blocking problem notifies Rroni on submit, before review.

**C · Safety.** Back up before the first migration. No drop, truncate or rename of a live column; no deletion without an explicit OK. RLS on every new table and column from the first real row. Photos stay private with signed URLs; the PDF must not make one public. No secrets in git, no tests against production.

**D · Process.** Branch `feat/terreni-raporti`; small commits. Checkpoints needing Eriola's approval: discovery note; migrations + backfill; review screen working end to end; before the flag goes on in production. UI copy in Albanian with correct ë/ç taken from the canvas; code and commits in English. No dependency without a one-line reason. Loading, empty and error states on every screen.

---

## 4. Data model

### 4.1 `field_reports` — new columns
| Column | Type | Meaning |
|---|---|---|
| `report_no` | `int not null` | Permanent number per project, unique `(project_id, report_no)`, from a per-project counter, never reused |
| `crew_count` | `int null` | People on site that day |
| `problem_level` | enum `none`/`note`/`blocking` | Replaces `has_problem` (true → `note`, false → `none`); keep `problem_text` |
| `is_no_work` | `bool default false` | A no-work day |
| `no_work_reason` | enum `shi`/`material`/`ekipi`/`vendim`/`tjeter` | Required when `is_no_work` |
| `auto_checks` | `jsonb` | One object per check: `code`, `level` (`ok`/`warn`/`block`), Albanian `message`, detail. Written on submit, recomputed when opened |
| `opened_by`, `opened_at` | `uuid`, `timestamptz` | Drives "Rrjedha e raportit" |
| `submitted_late` | `bool` | Sent after the project's daily deadline |

### 4.2 `field_report_lines` — new columns
| Column | Type | Meaning |
|---|---|---|
| `qty_accepted` | `numeric null` | What the engineer accepted; null = as reported; engineer only, at review time |
| `correction_reason` | `text null` | Required when it differs from `qty_delta` |
| `unit_labels` | `text[]` | The units tapped (`{INV-07,INV-08}`, `{A3,A4}`, `{INV1-S03}`, segment indexes); keep the old `table_label`/`segment_index` filled if Harta reads them |

### 4.3 Statuses
`report_status` stays `derguar | miratuar | refuzuar`. **Miratuar me korrigjim** = `miratuar` with at least one line where `qty_accepted` differs. **Zëvendësuar** = a report another report points to via `supersedes_report_id`.

### 4.4 Read models
`v_reports_by_day(project_id, report_date)`; `v_day_missing_reports(report_date)` (live projects with a phase `ne_pune` and no report that day); `v_review_queue` extended with `problem_level`, worst check level, waiting time and the §5.3 sort key.

### 4.5 Migrations, in order
1. Columns, all nullable. 2. Backfill `problem_level`; `report_no` per project ordered by `report_date`, `submitted_at`, `id` (stable and reproducible); `auto_checks` left null for old reports. 3. Constraints: `unique (project_id, report_no)`, `check (qty_accepted is null or qty_accepted >= 0)`, `check (not is_no_work or no_work_reason is not null)`. 4. Views and functions. Nothing is dropped; `has_problem` stays, written in step 2, read by nothing after.

---

## 5. Server logic

### 5.1 The six automatic checks
Run in `submit_field_report` (returned to the phone as warnings) and again when the report is opened for review. Stored in `auto_checks`.

| Code | Rule | Level | Albanian message |
|---|---|---|---|
| `sasia` | No quantity above the target of its phase or sub-phase | block | "Sasia kalon objektivin e fazës." |
| `radha` | Sequential phase: a step never ahead of the one before | block | "Hapi {x} del para hapit {y}." |
| `vendi` | A unit was already accepted in another report | warn | "{njësia} është pranuar më parë te raporti nr. {n}." + proposed accepted quantity |
| `fotot` | ≥1 photo per sub-phase with a quantity, taken on the work day | warn | "Mungon fotoja për {nënfaza}." / "Fotoja nuk është bërë në ditën e punës." |
| `ritmi` | Above 2× the 7-day average, or identical numbers **and** note to the previous report | warn | "Sasia është {n}× mesatarja e 7 ditëve." / "I njëjtë me raportin nr. {n}." |
| `koha` | Sent after the project's deadline, or for an earlier day | warn | "Dërguar pas afatit {hh:mm}." / "Për ditën {data}." |

`block` keeps today's behaviour: approval refused unless an engineer overrides with a reason (audited). `warn` refuses nothing — it only puts the report in the *Për t'u parë* group and shows the line in the sheet. For `vendi`, compare against lines of `miratuar` reports using `qty_accepted`, ignoring this report and any it supersedes.

### 5.2 The three decisions
`review_field_report(p_report_id, p_decision, p_note, p_line_corrections jsonb)`:
- **Mirato** — as today: lines applied, phase recomputed, Harta updated, problem opened, reporter notified.
- **Mirato me korrigjim** — corrections carry `qty_accepted` + `correction_reason` per line; each accepted value between 0 and the reported one; both numbers audited. Status is `miratuar`; the label is derived.
- **Kthe për korrigjim** — note required, nothing applied, reporter notified; his corrected report carries `supersedes_report_id` (set by the server).

Idempotent: a second decision changes nothing and returns the first.

### 5.3 Queue order
1) `problem_level = blocking`, 2) any check at `block` or `warn`, 3) the rest; oldest `submitted_at` first inside each group. These are the three headings: *Ndalon punën*, *Për t'u parë*, *Gati për miratim*.

### 5.4 Progress engine
One change: wherever a line's quantity enters a phase or step, use `coalesce(qty_accepted, qty_delta)` — in SQL and in the TypeScript twin. Existing fixtures must pass unchanged.

### 5.5 No-work day
No lines, no photos, no progress. Counts as "this project reported", so it leaves the *Pa raport* list and shows in the archive as *Ditë pa punë* with its reason. Still reviewed, with only *Mirato* or *Kthe*.

### 5.6 Notifications
Blocking problem → lead engineer and owners, on submit. Decision → the reporter. The daily "no report today" job stays, but a no-work report now counts.

---

## 6. UI

### 6.0 Routes
```
/terreni?tab=shqyrtim                     review queue
/terreni?tab=projektet                    projects in the field (as today)
/terreni?tab=arkivi&dita=2026-11-23       archive, one work day
/terreni/raportet/:reportId               one report, permanent link
/terreni/:projectId/raporto/:phaseCode    the form (page on phone, modal on desktop)
/raportuesi                               reporter home
```

### 6.1 Për shqyrtim
Queue left (≤440 px), open report right; on a phone the queue is the page. Three headings with counts, filter chips (Të gjitha / Ndalon punën / Për t'u parë / Gati). A row: project, time, phase chip, one-line quantities, why it is in its group, waiting time. Selected row marked with an inset border. Header says what is waiting in one line.

### 6.2 The report sheet (one component: review, drawer, archive, PDF)
1. **Koka** — project · "raport nga terreni" · number; phase as title; status chip; sender; four cards: Dita e punës, Dërguar (on time / late), Ekipi, Progresi i fazës (31% → 54%).
2. **Kontrolli automatik** — worst level + count, then one line per check, failed first.
3. **Puna e raportuar** — per sub-phase: code and title, unit chips, quantity today, bar before (grey) → this report (navy) → corrected away (amber), "6 → 9 nga 13".
4. **Ku u punua** — the phase's units as a grid, Harta colours: done before, this report, flagged, not started.
5. **Fotot** — each with sub-phase, unit and time taken; the rule line.
6. **Shënimi nga terreni** — note and problem chip.
7. **Rrjedha e raportit** — sent → opened → decided, names and times.

Footer (review): note field, *Kthe për korrigjim* + *Mirato* / *Mirato me korrigjim*, one line on what approving does. Footer (decided): the engineer's note, link to the phase, "report closed — changes only through a new report". A corrected line shows the accepted number big and "raportuar 3" under it in amber, with the reason and the report the unit came from.

### 6.3 Arkivi i raporteve
Third tab; the page is one work day. Day header ‹ day › + Sot + "Shkarko ditën (PDF)". Four counters: reports, closed (approved/returned), waiting, projects without a work report. Filters: search by number or note words, project, phase, status, "Vetëm me problem". The day: reports grouped by project, each opening the sheet; then **Pa raport pune këtë ditë** — no-work days with their reason, and projects that had a phase in work and sent nothing, in a different chip. Right column: month calendar with the count per day and a dot where something was returned or had a problem, plus a card with the three-step report rule. The project's own "Raportet" tab keeps working and opens the new sheet.

### 6.4 The form
Sections **1 Çka u punua sot**, **2 Fotot**, **3 Shënim dhe probleme**. Header: work day, phase (only open phases), crew stepper, "Sot nuk u punua? Shëno ditë pa punë →". Each quantity sub-phase is a card: title, "deri tani 6 nga 13", a grid of unit buttons, bar with "pas këtij raporti 9 nga 13". **Units already accepted are shown done and cannot be tapped**; the quantity is counted from the taps, with no number field. Check-only sub-phases keep a check box. Photos grouped per quantity sub-phase with the minimum stated; camera opens directly; time from the photo. Problem: three buttons (Pa problem / Vërejtje / Ndalon punën) with the explanation changing; *Ndalon punën* requires text and a photo. Above send: one summary line and the client-side check result. Offline: kept on the phone with the banner, sent when there is signal; the client UUID stops duplicates. Checklist phases (8.1, 7.7) show steps as check boxes, no unit grid; metre phases (8.6, 8.7) use the existing segment picker with the same "already accepted" rule.

### 6.5 Reporter home
Confirmation card with the number and a three-step tracker (Dërguar · Në shqyrtim · Vendimi); *Raport i ri* and *Sot nuk u punua*; **Duhet korrigjuar** with returned reports, the engineer's note and *Korrigjo raportin*; then his own recent reports with status.

### 6.6 PDF
One report = the sheet without footer buttons, photos included, on ACE letterhead. One day = the archive day plus every report's sheet. Reuse what Raporti javor uses.

---

## 7. Roles

| Action | admin | inxhinier | inxh. asistent | logjistike | finance | raportues |
|---|---|---|---|---|---|---|
| Open the review queue | yes | yes | yes | no | no | no |
| Decide a report | yes | yes | yes | no | no | no |
| Set `qty_accepted` + reason | yes | yes | yes | no | no | no |
| Override a `block` check | yes | yes | no | no | no | no |
| Open the archive | all | all | all | read only | no | no |
| Export PDF | yes | yes | yes | no | no | no |
| Send a report | yes | yes | yes | no | no | own project |
| See own reports and decisions | yes | yes | yes | no | no | yes |

The reporter never sees the queue, the archive, another project, prices or another reporter's report. His corrected report keeps `reporter_id = auth.uid()`; the server sets `supersedes_report_id`. Write the matrix to `docs/terreni-raporti/rls-matrix.md`.

---

## 8. Tests

**Migration** — 1 every existing report keeps quantities, phase and status, percentages identical; 2 `report_no` unique, from 1, no gaps, backfill idempotent; 3 `problem_level` matches old `has_problem`.
**Checks** — 4 `sasia`/`radha` refuse approval, override with reason audited; 5 `vendi` fires on an already accepted unit, names its report, does not fire for a returned report's unit; 6 `fotot` on a missing photo and a photo from another day; 7 `ritmi` above 2× and on an identical repeat; 8 `koha` after the deadline and for an earlier day; 9 checks recomputed on open (clean report becomes `vendi`-flagged after another approval).
**Decisions** — 10 accepted 2 of 3 moves the phase by 2, keeps both numbers and the reason; 11 accepted above reported or below zero refused; 12 return applies nothing, notifies, the correction supersedes and the old one still opens; 13 deciding twice applies once; 14 a decided report cannot be edited by anyone.
**Archive** — 15 a day shows reports grouped by project plus the two that did not report, one as *Ditë pa punë*; 16 calendar counts and dots correct; 17 search by number and by note words.
**Form and offline** — 18 an accepted unit cannot be tapped, quantity = taps; 19 an offline report syncs once, no duplicate; 20 a no-work day sends with no lines, leaves the *Pa raport* list, moves no progress.
**Access** — 21 the reporter cannot reach the queue, archive, another project or another's report, by UI or API; 22 Erza sees no report or photo, Besi read-only and cannot decide.
**End to end** — 23 reporter sends with photos → appears in the right queue group → engineer corrects one line and approves → phase moves by the accepted amount → report is in the archive on its work day → audit row exists → reporter sees the decision and note.

---

## 9. Build order and deliverables

| Step | What | Done when |
|---|---|---|
| 0 | Discovery note | Approved |
| 1 | Migrations, backfill, read models | Existing reports unchanged, progress tests green |
| 2 | The report sheet wired into the existing review screen and the drawer | An engineer reads a report the new way |
| 3 | Six checks, three decisions, engine on `qty_accepted` | Tests 4–14 green |
| 4 | Queue in three groups, split view, next report after a decision | Test 23 on desktop |
| 5 | Arkivi with calendar, filters, missing-reports list | Tests 15–17 |
| 6 | Form rebuilt: units, photos, crew, problem levels, no-work, offline | Tests 18–20 on a real Android phone and an installed iPhone PWA |
| 7 | Reporter home, PDF, polish | All of §8 |

Steps 2–3 can run with 4; 5 and 6 wait for 3, since both depend on accepted quantities.

Deliverables: one PR from `feat/terreni-raporti`; `00-discovery.md`, `rls-matrix.md`, `01-build-report.md` (what was built, files touched, how to run locally, test results, differences from the canvas and why, known gaps, exact steps to switch the flag on).

**Done means:** every §8 test green; nothing existing broken; a report can be sent offline, read with its checks, corrected, approved and found again by its work day; the three documents exist.

---

## 10. Open decisions (ask before step 3)

| # | Decision | Who | Assumed meanwhile |
|---|---|---|---|
| 1 | Is *Mirato me korrigjim* accepted as a third outcome? | Rroni, Edon | Yes, reason required |
| 2 | Are units compulsory for countable sub-phases? | Rroni | Yes |
| 3 | In 8.10 an inverter counts as connected only with AC **and** DC — right? | Rroni | Yes; changes the 8.10 total |
| 4 | Is 17:00 the deadline on every project? | Edon, Vigan | 17:00, as a project setting |
| 5 | Can a 6/6 clean report be approved without opening it? | Rroni | No |
| 6 | Which phases need measured values (Voc per string at 8.10, tests at 8.12)? | Rroni | None yet |
| 7 | Who may correct a quantity — Rroni only or Agoni too? | Edon | Both; override of a blocking check only engineer/admin |
| 8 | Are the five no-work reasons right? | Rroni, Besi | Yes |
| 9 | Minimum photos: one per quantity sub-phase? | Rroni | Yes |
| 10 | Archive open to Besi read-only? | Edon, Vigan | Yes |

For Eriola: whether the reporter screens also need a native build, and whether old reports get check results retroactively (spec says no).
