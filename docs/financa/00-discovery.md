# Financa v2 — Phase 0 discovery

24 Nov 2026 · for Eriola's approval (checkpoint 1) · branch `feat/financa-v2` (from `main`)

Nothing has been changed. The only new files are the spec pack copied into `docs/financa/` and this note. No migration, no dependency, no code change.

## 1. Summary

The live Financa is small and clean. It has 5 tables, 2 controllers and a 4-tab page, and the new module can grow out of it. Most of the work is new: contracts and këste, a supplier register with fiscal data, bills with lines and checks, the bank, the loan, and the forecast. Four platform gaps matter more than the spec assumes:

1. **The assistant does not exist on the server.** The floating button replies "not connected". There is no AI SDK and no PDF reading, so reading PDFs (7.1) means adding the Anthropic SDK and an API key (§6).
2. **The code supports durable file storage, but I cannot see whether production uses it.** Uploads go to Cloudflare R2 only when the four `R2_*` variables are set. `render.yaml` has none, and its comment still says uploads "are lost on every restart". This has to be checked in the Render dashboard first (§6).
3. **No role check on the live invoice API.** Any logged-in office user can read and change invoices and the summary; only the web route is protected.
4. **No events between modules.** Terreni calls Projektet directly (`applyStageLinks`). Financa will be called the same way, which means one small hook each in `terreni-projects.service.ts` and `projects.service.ts`.

## 2. Stack and what exists

| Layer | What it is |
|---|---|
| API | NestJS 10 · Prisma 6, multi-file schema `apps/api/prisma/schema/*.prisma` · Postgres (Neon in prod, applied with `migrate deploy` in the Render build) |
| Web | React + Vite + Mantine · TanStack Query · zod · route `/finance` with `?tab=` |
| Tests | jest unit tests · integration tests on a throwaway DB (`scripts/test-integration.sh`) · vitest on the web (not run in CI) |

**Live Financa**
- API: `apps/api/src/modules/finance/`
  - `finance.controller.ts`: summary, invoices, payments, `projects/:id`. **No role check.**
  - `finance-office.controller.ts`: costs and salaries, behind `FinanceAccessGuard` (admin or `customsFinance`).
- Web: `pages/finance/FinancePage.tsx` with the tabs `klientet` · `faturat` · `shpenzimet` · `rrogat`, defined in `config/finance.ts:132`.
  - Components are in `components/finance/*`. Hooks are in `api/queries/useFinance.ts`.
  - The project page shows the same invoices read-only (`ProjectPaymentsSection.tsx`).

**Live tables** (`finance.prisma`). Every money column is `Decimal(12,2)`. No table has soft delete; recovery is Undo/Koshi.

| Table | Content | Rows in local `acsolar` |
|---|---|---|
| `Invoice` | `number` unique (automatic `YYYY-NNNN`), `issuedAt`, `dueDate`, `amountEur` (gross), `description`, `cancelledAt`, `projectId` (**required**). The status is computed, not stored | 14 |
| `Payment` | `amountEur`, `paidAt`, `method`, `note`, `invoiceId` (cascade). No `createdById` | 9 |
| `FinanceCost` | **Bills and expenses in one table** (`kind` BILL / EXPENSE). `party` is free text, `documentNumber` is not unique, `category` is an enum, one file | 0 BILL · 0 EXPENSE |
| `EmployeeSalary`, `SalaryPayment` | Monthly salary per person, and payments per month | 0 |

Production row counts are not checked yet (see question 2).

**Other places that read `Invoice`:**
- Takimet calendar: `calendar.service.ts`, which shows **invoice due dates**.
- Raporti javor API: `company-report.service.ts:577`, which computes an `overdueEur`.
- `project-work.service.ts`, and `projects.service.ts:915`, which blocks deleting a project that has invoices.

## 3. Platform pieces I will reuse

| Need | Use | Where |
|---|---|---|
| Owners | `stockRole = ADMIN` (`isAdmin`, `isOwner`) | `common/company-roles.ts`, web `hooks/useRoles.ts` |
| Erza (finance) | `User.customsFinance = true` (no separate role; an admin sets it on Përdoruesit) | `finance-access.guard.ts` |
| Besi (stock) | `stockRole = MANAGER` | `stock-roles.guard.ts` |
| Rroni, Agoni (engineers) | `stockRole = REQUESTER` + `terreniRole` | — |
| Capability map | The `CUSTOMS_ACTIONS` pattern (action → roles), with a web mirror and a test | `customs.permissions.ts`, web `customsAccess.ts` |
| Audit | No general audit table. I'll copy `TerreniAudit`: append-only, enforced by a trigger, helper `audit(tx, …)` | `terreni.prisma:582`, `terreni-state.ts:534` |
| Notifications | `NotificationsService.notify(tx, userIds, {…})` inside the transaction | `notifications.service.ts:72` |
| Sot | Items computed from data (the "waits" list), like today's stock requests. The `Task` model has no source link and is assigned to an Employee | `projects.service.ts:1103` |
| Files | `ProjectFilesStorage.storeIn()`, content-type check, 20 MB limit, signed links valid for 12 h, R2 when configured. Template to copy: the cost file upload | `project-files.storage.ts`, `finance-office.controller.ts:107` |
| Feature flag | Same as `TERRENI_KULM_V1`: an environment variable read by the API and sent to the web in a finance response | `terreni-template.service.ts:36` |
| Backup (local) | `npm run db:backup` → `~/Backups/solar-panel/acsolar-<time>.dump` | `scripts/backup-db.sh` |
| Formatting | Dates: `formatDate(d, 'd MMM yyyy')` with `sq`. **No helper gives `€592,400.00`**; I'll add one for finance only | `utils/formatDate.ts` |

