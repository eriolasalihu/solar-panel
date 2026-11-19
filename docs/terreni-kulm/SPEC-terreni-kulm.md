# ACE Solar · Terreni — Roof projects ("Projekte në kulm")
## Build specification for Claude Code — v1 (19 Nov 2026)

You are extending a module that already works. The Terreni module for ground projects ("Projekte në tokë") is built and live in the ACE Solar admin app: phase rail with the gate, tabs Faza / Harta / Plani / Raportet / Fazat e punës, sub-phase window, field reports with review, the progress engine, the sketches, and the "Afatet e fazave" planner.

Your job is to add the **roof template `kulm-v1` on top of what is already built**, with the same components, the same data model and the same progress engine. Nothing that works today for ground projects may change.

Read this whole document before writing code.
- Where this document and the existing code disagree on *how* something is built (stack, naming, patterns), the existing code wins.
- Where they disagree on *what* the roof module contains, this document wins.
- Where this document and `blueprint-kulm.json` disagree, the blueprint wins.
- If you are unsure, stop and ask.

---

## 0. Inputs (this folder, `docs/terreni-kulm/`)

| File | What it is | How to use it |
|---|---|---|
| `blueprint-kulm.json` | The roof template: 13 phases, 41 sub-phases, 54 engineer-check proposals, 33 proposed phase steps, units, the gate, the parallel permit track, the engineer's open questions, a demo project with expected numbers | The **only** source of phase content. Seed from it. Never type a phase title in code. |
| `sketches-kulm.js` | 54 sketches as SVG strings (13 phases + 41 sub-phases), 4:3, keyed by the blueprint codes | Register next to the ground sketches (§6.6). Do not redraw. |
| `ui/*.html` | 18 reference screens, linked to each other (open `ui/Main.html` in a browser) | Reference for **content, order and layout** of the roof screens. |
| `ui/png/*.png` | The same 18 screens as images | Quick visual reference. |
| `docs/terreni-toke/*` (already in the repo) | The ground spec, blueprint and sketches | The pattern you extend. |

For the team (Claude Code does not need it): the same 18 screens are on a design canvas, https://claude.ai/artifact/FqAvD7icfRTUV59C5qiVJy, and the engineer's process sheets are at https://claude.ai/artifact/WHBmWMpuX6jjk69JRYwcab.

**About the reference screens.** They were built from 11 screenshots of the live Terreni pages. Colours and fonts were matched by eye, so do **not** copy their CSS. Use the app's existing tokens and components. The reference tells you what goes where and in which words; the live ground pages tell you how it looks.

Terminology: *kulm* = roof, *fusha* = a named zone of the roof (Fusha A, B, C), *stringu* = a PV string (named `INV1-S03`), *U-profili* = the short rail screwed onto the crest of the metal sheet, *fundore / mesore* = end clamp / mid clamp, *Propozim* = proposal, not in the engineer's document, *Pyetje* = open question for the engineer.

---

## 1. Mission and scope

### In scope
1. Seed the template `kulm-v1` from `blueprint-kulm.json` and let `instantiate_blueprint` (or its equivalent) create it for roof projects.
2. Roof projects open in Terreni exactly like ground projects: same list row, same project page, same tabs.
3. The roof-only additions listed in §6 (six small UI additions, one new Harta model, one new card in Plani).
4. Progress rules for roof phases (§5), inside the existing progress engine.
5. Tests (§7) and a short build report.

### Out of scope (do not build, do not touch)
The ground template and its screens, Stoku, Financat, Pasqyra, Sot, Raporti javor, Kalkulo, the mobile reporter redesign, the items on the app change list, templates for flat roofs and tiled house roofs, n8n agents. If you find a bug in the ground module, report it; do not fix it in this work.

---

## 2. Phase 0 — Discovery (mandatory, before any change)

1. Find how the ground module is implemented:
   - where `blueprint-toke.json` is seeded and which tables hold templates, phases, steps and checks;
   - `instantiate_blueprint` (or equivalent) and the place where it refuses projects that are not `toke`;
   - the progress engine (server side and any client twin) and its fixtures;
   - the `Sketch` component and the sketch registry;
   - the Harta models (tables, trench segments) and how reports update them;
   - the "Afatet e fazave" planner;
   - the report form, the review flow, roles and access rules;
   - the roof notice ("Fazat për kulme: në përgatitje") and the amber ground-only banner on the Terreni list.
