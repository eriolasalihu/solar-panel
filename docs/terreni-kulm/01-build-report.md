# Terreni · Projekte në kulm — build report

19 Nov 2026 · branch `feat/terreni-kulm` · nothing committed, nothing pushed, production untouched.

## 1. What was built

Roof projects now open in Terreni like ground projects, behind the flag `TERRENI_KULM_V1`. With the flag off, everything looks as it did before.

- **Template `kulm-v1`** seeded from `blueprint-kulm.json`: 13 phases, 41 sub-phases, 54 checks, 33 proposed steps, 7 permit steps. Running the seed twice changes nothing.
- **Template per project type.** `KULM` and `FABRIKE` get the roof template, `TOKE` the ground one, `SHTEPI` the notice "Fazat për shtëpi: në përgatitje". The types are read from the template row, not from constants in the code.
- **Fields and strings** (the roof's Harta model): generated when the phases are opened, from the roof configuration. Strings are named `INV1-S03`.
- **Progress rules** inside the existing engine: `steps`, `guide_checklist`, `unit`, `unit_first_step`, `avg_steps`. The gate opens after phases 5 and 6.
- **Order rules** (warn on submit, enforced on approval, override with a reason, audited): clamps and inspections after the field's U-profiles; DC cables after 7.2.4 and 7.2.5; panels after the string's DC cable; Voc on a full string; connection after Voc.
- **Permit track "Leja dhe kyçja"**: 7 steps per project, never part of the progress.
- **Screens:** list page, project header, phase rail, Faza tab (the six additions), sub-phase window, Harta, Plani, report form, "Fazat e punës" tab.
- **54 roof sketches**, found by template + id: `<Sketch template="kulm-v1" id="F2.1" />`.

The demo project reproduces the reference numbers on the running local app: project 64% with 7 of 13 phases done; 7.2 at 1.368 / 2.052 (67%); 7.3 at 19 / 57 (33%); 7.4 at 198 / 1.026 (19%) with 48 panels a day → 10 Dec, 1 day after the plan; 7.5 at 16%.

## 2. Decisions taken (spec defaults and my proposals)

You said to continue, so I built the spec defaults for §9 and my proposals for the open questions of the discovery note. Each is easy to change.

| Question | Built |
|---|---|
| House roofs | Keep a notice, no phases |
| 7.2.3 title | As in the document, with the Pyetje tag |
| Unit of construction progress | U-profiles for mounting, fields for the rest |
| Metal trays | At 7.5.4, as in the document |
| 7.5 | No fixed order, average of the 11 sub-phases |
| 7.7 and the permit track | No block; the card only informs |
| Who reports / approves | Same roles as ground |
| Order rules | Warn on submit, enforce on approval, override with a reason |
| Demo project | Local seed and tests only, not in production |
| Starting a roof project | A window asks for fields, strings per field, inverters, panels per string, U-profiles, metal trays |
| Project stage | Roof phases move the 5-stage project like ground ones do (7.1 done → Instalimi, 7.7 done → handover) |
| Photos | 1 per report in every roof phase |
| Sketch dev page | Skipped (it does not exist in the app) |

## 3. Migration

One migration, additive only: `apps/api/prisma/migrations/20261119160000_terreni_kulm/`.

- New nullable or defaulted columns on `TerreniTemplate`, `TerreniTemplatePhase`, `TerreniTemplateStep`, `TerreniBlueprint`, `TerreniReportLine`.
- New tables `TerreniRoofField`, `TerreniString`, `TerreniPermitStep` and the enum `TerreniPermitStatus`.
- No drop, no rename, no change to existing rows.

It is applied to the **local** database only. Backup taken before it: `~/backups/acsolar-before-terreni-kulm-20261119-161116.dump`.

**Production:** the migration and the template seed run in the Render build when this branch is merged to `main`. Take a Neon backup branch before merging. The seed only adds the roof template; roof rows stay locked until the flag is on.

## 4. Files

**API (`apps/api`)**
- New: `src/modules/terreni/shared/terreni-kulm.ts` (roof JSON types, fields and strings, order rules), its test `terreni-kulm.spec.ts`, `prisma/seeds/seed-terreni-kulm.ts`, `prisma/seeds/seed-terreni-kulm-demo.ts`, `test/integration/terreni-kulm.int-spec.ts`, the migration.
- Changed: `prisma/schema/{terreni,projects,users}.prisma`; `shared/terreni-progress.ts` and `terreni-types.ts`; `terreni-template.service.ts`, `terreni-state.ts`, `terreni-state.service.ts`, `terreni-projects.service.ts`, `terreni-reports.service.ts`, `terreni-stage-links.ts`, `terreni.controller.ts`, `dto/terreni.dto.ts`; `seed-terreni-blueprint.ts` (also runs the roof seed), `seed-terreni-demo.ts` (one export), `scripts/sync-terreni-shared.mjs`, `scripts/test-integration.sh`, `package.json`, `.env.example`.

**Web (`apps/web/src/features/terreni`)**
- New: `components/RoofHarta.tsx`, `RoofPhaseParts.tsx`, `RoofPlanParts.tsx`, `RoofStartModal.tsx`; `sketches/sketches-kulm.ts`; `shared/terreni-kulm.ts` (synced copy).
- Changed: `pages/TerreniListPage.tsx`, `pages/TerreniProjectPage.tsx`; `components/PhaseTab.tsx`, `PhaseRail.tsx`, `ProjectHeaderCard.tsx`, `StepDetailModal.tsx`, `HartaTab.tsx`, `PlaniTab.tsx`, `ReportForm.tsx`, `BlueprintTab.tsx`, `RoofNoticeModal.tsx`, `phaseText.ts`, `reportable.ts`, `ui.tsx`, `index.ts`; `sketches/Sketch.tsx`, `sketches/index.ts`; `api/*`, `queries/*`, synced `shared/*`.
- Outside the feature: `components/users/WorkerFormModal.tsx` (reporters can be put on roof projects).

New routes: `GET /terreni/template?code=kulm-v1`, `PATCH /terreni/projects/:id/permit/:code`. `POST …/blueprint` takes a `roof` block; report lines take `fieldLabel`, `stringLabels`, `vocLabels`.

## 5. How to run locally

```
cd apps/api
npm run seed:terreni              # ground + roof templates
npm run seed:terreni:kulm:demo    # the three demo roofs (…:remove takes them out)
# apps/api/.env: TERRENI_KULM_V1=true   (already set on this machine)
```

Demo reporters: Fatos `+38344100011`, Arben `+38344100012`, PIN `1234`.

## 6. Test results

| Suite | Result |
|---|---|
| API unit tests (`npm test`) | 160 passed. The 31 existing ground engine tests are unedited; 34 are new roof tests (the §5 fixtures to the percent, each order rule) |
| API integration (`npm run test:integration`) | 58 passed. The 45 existing tests are unedited; 13 are new roof tests |
| Migrations match the schema | Yes (checked by the integration script) |
| Web type-check, eslint, prettier | Clean |
| Web tests (`npm test`) | 131 passed |
| Web `lint:colors` | Fails on 3 files in `components/logistics` and `components/projects`; it failed the same way before this work |

Spec §7, test by test:

1. Ground tests unchanged — pass.
2. Seed counts and idempotence — pass.
3. Instantiate per type — pass.
4. Progress fixtures — pass.
5. Order rules: warn, enforce, audited override — pass.
6. Access on the roof project and the new routes — pass.
7. End to end: "+114 U-profila · Fusha B" approved → 1.368 / 2.052 → Harta updated → audit row — pass, at API level. The offline resend is tested as "the same report sent twice is saved once"; I did not run a browser offline test.
8. Visual check — see §7.

One thing to know: the roof integration file failed once in seven runs with a 404 on reading the project, and I could not reproduce or explain it. The test now prints the server's message if it happens again.

## 7. Differences from the reference screens

Checked in the browser against the local app: the list, Faza 7.2, Harta 7.4 and Plani by screenshot; Faza 6, 7.1, 7.4, 7.5 and "Fazat e punës" by their rendered text. **Not opened in the browser:** the sub-phase window, the report form with the field and string pickers, the "Fillo fazat e punës" window and the permit edit window. They compile and their API calls are covered by tests, but nobody has looked at them yet.

Content and order match, with these differences:

- **Progress card wording** stays as on ground pages ("mesatarja e 7 ditëve të fundit", "Sipas ritmit, faza mbaron brenda planit"). The reference words it slightly differently ("7 ditët e fundit", "1 ditë para planit"). The spec says to reuse the ground card, so I did not fork the text.
- **Report line labels** name the sub-phase by number ("7.2.2 · Fusha B") where the reference uses a short name ("Fundoret · Fusha B").
- **Report counts** differ: the demo has 23 reports, the reference shows 9.
- **The 19 Nov report of 7.2** is approved in the demo; the reference shows it as "Dërguar" while already counting it in 1.368. The demo's three reports "për shqyrtim" are other ones, and one of them shows the order warning on purpose.
- **Planner bar of 7.4** does not print "parashikimi 10 dhj · +1 ditë"; the planner is the existing one, unchanged.
- **Harta cards** sit two or three a row depending on the window width.

## 8. Known gaps

- "+ Shto hap" answers "vjen në raundin tjetër", like "Shto nënfazë" on ground.
- Panele, stringje and fusha cannot be changed after the phases are opened. U-profila, inverterë and kanale metalike can.
- On the project profile, a stage step ticked from Terreni is labelled with the ground phase name, also on roof projects.
- A project changed from ground to roof while its ground phases are open but not started cannot open roof phases; it says so.
- The mock adapter (`VITE_TERRENI_API=mock`) has ground data only.

## 9. Switching `TERRENI_KULM_V1` on in production

1. Check the type of every non-ground project. All of them are `KULM` by default, including ones that are really houses; set those to "Në kulm · shtëpi" first.
2. Take a Neon backup branch.
3. Merge `feat/terreni-kulm` to `main`. The Render build applies the migration and seeds both templates.
4. In Render, set `TERRENI_KULM_V1=true` on the API service and redeploy.
5. Open a roof project, press "Fillo fazat e punës", enter the roof configuration.

To switch off: remove the variable and redeploy. Roof rows go back to the notice; no data is lost.
