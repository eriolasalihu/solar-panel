# Ofertat v1 — build report

Branch `feat/ofertat-v1`. Updated after each phase. Nothing is committed yet (Eriola commits when she decides).

## Status

| Checkpoint | State |
|---|---|
| 1 · Discovery note | Approved 2 Dec 2026 ("go ahead", every §8 proposal as written) |
| 2 · Migration | Approved 2 Dec 2026. Applied to local `acsolar` with psql (no `migrate dev`, no shadow DB) |
| 3 · Phase 1 demo | Approved 2 Dec 2026 ("approved, start phase 2") |
| 4 · Phase 2 demo | Approved 2 Dec 2026 ("approved, start phase 3"), after the restyle to Eriola's screenshots |
| 5 · Phase 3 demo | **Waiting for the demo.** Approval, decision (desktop and phone), PDF, sending, the client's answer, expiry, the trail, the Sot item |

Still open from discovery: **Q1, the R2 variables on Render** (Eriola checks the dashboard).

## Phase 1 so far

### The engine (spec 4.3, 6)

Files, all in `apps/api/src/modules/ofertat/shared/`, copied byte for byte to `apps/web/src/features/ofertat/shared/` by `npm run ofertat:sync-shared`. A test fails if the copies drift.

| File | What |
|---|---|
| `ofertat-exact.ts` | Exact fractions on BigInt. Every formula and every boundary comparison is exact, in Node and in the browser |
| `ofertat-format.ts` | `€340,460.88`, `€442,200`, `€0.550/Wp`, `23.0%`, `24 Dhj 2026` (as Financa) |
| `ofertat-engine.ts` | System (6.1), opening from a panel count, cost and the four groups (6.2), price, ruler and instalments (6.3), the 20 checks with messages and fixes (6.5), the route (6.7), the stock split (6.8) |

**Dependencies added:** none. B-6 needs exact decimals, and a ~150-line fraction type covers it in both apps without a library.

### Tests

| File | Covers | Result |
|---|---|---|
| `ofertat-engine.spec.ts` | 13.1: all 10 scenarios of `fixtures.json`, every `expected.system`, line, money value (to the cent), check result, route and count | 50 / 50 |
| `ofertat-checks.spec.ts` | 13.2–13.4: rounding, exact boundaries (margin 20.0%, DC/AC 1.10 and 1.30, Voc at the maximum), each check passing / failing / Mungon, "pa kufi", switched-off checks, effects from Kufijtë, route precedence, opening from a panel count, stock split | 62 / 62 |
| `shared-copies.spec.ts` | Web copy identical | 3 / 3 |
| Whole API unit suite | Nothing else broke | 426 passed, 3 skipped (as on `main`) |
| Web | `tsc -p tsconfig.app.json` and ESLint on the copy | clean |

### Choices the spec left open (engine)

1. **A9 runs on the unrounded reserve.** In `032_plus_12_strings` the reserve rounded to the cent (€11,240.78) is 2.99998% of the cost before reserve. The spec rule "checks on unrounded values" makes it exactly 3%, which is what the fixture expects.
2. **B3 and the grid consent.** The spec asks for the statics report and the grid consent on kulm. The fixtures vary only the statics report: `032_no_grid_consent` (no consent value at all) still expects B3 to pass, and C6 catches the missing value. The fixture adapter treats the grid consent **document** as on file, as on the reference screen ("500 kW · ngarkuar 12 Nën"). The engine keeps the spec rule, and the required documents are a setting (`required_documents`).
3. **"pa kufi" is not a pass.** It is counted in the total but not as passing, because only Kalon passes (6.7). With one empty limit the header reads "19 nga 20". A switched-off check is not counted at all ("19 nga 19").
4. **Instalments add up.** Each one is price × share to the cent; the last one takes the rounding remainder, so the plan always sums to the price. The fixtures are unchanged by this.
5. **Unknown cost groups** (added with "Shto grup") land in "Punët dhe shërbimet" unless their `bucket` says otherwise.

## The migration (checkpoint 2)

`apps/api/prisma/migrations/20261202150000_ofertat_v1/migration.sql` with `apps/api/prisma/schema/offers.prisma`.

