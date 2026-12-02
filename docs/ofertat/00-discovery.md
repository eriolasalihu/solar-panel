# Ofertat · Ofertë e re + Roja e ofertës — Phase 0 discovery

2 Dec 2026 · branch `feat/ofertat-v1` (from `main` at `3ab8877`)

**Approved by Eriola on 2 Dec 2026 ("go ahead"), with every proposal in §8 as written.** Q1 (R2 on Render) is a fact to check in the dashboard and stays open. Q2 is done (the production counts are in §3).

Nothing has been built. The only change on the branch is the pack copied into `docs/ofertat/` (spec, fixtures, references, canvas) and this note. No migration, no dependency, no code change.

## 1. Summary

- **Stack:** NestJS + Prisma on Neon Postgres 18 (API, Render free plan, Frankfurt) and React + Vite + Mantine (web). It is the same stack as Terreni and Financa, so the spec's tables map to Prisma models, its "access rules" to guards plus capabilities checked in the API, and its flag to an env variable read per call.
- **Kalkulo today** is a 2-step house calculator (yearly kWh, roof m², distance, city yield). It saves each run to `SolarCalculation`. Five other places depend on those saved runs (§3), so replacing Kalkulo means re-pointing all five under the flag, not just swapping the page.
- **Most of what the offer page needs exists:**
  - Stoku gives free stock, goods on the way and the next arrival date per product.
  - pdfkit with the navy letterhead already exists.
  - Notifications and Sot's "Pret nga ti" exist.
  - Files can go to R2.
  - Roles can tell Rroni, Agoni, Erza and Besi apart.
- **What is missing:**
  - a **date and source for unit costs**;
  - most **datasheet values**;
  - a **roof type** and a **panel count from the visit** on projects.
- **No `offers` or `price_rules` table exists anywhere.** All tables in spec §5 are new.

There are 13 questions in **§8**. Five need an answer before phase 1: Q1 (R2), Q3 (cost dates), Q5 (who decides), Q6 (undo) and Q8 (Financa budget).

## 2. The spec's words → this codebase