2. Write `docs/terreni-kulm/00-discovery.md`: one page with what is already generic, what is hard-coded to ground, the files you will touch, the migrations you need, and your open questions.
3. **Stop and wait for approval** of the discovery note. No migration, no dependency, no file change before that.

---

## 3. Rules

### A. Additive only
- A-1 Every ground project must look and count exactly as before. Run the existing ground tests before and after; they must stay green without edits.
- A-2 Prefer a new template row and data-driven differences over new code paths. Add `if (type === 'kulm')` only where §6 says roofs really differ.
- A-3 Do not rename, move or restyle existing components. Extend them with optional props.
- A-4 Put the work behind a feature flag `TERRENI_KULM_V1`. With the flag off, roof rows show the notice as they do today.

### B. Fidelity to the engineer's document
- B-1 Titles, numbering, order and references come from `blueprint-kulm.json`. Never invent, rename, merge or reorder a phase or sub-phase.
- B-2 Everything with `isProposal: true` (or `...IsProposal: true`) shows the amber **Propozim** tag and uses the existing approve / delete flow.
- B-3 Sub-phases with `isEngineerCheck` (7.2.4, 7.2.5, 7.4.1) are sub-phases *and* quality gates: they appear in the Nënfazat list with the **Kontroll** tag.
- B-4 Sub-phase 7.2.3 has `isQuestion: true`. Its title repeats 7.2.2 in the document ("Vendosja e fundoreve"). Keep the title as it is, show the **Pyetje** tag and the `questionNote`. Do not "fix" it.
- B-5 Sub-phase 7.6.5 "Etj." is an editable slot (`isEditableSlot`), like the ground ones.
- B-6 The roof template has **no options** (the document has no "në rast nevoje" item). No "Nuk aplikohet" state, no options card in Plani.

### C. Safety
- C-1 Back up the database before the first migration and say where the backup is.
- C-2 No destructive migration (drop, truncate, rename of a live column) and no deletion of files or data without an explicit OK in the chat.
- C-3 Access rules stay as they are for ground: same roles, same policies, applied to the new rows and tables. Add tests for any new table.
- C-4 No secrets in git. No test against production data.

### D. Process
- D-1 Work on a branch `feat/terreni-kulm`. Small commits that build and pass tests.
- D-2 Checkpoints that need Eriola's approval: (1) discovery note, (2) migrations and the seed, (3) before the flag goes on in production.
- D-3 All UI copy in Albanian with correct ë and ç. Take the strings from `ui/*.html` exactly. Code, comments and commits in English.

---

## 4. Data

### 4.1 Template seed
Seed `kulm-v1` with the same script pattern as the ground template (idempotent upserts by `code`). Phase codes are `P1…P6` (Para terrenit) and `F1…F7` (Në terren, shown as 7.1…7.7). Step codes are `P1.1…F6.5`. The same codes exist in the ground template, so every lookup must be scoped by template (see §6.6 for sketches).

### 4.2 Fields that the ground template may not have yet
Map each JSON key to the existing column where one exists. Add a column only when there is none. Expected additions:

| JSON key | Meaning | Where it shows |
|---|---|---|
| phase `why` | "Pse ka rëndësi", one or two sentences (Propozim) | Hero of the Faza tab |
| phase `safetyNote` | Safety note (only 7.5) | Red banner under the progress card |
| phase `questionNote` | Open question for the engineer (7.3, 7.5) | Amber banner with the Pyetje tag |
| phase `guideSteps` | Proposed steps of a phase that has few or no sub-phases in the document (6, 7.1, 7.4, 7.7) | Its own card in the Faza tab; a checklist when `isChecklist` is true |
| phase `progressRule` | Which rule in §5 applies | Progress engine |
| step `howTo`, `howToLabel` | The step-by-step list of a sub-phase (Propozim) | Sub-phase window |
| step `record` | What gets recorded or reported | Sub-phase window, "Si raportohet" |
| step `isQuestion`, `questionNote` | Open question on that sub-phase | Pyetje tag, note in the window |
| step `conditionTag` | "nëse ndryshon" on 5.1 | Small grey tag next to the title |