**What it changes on existing tables:** only `Project` gets three optional columns (`roofKind`, `visitPanelCount`, `gridConsentKw`, discovery Q4). `Product` gains two back-relations, which are not columns. Nothing is dropped, renamed or rewritten, and Kalkulo's tables are untouched.

**New:**
- 18 enums and 19 tables (spec 5.1–5.3, plus `OfferCounter` for the numbers and `ProductCostPrice` per Q3).
- Money in `BigInt` cents (an `Int` stops at €21.4M).

**Database rules (Q6), so they hold whatever the API does:**
- Guard runs, results, the trail, client answers and limit rows are append-only.
- Offers, versions, documents and approvals cannot be deleted.
- A locked version, its lines and its technical sheet cannot change.
- An approval is decided once.
- An offer PDF's file and hash cannot change; only the sending can be recorded.

**Undo:** those tables and the number counter are never recorded by "Zhbëj". Draft edits stay undoable, and the rules above refuse undoing anything that locked a version.

**Seed (production, B-7):**
- 34 limit rows and 20 settings (spec §11 demo defaults);
- 14 cost groups (6.6), each with its Financa budget key;
- the mount/roof table left empty (C8 shows Mungon until Rroni fills it).

No products, recipes or offers are seeded.

**Backfill (Q3):** one dated cost per product from `Product.unitCost`, marked "vlerësim", dated by the product's last change. Products with no cost are skipped, and running it twice adds nothing.

**Proven on a throwaway database** (`acsolar_it_ofertat`, created and dropped):
- all migrations apply from empty, and the result matches `prisma/schema` exactly (the drift check the test pipeline runs);
- every rule above was tried and refused, and the allowed changes went through;
- the backfill and a product delete in Stoku still work.

**Choices in the schema:**
- `ProductSpec` and `ProductCostPrice` are deleted with their product (CASCADE), like a product's documents. With RESTRICT, a product with no history could no longer be deleted from Stoku. Offers keep their own snapshots, so nothing an offer used is lost.
- A limit with two numbers (the margin and its floor, DC/AC and its target) uses two rows: `A2_margin` + `A2_margin_floor`, `C1_dcac` + `C1_dcac_target`. Design temperatures, the Isc factor and the bifacial gain are rows too (`C_tmin`, `C_tcell_max`, `C4_isc_safety`, `C4_bifacial_gain`). Every number is a row with an owner, a date and a reason (A-2).
- The value limits (€500,000 / €2,000,000) are settings, as in spec §11.
- `CostGroup.bucket` (not in the spec) says which of the four cost-card groups a group adds to.
- The seeded roof types, mount types and the `default_exclusions_toke` list are proposals for Rroni and the owners.

**Going live:** Render runs `prisma migrate deploy` on every merge to `main`, so the tables arrive with the PR and the flag keeps the module hidden. Before that merge: a production backup with pg_dump 18 to `~/acesolar-backups/` (the Neon branch limit is full).

## Phase 1 — API and screens

**API** (`apps/api/src/modules/ofertat/`): `GET /ofertat/me` (answers with the flag off too); `GET/PUT /ofertat/kufijte`, `PUT /kufijte/grupet`, `PUT /kufijte/montimi`; `GET /ofertat/katalogu`, `PUT /katalogu/:id/vlerat`, `POST /katalogu/:id/konfirmo`, `POST /katalogu/:id/fleta`, `POST /katalogu/kostot`, `GET …/kostot`; `GET/POST /ofertat/recetat`, `PUT /recetat/:id`, `POST /recetat/:id/konfirmo`. Every route but `/me` is 404 with the flag off. Rights per `rights-matrix.md`, read fresh from the database on each call.

**Behaviour worth knowing**
- A limit change adds a `GuardRule` row (old rows stay; the table refuses update/delete) and one `GuardChange` entry with the reason. Nothing unchanged is written; an empty save is refused.
- The lead engineer changes technical limits only; moving a check to or from «Bllokon» needs an owner or admin.
- Pmax, Voc and the inverter's max DC voltage stay on the Stoku product (Kalkulo reads them); the rest is in `ProductSpec`. Any change clears «Konfirmo vlerat»; confirming needs every value a check reads.
- The datasheet is a Stoku product document (`ProductDocumentsService`, new public `signedUrl()`).
- A cost is a new dated row; the newest by date also becomes `Product.unitCost`. Costs are only sent to who may see them (A-12).
- Recipes: unconfirmed ones change in place; a confirmed one gets a new copy (`replacesId`) and stays in use until the copy is confirmed; then one active recipe per type and roof (a recipe without a roof type covers every roof).

