# Terreni · Raporti nga terreni v2 — build report

2 Dec 2026 · branch `feat/terreni-raporti` · behind `TERRENI_RAPORTI_V2` (off by default)

Sources: `SPEC.md` for behaviour, `canvas.pdf` for layout and wording. Discovery: `00-discovery.md`. Access: `rls-matrix.md`.

Nothing is committed yet. Everything is in the working tree, waiting for Eriola's word.

## 1. What was built

| Step | What | Status |
|---|---|---|
| 0 | Discovery note, 4 questions | Approved 1 Dec |
| 1 | Migration + backfill: report number per project (trigger, never reused), crew, problem level, no-work day, stored checks, accepted quantity per line | Approved |
| 2 | One report sheet, used in the review drawer, the split view and the archive | Approved |
| 3 | Six automatic checks (vendi, sasia, radha, fotot, ritmi, koha), three decisions incl. *Mirato me korrigjim*, the engine on accepted quantities, override only by engineer/admin | Approved |
| 4 | Review queue in three groups, split view from 1200 px, "2 nga 5" pager, next report after a decision | Approved |
| 5 | **Arkivi i raporteve**: day view, month calendar, search, filters, "Pa raport pune këtë ditë" | Done |
| 6 | Report form rebuilt: tap units on a grid, photos per sub-phase, crew, three problem levels, day without work, offline queue | Done |
| 7 | Reporter home (canvas p. 7), PDF of one report and one day, polish | Done |

### Step 7 in detail

- **Reporter home** (`components/reporter-home/`):
  - the card "Raporti nr. N u dërgua" with the tracker Dërguar · Në shqyrtim · Vendimi;
  - the buttons **Raport i ri** and **Sot nuk u punua**;
  - **Duhet korrigjuar · n**, with the engineer's note and **Korrigjo raportin**;
  - **Raportet e mia** with status and decision text, and "Të gjitha raportet e mia →".
- **Korrigjo raportin** opens the form filled from the returned report: day, phase, units, quantities, ✓ steps, crew, note and level. Photos are taken again. The new report replaces the old one (`supersedesReportId`).
- **PDF** (`terreni-report-pdf.ts`, pdfkit, the ACE letterhead of the stage PDF):
  - one report is the sheet of canvas p. 3 without its buttons: status chip, the four cards, the tinted checks panel in three columns, sub-phases with unit chips, the big +N, progress bars and the amber correction banner, the unit grid, photos four in a row, the numbered flow and the engineer's note;
  - one day is the archive day, then every report's sheet;
  - only JPEG/PNG photos are drawn, others are named;
  - buttons: **PDF** on the sheet and **Shkarko ditën (PDF)** in the archive.
- **Fixes found on the way:**
  - an archive day crashed (500) when a 17:00 reminder pointed at a project deleted since;
  - a reporter could send a correction for another reporter's returned report;
  - the PDF was open to logistics, against SPEC §7.

  All three are fixed, and each has a test.

## 2. Files

**API** (`apps/api`):
- **Schema:** `prisma/schema/terreni.prisma`, `users.prisma`.
- **Migrations:** `20261201170000_terreni_raporti_v2`, `20261202090000_terreni_raporti_v2_accepted_units`. Both are additive: new columns and a trigger, nothing dropped or renamed.
- **New** in `src/modules/terreni/`: `terreni-raporti-flag.ts`, `terreni-checks.ts` (+ `.service`, `.spec`), `terreni-sheet.service.ts`, `terreni-archive.service.ts`, `terreni-pdf.service.ts`, `terreni-report-pdf.ts`, `shared/terreni-units.ts` (+ spec).
- **Changed:** controller, module, access, DTOs, `terreni-reports`, `-projects`, `-state`, `-reminders` services, shared types and progress.
- **Tests:** `test/integration/terreni-raporti.int-spec.ts`.

**Web** (`apps/web/src/features/terreni`):
- **New:** `components/report-sheet/`, `review-queue/`, `archive/`, `report-form/`, `reporter-home/`.
- **Changed:** `ReviewPanel`, the pages (list, project, reporter home and report), API client (http + mock), queries, routes, format, shared types.
- **Outside the feature:** `src/routes/index.tsx`, `src/components/common/FilterPills.tsx`.

## 3. Run it locally

```bash
# API with the flag on
cd apps/api && npx nest build && TERRENI_RAPORTI_V2=true PORT=3011 node dist/main
# Web against it
cd apps/web && API_PROXY_TARGET=http://localhost:3011 npx vite --port 5191
```

- Both migrations are already applied to the local `acsolar`, by hand with `psql -1 -f` after a `pg_dump`. Never use `migrate dev`.
- Office: `/terreni` → tabs Shqyrtimi / Arkivi.
- Reporter (phone + PIN): `/raportuesi`.

## 4. Test results

| Suite | Result |
|---|---|
| Web typecheck (`tsc -p tsconfig.app.json`) | clean |
| Web unit (vitest, whole app) | **202 / 202** |
| Web lint on changed files | 0 errors; warnings = the old baseline |
| API typecheck | clean |
| API unit (`jest src/modules/terreni`) | **88 / 88** |
| API integration (`test-integration.sh terreni`) | **76 / 76** |
| Browser checks (Chrome, 390 / 1024 / 1440 px) | all pass, 0 page errors |

### Spec §8 → where each test is