## 4. What the other pages can give Financa

| Spec needs | What exists | Gap |
|---|---|---|
| Project "won" | `outcome = WON` is set only at **handover** (`project-outcome.ts:20`). "Contract signed" is checklist step 2.2 Kontrata | Q5 |
| Project client | `Project.partnerId → Partner` (required) | — |
| Phase done in Terreni | `setPhaseStatus` KRYER branch → `applyStageLinks` (`terreni-projects.service.ts:1058, 1150`) | One hook call into Financa |
| Phase done in Projektet | `changeStageIn` (`projects.service.ts:789`) and checklist ticks | One hook call |
| Kalkulo budget by category | `SolarCalculation.result` has only panels · inverter · cable · mounting · labour. There is no "accepted" state and only a loose link to the project | Q6 (phase 4) |
| Stock issues to a project | `StockRequest` ISSUED + `StockMovement` OUT with `projectId`, product and quantity | — |
| Unit cost of a stock item | `Product.unitCost` already exists (current value only, no history) | No new column needed |
| Stock receipts for the bill check | `StockMovement` IN has **no supplier and no price**. `Shipment` has a supplier and lines, no prices | The check by receipt works only through a shipment |
| Purchase orders / proformas | None | The check falls back to supplier contracts and the last price |
| Clients | `Partner` (25 rows): name, type, contact, city | No NUI, TVSH no., address |
| Suppliers | `Supplier` (11 rows, used by Stoku): name, country, contact | No NUI, TVSH no., address, IBAN, type |
| Pasqyra / Raporti javor | Neither shows finance today; the weekly-report API already computes a money section that the web does not show | Endpoint only (§10 of the spec) |

## 5. How I plan to map the spec to the database

Following the spec rule "map to what exists; add only when there is none", and keeping every change additive:

| Spec table | Plan |
|---|---|
| `sales_invoices` | **Extend `Invoice` in place.** New nullable columns: `prodataNo` (unique), `installmentId`, `partnerId`, `netEur`, `vatEur`, `documentId`, `legacy` flag, `createdBy` / `updatedBy`, cancel note. `projectId` becomes nullable (dropping a NOT NULL, not destructive). `number` stays as the hidden internal key. `dueDate` stays and is never shown. Live rows keep their number as the legacy number with "mungon numri i Pro-Data". **Nothing is copied**, so the calendar, the reports and the project page keep working |
| `receipts` | **Extend `Payment`**: `invoiceId` becomes nullable (for "arkëtim pa faturë"), plus `partnerId`, `source`, `bankLineId`, `createdById`, cancel fields. With the flag on, a payment is cancelled, never deleted |
| `bills`, `bill_lines`, `bill_checks` | **New tables.** `FinanceCost` also holds Shpenzimet, which must stay untouched. An idempotent copy moves BILL rows into `bills` (tag `company`, status `ne_rregull`, `legacyCostId` unique). With the flag off, the old tab keeps using `FinanceCost` |
| `partners` | **Two registers, as today:** `Partner` = clients, `Supplier` = suppliers. Both get `nui`, `vatNo`, `address`, `prodataName`. `Supplier` also gets `supplierType` and `status`. New `SupplierBankAccount` table. Stock and the project pages are unaffected. The rare "both" case is two rows (Q4) |
| `cost_categories` | New table seeded from the spec plus the live `FinanceCostCategory` values |
| Contracts, annexes, këste, credit notes, supplier payments, bank accounts, imports, lines, loans, loan lines, overdrafts, planned payments, tax deadlines, documents, document links, settings, learned links | New tables, named `Finance…` following the schema style, in a new file `finance-v2.prisma` |
| Audit | New `FinanceAudit`, append-only (trigger) |

**Money: one deviation from spec rule B-7 (Q3).** The app stores money as `Decimal(12,2)` everywhere, which is exact and not a float. I propose to keep `Decimal(12,2)` in the database so it matches the existing code, and to do all engine maths in integer cents, tested to the cent against `fixtures.json`. Percentages are stored as basis points (`Int`).

**Undo / Koshi.** Every table gets the generic undo trigger. Rule A-8 says nothing is ever deleted, so I'll add the Financa v2 routes to `UNDO_SKIPPED_PATHS`. Stoku doganor already does this: cancel and the audit trail take the place of undo there.