**Web** (`apps/web/src/features/ofertat/`): routes of spec 4.2 for phase 1 (`/ofertat`, `/ofertat/kufijte`, `/teknika`, `/recetat`, `/katalogu`, `/ofertat/raporti`); the list and the report are empty states until phases 2 and 4. With the flag on, «Ofertat» replaces «Kalkulo» in the menu and `/engineer/calc` and `/kalkulo` go to `/ofertat`; off (or the server unreachable), Kalkulo is unchanged. Logjistika and Financa-only logins get `/ofertat` in their allow-lists.

**Fixed on the way:** the migration's seed now runs with `SET TIME ZONE 'UTC'`. Without it, on a server not on UTC (this Mac) the seeded limits were stored in local time, read as an hour in the future and were not in force. Neon is on UTC, but the seed no longer depends on it. The local `acsolar` rows were written before the fix (one hour off, harmless now; the table refuses updates).

**Tests:** `test/integration/ofertat.int-spec.ts`, 19 tests (flag, rights per level, seeded limits = fixtures.json limits, append-only limits, catalogue confirm flow, datasheet, costs, recipes); run 3× green. Full integration suite 154/154, migrations match the schema. API unit 115/115, web unit 202/202, web build, tsc, eslint and `lint:colors` clean.

**Demo seed:** `npm run seed:ofertat:demo` (and `:remove`), `prisma/seeds/seed-ofertat-demo.ts`. It creates the fixtures panel `DEMO-OF-PNL-580N` and inverter `DEMO-OF-INV-100K` with confirmed datasheet values, a dated cost for each recipe line (products, plus `demo_*` services; transport and design as estimates), and the recipe «Kulm · panel sandwich (demo)» (`isDemo`), which is active only if no real recipe is active for that roof. It does not seed the mount/roof table (Rroni's configuration) and writes no trail entries. It refuses `NODE_ENV=production` and any Neon database (B-7). Covered by 3 integration tests (create twice without duplicates, every line costed, full removal, production refused).

**Not done yet:** the screens were not clicked through in a browser by me (no browser here), so the first visual check is the demo.

## Phase 2 — writing an offer

**API** (`ofertat-offers.service.ts`, new): `GET /ofertat` (the list), `GET /ofertat/e-re` (start options), `POST /ofertat` (open an offer: from a project, a similar offer or zero), `GET/PUT /ofertat/:id` (the working page and its autosave), `POST /ofertat/:id/dokumentet` and the signed `GET /ofertat/dokumentet/:docId/content`. The offer number comes from `OfferCounter` in one statement. The draft is checked on save: price and costs only with the price right, temperatures only with technical-limits rights, recipe lines keep their identity (excluded with a note, never removed), hand lines come and go, margin 5–40 % in 0.5 steps, the plan sums to 100 %. A wrong or locked version answers 409. Roles without costs (A-12) get the commercial checks from the server as pass/fail, with values, limits and fixes stripped.

**Shared**: `shared/ofertat-offer.ts` (draft ⇄ engine input, the stock pill), byte-identical on both sides via `npm run ofertat:sync-shared` (the script now reads the file list from `shared-files.ts`).

**Web**: `NewOfferPage` (three starts as radio cards, project rows with roof and sketch pills, «Hap ofertën»), `OfferPage` (part strip with ticks, five parts, live engine, autosave after 0.9 s and on leaving, the fixes, the stock pills, the navy price card, Roja with who decides), `OfertatListPage` (cards, status strip, filters, first 25), `OfferChecksPage` (both tabs, voltage window). The «Të dhëna demo» badge shows when the offer's recipe is a demo recipe.

**Choices to confirm at the demo**
1. The engineer edits the terms of part 5 (spec §9). Phase 1's matrix had "price and commercial terms" as one row; it is now split (see `rights-matrix.md`).
2. "Nga një projekt" lists projects in stages Kërkesa and Ofertë that are still open (Q7).
3. Stock pills count Stoku Normal only (Doganor not counted), plus open incoming shipments not tied to a project.
4. "Dërgo për miratim", "Krijo ofertën PDF" and "Shiko si del PDF-ja" are visible but disabled until phase 3. Guard runs are not stored until then; the list evaluates each offer when read.
5. "Nga një ofertë e ngjashme" is built now (§12 also lists it in phase 4). "Oferta të ngjashme" (right column) and the phone layout stay in phase 4.
6. No offer was created in local `acsolar`: offers cannot be deleted, so the first one should be yours, in the demo.

**Tests**: `test/integration/ofertat-offers.int-spec.ts`, 12 tests (flag, «Nga zero» with the right number and price, browser = server, starts, autosave, validation, A-12, Financa read-only, Logjistika, the list, documents and the signed link, locked version). Ofertat integration (34 tests) run 15×: 14 green, 1 failed once (the first run after the restyle) and did not come back in 14 reruns; the failing test was not captured. API unit 116/116, web unit 207/207, web build, both tsc, eslint and `lint:colors` (Ofertat) clean.

## Phase 3 — approval, PDF and the client

No new migration: every table was already in the phase-1 migration.

**API**
- `ofertat-workflow.service.ts` (new): `POST /ofertat/:id/dergo` (send for approval), `GET/POST /ofertat/:id/vendimi` (the owner's page and decision), `GET /ofertat/:id/pdf-preview`, `POST /ofertat/:id/pdf` (create and store), `POST /ofertat/:id/derguar` (sent to the client), `POST /ofertat/:id/pergjigjja` (accepted / refused), `POST /ofertat/:id/version-i-ri`, `POST /ofertat/:id/anulo`, `GET /ofertat/:id/buxheti` (Financa's "Kalkulo budget", cost access), `GET /ofertat/pret-nga-ti` (waiting approvals, for the morning brief). `GET /ofertat/:id` now carries the workflow panel (approvals, PDF, versions, answer, trail, rights).
- Every step runs in one transaction behind a per-offer advisory lock. Sending sets the conditions and locks the version in one update (the DB trigger refuses changes to a locked version).
- Guard runs are stored: on create, on save when the result changed, on send, on decision, on the PDF, on "Dërgo përsëri". A locked version is always shown as it was judged (its last stored run), in the list, the decision page and the PDF.
- The author rule is checked on the server against the version's editors (its creator plus everyone who edited it). A copied version keeps its author.
- `ofertat-pdf.ts` (new): the PDF on the ACE letterhead (pdfkit, uncompressed so its text can be checked). A unit test checks that no cost, margin, profit, guard result or note gets in (13.9).
- `ofertat-expiry.service.ts` (new): every hour (first run a minute after start), sent and approved offers past their date become E skaduar. Off in tests, with `OFERTAT_EXPIRY=off`, or with the flag off.
- Notifications: OFERTA_PER_MIRATIM (to the deciders), OFERTA_VENDIMI, OFERTA_PRANUAR / OFERTA_REFUZUAR, OFERTA_SKADUAR.
- Sot: `engineer.service.ts` adds a DECIDE_OFFER item "vendos për ofertën …" for each owner who may decide, flagged when past the answer deadline.
- Accepted offer with a project in Kërkesa: the project moves to Ofertë & kontrata (activity logged). Offer without a project: the answer form links an open project.

**Web**
- `DecisionPage` (8.7, `/ofertat/:id/vendimi`): Pse është te ti, Nga vjen çmimi, Oferta të ngjashme, Arsyetimi, Vendimi yt (three choices, reason, condition, Mirato / Kthe), Çfarë nëse, Kush vendos. Read-only with the reason for the author ("Nuk mund ta miratosh ofertën tënde."). On a phone: the numbers, failed checks, reason, "Çfarë nëse" in two lines, and Kthe / Mirato si përjashtim fixed at the bottom.
- `OfferPage`: "Dërgo për miratim" opens the 8.6 dialog (`SendModal`); "Krijo ofertën PDF" when shkalla 0; "Shiko si del PDF-ja" opens the preview in a new tab. Both save what is typed first. E kthyer shows the owner's comment. After sending, the page has three tabs: 1 · Projekti teknik, 2 · Artikujt dhe çmimi, 3 · Miratimi dhe dërgimi (approval line, PDF with preview and download, versions, sending, the client's answer, Kur klienti e pranon, the trail).
- Two tabs on one draft: a save from a stale tab answers 409 and the page offers "Rifresko" (13.12).
- Sot / Pasqyra: the "Pret nga ti" banner shows offers to decide, with "Vendos" leading to the decision page.

