# Terreni · Projekte në kulm — Phase 0 discovery

19 Nov 2026 · for Eriola's approval (checkpoint 1) · branch `feat/terreni-kulm`

Nothing has been changed yet. The only new files are this pack in `docs/terreni-kulm/`. No migration, no dependency, no code change.

## 1. Summary

The ground module was built to hold more than one template, but only the database is ready for it. The code above the database always assumes the ground template. The work is mostly "make the code pick the template from the project", plus the roof-only pieces the spec lists.

- **Database:** phase, step and check codes are already unique per template. A second template fits without touching the ground rows.
- **Services and engine:** they always load `toke-v1`, and the gate, the Harta, the order rules and the photo rule use ground phase codes (`P6`, `P7`, `F3`, `F4`, `F6`, `F7`).
- **Web:** every screen asks "is this project ground?" (`mountType === 'TOKE'`). Roof rows are locked there. Several labels and quantity lists are ground-only.

The pack itself is consistent: `blueprint-kulm.json` has 13 phases, 41 sub-phases, 54 checks, 33 proposed steps and 7 permit steps, as the spec says.

## 2. What is already generic (reused as is)

| Area | Where |
|---|---|
| Template tables with codes unique per template | `apps/api/prisma/schema/terreni.prisma` (`TerreniTemplate`, `TerreniTemplatePhase`, `TerreniTemplateStep`, `TerreniTemplateCheck`) |
| Project phases, steps, checks, plan dates ("Afatet e fazave") | `TerreniPhase`, `TerreniStep`, `TerreniPhaseCheck` |
| Reports, photos, problems, review, idempotent resend, offline queue | `TerreniReport*`, `terreni-reports.service.ts`, web `offline/` |
| Proposal flow (Propozim, Mirato / Fshi) and the Kontroll tag | `TerreniTemplateCheck.status`, web `ui.tsx` `Tag` |
| Roles and access (guard + capabilities read / report / review / manage / audit) | `terreni-access.ts`, `terreni.guard.ts` |
| Audit (append-only) | `TerreniAudit` |
| Rules `steps` and `unit`, caps, rate, forecast, "late", override with a reason | `shared/terreni-progress.ts` |
| Project type | `Project.mountType` enum: `TOKE`, `KULM`, `FABRIKE`, `SHTEPI` (already there) |
| Planner, team card, Raportet tab, review panel, report form shell | web `features/terreni/components/*` |

## 3. What is hard-coded to ground

### API (`apps/api/src/modules/terreni/`)
| What | Where |
|---|---|
| Only `TOKE` may start the phases | `terreni-projects.service.ts:464` (message `NOT_TOKE`) |
| Template is always `toke-v1`; one cached engine template for all projects | `terreni-template.service.ts:22, 53, 162`; `terreni-state.service.ts:171` |
| Seed accepts only 19 / 51 / 51 and writes type `TOKE` | `prisma/seeds/seed-terreni-blueprint.ts:32, 67`; `BLUEPRINT_COUNTS` |
| Gate = phases `P6` + `P7` | `shared/terreni-progress.ts:575` |
| Order rule between units (pila → tabela), keys `tabela`, `pila`, `panele` | `shared/terreni-progress.ts:282-290, 817` |
| Harta = tables and trench segments, tied to `F3`, `F4`, `F6`, `F7` | `TerreniTable`, `TerreniTrenchSegment`; `terreni-progress.ts:901-1114`; `terreni-reports.service.ts:722-733` |
| Report line place = `tableLabel` / `segmentIndex` | `TerreniReportLine` |
| 3 photos for `F7` (ground cables), else 1 | `terreni-progress.ts:1121`; `terreni-projects.service.ts:430` |
| Phase → project stage links by ground phase code | `terreni-stage-links.ts:17-47` |
| List gives roof rows no progress; type can be changed freely for roofs | `terreni-projects.service.ts:257, 866` |