### 4.3 Roof fields and strings (the Harta model)
Ground projects have blocks → tables and trench segments. Roof projects have **fields → strings**:
- A project has roof fields (`Fusha A`, `B`, …), each with a target of U-profiles, panels and a list of strings.
- Strings are named after the inverter and their number (`INV1-S03`). The names are set in phase 5.2 and never change.
- Per field, store: U-profiles done, end clamps placed, mid clamps placed, bolts inspected (7.2.4), roof inspected (7.2.5), clamp bolts tested (7.4.1).
- Per string, store: DC cable laid (7.3), panels mounted (0…panels per string), Voc measured, connected to the inverter (7.5.5).

If the ground tables are generic enough, reuse them. If they are specific to tables and trenches, add `project_roof_fields` and `project_strings` with the same conventions (ids, timestamps, soft delete, access rules). Fields and strings are generated when the blueprint is instantiated, from the project's roof configuration (number of fields, strings per field, strings per inverter, panels per string).

### 4.4 Quantities
Keys: `panele`, `uprofila`, `stringje`, `invertere`, `kanale_metalike` (m), `fusha`. They come from the material list (phase 5.4) and are the targets of the field phases. Same editing rules as ground: engineers only, never below what is already done, audited.

### 4.5 The parallel track "Leja dhe kyçja"
Seven steps with KEDS, ZRrE and the supplier (`parallelTrack` in the JSON). Store one row per project and step: status (`planifikuar`, `ne_proces`, `kryer`), date, optional note or file. It does **not** enter the phase progress. It is a proposal: show the Propozim tag and the source note.

### 4.6 Which projects get the roof template
`projectTypes` in the JSON is `["kulm", "fabrike"]`. Type `shtepi` keeps a notice ("Fazat për shtëpi: në përgatitje") because tiled house roofs use another mounting system. This is open decision 1 in §9; make the list of types a setting, not a constant spread through the code.

---

## 5. Progress engine — roof rules

Use the existing engine. Each phase names its rule in `progressRule`.

| Phase | Rule | Unit | How progress is counted |
|---|---|---|---|
| 1–5 | `steps` | ✓ per sub-phase | sub-phases ticked / sub-phases |
| 6 | `steps` | ✓ per material group | the 7 groups; the 5 `guideSteps` are guidance only |
| 7.1 | `guide_checklist` | ✓ per proposed step | 9 proposed steps ticked / 9 |
| 7.2 | `unit_first_step` | U-profila | 7.2.1 done / `uprofila`. Sub-phases 7.2.2–7.2.5 count fields (done / `fusha`). The phase can be marked done only when 7.2.4 and 7.2.5 are done for every field |
| 7.3 | `unit` | stringje | strings with DC cable laid / `stringje` |
| 7.4 | `unit` | panele | panels mounted / `panele`. 7.4.1 counts fields. The 9 `guideSteps` are guidance only |
| 7.5 | `avg_steps` | per sub-phase | the average of the 11 sub-phase percentages (quantity sub-phases: done / target; ✓ sub-phases: 0 or 100) |
| 7.6 | `steps` | ✓ per sub-phase | 5 sub-phases |
| 7.7 | `guide_checklist` | ✓ per proposed step | 10 proposed steps |

Project progress, phase status, rate, forecast and "late" work exactly as for ground. The gate opens when phases 5 and 6 are done (Propozim).

### Order rules (warn on submit, enforce on approval, engineer may override with a reason — same mechanism as the ground caps)
- A quantity can never exceed its target.
- 7.2: clamps and inspections of a field only after its U-profiles are complete.
- 7.3: DC cables only in a field whose 7.2.4 and 7.2.5 are done.
- 7.4: panels of a string only after its DC cable is laid; Voc is recorded when a string reaches its full panel count.
- 7.5.5: a string can be connected only after its Voc is recorded.