| Spec | Here |
|---|---|
| `offers`, `offer_versions`, `guard_rules`… (snake_case) | Prisma models `Offer`, `OfferVersion`, `GuardRule`… in a new `prisma/schema/offers.prisma`. Money as `Int` cents (`…Cents`), shares as `Int` basis points, electrical values as `Decimal`, as in Financa v2 |
| Access rules / RLS | An `OfertatGuard` plus one capability table (`ofertat-access.ts`), read fresh from the database per request, like `terreni-access.ts` and `finance-v2.access.ts`. Cost fields are stripped by a serializer per role (A-12), proven by a key-and-value scan test |
| Flag `OFERTAT_V1` | An API env variable read per call (pattern of `terreni-raporti-flag.ts`), sent to the web in `GET /ofertat/me` with the user's capabilities |
| Audit trail ("Gjurmët") | `OfferEvent` (the offer's own trail) plus `ProjectActivity` when the offer has a project. There is no app-wide audit page, so the "Shiko te Gjurmët" links are hidden (8.0) |
| Daily expiry job | There is no scheduler library. The existing pattern is `setInterval` in a service (`terreni-reminders.service.ts`). Render free sleeps after 15 min idle, so expiry is **also derived when read** (`valid_until < today` shows as E skaduar), and the job only writes the status and the event |
| Engine in server and browser | One pure TS module, `shared/ofertat-engine.ts`, kept identical in API and web by the existing shared-copy script (as `terreni-progress.ts`) |
| Route `/kalkulo` | Kalkulo lives at `/engineer/calc`. With the flag on, `/engineer/calc` (and a new `/kalkulo` alias) redirect to `/ofertat`. The old runs stay readable at `/engineer/calc/arkivi`, admins only (5.4, D-18) |

## 3. Kalkulo: what it is and what depends on it

| Piece | Where |
|---|---|
| Page | `web/src/pages/engineer/EngineerCalcPage.tsx` + `components/engineer/Calc*.tsx`, `utils/solarCalc.ts` (13 formulas) |
| API | `engineer.controller.ts:301-360`: `GET catalog`, `GET/PUT settings`, `POST/GET calculations`, `GET calculations/:id/offer.pdf`, `POST calculations/:id/reserve` |
| Server formulas | `engineer/solar-calc.ts` (the server recomputes every run) |
| Settings (the gear) | `EngineerSettings` (one row, Json: params, city yields, cable and mounting product) |
| Saved runs | `SolarCalculation` (input/result Json, project nullable) |
| PDF | `engineer/offer-pdf.ts` (pdfkit) |

| | Saved calculations | Linked to a project | Dates | Settings row | Products (all with a unit cost) | Projects (REQUEST / OFFER) |
|---|---|---|---|---|---|---|
| Production (read-only count, 2 Dec) | 6 | 6 | all 1 Dec 2026 | none (defaults) | 16 (2 panels, 3 inverters) | 10 / 3 |
| Local | 10 | 9 | 3 Oct – 3 Nov 2026 | 1 | 18 | 9 / 8 |

**Who else reads Kalkulo's runs, and what changes with the flag on:**

| Reader | What it does today | Proposal with `OFERTAT_V1` on |
|---|---|---|
| Financa → Paratë (`finance-projects.service.ts:370`) | **Budget per project = the latest calculation**, split into panels / inverter / cable / mounting / labour | The budget comes from the **accepted offer version** by cost group (via `cost_groups.financa_category_key`). It falls back to the latest calculation when a project has no accepted offer. See Q8 |
| Saving a calculation (`calculations.service.ts:107`) | Ticks 2.1 Oferta as PARTIAL, writes `capacityKw`, `panels`, `inverter` onto the project, logs activity | The same project updates happen when an offer version for that project is **sent for approval or turned into a PDF** (not on every autosave) |
| Engineer phases (`engineer-phases.ts`, advance) | DESIGN moves on only after a calculation is saved | It also moves on after an offer version is saved for the project |
| Raporti javor (`company-report.service.ts:290`) | Counts the calculations made this week as "offers" | It counts offers created plus the counts per status (spec §10, last row) |
| Projekti → Dokumentet → "Ofertat" (`ProjectOffersSection.tsx`) | Lists the project's calculations with their PDF; "Ofertë e re" opens Kalkulo | It lists the project's offers (number, version, status, PDF). The old calculations stay under them as "Kalkulime të vjetra". The button opens `/ofertat/e-re?projekt=…` |
| Reserve from a calculation | Creates stock requests | Not offered by the new module (A-13). Kept on the old archive page only |

With the flag off, all of the above is unchanged. Nothing in `SolarCalculation` or `EngineerSettings` is moved or dropped.

## 4. What exists and is reused

| Need | Exists | Note |
|---|---|---|
| Roles | `StockRole` (ADMIN/MANAGER/REQUESTER/VIEWER), owner = job title "Pronar" (`company-roles.ts`), `terreniRole` (INXHINIER = Rroni, INXHINIER_ASISTENT = Agoni), `customsFinance` (Erza), `kind FIELD_WORKER` | Mapping in §6 |
| Free and arriving stock | `stock.service.ts:124-175`: `free`, `reserved`, `inTransit`, `nextArrival` per product (shipments without a project) | Spec 6.8 can be built in full, so the "free only" fallback is **not** needed |
| Unit cost | `Product.unitCost` (EUR, Decimal(12,2)), **no date, no source**. `FinanceBillLine.unitPriceEur` has real purchase prices with a bill date, but only once Erza enters bills | See Q3 |
| Datasheet values | `Product.powerWatts`, `vocVolts`, `maxDcVolts`, `areaM2`, plus a free `specs` Json for display. Missing: Vmp, Isc, Imp, β, γ, bifacial, Pac, MPPT window/count, inputs, Imax | A new `ProductSpec` (1:1 with Product) for the rest. Pmax, Voc and Vdc max stay on `Product` (one source; Katalogu writes back there) |
| Projects | `stage` (REQUEST = "Kërkesa & vizita", OFFER = "Oferta & kontrata", …), `mountType` (KULM/TOKE/FABRIKE/SHTEPI), `partner` (client), `location`, `capacityKw`, `panels` (free text), `roofDescription` (free text). "Won/lost" = `outcome` WON/LOST (untouched) | **No roof type, no visit panel count, no grid consent, no municipality field.** See Q4 |
| Files | `ProjectFilesStorage` (content check, signed links, R2 when the four `R2_*` variables are set, else local disk) | Durable only with R2. See Q1 |
| PDF | pdfkit; letterhead in `projects/stage-pdf.ts` (navy band) | Reused, no new dependency. The offer PDF is stored as a file when created and always served from those bytes (test 13.5 "byte-identical") |
| Notifications | `Notification` (type, title, body, link) | For approval requests and decisions |
| Sot → "Pret nga ti" | `engineer.service.ts:264` `waiting()`; the web already has `WaitingAction.OPEN_OFFER` ("Hap ofertën"), unused | Approval requests become `OPEN_OFFER` items for the deciding owner, flagged after `answer_working_days` |
| Undo ("Zhbëj") | A trigger on **every** table records changes; `undo_attach_triggers()` runs at startup, so new tables get it automatically | Conflicts with A-14 and locked versions. See Q6 |
| Number counter | Pattern from `TerreniBlueprint.reportSeq` (`UPDATE … RETURNING` in the transaction) | One counter row per year for `OF-{YYYY}-{NNN}` |
| Migrations | `render.yaml` build runs `prisma migrate deploy` | **A migration goes live as soon as its PR is merged to `main`.** The flag keeps the module hidden, but the tables land then. A backup comes first (pg_dump 18 to `~/acesolar-backups/`, since the Neon branch limit is full) |

## 5. Data model (to be detailed in the migration checkpoint)

A new `offers.prisma` holds every table in spec §5:
- Offer, OfferVersion, OfferTechSheet, OfferLine, OfferDocument, OfferClientAnswer
- GuardRule, GuardSetting, GuardRun, GuardResult, OfferApproval, OfferEvent
- ProductSpec, CostGroup, OfferRecipe, OfferRecipeLine, MountRoofMatrix
- `ProductCostPrice` if Q3 answer (a) is chosen

Every table has the spec's who/when columns and soft cancel. The migration is additive only: no change to existing tables except the optional project fields of Q4, if approved.

**Roof types:** the fixtures use `panel_sandwich` and `llamarine_trapezoidale`. The old `RoofType` enum (tjegull / llamarinë / flat / ground) is a house list. I propose a **text key from a list kept in `guard_settings`** (seed: panel sandwich, llamarinë trapezoidale, betoni i rrafshët), not a new enum, so Rroni can add one without a release.

**Documents** (statics report, grid consent, soil study) are stored as `ProjectFile` rows with a category when the offer has a project, so they also show on the project. Offers with no project use their own `offers/{id}/` folder.

## 6. Roles found → spec §9

| Spec role | How it is recognised here | Note |
|---|---|---|
| Owners (Edon, Vigan): decide approvals | Job title **"Pronar"** (`isOwner`) | See Q5: `stockRole ADMIN` alone is not enough to decide |
| Other admins (e.g. Eriola) | `stockRole ADMIN` | Proposal: sees and prepares, changes limits, but does not decide |
| Rroni (lead engineer) | `terreniRole INXHINIER` | |
| Agoni (engineer, no cost) | `terreniRole INXHINIER_ASISTENT` | |
| Erza (finance, read-only) | `customsFinance` | |
| Besi (logistics, no values) | `stockRole MANAGER` | His menu is an allow-list (`LOGISTICS_PATHS`); Ofertat must be added to it |
| Field reporter | `kind FIELD_WORKER` | Nothing |
| Anyone else (REQUESTER/VIEWER without the above) | — | No access to Ofertat |

Pre-existing, outside this module: `GET /stock/...` and `GET /engineer/catalog` return `unitCost` to every logged-in user today. A-12 will hold **inside Ofertat**, but costs stay visible on Stoku. I'm noting it here, not fixing it (out of scope).

## 7. Fixtures and the engine

- `fixtures.json` checks out: 10 scenarios, all kulm; limits for kulm and approval; one recipe, one panel, one inverter, the mount/roof matrix. In every scenario the expected counts add up to 20.
- The fixture recipe carries `unit_cost` on its lines, but in the app unit costs come from Stoku. The test adapter feeds them as the "cost from Stoku" input, so the engine's API stays as the spec says.
- The tokë limits are not in the fixtures. They come from spec §11 and are covered by the tests in 13.2–13.4.

## 8. Questions

**Needed before phase 1:**

1. **R2 in production.** Are `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` set on the Render service `solar-panel-api`? Render's API doesn't show me environment values, and this has been open since Financa. Offer PDFs and statics reports must survive a redeploy. **If they are not set, that is step one:** create the bucket and set the four values (in the dashboard, by you), and I'll fix the stale `render.yaml` comment.
2. **Production counts.** May I run one read-only `SELECT count(*)` on production for `SolarCalculation`, `EngineerSettings`, products with a unit cost, and projects per stage? It was blocked by the permission check. Or you can run it; the query is in the scratchpad (`counts.sql`).
3. **Unit cost date and source.** Stoku has a cost but no date. Proposal (a):
   - add the spec's `ProductCostPrice` history (a new price adds a row);
   - seed **one row per product** from today's `Product.unitCost`, with source **"vlerësim"** and the date of the product's last update;
   - a new cost entered in Katalogu also updates `Product.unitCost`, so Stoku and Financa keep one current number.

   The seeded costs will show as estimates until Rroni or Erza confirm them.

   The alternative (b) is no seed: every offer shows A5/A6 as Mungon until real costs are entered.
4. **Projects: roof type, visit panel count, grid consent.** None exist. Proposal: add three optional fields to `Project` (`roofKind`, `visitPanelCount`, `gridConsentKw`) and show them in the project form only with the flag on. Without them, "Nga një projekt" can fill only client, site and project type, and the user types the rest. OK to touch the project form?
5. **Who decides an approval.** I propose: only users with the job title "Pronar" (Edon, Vigan) decide. Other `stockRole ADMIN` logins (you, for example) can prepare offers, see costs and change limits, but cannot approve. Correct?
6. **Undo vs locked offers.** "Zhbëj" can undo any row change, which would let someone undo an approval or a locked version (against A-7 and A-14). Proposal:
   - keep **guard runs, results, approvals, events, client answers and locked versions** out of undo;
   - add database triggers that make them read-only once written (the same pattern as `FinanceAudit`).

   Draft edits stay undoable.
7. **Which projects appear under "Nga një projekt".** The spec says "Projektet në fazën 1 · Kërkesa & vizita". Proposal: stage REQUEST **and** OFFER, so a project that already has a Kalkulo run can still get a real offer. Phase 1 only?
8. **Financa budget source (§3).** OK to change Financa's budget to read the accepted offer first, with a fallback to the latest calculation (behind the flag)? That needs `financa_category_key` on each cost group mapped to Financa's five keys (panels, inverter, cable, mounting, labour), and it touches `finance-projects.service.ts`. The spec lists Financa as "read and send events only", so I'd rather ask.

**Can wait until phase 2:**

9. Kalkulo's "reserve from calculation" stays on the old archive page only (the new module never reserves, A-13). OK?
10. Kalkulo's side effects on the project (tick 2.1, `capacityKw`, panels, inverter) happen when an offer is sent for approval or turned into a PDF (§3). OK?
11. The old runs page: `/engineer/calc/arkivi` for admins (the spec's `/kalkulo/arkivi`), plus the "Kalkulime të vjetra" list on the project. OK?
12. Besi's menu: add "Ofertat" to his allow-list, list without values only. OK?
13. Expiry: derived on read, plus a 6-hourly job that writes the status (§2). OK?

The spec's open decisions D-1…D-18 are built with the spec's defaults and kept as settings.

## 9. Files to touch

**API (`apps/api/`):**
- `prisma/schema/offers.prisma` (new)
- migration `202612xx_ofertat_v1` (+ the Q4 fields)
- `src/modules/ofertat/` (new): controller, access, guard, flag, services for offers, versions, guard runs, approvals, catalogue, recipes, limits, report, PDF, expiry, events
- `shared/ofertat-engine.ts`
- changed behind the flag:
  - `engineer/calculations.service.ts` (archive only)
  - `engineer/engineer.service.ts` (Sot item)
  - `engineer/engineer-phases.ts`
  - `reports/company-report.service.ts`
  - `finance/v2/finance-projects.service.ts` (Q8)
- tests: `ofertat-engine.spec.ts` (fixtures), `test/integration/ofertat*.int-spec.ts` (workflow, rights, PDF scan)

**Web (`apps/web/src/`):**
- `features/ofertat/*` (new)
- changed behind the flag:
  - `config/navigation.ts` (Kalkulo → Ofertat, Besi's allow-list)
  - `routes/index.tsx`, `routes/paths.ts`
  - `components/projects/ProjectOffersSection.tsx`, `components/dashboard/WaitingOnMe.tsx`
  - project form (Q4)

**Docs:** `rights-matrix.md`, `01-build-report.md`.