### Web (`apps/web/src/features/terreni/`)
| What | Where |
|---|---|
| Roof rows locked, roof notice, amber ground-only banner | `pages/TerreniListPage.tsx:103-121, 349-352, 521-527`; `components/RoofNoticeModal.tsx`; `pages/TerreniProjectPage.tsx:184-224` |
| Template fetched without saying which one | `api/http/terreniHttp.ts:74`, `queries/useTerreniQueries.ts:58` |
| Quantity lists (panele, tabela, pila…) | `components/ProjectHeaderCard.tsx:16-24`, `components/PlaniTab.tsx:31-40` |
| Ground wording: "fazat e punës në tokë", "19 fazat", "Implementimi (8)", gate text | `ProjectHeaderCard.tsx:60`, `TerreniProjectPage.tsx`, `PhaseTab.tsx:220`, `PhaseRail.tsx:157-191`, `BlueprintTab.tsx` |
| Harta by phase code, tables and segments | `components/HartaTab.tsx:176-346` |
| Report form place picker (tables, 50 m segments) | `components/ReportForm.tsx:122-133, 409-443` |
| Sketch registry by id only | `sketches/Sketch.tsx`, `sketches/sketches.ts` |
| Reporters can be added only to ground projects | `components/users/WorkerFormModal.tsx:54` |

### Differences between the spec and the code
1. **No feature-flag system exists**, in the API or the web. I will add one small flag `TERRENI_KULM_V1`: an environment variable on the API, sent to the web with the Terreni data, so there is one switch.
2. **No dev page lists all sketches** (the spec says "add them to the existing dev page"). I will skip that page unless you want one.
3. **The roof JSON has a different shape from the ground JSON** (`checks` instead of `engineerChecks`, flat `unitCode` instead of a `unit` object, new keys). The seed needs its own reader for the roof file; the ground reader stays untouched.
4. **The progress engine exists twice** (API and a byte-identical web copy kept in sync by `npm run terreni:sync-shared`). Every engine change is made in the API copy and synced.
5. **Project type default is `KULM`.** Every project that was never set to ground counts as a roof project. With the flag on, each of them gets the button "Fillo fazat e punës"; nothing is created until an engineer presses it.

## 4. Plan: files I will touch

**API**
- `prisma/schema/terreni.prisma` + one additive migration (§5).
- `prisma/seeds/seed-terreni-blueprint.ts`: seed both templates; new roof reader; counts per file.
- `prisma/seeds/seed-terreni-demo.ts`: the demo roof project (local only, see question 9).
- `terreni-template.service.ts`, `terreni-state.service.ts`: load the template of the project; cache per template.
- `terreni-projects.service.ts`: allow the types in the template's `projectTypes`; create fields and strings; roof quantities; permit track; list rows.
- `terreni-reports.service.ts`: place by field / string; roof order rules; Harta sync for roofs.
- `shared/terreni-progress.ts`, `terreni-blueprint.ts`, `terreni-types.ts`: rules `guide_checklist`, `unit_first_step`, `avg_steps`; gate, photo rule and order rules read from the template instead of fixed codes. Ground results must not change (the existing 624-line test file stays green without edits).
- `terreni-stage-links.ts`: scope the ground links to the ground template.
- `terreni.controller.ts`, `dto/terreni.dto.ts`: new endpoints for guide steps, permit steps, roof Harta.
- `config/env.validation.ts`: the flag.
- New tests next to the existing ones (`shared/*.spec.ts`, `test/integration/terreni-kulm-*.int-spec.ts`).

**Web** (`apps/web/src/features/terreni/`)
- `sketches/`: add the roof registry; `Sketch` gets an optional `template` prop.
- `pages/TerreniListPage.tsx`, `pages/TerreniProjectPage.tsx`, `components/RoofNoticeModal.tsx`: open roof rows; notice only for types without a template; new banner text.
- `components/ProjectHeaderCard.tsx`, `PhaseRail.tsx`, `PhaseTab.tsx`, `StepDetailModal.tsx`, `HartaTab.tsx`, `PlaniTab.tsx`, `ReportForm.tsx`, `BlueprintTab.tsx`, `ui.tsx` (new tag kinds), `reportable.ts`, `phaseText.ts`.
- New small components: guide-steps card, permit-track card, roof Harta grid, field / string picker.
- `shared/*` (synced copies), `api/*`, `queries/*`, the mock.
- `components/users/WorkerFormModal.tsx`: allow reporters on roof projects.

**Not touched:** the ground template rows, Stoku, Financat, Pasqyra, Sot, Raporti javor, Kalkulo.