**Choices to confirm at the demo**
1. A shkalla-0 offer goes straight to E miratuar when its PDF is created (no owner step).
2. Saves store a guard run only when the result changed (not on every keystroke save).
3. "Mirato me kusht": the condition stays on the approval and is printed in the PDF under «Kusht:».
4. Accepting an offer without a project links it to an existing open project; it does not create one.
5. The expiry job runs hourly while the Render service is awake (free plan sleeps); an offer expires at the first run after its date.
6. The PDF conditions for missing grid consent and soil study are my wording (`DOC_CONDITIONS`); the statics report's comes from the spec.
7. The PDF is stored twice: with the offer, and as a copy in the project's files (category "Oferta").
8. The return comment is shown to cost roles and to the version's editors (who must act on it), so Agoni sees the comment on an offer Agoni wrote.
9. "Oferta të ngjashme" on the decision page: the latest four offers of the same type, as the list shows them.

**Tests**: `test/integration/ofertat-workflow.int-spec.ts` (new, 10 tests): 13.10 end to end (Nga zero → send → Vigan approves → PDF → sent → accepted, project moved, trail), the author never decides and level 2 needs both (D-6), returned → v2 with the comment, blocking, shkalla-0 PDF byte-identical on repeat, expiry and "Dërgo përsëri", two tabs, A-12 on the new endpoints, cancel, flag off. `ofertat-pdf.spec.ts` (unit). Ofertat integration 44/44 three times; full integration suite 3×: two runs 171/171, one run with 1 failure in `finance-v2-money-out` (833 s, a stall; the suite passed 10/10 alone in 10 s; the failing test was not captured). API unit 428 passed, web unit 207/207, web build, both tsc and eslint clean.