### Fixtures (the demo project in `blueprint-kulm.json → demoProject`; must reproduce the reference screens)
- Quantities: 1.026 panele, 2.052 U-profila, 57 stringje, 5 inverterë, 240 m kanale metalike, 3 fusha (19 strings and 342 panels each).
- Phases 1–6 and 7.1 done. 7.2: 1.368 / 2.052 → 67%. 7.3: 19 / 57 → 33%. 7.4: 198 / 1.026 → 19%. 7.5: 5/5, 2/5, ✗, 96/240 m, then zeros → 16%. 7.6 and 7.7: 0%.
- Project: 7 of 13 phases done, 64%.
- 7.4 with a rate of 48 panels a day on 19 Nov forecasts 10 Dec against a plan end of 9 Dec → "1 ditë pas planit".
- Reporting 7.3 strings for Fusha B (not inspected) gives the order warning.

---

## 6. UI — screen by screen

Rule for every screen: **reuse the ground component; change only what is listed here.**

| # | Screen | Reference | Reused as is | Different for roofs |
|---|---|---|---|---|
| 1 | Terreni list | `Main` | Table, tabs, filters, pager | Roof rows show progress, active phase, state and last report like ground rows. The lock notice stays only for types without a template. The amber banner text changes (see the reference). Type chips stay "Në kulm", "Në kulm · fabrikë", "Në kulm · shtëpi". |
| 2 | Project header | any `Faza-*` | Title, ring, chips, quantities strip | Chip "Në kulm · fazat e punës në kulm". New chip "Kyçja: hapi n nga 7". Six roof quantities. Note text from the reference. |
| 3 | Phase rail | any `Faza-*` | Cards, sections, progress, active marker | 6 office phases, gate, 7 field phases. Gate text from `gate.textOpen` / `textClosed`, with the Propozim tag. |
| 4 | Tab Faza | `Faza-1` … `Faza-7-7` | Hero, progress card, Nënfazat, Kontrolli i inxhinierit, Rezultati, Varësitë, Rreziqet, Raportet e fazës, the two buttons | §6.1 |
| 5 | Sub-phase window | `Nenfaza` | Layout, sketch, status, checks, photos | §6.2 |
| 6 | Tab Harta | `Harta-7-2`, `Harta-7-4` | Card grid and legend pattern | §6.3 |
| 7 | Tab Plani | `Plani` | "Afatet e fazave" (milestones + timeline), team card | §6.4 |
| 8 | Raportet, Për shqyrtim, Fazat e punës | no reference | Everything | Same components with roof data. "Fazat e punës" shows 13 nodes and the gate. |
| 9 | Report form | no reference | The form as it is live | §6.5 |

### 6.1 Tab Faza — the six additions
1. **Pse ka rëndësi**: one grey box under the facts row in the hero, with the phase `why` and the Propozim tag.
2. **Banners** between the progress card and the lists: red "Siguria." for `safetyNote`, amber with the Pyetje tag for `questionNote`.
3. **Guide-steps card** for phases with `guideSteps`: title and intro from the JSON, numbered rows, Propozim tag. When `isChecklist` is true (7.1, 7.7) each row has a check box, the title shows "(n nga m)", the footer has "+ Shto hap", and the card stands in place of the Nënfazat card. When false (6, 7.4) it is guidance and sits above the Nënfazat card.
4. **Tags** in the Nënfazat list: Kontroll (existing), Pyetje (new: dashed outline, navy text), the condition tag and "Vend i lirë" (grey dashed, like the ground option tag).
5. **Sub-phase rows by fields**: sub-phases counted in fields show "2 / 3 fusha" with the mini bar, like the ground quantity rows.
6. **Facts row**: no "Opsionale" fact. "Ref. në dokument" shows `7b · Implementimi (7)` for field phases.

### 6.2 Sub-phase window
Same window. Add the section **"Hap pas hapi"** (Propozim) with the numbered `howTo` list between the top block and the related checks. "Si raportohet" shows `record` and, for quantity sub-phases, the done / target line with the bar and the button "Raporto për këtë hap". For a sub-phase with `isQuestion`, show `questionNote` in an amber box under the title.

### 6.3 Tab Harta
One card per roof field: name, "19 stringje · 342 panele", state chips, a progress line, then a grid of string cells, 7 per row. The cell label is the short string name (`1.03` = `INV1-S03`).

