# Terreni · Raporti nga terreni — Phase 0 discovery

1 Dec 2026 · for Eriola's approval (checkpoint 1) · branch `feat/terreni-raporti`

Nothing has been built yet. The only new files are `SPEC.md` (the build spec), `canvas.pdf` (the 7 artboards) and this note. No migration, no dependency, no code change.

The logic doc `claude/terreni-raporti-logjika-v1.md` is not available. As agreed, the spec is the source for behaviour and the canvas for layout and wording.

## 1. Summary

Most of what the spec asks for extends what Terreni already has:

- The report, its lines, photos, review, override with a reason, audit, offline queue, signed photo links, the daily reminder and the PDF tooling all exist.
- The work is mostly new columns, a new set of checks, a third decision, new read screens (queue, sheet, archive) and a rebuilt form.

Four points need your decision before step 1. They are in **§8 (Questions)**. The biggest is the **units** (§5): ground inverters and sensors have no unit records today, but the canvas taps INV-07.

How much data the migration touches:

| | Reports | Projects | Still waiting (SENT) | Lines | Photos |
|---|---|---|---|---|---|
| Production | 97 | 4 | 5 | 293 | 156 |
| Local | 29 | 2 | 6 | 41 | 126 |

## 2. The spec's words → this codebase

The spec is written as if the app ran on Supabase (RLS, `auth.uid()`, SQL functions, snake_case tables). This app is NestJS + Prisma on Neon, so each piece maps as follows:

| Spec | Here |
|---|---|
| `field_reports`, `field_report_lines`, photos | `TerreniReport`, `TerreniReportLine`, `TerreniReportPhoto` (`apps/api/prisma/schema/terreni.prisma:466-549`) |
| `report_status derguar / miratuar / refuzuar` | `SENT / APPROVED / REJECTED` (labels stay Albanian on screen) |
| `submit_field_report`, `review_field_report` | `TerreniReportsService.submit` / `.review` (`terreni-reports.service.ts`) |
| RLS, `auth.uid()` | `TerreniGuard` + capabilities (`terreni-access.ts`) and the per-reporter scoping in the services, proved by integration tests. Same rule, enforced in the API. |
| SQL views `v_reports_by_day`, `v_day_missing_reports`, `v_review_queue` | **Service queries, not SQL views.** The test pipeline fails on schema drift (`migrate diff --exit-code`), and Prisma has no stable support for views. The behaviour is the same; the read models live in one new service. |
| Feature flag `TERRENI_RAPORTI_V2` | Same pattern as `TERRENI_KULM_V1`: an API env variable read per call, sent to the web in `GET /terreni/me` |
| Albanian deadline 17:00, project timezone | Global constants today (`REPORT_DEADLINE`, `PROJECT_TIMEZONE`, `shared/terreni-blueprint.ts`). `TerreniBlueprint.timezone` exists but is display only. |

## 3. What exists and is reused

| Area | Where | Note |
|---|---|---|
| Idempotent submit (client UUID + `clientId`) | `terreni-reports.service.ts:231-327` | A resend replays. Spec 6.4 "client UUID stops duplicates" is already true. |
| Pre-check without saving | `POST …/reports/check` | Becomes the "client-side check result" above *Dërgo raportin* |
| Photos declared with the report, uploaded one by one, EXIF `takenAt` | `uploadPhoto`; web `offline/photos.ts` | `takenAt` is what check `fotot` needs |
| Offline queue (IndexedDB, retry, Background Sync, banner) | web `features/terreni/offline/*` | Reused as is |
| Caps (`CAP`) and order (`ORDER`) rules, override with a reason, audited | `shared/terreni-progress.ts:821-913`, `terreni-kulm.ts:526-614` | Become checks `sasia` and `radha` |
| Engine | `applyLines` / `applyRoofLines` | **Incremental**: an approval applies its lines once to the stored totals; nothing is re-summed. So "use the accepted quantity" is a contained change at approval time. |
| 7-day rate | `terreni-state.service.ts:328-369` | Feeds check `ritmi`; must read the accepted quantity |
| Supersedes link and check constraint | `TerreniReport.supersedesReportId` | Already in the schema |
| Audit (append-only, trigger) | `TerreniAudit` | Every decision and correction is written here |
| Daily "no report today" job (17:05, Europe/Belgrade) | `terreni-reminders.service.ts` | Already counts any report dated today, so a no-work report counts with no change |
| Signed photo links (1 h, HMAC, bytes proxied by the API) | `photoUrl()`, `UrlSigner` | The PDF embeds the bytes on the server, so no link is ever made public |
| Server PDFs with pdfkit | `reports.service.ts` (weekly), `projects/stage-pdf.ts` (navy band) | The report and day PDFs reuse `stage-pdf`'s letterhead. No new dependency. |
| Review drawer, report row, Raportet tab, phase card | web `ReviewPanel.tsx`, `ReportRow.tsx`, `RaportetTab.tsx`, `PhaseTab.tsx:1321` | With the flag on they open the new sheet; with it off nothing changes |