## 5. Migration (one, additive only — no drop, no rename)

New nullable columns:
- `TerreniTemplate`: `gate` (json), `parallelTrack` (json), `projectTypes` (list).
- `TerreniTemplatePhase`: `why`, `whyIsProposal`, `safetyNote`, `questionNote`, `progressRule`, `guideTitle`, `guideIntro`, `guideIsChecklist`.
- `TerreniTemplateStep`: `howTo` (json), `howToLabel`, `record`, `isQuestion`, `questionNote`, `conditionTag`.
- `TerreniBlueprint`: `roofConfig` (json: fields, strings per field, strings per inverter, panels per string).
- `TerreniReportLine`: `fieldLabel`, `stringLabel`.

New tables (same conventions and access rules as the ground ones):
- `TerreniTemplateGuideStep` — the 33 proposed steps.
- `TerreniGuideStep` — per project: ticked or not, who, when; also holds steps added with "+ Shto hap".
- `TerreniRoofField` — per project and field: targets, U-profiles done, end clamps, mid clamps, bolts inspected, roof inspected, clamp bolts tested.
- `TerreniString` — per project and string: name, field, inverter, DC cable laid, panels mounted, Voc measured, connected.
- `TerreniPermitStep` — per project and step K1…K7: status, date, note.

The existing column `TerreniTemplate.projectType` holds one type per template and stays as it is (`KULM` for the roof template); `FABRIKE` is covered by the new `projectTypes` list.

**Backup before the migration.** Local database `acsolar`: `pg_dump` to a file outside the repo; I will tell you the path. Production (Neon): the migration runs in the Render build when the branch is merged, so a Neon backup branch must be taken before the merge — that is checkpoint 3, and I will not merge or push without your word.

Local note: `acsolar` is built with `db push`, so I will write the migration SQL by hand-checked `migrate diff` (read-only, no shadow database) and apply locally with `db push`. Integration tests run on their own throwaway database, as today.

## 6. Open questions

Spec §9 questions for you / the engineer (the spec's default is in brackets; I will build the default unless you say otherwise):

1. Do house roofs (`SHTEPI`) use this template? [No, they keep a notice.]
2. 7.2.3: is the title "Vendosja e mesoreve"? [Keep the document title, Pyetje tag.]
3. Unit of construction progress? [U-profiles for mounting, fields for the rest.]
4. Metal trays before DC cables (7.3) or at 7.5.4? [As in the document: 7.5.4.]
5. Fixed order among 7.5.5–7.5.11, and is the average rule right for 7.5? [No fixed order; average.]
6. Should 7.7 be blocked until the technical acceptance and meter change? [No block.]
7. Who reports from the roof and who approves? [Same as ground.]
8. Order rules: hard stops or warnings? [Warn on submit, enforce on approval, override with a reason.]

New questions from the code:

9. **Demo project.** The fixtures need "Demo · Fabrika Ferizaj, 600 kWp". I plan to add it to the local demo seed and the tests only. Do you also want it (and the two other demo roofs on the reference list) in production, like "Demo · Parku Solar Rahovec"?
10. **Starting a roof project.** Fields and strings are generated from the roof configuration (number of fields, strings per field, strings per inverter, panels per string). There is no reference screen for entering it. I propose adding these four inputs to the existing "Fillo fazat e punës" window for roof projects. OK?
11. **Project stage.** On ground projects a finished phase moves the 5-stage project forward (e.g. commissioning → handover). The roof spec does not mention it. Should roof phases do the same (my proposal: 7.2 started → "Instalimi", 7.7 done → handover), or leave the stage alone for now?
12. **Photos.** Ground asks 1 photo per report and 3 for cable trenches. For roofs I will ask 1 for every phase. OK?
13. **Existing roof projects.** All non-ground projects are `KULM` by default, including ones that may really be houses. Before the flag goes on in production, someone should check the type of each project. Should I prepare the list?
14. **Sketch dev page.** It does not exist. Skip it? [I will skip.]

## 7. Build order after approval

Seed and instantiate → progress rules → Faza tab → sub-phase window → Harta → Plani → list page → tests → build report. Checkpoint 2 (migration + seed) comes first: I will show you the migration SQL and the backup path before applying it.