**Migrations.**
- Before the first one: back up the local DB with `npm run db:backup`.
- Locally: generate the SQL with `migrate diff` (read-only, **no shadow DB**) and apply it with `db push`, per the local DB rule.
- Production: Render runs `migrate deploy` on merge, so a Neon backup branch must be taken before merging (checkpoint 4).
- Every migration is additive. No drop, rename or truncate.

## 6. Files I will touch (by phase 1)

- **API:**
  - `prisma/schema/finance.prisma`, `partners.prisma`, `supply.prisma`, the new `finance-v2.prisma`, plus one migration.
  - The new folder `modules/finance/v2/`, kept apart:
    - `engine/`: pure functions plus `fixtures.spec.ts`
    - `imports/`: PDF, bank Excel, loan plan
    - access, controllers, services
  - `env.validation.ts` for the flag, and `undo-context.ts` for the skipped paths.
  - One hook line each in `terreni-projects.service.ts` and `projects.service.ts`.
- **Web:**
  - `pages/finance/FinancePage.tsx`: with the flag on it renders the new layout; with it off, today's page.
  - The new folder `features/finance/`, following the Terreni layout.
  - `routes/paths.ts` + `routes/index.tsx`: detail routes such as `/finance/kontratat/:id`, keeping `/finance?tab=` for tabs as the app does today.
  - `ProjectProfile` gets the Paratë tab in phase 4.
- **Not touched:** Shpenzimet and Rrogat (apart from the A-11 check, which already holds), Kalkulo, Stoku, Terreni screens, Sot layout, Pasqyra, Raporti javor.

**New dependencies I'll need approval for (none installed yet):**
- `@anthropic-ai/sdk` (API) for reading PDFs and photos, plus `ANTHROPIC_API_KEY` on Render. This is a paid key; Edon and Vigan should know the cost is per document read.
- An Excel reader on the server for the bank, kartela and loan files. I propose `read-excel-file`, which the web already uses, so no new library family.

## 7. Open questions

1. **R2 in production.** Are `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` set on the Render service? The API does not expose env values to me, and `render.yaml` has none. If they are not set, step one is to create the bucket and set them, and I'll fix the stale `render.yaml` comment.
2. **Production data.** May I run read-only row counts on Neon (`Invoice`, `Payment`, `FinanceCost` by kind) so the migration plan has the real numbers? Nothing else.
3. **Money storage.** Is `Decimal(12,2)` in the database with cent maths in the engine OK, instead of `_cents` integer columns? (Spec B-7, in the spirit of "existing code wins on how".)
4. **Clients and suppliers.** Keep two registers (`Partner` for clients, `Supplier` for suppliers) instead of the spec's single `partners` table? The Furnitorët | Klientët switch reads from both.
5. **"Project won" (spec §10).** In the app, WON means handover. I propose to prompt for the client contract when checklist step **2.2 Kontrata** is ticked, and to list projects in stage MATERIAL or later that have no client contract. OK?
6. **Kalkulo budget (phase 4).** There is no accepted offer and no budget for construction, montim, customs or projektim. I propose: the budget comes from the latest calculation linked to the project, mapped panels → Panele, inverter → Inverterë, mounting → Konstruksion, cable → Material elektrik, labour → Montim. Other categories show "pa buxhet". OK, or should the budget be typed once on the contract?
7. **Live invoice API with no role check.** Should I add `FinanceAccessGuard` to the live invoice routes now, as a small separate fix? It changes today's behaviour for non-finance office users, which the flag-off rule otherwise forbids. Note that the project page loads `/finance/projects/:id` for every project viewer, so that one route would need a narrower check.
8. **Due dates outside Financa.** With the flag on, the Takimet calendar still shows invoice due dates and the weekly report still computes "overdue". The spec says not to touch those pages. Should I leave them, or hide invoice due dates there when the flag is on (a 2-line change each)?
9. **Sot task.** I propose a computed Sot item, "Lësho faturën në Pro-Data: … kësti n". It is shown to finance users while a këst is `per_faturim` and disappears by itself when the invoice is saved, so no `Task` row is created. OK?
10. **Rroni's "his projects".** Outside Terreni there is no per-project assignment. I propose: an engineer sees Paratë for projects where they are a Terreni member or `Project.manager`. OK?
11. **Assistant tools (phase 4).** The chat has no backend at all. Building one (Claude with tools and the rights checks) is a project of its own. I propose to build only the server-side document reading in phases 1–3 and to treat the chat tools as a separate decision.
12. **Erza's login.** Erza is not in the seeds; her account just needs `customsFinance` on. The assistant button is shown only to Edon, Vigan and Rroni (`config/assistant.ts`). That's fine for document reading, which is not the chat. Just confirming.

## 8. Build order after approval

Checkpoint 2 comes first: the migration SQL, the mapping of the live data and the backup path, shown to you before anything is applied. Then phase 1 in this order:
1. Flag and tab bar
2. Clients' fiscal fields and contracts with këste
3. Signals and "Faturo"
4. "Faturë e re" with PDF reading
5. Faturat e klientëve and "Shëno të paguar"
6. Pasqyra cards and grid
7. Dokumentet
8. Engine tests against `fixtures.json`
