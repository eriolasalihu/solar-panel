# Terreni · API contract (`/terreni`)

The REST surface of the ground-projects module on the current stack
(NestJS + Prisma + Neon + the app's JWT login). SPEC §4.4's RPC functions
are endpoints here; the UI's reads are listed with them. Both streams
compile against the same code:

| What | Where |
|---|---|
| Response / request types | `apps/api/src/modules/terreni/shared/terreni-types.ts` (copy: `apps/web/src/features/terreni/shared/`) |
| Progress engine (pure) | `…/shared/terreni-progress.ts` — the server writes progress with it, the web reads with it |
| Blueprint helpers, labels | `…/shared/terreni-blueprint.ts` |
| DTOs (class-validator) | `apps/api/src/modules/terreni/dto/terreni.dto.ts` |
| Controllers (routes, guards) | `terreni.controller.ts` (office), `terreni-my.controller.ts` (reporter) |
| Services | `terreni-template.service.ts`, `terreni-projects.service.ts`, `terreni-reports.service.ts`, `terreni-reporters.service.ts` (phone + PIN logins), `terreni-reminders.service.ts` (17:05); `terreni-state.service.ts` reads rows into the engine and the views |
| Access | `docs/terreni-toke/access-matrix.md`, `terreni-access.ts`, `terreni.guard.ts` |
| Web adapter | `apps/web/src/features/terreni/api/TerreniApi.ts` (`mock`, `http`) |

## 0. Conventions

- **Base path** `/terreni`; `Authorization: Bearer <token>` on everything but
  the two signed/public routes. The global `ValidationPipe` whitelists DTO
  fields and refuses unknown ones (400).
- **Errors** are the app's: `{ statusCode, message, error }`, `message` in
  Albanian as written here, shown by the web as it is. 400 bad input, 403
  access, 404 not found, 409 a rule of the data (already reviewed, cap /
  order without override, a target below what is done, the gate closed, a
  phase done or not applicable).
- **Dates**: `reportDate`, plan dates, `today` are ISO days in
  `Europe/Belgrade` (`"2026-11-09"`); instants are UTC ISO strings.
  `today` is computed on the server (`todayIso()`); the engine never reads
  the clock.
- **Codes**: phases `P1…P7`, `F1…F12`; steps `F3.1`; options `kontejneri`,
  `rrethoja`, `trafostacioni`; quantity keys `panele, tabela, pila,
  invertere, kanale, rrethoja, senzore, stringje` (the template's
  `quantityKeys`). Never other names.
- **Quantities** are numbers (metres may have 2 decimals). The client sends
  **deltas**; the server owns `doneQty`, `pct`, status, rate, forecast.
- **Transactions**: every write is one Prisma transaction (tagged for the
  undo system by `PrismaService`), the live event is emitted after commit,
  the notification rows are written inside it.
- **Audit**: the actions marked *audited* append a `TerreniAudit` row
  `{ projectId, tableName, rowId, action, actorId, before, after }`.
- **Live events** (`GET /terreni/events`, SSE): `report.submitted`,
  `report.reviewed`, `phase.updated`, `plan.updated`, `problem.updated`,
  with `{ projectId, reportId?, phaseCode? }`; a web screen refreshes its
  queries on them.
- **Pagination**: `cursor` strings, `limit` capped (reports 50, audit 200).

## 1. Me and the template

### `GET /terreni/me` → `TerreniMe` · read (reporters too)

```json
{ "user": { "id": 7, "fullName": "Rroni" }, "access": "INXHINIER",
  "capabilities": { "read": true, "report": true, "review": true, "manage": true, "audit": false },
  "projectId": null, "today": "2026-11-09" }
```
A reporter gets `projectId` = his one project (or `null` with no membership).

### `GET /terreni/template` → `TemplateView` · read (reporters too)

The active template `toke-v1`: `phases[19]` with `steps`, `checks` (each
check with `status: propozim | miratuar | fshire`, `decidedBy`), `options`
with `affects` (`"8.2 Rrethimi i parcelës", "7.2", "8.1.4"`…), `sections`,
`quantityKeys`. Cached by the web for the session. 404
`Blueprint-i "Projekte në tokë" nuk është ngarkuar ende (npm run seed:terreni).`
when the seed never ran.

### `POST /terreni/template/checks/:checkId/decide` · manage · audited `template_check.decided`

Body `{ "status": "MIRATUAR" | "FSHIRE" }` → `TemplateCheckView`. MIRATUAR
makes the check a gate for every project on the template (a phase closes
only when all MIRATUAR checks are ticked); FSHIRE hides it everywhere
(never deleted). Errors: 404 `Kontrolli nuk u gjet`; 409
`Kontrolli është vendosur tashmë (miratuar më 9 nën 2026)` when decided
twice with the same status (a different status is allowed: Rroni changes
his mind).

## 2. Lists

### `GET /terreni/projects` → `ProjectList` · read

Every project of the company (all mount types), newest activity first:

```json
{ "today": "2026-11-09",
  "rows": [ { "id": 101, "code": "PRJ-2026-007", "title": "Parku Solar Drenas", "location": "Drenas",
              "client": "Investitor privat", "contractor": "Nënkontraktori A", "capacityKw": 1220,
              "capacityLabel": "1.22 MWp", "mountType": "TOKE", "mountTypeLabel": "Në tokë", "hasBlueprint": true,
              "progress": { "pct": 0.5235, "phasesDone": 9, "phasesApplicable": 19,
                            "phasesInProgress": [ { "code": "F3", "nr": "8.3", "shortTitle": "Montimi i konstruksionit", "section": "terren" } ],
                            "nextPhase": { "code": "F3", "nr": "8.3", "shortTitle": "Montimi i konstruksionit", "section": "terren" },
                            "gateOpen": true },
              "openProblems": 2,
              "lastReport": { "id": "5d0a…0001", "reportDate": "2026-11-09", "submittedAt": "2026-11-09T15:40:00.000Z", "status": "SENT" },
              "hasReportToday": true, "isLive": true },
            { "id": 103, "title": "Fabrika Ferizaj", "mountType": "FABRIKE", "mountTypeLabel": "Në kulm · fabrikë",
              "hasBlueprint": false, "progress": null, "openProblems": 0, "lastReport": null, "hasReportToday": null, "isLive": true } ],
  "summary": { "total": 4, "toke": 2, "kulm": 2, "withProblems": 1,
               "withoutReportToday": [ { "id": 101, "title": "Parku Solar Drenas" } ], "reviewQueue": 3 } }
```
`hasReportToday` is `null` for roof projects and for ground projects whose
gate is closed ("Ende në zyrë"); `withoutReportToday` lists ground projects
with an open gate, a field phase `ne_pune` and no report dated today
(the "Ende pa raport sot (afati 17:00)" banner). `capacityLabel`:
`≥ 1000 kW → "1.22 MWp"`, else `"600 kWp"`. `mountTypeLabel` is
`MOUNT_TYPE_LABELS[mountType]`; the web may append the site type
("Në kulm · depo") itself. `isLive` = outcome OPEN.

### `GET /terreni/review-queue` → `ReviewQueue` · review

SENT reports of every project, newest first, each a full `ReportView` plus
`reporterLabel` ("Fatos · nënkontraktori") and `lineLabels` (`"+14 pila"`,
`"+2 tabela beams"`, `"✓ 8.6.1"`). `ReportView.warnings` carries the cap /
order warnings as the report stands **now** (recomputed on read, since
another report may have been approved since it was sent).

## 3. One project

### `GET /terreni/projects/:projectId` → `ProjectDetail` · read

Everything the blueprint view needs in one call: `project` (header),
`blueprint` (options, quantities, note, blocks, workdays, dates,
`derived.pilesPerTable`, `derived.panelsPerTable`), `progress`
(`ProjectProgress` from the engine: `pct`, `phasesDone/Applicable`,
`phasesInProgress`, `gateOpen`, `para…`, `terren…`, `phases[]`), `phases[19]`
(`PhaseView`: the template fields, `status`, plan / actual dates,
`responsible { text, isProposal, user }`, `progress` (`PhaseProgress`:
`doneQty`, `target`, `pct`, `remaining`, `rate7d`, `forecastDate`,
`forecastLate`, `daysLate`, `isLate`, `canMarkDone`, `blockers[]`, per-step
progress), `steps[]` (`StepView` with the project's `title` for "Etj."
slots, `applicable`, `doneQty`, `target`, `pct`, `isDone`), `checks[]`
(project checks with `proposalStatus`; FSHIRE ones are left out),
`openProblems`, `reportsCount`, `lastReportAt`), `problems[]`, `members[]`,
`reportsCount`, `hasReportToday`. A roof project answers with
`blueprint: null, progress: null, phases: []` — the web shows the
"Fazat për kulme: në përgatitje" notice. A ground project without a
blueprint answers the same with `project.mountType = "TOKE"` so the web
offers "Fillo fazat e punës" (→ instantiate).

Rate: `rate7d` = approved quantity of the phase's progress unit in the last
7 calendar days ÷ distinct report days (sequential phases: the lines of
the **last** unit step — F3.6, F5.3, F7.7; others: the phase-level lines).
Forecast: the N-th project workday **after** today, N = ⌈remaining ÷ rate⌉
(Drenas F7: 790 m at 30 m/day = 27 workdays → 2026-12-10, five days after
the plan: the red banner).

### `GET /terreni/projects/:projectId/harta` → `HartaView` · read

`tables[]` (`A1…C12`: `structureStep 0–6`, `panelsMounted`,
`clampsChecked`), `trench` (`totalM`, `segmentLength 50`, `openM`,
`layersM[7]` = metres of F7.1…F7.7, `segments[]` with `isOpen`,
`layersDone 0–7`), `blocks`, `panelsPerTable`, `pilesPerTable`. The web
draws the F3 grid from `structureStep`, the F4 fill from `panelsMounted /
panelsPerTable` and the green dot from `clampsChecked`, the F6/F7 rows from
`openM` / `layersM` (partial segments) and `segments` (full ones).

### `POST /terreni/projects/:projectId/blueprint` · manage · 200

Body `InstantiateInput` (all optional: `quantities`, `quantitiesNote`,
`blocks`, `options`, `workdays`, `fieldStart`, `plannedEnd`) →
`ProjectDetail`. Creates in one transaction: `TerreniBlueprint`, 19
`TerreniPhase` (status PLANIFIKUAR, or NUK_APLIKOHET where an option is
off), 51 `TerreniStep`, the project checks of every check that is not
FSHIRE, the tables from `blocks` (`tablesFromBlocks`), the segments from
`quantities.kanale` (`segmentsFromLength`). **Idempotent**: a project that
already has a blueprint answers 200 with it, unchanged. Errors: 409
`Fazat e punës në tokë vlejnë vetëm për projekte në tokë. Ndryshoni llojin e
montimit.` for a non-TOKE project; 400 `Sasia "x" nuk njihet.` for a key
outside `quantityKeys`; 400 `Sasia "pila" duhet të jetë numër jo negativ.`
Audited `blueprint.instantiated`. Event `plan.updated`.

### `PATCH /terreni/projects/:projectId/options/:key` · manage · audited `option.set`

Body `{ "value": false }` → `ProjectDetail`. Flips the phases of that
option between PLANIFIKUAR / NE_PUNE and NUK_APLIKOHET; **never touches a
KRYER phase** (it stays done but leaves the counts while the option is
off); steps of the option become not applicable through the engine. Turning
it back on restores every quantity. 400 `Opsioni nuk është i vlefshëm`.
Event `plan.updated`.

### `PUT /terreni/projects/:projectId/quantities` · manage · audited `quantities.set`

Body `{ "quantities": { "panele": 2080, … }, "note": "Nga lista e materialeve (faza 5.4) …" }`
→ `ProjectDetail`. Keys ⊆ `quantityKeys`, numbers ≥ 0 (the database checks
it too); **keys not sent keep their value** (the form may send one input).
`note` left out keeps the note, `null` clears it. A target below what is
already done is refused: 409
`Sasia e re për "tabela" (30) është më e vogël se sa është kryer te faza 8.3 (32).`
(and the same per step: `… te 8.3.6 (12)`). A change of `kanale` regenerates
the trench segments, keeping the layers of the ones that stay. Event
`plan.updated`.

### `PUT /terreni/projects/:projectId/blocks` · manage

Body `{ "blocks": [ { "id": "A", "tables": 14 }, … ] }` → `HartaView`.
Regenerates the tables; a table that would disappear while it has progress
(`structureStep > 0` or panels) is refused: 409
`Tabela B14 ka punë të raportuar; zvogëloni bllokun vetëm pasi të korrigjohet raporti.`
The sum of tables should equal `quantities.tabela`; a difference is
answered as a warning in the detail (`blueprint.warnings`:
`"Blloqet kanë 42 tabela, sasia e projektit thotë 40."`), not refused.

### `PATCH /terreni/projects/:projectId/plan` · manage · event `plan.updated`

Body `PlanInput`: `workdays` (ISO weekdays, 1–7), `fieldStart`,
`plannedEnd`, `phases: [{ code, planStart, planEnd }]` (null clears). →
`ProjectDetail`. 400 `Data duhet të jetë në formatin yyyy-MM-dd`; 409
`Mbarimi i planifikuar duhet të jetë pas fillimit.`

### `PATCH /terreni/projects/:projectId/mount-type` · manage · audited `project.mountType`

Body `{ "mountType": "TOKE" }` → `ProjectDetail`. Leaving TOKE while the
blueprint has any phase past PLANIFIKUAR is refused: 409
`Projekti ka punë të raportuar në tokë: lloji i montimit nuk ndryshohet më.`
Setting TOKE does **not** instantiate by itself.

## 4. Phases, steps, checks

### `PATCH /terreni/projects/:projectId/phases/:code/status` · manage · audited `phase.status`

Body `{ "status": "KRYER" | "PLANIFIKUAR" | "NE_PUNE", "reason"?: "…" }` →
`PhaseView`. KRYER needs `progress.canMarkDone` (pct = 1 and every
MIRATUAR check ticked); with blockers the `reason` is required (override,
audited with `before/after`) — 409
`Faza nuk mund të mbyllet: Sasia nuk është arritur: 12 nga 40 tabela. Shkruani arsyen për ta mbyllur gjithsesi.`
KRYER sets `actualEnd` = today, `doneBy`, `doneReason` (the reason only
when it overrode blockers); PLANIFIKUAR / NE_PUNE reopens (clears them;
NE_PUNE keeps `actualStart`, PLANIFIKUAR clears it). KRYER on a phase
already KRYER answers 200 unchanged. 409 `Faza 8.9 nuk aplikohet për këtë
projekt.` for NUK_APLIKOHET. **Stage link** (decision 4): after KRYER the
project's stage steps in `terreni-stage-links.ts` are ticked (`P1 → 1.1,
1.2`, `P2 → 2.1`, `P6 → 3.2–3.4`, `F1 → 4.1`, `F3 → 4.2`, `F4 → 4.3`,
`F5 → 4.5`, `F10 → 4.4`, `F12 → 4.6, 5.2, 5.3`), each as a history line
"U shënua nga Terreni: 4.2 Struktura", and the project moves forward to
the furthest step's stage through `ProjectsService.changeStageIn(tx, …)`
**in the same transaction** (forced, reason "Nga Terreni: faza 8.12
Komisionimi"); 5.3 wins the deal (`syncOutcomeFromHandover`). Never
backwards, never unticks. The stage steps show
`fieldSource: "Terreni faza 8.3 · Montimi i konstruksionit"`. Event
`phase.updated`.

### `PATCH /terreni/projects/:projectId/phases/:code` · manage

Body `PhasePatchInput` (`responsibleText`, `responsibleUserId`, `notes`,
each optional, null clears) → `PhaseView`. A `responsibleText` set by hand
turns the "Propozim" tag off for that project.

### `PATCH /terreni/projects/:projectId/steps/:code/done` · review

Body `{ "isDone": true }` → `StepView`. Check steps only (office phases,
F1.x, F6.1/2, F10.3, F11.x): 409
`Nënfaza 8.3.1 raportohet me sasi, jo me ✓.` for a unit step. Ticking the
first step of a PLANIFIKUAR phase makes it NE_PUNE (`actualStart` = today).
A KRYER phase is closed to it: 409 `Faza 8.1 është e kryer: hapeni përsëri
për ta ndryshuar.` (reopen first). Event `phase.updated`.

### `PATCH /terreni/projects/:projectId/steps/:code/title` · manage

Body `{ "title": "Porosia e kabllove" }` → `StepView`. Only
`isEditableSlot` steps (6.4, 8.11.5): 409
`Vetëm nënfazat "Etj." mund të riemërohen.` The template keeps "Etj.".

### `PATCH /terreni/checks/:checkId` · review

`checkId` is the **project** check id (`CheckView.id`). Body
`{ "isDone": true, "note"?: "…" }` → `CheckView`. Event `phase.updated`.

## 5. Problems, members, audit

- `GET /terreni/projects/:projectId/problems?status=HAPUR` → `ProblemView[]` · read
- `POST /terreni/projects/:projectId/problems` `{ "phaseCode"?: "F3", "text": "…" }` → `ProblemView` (201) · review · event `problem.updated`
- `POST /terreni/problems/:problemId/resolve` `{ "resolution": "…" }` → `ProblemView` · review · 409 `Problemi është zgjidhur tashmë.` · event `problem.updated`
- `GET /terreni/projects/:projectId/members` → `MemberView[]` · read
- `PUT /terreni/projects/:projectId/members` `{ "members": [ { "userId": 12, "role": "RAPORTUES" }, … ] }` → `MemberView[]` · manage. Replaces the team. A reporter who is already a RAPORTUES elsewhere: 409 `Raportuesi është tashmë anëtar i projektit "Parku Solar Klinë".` (the trigger refuses it anyway). Only `FIELD_WORKER` logins may be RAPORTUES: 400 `Vetëm raportuesit e terrenit (telefon + PIN) mund të jenë raportues.`
- `GET /terreni/projects/:projectId/audit?cursor=&limit=50` → `AuditPage` · audit. Newest first (`cursor` = the last `id`).

Audit actions written by the module: `blueprint.instantiated`, `option.set`,
`quantities.set`, `blocks.set`, `plan.set`, `project.mountType`,
`phase.status`, `phase.override`, `step.title`, `template_check.decided`
(`projectId` null), `report.approved` (`before/after` = the phase's steps
and status), `report.rejected`, `report.override` (one per overridden
line), `problem.opened`, `problem.resolved`, `members.set`, `reminder.sent`
(`rowId` `"{projectId}:{day}"`, no actor).

### The reporters' logins (replaces the old `/field/workers`) · manage

- `GET /terreni/reporters` → `ReporterView[]`: every phone + PIN login
  (`FIELD_WORKER`) with `project` (the one he is RAPORTUES of, or null),
  `contractor`, `locked` (too many wrong PINs), `lastReportAt`.
- `POST /terreni/reporters` `ReporterInput { fullName, phone, pin, contractorId?, projectId? }`
  → `ReporterView` (201). The phone is normalised ("044 777 888" →
  "+38344777888"; 400 `Numri i telefonit nuk është i vlefshëm …`; 409
  `Ky numër telefoni përdoret tashmë nga një përdorues tjetër`), the PIN is
  4–6 digits. With `projectId` he is attached as RAPORTUES at once
  (audited `members.set`). He logs in with `POST /auth/pin-login`.
- `PATCH /terreni/reporters/:id` `ReporterPatchInput` → `ReporterView`.
  `pin` sets a new PIN and lifts a lockout; `projectId` moves him to that
  project (null detaches; one project at a time); `active: false` needs
  `confirm: true`.
- `GET /terreni/staff` → `StaffPersonView[]`: the active office logins
  with their Terreni `access`, for the members picker (MBIKEQYRES /
  INXHINIER). Admins' `GET /users` is not needed for it.

## 6. Field reports

### The report (SubmitReportInput)

```json
{ "id": "7f4c1c8e-5a3b-4f6e-9d2a-1b0c8e9f7a61",
  "clientId": "a81f3e2c-phone:42",
  "phaseCode": "F3",
  "reportDate": "2026-11-09",
  "note": "Makina e ngulitjes punoi gjithë ditën në bllokun B.",
  "hasProblem": false, "problemText": null,
  "supersedesReportId": null,
  "device": { "deviceId": "a81f3e2c", "app": "terreni-pwa 1.0", "platform": "android" },
  "lines": [ { "stepCode": "F3.1", "qtyDelta": 14 },
             { "stepCode": "F3.2", "qtyDelta": 2, "tableLabel": "B7" },
             { "stepCode": "F3.3", "qtyDelta": 2 } ],
  "photos": [ { "clientPhotoId": "p1", "takenAt": "2026-11-09T14:12:00+01:00" },
              { "clientPhotoId": "p2" } ] }
```
Lines: a unit step takes `qtyDelta > 0`; a check step takes
`checkDone: true`; `stepCode: null` is a quantity on the phase itself
(F2, F4, F6, F8, F10 — never on a sequential phase); `tableLabel` /
`segmentIndex` point the Harta at the exact table or segment (400
`Tabela B99 nuk ekziston në këtë projekt.` / `Segmenti 20 nuk ekziston në
këtë projekt.` otherwise), otherwise the quantity "shpërndahet
automatikisht në tabelat e radhës". `id` is a UUID the phone makes;
`clientId` = `{deviceId}:{sequence}`, unique per reporter. A line's
`overrideReason` counts only from a login with `review` (a reporter's is
dropped). `ReportLineView.label` reads `"+14 pila · 8.3.1"`,
`"+2 tabela · 8.3.2 (B7)"`, `"+52 panele (A7)"`, `"+30 m · 8.7.1 (seg. 3)"`,
`"✓ 8.6.1"`; `reporter.roleLabel` / `reporterLabel` is the contractor's
name (`"Fatos · Nënkontraktori A"`) or `"zyra"` for staff.

### `POST /terreni/projects/:projectId/reports` (staff) and `POST /terreni/my/reports` (reporter) · report · 201

→ `SubmitReportResult`:

```json
{ "reportId": "7f4c…", "status": "SENT", "created": true,
  "warnings": [ { "code": "ORDER", "message": "Radha e detyrueshme: F3.2 30 tabela × 7 pila/tabelë = 210 pila, por F3.1 ka vetëm 196 pila.", "stepCode": "F3.2", "overridable": true } ],
  "photosExpected": 2, "photosUploaded": 0, "photosRequired": 1 }
```
In one transaction: membership / phase checks, `applyLines()` as a
**pre-check** (its overridable violations come back as `warnings`; a hard
violation refuses), the report row + lines + photo declarations
(`storagePath null`), a notification `TERRENI_REPORT_SUBMITTED` to the
reviewers (admins, Rroni, Agoni), event `report.submitted`. **Idempotent**:
the same `(reporter, clientId)` answers 201 with `created: false` and the
stored report, nothing written (the offline queue may resend freely); the
same `id` with another `clientId` is 409 `Ky raport ekziston tashmë.`
`reporterId` is always the caller.

Refusals (`message` = the engine's text; 409 for `GATE_CLOSED`,
`NOT_APPLICABLE`, `PHASE_DONE`, 400 for the rest): `GATE_CLOSED`
`Porta e terrenit është e mbyllur — puna në terren fillon pas porosisë (6) dhe piketimit (7).`;
`NOT_APPLICABLE` `Faza 8.9 nuk aplikohet për këtë projekt.`; `PHASE_DONE`
`Faza 8.2 është e kryer dhe nuk pranon më raporte.`; `UNKNOWN_STEP`
`Nënfaza F3.9 nuk ekziston në këtë fazë.`; `STEP_NOT_APPLICABLE`;
`PHASE_LEVEL_NOT_ALLOWED` `Faza 8.3 raportohet nënfazë pas nënfaze (radhë e detyrueshme), jo si tërësi.`;
`QTY_ON_CHECK` `Nënfaza F6.1 shënohet ✓, nuk raportohet me sasi.`;
`CHECK_ON_UNIT`; `EMPTY_LINE` `Çdo rresht i raportit duhet të ketë një sasi ose një ✓.`;
a future `reportDate`: 400 `Data e raportit nuk mund të jetë në të ardhmen.`;
an office phase: 400 `Fazat 1–7 nuk raportohen nga terreni.`; a reporter
on another project: 403 `Ky projekt nuk është i juaji: raportoni vetëm për projektin ku jeni anëtar.`
Warnings (overridable, do not stop the submit): `CAP`
`F3.1: 296 pila e kalon objektivin 280 pila.`, `ORDER` as above.

### `POST …/reports/check` · report · 200

Same body → `CheckReportResult { ok, errors, warnings, photosRequired }`,
nothing saved. The form calls it before sending to show the server's
warnings.

### `PUT /terreni/reports/:reportId/photos/:clientPhotoId` (and `/terreni/my/…`) · report · 200

`multipart/form-data`: `photo` (JPG, PNG, WEBP, HEIC by content, ≤ 10 MB
— 413 `Fotoja duhet të jetë deri në 10 MB`; the phone compresses to 1600 px
/ 0.8 first and reads `takenAt` from EXIF before compressing), `takenAt?`,
`caption?`. A reporter uploads to his own reports only (403 `Mund të
ngarkoni foto vetëm në raportet tuaja.`). → `PhotoUploadResult
{ photo, photosUploaded, photosExpected }`. Stores under
`terreni/{projectId}/{reportId}/{uuid}.{ext}` (disk or R2, like project
files). **Idempotent** per `clientPhotoId`: an already uploaded photo answers
200 unchanged. A photo not declared with the report is accepted and added
(`photosExpected` grows). Only while the report is SENT: 409
`Fotot ngarkohen vetëm sa raporti është i dërguar (pa shqyrtim).` Type:
400 `Fotot duhet të jenë imazhe (JPG, PNG, WEBP ose HEIC)`; size: 413.
Photos are served by `PhotoView.url`, a signed link
`/terreni/photos/:photoId/content?exp=…&sig=…` valid 1 hour (purpose
`terreni-photo`, HMAC of the photo id).

### `GET /terreni/projects/:projectId/reports?phase=F3&status=SENT&cursor=&limit=20` → `ReportPage` · read

Newest first; `nextCursor` to continue. `GET /terreni/reports/:reportId` →
one `ReportView` (a reporter: own project only). `GET /terreni/my/reports?limit=`
→ the caller's own, newest first.

### `POST /terreni/reports/:reportId/review` · review · 200 · audited

Body `{ "decision": "APPROVED" | "REJECTED", "note"?: "…", "overrides"?: [ { "lineId": 31, "reason": "Pilat e B7 numërohen nesër" } ] }`
→ `ReviewResult { report, phase, progress }`.

APPROVED, in one transaction with the phase row locked (`SELECT … FOR UPDATE`):
1. the report must be SENT (409 `Raporti është shqyrtuar tashmë (miratuar më 9 nën 2026).` — reviewing twice applies once);
2. `photosUploaded ≥ photosRequired` (1, or 3 for F7): 409 `Raporti ka 2 foto të ngarkuara; duhen të paktën 3.`;
3. `applyLines()` on the current state: a hard violation or an overridable one without an override → 409 with the message; an override is stored on the line (`overrideReason`), audited `report.override`;
4. the phase state is written (`doneQty` per step / phase, `isDone`, `status` PLANIFIKUAR → NE_PUNE, `actualStart`), the tables and segments are re-synced (`syncTables`, `syncSegments` with the report's named tables / segments first);
5. `hasProblem` opens a `TerreniProblem` on the phase, linked to the report;
6. notifications: `TERRENI_REPORT_APPROVED` to the reporter, `TERRENI_PROBLEM_OPENED` to the reviewers when a problem opened;
7. audit `report.approved` with `{ before: phase state, after }`; event `report.reviewed` (+ `problem.updated`).

REJECTED stores `reviewNote` (required: 400 `Shkruani shënimin për raportuesin.`), notifies the reporter `TERRENI_REPORT_REJECTED`, audits `report.rejected`. The report is kept; a corrected report is a new one with `supersedesReportId`. Approved reports are immutable: there is no edit or delete route; a mistake is corrected by a new report (negative quantities do not exist — the engineer adjusts quantities or reopens the phase, both audited).

## 7. The reporter home

### `GET /terreni/my/context` → `ReporterContext` · read (reporter)

`user`, `project` (header), `today`, `gateOpen`, `hasReportToday` (own
report dated today), `phasesInProgress` (`ReporterPhaseCard[]`: the field
phases NE_PUNE — the big cards with the sketch `phase.code`, `progress`,
the applicable `steps` with "deri tani x / y", `photosRequired`,
`tableLabels`, `segmentCount`), `reportablePhases` (every applicable field
phase not KRYER, for the phase select), `recentReports` (last 5, with
status chips Dërguar / Miratuar / Refuzuar). A closed gate answers
`gateOpen: false` and empty cards — the home says the field has not started.

`GET /terreni/my/project` → the same `ProjectDetail` as the office, read-only.

## 8. Live events

`POST /terreni/events/token` → `{ "token": "7.1762700000.9f…", "expiresIn": 60 }`
(reporters too); `GET /terreni/events?token=…` opens the SSE stream (401
`Lidhja për njoftimet e drejtpërdrejta është e pavlefshme ose ka skaduar`,
429 after 20 streams per user). The web's `useTerreniEvents` mirrors
`useFieldEvents`: one EventSource per tab, refresh of the `['terreni']`
queries on each event, 30 s polling while down.

## 9. Scheduled

Daily at **17:05** Europe/Belgrade (every 15 minutes after,
`TerreniRemindersService`): for each live TOKE project with an open gate, a
field phase NE_PUNE, today among its `workdays` and no report dated today,
one notification `TERRENI_NO_REPORT_TODAY` to the reviewers
(`REVIEWER_WHERE`) and the project manager, once per project per day (a
`TerreniAudit` row `reminder.sent` with `rowId = "{projectId}:{day}"` is
the once-a-day lock, written in the same transaction under an advisory
lock). `TERRENI_REMINDERS=off` (or the old `FIELD_REMINDERS=off`) and
`NODE_ENV=test` keep the timer off (seeds, tests).

Notification types: `TERRENI_REPORT_SUBMITTED` (reviewers, link
`/terreni/shqyrtim/:id`), `TERRENI_REPORT_APPROVED` /
`TERRENI_REPORT_REJECTED` (the reporter; link `/raportuesi`, or
`/terreni/:id?tab=raportet` for a staff reporter), `TERRENI_PROBLEM_OPENED`
(reviewers, link `/terreni/:id/faza/:code`), `TERRENI_NO_REPORT_TODAY`
(link `/terreni/:id?tab=raportet`). Whoever caused the change is left out.

## 10. Notes for the two streams

**Backend** (built): every write is one `$transaction` (the undo system
tags it); `TerreniStateService` maps the rows to the engine
(`TerreniTemplateService.engineTemplate()`, cached 30 s, check ids =
`TerreniTemplateCheck.id`) and to the views; `Decimal`s are numbers in the
views; `todayIso()` is `today`. The demo seed (`npm run seed:terreni:demo`)
gives the Drenas numbers (approving the "+14 pila" report makes F3.1
210/280). `PATCH /users/:id` and `POST /users` take `terreniRole`, `GET
/users` returns it. The old `FieldModule` is gone (migration
`20261112130000_remove_old_field` drops its tables); what read it now reads
Terreni: the stage summary's "Terreni" lines, the weekly report's field
counts, the search's REPORT group (`id` is the report's UUID), the
calendar's FIELD items (`/terreni/:id/faza/:code`), the trash labels.
Integration tests: `test/integration/terreni-access.int-spec.ts`,
`terreni-flow.int-spec.ts`.

**Frontend**: build on `createTerreniApi()`; `VITE_TERRENI_API=mock` runs
the prototype's data through the same engine; `shared/` is read-only (edit
in the API, `npm run terreni:sync-shared`); sketches via `<Sketch id="F3" />`;
routes in `features/terreni/routes.ts`; the report form shows
`checkReport()` warnings before `submitReport()`, then uploads photos one by
one (`uploadPhoto`, idempotent) — the offline queue stores the full
`SubmitReportInput` with its UUID and the photo blobs, and replays in that
order.