## Files touched so far

- `apps/api/prisma/schema/offers.prisma` (new); `projects.prisma`, `supply.prisma` (back-relations, 3 optional project fields)
- `apps/api/prisma/migrations/20261202150000_ofertat_v1/migration.sql` (new)
- `apps/api/src/modules/ofertat/shared/*` (new), `apps/api/src/modules/ofertat/testing/ofertat-fixtures.ts` (new)
- `apps/api/scripts/sync-ofertat-shared.mjs` (new), `apps/api/package.json` (`ofertat:sync-shared`)
- `apps/web/src/features/ofertat/shared/*` (copies)
- `apps/api/src/modules/ofertat/*` (flag, access, guard, limits loader, 3 services, controller, DTOs, module); `apps/api/src/app.module.ts`; `apps/api/src/modules/stock/stock.module.ts` (exports `ProductDocumentsService`), `product-documents.service.ts` (`signedUrl()`)
- `apps/api/test/integration/ofertat.int-spec.ts`, `ofertat-offers.int-spec.ts` (new)
- `apps/web/src/features/ofertat/*` (api, queries, components, pages, routes); `routes/index.tsx`, `routes/paths.ts`, `config/navigation.ts`, `hooks/useNavSections.ts`
- Phase 3: `ofertat-workflow.service.ts`, `ofertat-pdf.ts` (+ spec), `ofertat-expiry.service.ts` (new); `engineer.service.ts`, `engineer.module.ts`; `test/integration/ofertat-workflow.int-spec.ts` (new); web `pages/DecisionPage.tsx`, `components/SendModal.tsx`, `components/WorkflowParts.tsx` (new); `interfaces/engineer.ts`, `config/engineer.ts`, `components/engineer/WaitingCard.tsx`, `components/dashboard/WaitingOnMe.tsx`, `useTodayCounts.ts`
- `docs/ofertat/*` (the pack, `00-discovery.md`, `rights-matrix.md`, this report)