| # | Test | Where |
|---|---|---|
| 1–3 | Migration: quantities unchanged, numbers 1…n without gaps, backfill idempotent, problem level from the old flag | integration "migration" |
| 4–9 | The six checks | integration "checks and decisions" 4–9 |
| 10–14 | Decisions | integration 10–14 |
| 15–17 | Archive | integration 15–17 + browser `arch5` |
| 18–20 | Form and offline | integration 18–20 + browser `form6` (phone 390 px, offline then online) |
| 21 | Reporter reaches no queue, archive, other project or other report | `terreni-access.int-spec.ts`, the archive and PDF tests, "lets a reporter open only his own reports" |
| 22 | Finance sees nothing; logistics reads only, cannot decide or export | archive access test, PDF test (LEXUES 403), `terreni-access` |
| 23 | End to end | browser `e2e23` (desktop) + integration 12 |
| Step 7 | Home, correction, PDF | integration "step 7" (4 tests) + browser `home7` (33 checks) |

### 4.1 The three verification runs (2 Dec 2026, steps 6 + 7 and the canvas fixes)

Each run does everything, in order, on fresh demo data:

- web typecheck, lint and vitest;
- API typecheck, unit and integration tests;
- the browser checks:
  - the sheet tour (desktop and phone);
  - corrections at 1440 and 390 px;
  - decisions at 1024 px;
  - test 23 end to end;
  - the phone and tablet queue;
  - the archive;
  - the form (phone, offline, office);
  - the reporter home and PDF.

| Run | Result |
|---|---|
| 1 | **pass**: every suite green, 0 page errors |
| 2 | **pass** |
| 3 | **pass** |

The browser checks are scripts kept outside the repo (scratchpad `pw/`). A night run timed out because the Mac went to sleep. The three runs above kept it awake with `caffeinate`.

## 5. Differences from the canvas, and why

- **The phone headers** now follow the canvas: on the home "ACE TERRENI", the project and "data · afati i raportit 17:00" (no greeting); on the form a back button, "Raport nga terreni", the project, the phase and "Inverterë të lidhur plotësisht (AC + DC): 4 → 7 nga 13". The connection badge and "Dil" stay in the header, because a reporter needs them.
- **The phase cards** on the reporter home (old design) are gone under v2, as in the canvas. "Raport i ri" opens the form on the first phase in work, and the form lets the reporter change it.
- **"Të gjitha raportet e mia →"** opens the full list in place. There is no separate page.
- **Roof projects** keep the old report form. The canvas has no roof form, and roof Voc entry is not designed.
- **The PDF font** is Helvetica, not Plus Jakarta Sans. The app has that font only as a variable web font, which pdfkit cannot draw in bold reliably. The → arrows are drawn as small vectors. Adding the static TTF files from Google Fonts (open licence) would make the PDF match exactly.
- **Work summaries** read "+3 AC · +3 DC inverterë · 4 foto" in the queue, the archive, the home, the form footer and the day PDF. The word AC / DC is taken from the sub-phase title. Two sub-phases with the same unit and no such word keep their number: "+4 tabela (8.3.2)".
- **Photo groups** read "8.10.1 lidhjet AC" (the canvas says "lidhja AC"): the word is the title's first word, not a hand-written name.
- **Grid legend** on 8.10 reads "AC + DC më parë · vetëm AC ose DC": the grid knows a unit is half done, not which half.

## 6. Known gaps

1. **Real phones:** tests 18–20 ran in Chrome at phone size, including offline. The spec asks for a real Android phone and an installed iPhone PWA. That needs a person with the phones.
2. **SPEC §10:** the assumed answers are built in and still need Rroni / Edon / Vigan / Besi to confirm. In short: correction needs a reason, units compulsory, AC + DC for 8.10, 17:00, no blind approval, no measured values, Rroni + Agoni correct, the five no-work reasons, one photo per quantity sub-phase, archive for Besi read-only.
3. **The 17:00 deadline is global**, not a per-project setting as §10.4 assumes. It is one constant today.
4. **Units approved before v2 have no names.** The grid cannot grey them out; the counts still use the phase totals.
5. **F10 shows 0 %** on the phase card while its sub-phases move. This is the engine's existing rule for non-sequential phases, also on the project page.
6. **Past days in "Pa raport"** are known only from the 17:00 reminder log. Days before step 5 list no phases.
7. **PDF photos:** HEIC/WebP are not drawn (named instead). Photos over 12 MB are left out.
8. **One unrelated test is flaky:** Financa (not Terreni).

## 7. Switching it on in production

1. Eriola says "commit / push / deploy". One PR from `feat/terreni-raporti`.
2. **Before the merge:** make a Neon backup branch (`backup-before-terreni-raporti-v2-<date>`). The migrations backfill 97 reports, so test the backfill on that copy first. Integration test 1–3 is the same check.
3. **Merge to main.** The Render build runs `prisma migrate deploy`, which applies both migrations. The flag is still off, so the app behaves as today.
4. **Check after the deploy:**
   - every report has a number;
   - SENT reports still open;
   - progress percentages are unchanged.
5. **Get the §10 answers.** Change anything that differs while the flag is off.
6. **Set `TERRENI_RAPORTI_V2=true`** on the Render API service. This redeploys; nothing to change on the web.
7. **First day:** one reporter sends from a real phone, one engineer reviews. Then open the archive and both PDFs.
8. **To roll back:** set the flag to false. The new columns stay and do no harm.