| Selected phase | Cell colours | Field chips |
|---|---|---|
| 7.2 | not started · U-profiles mounted · clamps placed · inspected | "Bulonat ✓", "Rrjedhja ✓", "Inspektimet në pritje", "Pa filluar" |
| 7.3 | no DC cable · DC cable laid | strings laid / strings |
| 7.4 | no DC cable · DC cable laid · mounting in progress · panels mounted, plus a dot when Voc is measured | "Kabllot DC ✓", "n stringje me Voc" |
| 7.5 | string connected to its inverter (after 7.5.5) | per inverter: mounted, DC, AC |
| other phases | neutral grid and the info banner, as ground does today | — |

A report line without a chosen field fills the next open zones in order, as ground does with tables; say so under the legend.

### 6.4 Tab Plani
- **Afatet e fazave**: the existing planner. Six milestone boxes for phases 1–6, seven rows for 7.1–7.7. No "nuk aplikohet" row.
- **Leja dhe kyçja** (new card, Propozim): seven boxes with step code, title, when, and a status chip; the header chip "hapi n nga 7"; the source note under the boxes. Engineers and admins change the status.
- **Sasitë e projektit**: the six roof quantities and the list of fields (strings, panels, U-profiles per field).
- **Ekipi i projektit**: as it is.
- No options card.

### 6.5 Report form
The live form, with roof data: the phase select lists the roof field phases that are open; each quantity sub-phase gets its input with "deri tani x / y"; ✓ sub-phases and checklist steps get check boxes; the place picker shows **field chips** (Fusha A, B, C) and, for string quantities, the string chips of the chosen field. Photo rules stay whatever the live form does today.

### 6.6 Sketches
Add `sketches-kulm.js` to the sketch feature. Phase and step codes repeat across templates (`P1`, `F3.1` exist in both), so the `Sketch` component must resolve by **template + id**, for example `<Sketch template="kulm-v1" id="F2.1" />`, falling back to the ground registry when no template is given. The roof sketches are static strings, already 4:3 with their own background; render them the same way as the ground ones. Add them to the existing dev page that lists all sketches.

---

## 7. Tests (must pass before each checkpoint)

1. All existing ground tests, unchanged.
2. Seed: `kulm-v1` has 13 phases, 41 steps, 54 checks, 33 guide steps, 7 permit steps; running the seed twice changes nothing.
3. Instantiate: a `kulm` or `fabrike` project gets the roof phases, fields and strings; a `toke` project still gets the ground phases; a `shtepi` project gets the notice.
4. Progress engine: the fixtures in §5, to the percent.
5. Order rules: each rule in §5 warns on submit and is enforced on approval; an override with a reason is accepted and audited.
6. Access: the same role tests as ground, run on a roof project and on every new table.
7. End to end: engineer opens the demo roof project → 7.2 → approves a report "+114 U-profila · Fusha B" → 7.2 shows 1.368 / 2.052 → Harta 7.2 updates → audit row exists. Reporter submits a 7.4 report offline → it syncs once.
8. Visual check: open each of the 18 reference screens next to the built page and list any difference in content or order in the build report.

---

## 8. Deliverables

One PR from `feat/terreni-kulm`, plus `docs/terreni-kulm/01-build-report.md`: what was built, files touched, migrations in order, how to run locally, test results, differences from the reference screens, known gaps, and the exact steps to switch `TERRENI_KULM_V1` on.

Done means: all tests in §7 green; ground projects unchanged; the demo roof project reproduces the reference numbers; the discovery note and the build report exist.

---

## 9. Open decisions (ask Eriola; do not guess)

1. Do house roofs (`shtepi`) use this template too, or wait for their own? (Spec: they wait.)
2. 7b.iii: is the third sub-phase "Vendosja e mesoreve"? (Spec: title as in the document, Pyetje tag.)
3. Unit of construction progress: U-profiles, rows or fields? (Spec: U-profiles for mounting, fields for the rest.)
4. Are the metal trays on the roof mounted before the DC cables (7.3) or at 7.5.4 as in the document?
5. Is there a fixed order among the connections 7.5.5–7.5.11? Is the rule `avg_steps` right for 7.5?
6. Who runs the KEDS / ZRrE procedure, and should 7.7 be blocked until the technical acceptance and the meter change are done? (Spec: no block, the card only informs.)
7. Who reports from the roof and who approves: the same as on ground projects?
8. Are the order rules in §5 hard stops or warnings for the engineer? (Spec: warn on submit, enforce on approval, override with a reason.)

The engineer's own open questions are in `blueprint-kulm.json → openQuestions`.