## 4. What changes

### 4.1 Data (one migration, additive)

**`TerreniReport`**: new columns, all added empty first.
- `reportNo` (Int) with `@@unique([projectId, reportNo])`.
- `crewCount`.
- `problemLevel` (enum `NONE / NOTE / BLOCKING`), backfilled from `hasProblem`; `hasProblem` is kept and still written.
- `isNoWork` + `noWorkReason` (enum `SHI / MATERIAL / EKIPI / VENDIM / TJETER`).
- `autoChecks` (Json).
- `openedById` / `openedAt`.
- `submittedLate`.

**The number counter:** a new column `TerreniBlueprint.reportSeq` (one blueprint per project), taken with `UPDATE … RETURNING` inside the submit transaction. That makes numbers permanent and never reused, even when two reports arrive at once.

**Backfill:** numbers per project in the order `reportDate, submittedAt, id`. It is written as plain SQL in the migration, so it can be reproduced, and it skips rows that already have a number, so running it twice changes nothing.

**`TerreniReportLine`:** `qtyAccepted` (Decimal, null = as reported), `correctionReason`, `unitLabels` (text[]). The existing `tableLabel`, `segmentIndex` and `stringLabels` stay filled, because the Harta reads them.

**`TerreniReportPhoto`** (not in the spec, needed by it): `projectStepId` and `unitLabel`, both optional. Without them the `fotot` rule ("one photo per sub-phase") and the canvas captions ("8.10.1 · INV-07") cannot be built. Old photos stay without them and still count toward the report's total.

**`TerreniBlueprint`:** `reportDeadline` ('HH:mm', default '17:00'), per spec §10 #4.

**Constraints:**
- `qtyAccepted >= 0`.
- `NOT isNoWork OR noWorkReason IS NOT NULL`.
- The existing line rule `qtyDelta > 0 OR checkDone` stays.

Nothing is dropped, renamed or truncated, and a production backup comes first.

### 4.2 Server

- **Checks:** one pure module, `shared/terreni-checks.ts`, computes the six checks from the report, the template and the accepted history. It runs on submit (stored in `autoChecks` and returned as warnings), on check, and when a waiting report is opened.
  - Decided reports keep what was stored.
  - Old reports keep none ("show empty, never invent").
- **Decisions:** `review` gains `APPROVED_WITH_CORRECTION`, sending per line `{lineId, qtyAccepted, reason}`. The accepted quantity must be between 0 and the reported one. Both numbers are audited, and the status is `APPROVED`.
  - The lines go into `applyLines` with `qtyAccepted ?? qtyDelta`.
  - The units removed by a correction do not mark the Harta.
- **Idempotent decision:** today a second decision gets a 409. With the flag on, the same decision sent again returns the first result (200), and a different one still gets the 409.
- **Overrides by role (spec §7):** today an assistant engineer can override a cap or the order. With the flag on, only admin and engineer can.
- **Reporter scoping (spec §7):** today a reporter can open other reporters' reports on the same project. With the flag on, he sees only his own.
- **Blocking problem:** notified on submit to engineers, owners and admins (today a problem is notified only on approval). On approval the problem is opened as today.
- **New endpoints:**
  - `GET /terreni/review-queue` gains the group, the worst check and the waiting time.
  - `GET /terreni/archive?day=` (one work day, grouped by project, plus "Pa raport").
  - `GET /terreni/archive/month?month=` (calendar counts and dots).
  - `POST /terreni/reports/:id/open` (marks it opened).
  - `GET /terreni/reports/:id/pdf` and `GET /terreni/archive/pdf?day=`.

### 4.3 Web

All of it sits behind the flag. With the flag off, the current screens render unchanged.

- **`ReportSheet`**: one component for review, the drawer, the archive and the decided view. Sections 1–7 as on canvas pages 1 and 3.
- **Për shqyrtim:** a split view (queue ≤ 440 px on the left, sheet on the right; on a phone the queue is the page), with the three groups and filter chips. After a decision the next report opens.
- **Arkivi i raporteve:** a third tab, `?tab=arkivi&dita=`, with the calendar and the "Rregulli i raportit" card.
- **The form, rebuilt:** unit grids, photos per sub-phase, crew stepper, three problem levels, a no-work day, the summary line. It is a page on the phone and a modal on desktop, and it reuses the offline queue.
- **Reporter home:** confirmation card with the 3-step tracker, *Duhet korrigjuar*, *Raportet e mia*.
- **`/terreni/raportet/:reportId`:** the permanent link. The old `/terreni/shqyrtim/:id` keeps working.

## 5. Units: what can be tapped

The canvas counts quantities from taps ("Sasia numërohet vetë"). The units that exist today:

| Phase (ground) | Unit records today | Proposal |
|---|---|---|
| 8.3 Konstruksioni (F3.2–F3.6) | Tables A1…C12 | Tap tables, 1 tap = 1 table |
| 8.3 F3.1 Pilat | none (pila per table not stored) | Keep a number, tagged with the tables tapped |
| 8.4 Panelet (F4) | Tables | Tap tables, quantity = that table's panels (total panels ÷ tables), editable |
| 8.5 Inverterët, **8.10 Lidhjet** (F5.x, F10.1–2) | **none** | **INV-01…INV-n from the project's quantity `invertere`.** Nothing stored except the labels on the lines; "done" = accepted in an earlier report |
| 8.8 Senzorët | none | S-01…S-n from `senzore`, the same way |
| 8.2 Rrethoja, 8.6/8.7 Kanali (metres) | 50 m segments (8.6/8.7); none for 8.2 | Segments keep the existing picker with the "already accepted" rule; 8.2 stays a number |

| Phase (roof) | Unit records today | Proposal |
|---|---|---|
| 7.2 Konstruksioni | Fields A, B… | Tap fields (as today's picker) |
| 7.3 / 7.4 / 7.5.5 | Strings INV1-S03… | Tap strings (as today) |
| 7.5 other inverter sub-phases | Inverters from the strings' `inverter` numbers | INV1…INVn |

Check-only sub-phases (e.g. 8.10.3) stay check boxes, and checklist phases (8.1, 8.11, 7.6) show their steps as check boxes. This keeps the database as it is for inverters and sensors; only the labels are stored. It depends on the project's `invertere` / `senzore` quantity being filled in, and where it is missing, the form falls back to a number field.

## 6. Feature flag and rollout

`TERRENI_RAPORTI_V2` (API env, read per call), sent to the web as `me.raportiV2`.

**With the flag off:**
- The submit and review behave as today.
- The new columns are still written (number, problem level), so turning the flag on later finds complete data.
- Every screen is today's.

**With the flag on:** everything above applies.

The migration is the only part that runs regardless of the flag. It is additive and comes after a backup.

## 7. Tests

The spec's 23 tests (§8) map as follows:

- Migration, checks, decisions, archive and access → **integration tests**, a new file `terreni-raporti.int-spec.ts` on a throwaway database.
- The six checks and the accepted-quantity engine → **unit tests** in `shared/terreni-checks.spec.ts`.
- Form taps, quantity from taps, offline once → **vitest** for the pure parts, plus a Playwright tour (desktop and 390 px).
- The real Android phone and the installed iPhone PWA (test 19) → you'll need to try them; I'll write the steps.

The existing progress tests stay unedited (rule A-2):
- `terreni-progress.spec.ts`, `terreni-kulm.spec.ts`, `terreni-flow`, `terreni-kulm`, `terreni-access`.

The existing 409-on-second-review test keeps passing, because it runs with the flag off.

## 8. Questions (please answer before step 1)

1. **Units for ground inverters and sensors (§5):** derive INV-01…INV-n from the project's quantity, with no new table. Approve? The alternative is a stored inverter list with names per project (more work, and needed only if inverters have real names).
2. **The no-work day:** a report today belongs to a phase (the column is required).
   - **Proposal:** a no-work report is attached to the phase the reporter has in work, and shown in the archive as *Ditë pa punë* for the whole project.
   - **Alternative:** make the phase optional on the report. That touches every place that reads a report's phase, so it is riskier.
3. **Photo per sub-phase:** OK to add the two optional columns on photos (§4.1), which the spec does not list but needs?
4. **Assistant overrides and reporter scoping:** the spec narrows two things that work today (§4.2). Under the flag only, as proposed?

The spec's own open decisions (§10, for Rroni and Edon) are not needed until step 3, and I'll build with the spec's assumptions meanwhile:
- *Mirato me korrigjim*: yes.
- Units compulsory where they exist.
- 8.10 = AC **and** DC.
- 17:00 as a project setting.
- No approval without opening.
- No measured values.
- Rroni and Agoni may correct.
- The five reasons.
- One photo per quantity sub-phase.
- Besi reads the archive.

## 9. Files to touch

**API (`apps/api/`):**
- `prisma/schema/terreni.prisma`
- one migration `2026120x_terreni_raporti`
- `src/modules/terreni/`: `terreni-reports.service.ts`, `terreni-state.service.ts`, `terreni-access.ts`, `terreni.controller.ts`, `dto/terreni.dto.ts`, `shared/terreni-types.ts`
- new: `shared/terreni-checks.ts`, `terreni-archive.service.ts`, `terreni-report-pdf.ts`
- the shared copy script keeps web and API types identical
- tests: `test/integration/terreni-raporti.int-spec.ts`

**Web (`apps/web/src/features/terreni/`):**
- new: `components/report-sheet/*`, `pages/ArchiveTab`, `components/report-form-v2/*`, `ReviewSplit`
- changed: `TerreniListPage.tsx` (third tab, flag), `ReviewPanel.tsx`, `RaportetTab.tsx`, `PhaseTab.tsx`, `ReporterHomePage.tsx`, `routes.ts`, queries and mutations

**Docs:** `rls-matrix.md` (as the access matrix enforced in the API), `01-build-report.md`.
