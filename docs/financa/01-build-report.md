# Financa v2 — build report

Branch `feat/financa-v2` · updated each phase · nothing committed yet

## Decisions (24 Nov 2026, Eriola: "go with your recommendations")

From `00-discovery.md` §7:

| # | Decision |
|---|---|
| 1 | R2 on Render: **still to check** in the Render dashboard (the four `R2_*` variables) |
| 2 | Production counts read (read-only, 24 Nov): **0** invoices, payments, bills, expenses and salary payments; 1 `EmployeeSalary`; 15 partners; 4 suppliers; **no user has `customsFinance` yet** (Erza's login needs it) |
| 3 | Money stays `Decimal(12,2)` in the database; the engine works in integer cents (deviation from spec B-7, same exactness) |
| 4 | Two registers: `Partner` = clients, `Supplier` = suppliers |
| 5 | Client contract prompted when checklist 2.2 Kontrata is ticked; projects in MATERIAL or later without a contract are listed |
| 6 | Kalkulo budget mapped from the latest calculation (phase 4) |
| 7 | Live invoice routes get a role check; the project page's "Pagesat" stays readable for project viewers |
| 8 | With the flag on, invoice due dates are hidden in Takimet and the weekly report |
| 9 | Sot: a computed item for finance users while a këst is `per_faturim` |
| 10 | Engineers see Paratë for projects where they are a Terreni member or the project manager |
| 11 | Only server-side document reading now; the assistant chat later |
| 12 | Erza: turn on "Financa" (`customsFinance`) in Përdoruesit |
| — | Approved: `@anthropic-ai/sdk` (with `ANTHROPIC_API_KEY` on Render) and `read-excel-file` on the API |

## Built so far

| Part | Where | Tests |
|---|---|---|
| Engine (spec §6) | `apps/api/src/modules/finance/v2/engine/` | `engine.fixtures.spec.ts` (fixtures.json to the cent), `engine.rules.spec.ts` |
| Bank Excel + linking, loan plan (§7.2, §7.3) | `apps/api/src/modules/finance/v2/imports/` | `imports.spec.ts` |
| Money/date format, labels, banned-strings test (§13.3) | `apps/web/src/features/finance/format/` | `format.test.ts` |
| Schema phase 1 + migration | `apps/api/prisma/schema/finance-v2.prisma`, `finance.prisma`, `partners.prisma`, `projects.prisma`, `supply.prisma` | integration run (below) |

Rules taken from `fixtures.json` where the spec is silent:
- Total "Financuar nga ACE" adds only projects with a positive value.
- The forecast's month ends start at the first full month after the bank date.
- Net = gross ÷ 1.18, to the nearest cent.
- Only a bill that costs ACE more than expected can be contested.

## Checkpoint 2 — migration and data mapping (waiting for approval)

### Migration `20261124120000_finance_v2_phase1`

Additive only. The SQL was generated offline (schema against schema, no database) and checked by hand.

- **New enums:** contract type and status, këst workflow and signal, document type, receipt source.
- **New tables:**
  - `FinanceContract`, `FinanceContractAnnex`, `FinanceInstallment`
  - `FinanceInvoiceLine`
  - `FinanceDocument`, `FinanceDocumentLink`
  - `FinanceSetting`
  - `FinanceAudit` (append-only, enforced by the trigger `finance_audit_readonly`)
- **New nullable columns:**
  - `Invoice`: `prodataNo` (unique), `installmentId`, `partnerId`, `netEur`, `vatEur`, `vatBp`, `expectedOn`, `updatedById`, `cancelledById`, `cancelNote`
  - `Payment`: `partnerId`, `createdById`, `cancelledAt`, `cancelledById`, `cancelNote`; plus `source`, which defaults to `MANUAL`
  - `Partner`: `nui`, `vatNo`, `address`, `prodataName`
- **Two NOT NULL constraints dropped:**
  - `Invoice.projectId`, for an invoice without a project.
  - `Payment.invoiceId`, for money received before an invoice.
- **Not changed:** no drop, no rename, no truncate. Shpenzimet and Rrogat are untouched.

Live code adjusted for the two nullable columns. These are null guards only; behaviour with the flag off is the same:
- `calendar.service.ts`
- `company-report.service.ts`
- `finance.service.ts`: the summary skips invoices without a project. The live "delete payment" route refuses a receipt without an invoice, so it can never remove a v2 receipt.

### How the live data maps (the same migration, idempotent)

| Live | New | How |
|---|---|---|
| `Invoice` row | stays in `Invoice` | `partnerId` ← the project's partner. `number` stays (internal, hidden in v2). `prodataNo` stays empty: "mungon numri i Pro-Data" |
| `Payment` row | stays in `Payment` (a receipt) | `partnerId` ← its invoice's client. `source = MANUAL` |
| `FinanceCost` BILL | phase 2 (`bills`) | Production has 0 rows; the copy comes with the phase 2 migration |
| `FinanceCost` EXPENSE, salaries | not moved | Shpenzimet and Rrogat keep their tables |

Nothing is copied, so the calendar, the weekly report and the project page keep reading the same rows. Row counts are therefore unchanged by construction. Running the migration twice is impossible (Prisma records it), and the two `UPDATE`s only fill empty values.

### Applied locally (24 Nov 2026, approved)
- Backup: `~/Backups/solar-panel/acsolar-20261124-185135.dump`.
- `prisma db push` refused because of its generic warning on the new unique `prodataNo`. Instead of `--accept-data-loss`, the reviewed `migration.sql` was applied with `psql -1` (one transaction), the same SQL production will run.
- Rows before and after: 14 invoices, 9 payments, 0 costs, 25 partners. Every invoice and payment has a client.
- `migrate diff --exit-code`: the database matches the schema. The audit trigger refuses updates (checked in a rolled-back transaction).
- Integration run on a throwaway database: the migrations match the schema and all 58 integration tests pass. 275 API unit tests pass.

### Backup and apply plan
1. Local:
   - Run `npm run db:backup`, which writes to `~/Backups/solar-panel/acsolar-<time>.dump`.
   - Apply with `prisma db push` (the local DB has no migration table), then run the two backfill `UPDATE`s and the audit trigger from the migration file with `psql`.
   - No shadow database.
2. Production: the migration runs in the Render build (`migrate deploy`) when the branch is merged. A Neon backup branch is taken first. That happens at checkpoint 4, only on your word.

## Phase 1 API (24 Nov 2026)

Everything is under `/finance/v2`. Every route answers 404 while `FINANCA_V2` is off. The one exception is `GET /finance/v2/status`, which tells the web which Financa to show.

| Area | Routes | Rights (spec §9) |
|---|---|---|
| Pasqyra | `GET overview` (cards, grid, decisions, deadlines), `GET sot` | Owners, Erza |
| Kontratat | list, get, create, edit, `PUT :id/plan`, annexes, cancel | Owners, Erza |
| Këste | `expected`, `ready` | Owners only for `ready` (MANUAL signal) |
| Faturo | `POST installments/:id/faturo` | Owners only |
| Faturat e klientëve | `summary`, list, get, create from Pro-Data, set the Pro-Data number, cancel, `receipts` ("Shëno të paguar"), loose receipts | Owners, Erza |
| Dokumentet | upload, list, `missing` ("Mungojnë"), per record, link, cancel, signed `content` | Owners, Erza; the file link carries its own signature |
| Cilësimet | `GET` / `PATCH settings` (known keys only) | Owners change, Erza reads |

### Signals
A këst becomes **gati** on its own when:
- the contract is signed (`signing`)
- a Terreni phase is marked KRYER (`terreni:F7`)
- a checklist step is ticked, by hand or by Terreni (`checklist:4.3`)

These run in the same transaction as the change and do nothing while the flag is off.

### Audit
`FinanceAudit` refuses both UPDATE and DELETE (migration `20261124140000_finance_audit_locked`). "Zhbëj" (undo) never records it: undoing a checklist tick puts the këst back, and the audit still shows what happened.

### Tests
`test/integration/finance-v2.int-spec.ts` covers:
- flag off → 404, while the live Financa still works
- rights per role
- a bad plan refused
- signing and checklist signals
- Faturo refused for Erza
- Sot task → invoice saved → faturuar → Sot task gone
- a duplicate Pro-Data number refused
- part payment, then paid; overpayment refused
- an invoice with payments can't be cancelled
- the PDF served only through a valid signed link
- the over-installment warning
- the audit can't be deleted

## Phase 1 web (25 Nov 2026)

With `FINANCA_V2` on, `/finance` shows the new page; with it off, nothing changes. The page asks `GET /finance/v2/status`. Code: `apps/web/src/features/finance/`.

| Screen | What is there |
|---|---|
| Tab bar | Main: Pasqyra · Faturat e klientëve · Faturat e marra · Pagesat & Banka · Shpenzimet · Rrogat. Side group: Kontratat · Furnitorët · TVSH & Mbyllja · Dokumentet. `?tab=` as before, so old links still land. |
| Pasqyra | Four cards: Banka and Borxhi stay "—" until phases 2–3. Projektet dhe këstet grid with Shitje të tjera and totals. Vendimet që presin (Faturo, owners only). Afatet e ardhshme. Forecast and margin show "comes later" cards. |
| Faturat e klientëve | Cards (Pa faturuar nga kontratat instead of Me vonesë). Gati për faturim banner. Chart by month. "Sa kohë presin" in one neutral colour. Filters. Table with the Pro-Data number or "mungon numri i Pro-Data", Kësti or "Pa këst", Pritet. Row action Shëno të paguar. |
| Faturë e re | PDF upload at the top. Two modes. Fields filled from the këst. Totals box. Required Numri zyrtar. "Data e pritur (opsionale)" with its help text. The "Pas kësaj fature mbeten …" line. Anulo · Ruaj faturën. Warnings shown after saving, never blocking. |
| Kontratat | Cards, type filters, table with "n nga m këste të paguara". Kontratë e re with the plan editor: shares to amounts, the last këst takes the rounding cent, the 100% pill, and a signal per këst (signing, project step, by hand). |
| Kontrata · detaj | Cards, the plan table (Sinjali with "erdhi …", Data e pritur editable, Faturo / Shëno gati / Shto faturën), Kushtet, Dokumentet with upload. |
| Dokumentet | Mungojnë, Si ruhen, types list, table, upload with type, cancel with a note (the file stays). |
| Faturat e marra | The live bills tab, unchanged, with a note that phase 2 replaces it. |
| Shpenzimet, Rrogat | The live tabs, unchanged. |
| Pagesat & Banka, Furnitorët | "Comes later" cards. |
| TVSH & Mbyllja | "TVSH-ja dhe mbyllja e muajit bëhen në Pro-Data." |

Checked in Chrome against a copy of the local database (`acsolar_preview`, since dropped). The steps:
1. Edon pressed Faturo on Pasqyra.
2. Erza saw the këst in the banner and added invoice 170/2026 from a PDF.
3. The këst showed "Faturuar". A €10,000 receipt made it "Pjesërisht paguar".
4. The cards on the contract and on Pasqyra followed.

No console errors. Web: typecheck, lint, the colour lint and 155 tests pass. These include the parser for typed euro amounts and the banned-words test.

### Phase 1 leftovers, done on 25 Nov 2026
- Decision 7: `FinanceAccessGuard` on every live invoice route except the project page's `GET finance/projects/:projectId`.
- Decision 8: with the flag on, Takimet shows no invoice due dates. The weekly report has no "overdue", no "to follow" and no "expected next week". Its "Të arkëtuara" card counts payments.
- Decision 9: the "Financa · n" card on Sot (after "Pret për mua") and on Pasqyra, since Erza cannot open Sot. It holds Faturo items and "Shto kontratën e klientit" for projects without a contract.
- Contract page: "Kontrata e nënshkruar" download, "Shto aneks", Historiku.
- PDF reading routes exist (`read-invoice`, `read-bill`). They answer "not available" until `ANTHROPIC_API_KEY` is set, and the dialog then says "plotësoje me dorë". **Never tried with a real key.**

## Checkpoint 3 — phase 2, money out (25 Nov 2026, waiting for approval)

Approved by Eriola ("yes apply it and build phase 2"). New screens built in full (tables, API and UI). Per spec: no due dates, no "vonesë", no approvals. Bill strip: E re → Në kontroll → Në rregull → Kontestuar → Pritet notë kreditore.

### Migration `20261125120000_finance_v2_money_out`
- New file `prisma/schema/finance-v2-money-out.prisma`. It holds the bills, bill lines and checks, credit notes, supplier payments and supplier bank accounts, plus categories (17 seeded). It also has the phase-3 tables, so phase 3 needs no second migration: bank accounts (RBKO, NLB, PCB, Paysera seeded), bank imports and lines, link rules, loan and loan lines, overdraft, planned payments, tax deadlines.
- `Supplier` gains `nui`, `vatNo`, `address`, `prodataName`, `supplierType` and `status`.
- Check constraints:
  - a project-tagged bill needs a project;
  - a credit note goes either to a client or from a supplier;
  - each bank line has exactly one amount sign.
- `@@unique([supplierId, supplierNo])`: the same bill can't be saved twice (409 "…ruajtur më parë").
- Applied to local `acsolar` on 25 Nov, after a backup (`~/acsolar-backup-before-finance-v2-money-out-20261125-1157.dump`). No drift; `undo_attach_triggers()` re-run. The integration run checks "Migrations match the schema".

### How live bills map
- Live `FinanceCost` rows of kind BILL are copied into `FinanceBill` (idempotent; `legacyCostId` unique):
  - net = gross, VAT 0 (the live table has no VAT split);
  - status Në rregull;
  - tag Projekt when the row has a project, Kompania otherwise;
  - the supplier is set only on an exact, unique name match, otherwise the name stays in `legacyParty`;
  - attached files become `FinanceDocument` rows pointing at the same stored file.
- The same copy is in `apps/api/scripts/finance-copy-live-bills.sql`. **Run it again when the flag is switched on in production**, so bills entered in the meantime come across. Production had 0 bills on 24 Nov.

### API (`apps/api/src/modules/finance/v2/`)
- `finance-bills.service.ts`:
  - list, summary, detail, history;
  - create runs the check at once. The bill is stored as Në rregull or Kontestuar, so "E re" and "Në kontroll" are passing states that are never saved;
  - Erza's note, the owner decision, credit note, cancel.
- The check compares two things:
  - qty with the linked shipment (Stoku);
  - the unit price with the same product's last bill line (or the same description).

  There are no proformas yet, and supplier contracts hold no prices, so those two comparisons are not made. Tolerance comes from the settings: 2% or €50, whichever is larger.
- Contested: owners are notified (`FINANCE_BILL_CONTESTED`). Only ADMIN decides. "Prano diferencën" → Pranuar me diferencë. "Kërko notë kreditore" → Pritet notë kreditore, then a credit note → Mbyllur me notë kreditore. Finance users are notified of the decision.
- `finance-suppliers.service.ts`:
  - Furnitorët list sorted by debt, and Klientët;
  - the supplier card: money, a ledger with running balance and "Mbuluar" (computed, never stored, oldest bills first, contested bills never covered);
  - bank accounts with "Shëno të verifikuar" (who was called, which number);
  - fiscal data, manual payments, credit notes.
- Bills keep `extraction.readFields`, the fields the assistant read, so the check page shows "lexuar".
- Client credit notes: `POST invoices/:id/credit-notes`. They lower what is left on the invoice.
- Rights: new `writeBills` and `payOut` (ADMIN, FINANCE); the decision stays `decideContested` (ADMIN).
- Pasqyra: the "Borxhi ndaj furnitorëve" card is live. Contested bills appear under "Vendimet që presin".

### Web (`apps/web/src/features/finance/`)
| Screen | What is there |
|---|---|
| Faturat e marra | Four cards (Fatura të marra, Borxhi ndaj furnitorëve, Të kontestuara, Avans i dhënë). The five-step strip with counts. The upload banner. Filters Të gjitha · Kontestuar · Pritet notë kreditore · Projekt · Stoku · Kompania. Table: Nr. dhe data · Furnitori · Ku shkon · Përputhja · Shuma (TVSH below) · Statusi. Footer line about paying per supplier. |
| Faturë e re e furnitorit | PDF first. The assistant fills fields and proposes the supplier, tag, category and project. Pick a supplier or add a new one. Ku shkon (project / shipment / category). IBAN. Optional lines. After saving: Në rregull, or Kontestuar with the difference, plus warnings, and "Hap faturën". |
| Fatura · kontrolli (`/finance/faturat-e-marra/:id`) | Status and the two owner buttons. They are visible to everyone and enabled for owners only ("Vendimi është i pronarëve"). Steps Ngarkuar · Lexuar nga asistenti · Konfirmuar · Përputhja · Vendimi. Document preview. Të dhënat e lexuara. Përputhja table with the tolerance. Shënimi i Erzës. Notat kreditore. Historiku. Anulo with a reason. |
| Furnitorët | Switch Furnitorët / Klientët. Borxhi first, then Fatura · Nota kreditore · Pagesa · Kontestuar · Pagesa e fundit. "Furnitor i ri". |
| Kartela e furnitorit (`/finance/furnitoret/:id`) | Cards. Ledger with running balance and the Mbuluar pill, plus the note that it is only a calculation. Bank accounts with verification. Fiscal data edit (including Blocked). Pagesë me dorë. Notë kreditore. "Krahaso me Pro-Data" is disabled until phase 3. |

The history list is now one shared component (`HistoryCard`) for contracts and bills.

### Tests
- API integration: **76/76, three runs in a row** (plus two more), on a throwaway database. 10 tests cover phase 2:
  - duplicate number gives 409;
  - a project tag needs a project;
  - last price at +4% / €40 passes, at +14.4% is contested;
  - the full contested flow, with notifications and owner-only decision;
  - accepting a difference;
  - debt and Mbuluar;
  - advance;
  - IBAN verification and warning;
  - new supplier plus a client credit note;
  - Besi gets 403.
- One unrelated fix to the test harness: the test app now listens on one port (`test/integration/test-app.ts`). Before, supertest opened a port per request and about one run in five failed with "socket hang up" in a phase-1 test.
- API unit: 275. Web: typecheck, lint, colour lint (only the 4 old violations in logistics and TodayWork), 155 tests.
- In Chrome against local `acsolar`, as Erza and Edon:
  1. Erza saved two bills from a new supplier. The second line cost €120 against €100 last time, so it came back Kontestuar with €200.
  2. Erza wrote her note. Edon pressed "Kërko notë kreditore".
  3. Erza added the €200 credit note and the bill closed.
  4. The supplier card showed €2,000 debt; Furnitorët and Pasqyra followed.

  No page errors. The test suppliers "Elektro Test …" and their bills are still in local `acsolar`.

### Not done / open
- Besi (Logistics) cannot see stock-tagged bills yet (403 on every bill route). Spec section 9 gives him the bills tagged Stoku and their documents, with prices only when `besi_sees_prices` is on.
- PDF reading with a real key (`ANTHROPIC_API_KEY`).
- Phase 3: done, see checkpoint 4 below.
- Still waiting on Eriola: the R2 variables on Render, Erza's `customsFinance` in production, `ANTHROPIC_API_KEY`.

## Checkpoint 4 — phase 3, bank, loan, forecast (25 Nov 2026, waiting for the first real Excel)

Started on Eriola's "yes go ahead with phase 3". The spec's checkpoint for this phase is **the first real Pro-Data bank Excel from Erza**: everything below ran on test files built in the Pro-Data layout, not on a real export yet.

### Migration `20261125160000_finance_v2_bank`
- The phase-3 tables came with the phase-2 migration. This one only adds `Payment.bankLineId` (FK to `FinanceBankLine`, `ON DELETE RESTRICT`, indexed). With it, a client receipt knows which bank line it came from.
- Applied to local `acsolar` on 25 Nov after a backup (`~/acsolar-backup-before-finance-v2-bank-20261125-1540.dump`). `undo_attach_triggers()` was re-run. The integration run checks "Migrations match the schema".
- New API dependency: `read-excel-file` 9.3.10 (reads .xlsx on the server).

### API (`apps/api/src/modules/finance/v2/`)
- `finance-bank.service.ts`, the bank:
  - The four accounts, each with its balance. Balance = opening balance + lines from the opening date on. Each account shows "deri më …" and goes amber after `bank_stale_days`, with an unlinked count and the overdraft.
  - The import follows upload → proposal → **Konfirmo**; only Konfirmo writes. Lines already imported (same Pro-Data ID) are skipped. A second confirm gives 409.
  - Linking order:
    1. the loan, by its Excel name and the plan amount;
    2. the client or supplier by "Subjekti" (`prodataName`, or the name);
    3. a remembered rule (Kontoja + Subjekti);
    4. the account prefixes set as plain lines.
  - Writes:
    - receipts spread over the client's oldest open invoices, with any rest kept as a payment without an invoice;
    - supplier payments (source "banka");
    - the loan line marked paid.
  - "Lidh" for a line that stayed unlinked. Its choices are a client, a supplier (or a new one), the loan, or "Tjetër". With "Mbaje mend" the link is remembered, and the client or supplier learns its Pro-Data name.
  - "Pagesat sipas furnitorit".
- `finance-loans.service.ts`, the loan:
  - The plan is read from Excel, or from a PDF through the assistant.
  - Each row is checked: payment = interest + principal, and the balance must go down to 0.
  - Nothing is saved before "Konfirmo".
  - "Ngarko plan të ri" makes a new plan version and keeps the instalments already paid.
  - "Shëno të paguar" covers a payment that is not in the bank Excel.
  - The overdraft: limit, rate and end date. The used and free amounts come from the account balance.
- `finance-planning.service.ts`:
  - Planned payments (a date, or the month only), with "Kryer" and cancel.
  - The tax calendar, seeded for this month and the next three:
    - payroll tax on `tax_pay_day`;
    - VAT on `vat_pay_day`;
    - the profit-tax advance on 15 Jan/Apr/Jul/Oct;
    - the annual return on 31 Mar.

    Each row can be marked done and its date can be changed.
  - The 13-week forecast:
    - Starting point: the bank today.
    - Money in: këste with an expected date.
    - Money out: the loan plan, salaries, taxes, bank fees and the planned payments.
    - Each week is checked against `safety_cents` and the free overdraft.
    - The supplier debt is shown beside the chart and is not subtracted.
  - "Krahaso me Pro-Data": the kartela Excel beside the app's balance. It writes nothing except the stored file.
- Pasqyra:
  - the Banka card is live (balance, "deri më", stale, lines without a link);
  - the loan instalment and the tax deadlines are in "Afatet e ardhshme".
- Rights: new `importBank` (ADMIN, FINANCE). Planned payments use the existing `planPayments`.
- Documents can now also be linked to `FinanceBankImport`, `FinanceLoan` and `Supplier` (needed for the Kredia page and the kartela).

### Web (`apps/web/src/features/finance/`)
| Screen | What is there |
|---|---|
| Pagesat & Banka | One card per account (balance, "deri më …", amber when stale; click to set the opening balance, date and IBAN) and "Linja pa lidhje". "Banka nga Pro-Data" with "Ngarko Excel-in nga Pro-Data" → account → proposal (counts, each line with its link and why) → Konfirmo / Anulo importin. Bank lines with Të gjitha / Pa lidhje and "Lidh". Pagesat sipas furnitorit. Right column: Kredia (next instalment, interest/principal, what is left, "Shih planin", "Kredi e re"), Overdrafti, Pagesat e planifikuara (+ Shto pagesë, Kryer, total, "Pagesat ndaj furnitorëve nuk kanë afate. Kjo listë është vetëm për planifikim."). |
| Kredia (`/finance/kredia/:id`) | Cards: next instalment, paid so far, left to pay, interest paid this year. The plan with Paguar (date, "banka") / I ardhshmi / Për t'u paguar. How it appears in the bank Excel (editable). Overdraft. Documents. "Ngarko plan të ri". |
| TVSH & Mbyllja | Tax calendar: green with time to spare, amber within 7 days, red on the day and after, "Shëno të kryer" / "Rihap", "ndrysho datën". Below it the quiet card "TVSH-ja dhe mbyllja e muajit bëhen në Pro-Data." |
| Pasqyra | Live Banka card. "Parashikimi i parave · 13 javë" with the lowest point and its result (Mjafton · Ngushtë · Me overdraft · Nuk mjafton), a weekly bar chart (zero line, colour by result), supplier debt beside it, and the këste with no expected date. Loan and tax rows in "Afatet e ardhshme". |
| Kartela e furnitorit | "Krahaso me Pro-Data" is live: upload the kartela → app balance, Pro-Data balance, difference, and the kartela lines. |

### Assumptions to confirm with the first real files
- The bank Excel must be **.xlsx**. An old .xls gets "ruaje si .xlsx". The column names are read from the setting `bank_excel_headers` (default: the Pro-Data "Regjistrimi i ekstraktit" columns). If Erza's export names a column differently, change the setting; no code change is needed.
- Kartela sign: for a supplier, Pro-Data writes bills on **Kredi** and payments on **Debi**, so the Pro-Data balance = Kredi − Debi.
- In the test run the client and supplier lines came in unlinked because those partners had no Pro-Data name yet. One "Lidh" with "Mbaje mend" fixes each partner for good. `bank_plain_accounts` (ATK, customs, salaries) is empty by default, so Erza links those once with "Tjetër" + remember, or we fill the setting from her first file.
- The forecast takes salaries, taxes and fees from the settings when set. Otherwise it uses the bank lines:
  - salaries: lines with an employee or "paga/rrog";
  - taxes: "ATK/tatim/trust/kontribut";
  - fees: "interes/provizion/komision/tarif/mirëmbajtje".

  Both salaries and taxes use the average of the last 3 months. Setting `monthly_salaries_cents` and `monthly_taxes_cents` is more reliable.
- "Lidh" cannot create a new client (it can create a new supplier). Clients come from Kontratat / Projektet.

### Tests
- API integration: new spec `finance-v2-bank.int-spec.ts`, 7 tests:
  1. propose → confirm (receipt on the invoice, supplier payment, loan line paid, balance, 409 on a second confirm);
  2. "Lidh" with remember, so the next file links by itself;
  3. wrong columns give 400;
  4. a bad loan plan gives 400;
  5. planned payments, taxes and the forecast;
  6. the kartela compare (and its document on the supplier);
  7. Besi gets 403.
- Integration and unit results:
  - API integration: **83/83, three runs in a row**, on a throwaway database. Earlier runs had failed now and then in `finance-v2.int-spec.ts`. The cause was a phase-1 assertion that expected an empty Banka card; the bank spec shares the database and can run first. The assertion now accepts either state.
  - API unit (jest): 279.
  - Web: typecheck, ESLint, colour lint (only the 4 old violations), 155 tests.
- In Chrome against local `acsolar`, as Erza (and Edon for the buttons), with test files in the Pro-Data layout:
  1. A new loan from a 12-month Excel plan ("Plani përputhet").
  2. A 5-line bank import. The loan instalment linked itself, and the Kredia page showed instalment 1 "Paguar · 16 Nën · banka".
  3. "Lidh" linked a supplier payment (€500 reached the supplier card, and the Pro-Data name was learned), a client receipt and a plain line.
  4. A planned payment was added.
  5. The tax calendar was checked.
  6. The forecast showed "Nuk mjafton" (the test bank is negative).
  7. The kartela compare was run.

  No page errors, and no sideways scroll at phone width. One bug found and fixed: the Kredia page's documents gave 400 (record type not allowed). An assertion now covers it.
- Test data left in local `acsolar`: the loan "RBKO", the RBKO bank lines, the planned payment "Paneli për Veriu", the test documents.

### Not done / open
- **The checkpoint itself:** the first real bank Excel and one real kartela from Erza.
- Phase 4: project cost from stock issues and tagged bills, Projektet → Paratë, "Financuar nga ACE", the margin table, the bill check against stock receipts, "Mungojnë" complete, assistant tools.
- Still waiting on Eriola: the R2 variables on Render, Erza's `customsFinance` in production, `ANTHROPIC_API_KEY` (also needed to read a loan plan from PDF).

## Checkpoint 5 — phase 4, project money (25 Nov 2026, waiting for the hand check on two real projects)

Started on Eriola's "go ahead with phase 4". The spec's done-check for this phase is: **the margin table and Paratë match a hand calculation for two real projects.** Locally that holds for one test project (below) and for the integration fixtures. The real check needs real stock issues and bills, so it comes after the data is in production.

### No migration
Phase 4 reads tables that already exist: `StockMovement`, `Shipment`, `FinanceBill`, `SolarCalculation`, Terreni progress. Nothing new was written to the database.

### API (`apps/api/src/modules/finance/v2/`)
- `finance-projects.service.ts` (new), the cost of each project:
  - **Material**: stock issued to the project (sum of the OUT movements, returns subtracted), plus received shipments sent straight to the site (`Shipment.projectId`). Each item is valued at the **latest bill price** for that product. When there is no bill yet, it uses the catalogue `unitCost`, marked "nga katalogu".
  - **Work and services**: received bills tagged with the project, net of VAT, minus their credit notes.
  - **Budget**: from the project's latest Kalkulo calculation (panels, inverter, electrical material, mounting, labour). Batteries and other items have no budget line ("Tjetër").
  - Per project: contract net and gross (contracts that are not DRAFT, with annexes), invoiced, collected, cost so far, **Financuar nga ACE = cost so far − collected net of VAT**, margin so far = invoiced net − cost, **expected margin = contract net − the larger of budget and cost**. When every contract is FINISHED, the final cost is used. Also "mbi buxhet", and "Faturimi mbetet pas punës" when Terreni is 15 points or more ahead of the invoiced share.
- Routes:
  - `GET finance/v2/projects/margins` (Financa);
  - `GET finance/v2/projects/:id/money` (Paratë).
- New right `viewProjectMoney`: ADMIN, FINANCE, ENGINEER. An engineer sees Paratë **only for projects where they are a Terreni member or the project manager**, and gets 403 everywhere else, including Pasqyra and the margin table.
- Pasqyra grid: the "Financuar nga ACE" column and total are now filled in.
- Bill check (`finance-bills.service.ts`): a bill line is now compared with **what was really received** (IN movements of the linked shipment, including split shipments), not only with what was ordered. When the bill has no linked shipment, the check uses the supplier's received shipments within ±60 days, but **only when exactly one of them has the item**; otherwise it falls back to the last price.
- Mungojnë now also lists received bills without a file ("Faturë e marrë pa skedar") and loans without an amortisation plan.
- `finance-assistant-tools.service.ts` (new): four tools for the assistant:
  - `debt_per_supplier`;
  - `open_invoices_per_client`;
  - `project_installment`;
  - `financed_by_ace`.

  Each answer carries links into the app, and each tool has the same rights as the screen it reads. An engineer's answers cover only their own projects, and salaries are never included. Routes: `GET finance/v2/assistant/tools`, `POST finance/v2/assistant/tools/:name`. **The chat itself is not built (decision 11)**; it only needs `ANTHROPIC_API_KEY` and a screen.

### Web
| Screen | What is there |
|---|---|
| Pasqyra | The grid's "Financuar nga ACE" column with its total. "Marzha sipas projekteve" replaces the placeholder. Its columns are project, contract (net), invoiced (bar), cost so far (with the budget), expected margin (with "deri sot"), Financuar nga ACE, and a note ("Mbi buxhet" / "pa buxhet"). Each project links to its Paratë. |
| Projektet → Paratë | Behind `FINANCA_V2` and `viewProjectMoney`; otherwise the old payments section stays. It shows cards for the contract, invoiced, collected, cost so far (material · work) and Financuar nga ACE; the "Faturimi mbetet pas punës" warning; the këste; a Marzha card (so far and expected, with one sentence on why the margin so far can be low mid-project); Materiali (budget vs issued per category, then each item with quantity, price and value); Puna dhe shërbimet (bills grouped by supplier). |
| Dokumentet → Mungojnë | Bills and loans in the list. "Hap" opens the bill or the loan. |

### Hand check (local `acsolar`, project 36 "Hala tregtare, Prishtinë")
Test data was added with the API: a contract of €40,000 net / €47,200 gross (30/60/10, signed), invoice PD-HALA-1 €14,160 with €7,080 collected, and a subcontractor bill MK-114 of €6,500 net tagged to the project. The project already had stock issues, three older invoices and a Kalkulo calculation.

| Figure | By hand | App |
|---|---|---|
| Material | 96×95 + 24×38 + 400×0.90 + 120×1.10 = €10,524.00 | €10,524.00 |
| Cost so far | 10,524 + 6,500 = €17,024.00 | €17,024.00 |
| Collected net | 7,080/1.18 + the older receipts = €13,403.39 | — |
| Financuar nga ACE | 17,024 − 13,403.39 = €3,620.61 | €3,620.61 |
| Margin so far | invoiced net 36,677.97 − 17,024 = €19,653.97 | €19,653.97 |
| Expected margin | 40,000 − max(23,967.20 budget, 17,024) = €16,032.80 | €16,032.80 |

The margin table, the Paratë page and the assistant tool give the same figures.

**One difference to know about:** the Pasqyra grid shows this project as €14,160 invoiced, while the margin table shows 92%. The grid counts only invoices tied to an instalment; the other three go to "Shitje të tjera". The margin counts **every invoice on the project** as its revenue. Both are intended, but Erza should hear it once.

### Assumptions to confirm
1. Price of an issued item = the latest bill price; the catalogue price is used only while no bill exists (D-9).
2. Material includes deliveries sent straight to the site, not only issues from the warehouse.
3. "Përfundimtare" (final cost) means every client contract of the project is FINISHED.
4. The budget is the latest Kalkulo calculation. Batteries and other items have no budget line.
5. The receipt check without a linked shipment needs exactly one received shipment from that supplier within ±60 days.
6. Engineers: Paratë only for their own projects (decision 10); no Pasqyra and no margin table.

### Tests
- API integration: new spec `finance-v2-projects.int-spec.ts`, 5 tests:
  1. the cost and margin figures, with grid and margin table agreeing;
  2. engineer access (member and manager 200, others 403);
  3. the stock-receipt check (12 billed vs 10 received → kontestuar; two possible shipments → last price only);
  4. Mungojnë with the bill and the loan;
  5. the assistant tools (lists per role, the supplier debt, an engineer sees only their own project, an unknown tool gives 400).
- Results: API integration **88/88, three runs in a row**; API unit (jest) 279; web typecheck, ESLint, colour lint (the 4 old violations only), 155 tests.
- In Chrome as Erza: Pasqyra (grid and margin table), project 36 → Paratë at desktop and phone width, Dokumentet → Mungojnë. No page errors. One layout fix: the five Paratë cards were too narrow beside the project sidebar, so they now wrap to three per row.
- Test data left in local `acsolar`: contract KT-2026-001 on project 36, invoice PD-HALA-1 and its receipt, supplier "Montimi Kosova (nënkontraktor)" and bill MK-114.

### Not done / open
- **The done-check itself:** a hand check on two real projects, once their stock issues and bills are in production.
- The assistant chat (it needs `ANTHROPIC_API_KEY`). Still open from before: R2 variables on Render, Erza's `customsFinance` in production, and the first real bank Excel and kartela.

## Checkpoint 6 — the spec's remaining tests and deliverables (25 Nov 2026)

Started on Eriola's "ok do the gaps in section 2". These close sections 13 and 14 of the spec, apart from what needs Erza's real files.

### Demo dataset reproduces `fixtures.json` (spec 14)
- `apps/api/test/support/finance-fixtures.ts` loads the whole fixtures file into a database **through the API**, so every rule runs. Only what other modules own is written with Prisma: clients and projects, the stock issues, the received shipment, and the Kalkulo budgets.
- The load covers:
  - the settings, the 9 suppliers and the 6 projects with their contracts and këste;
  - the invoices and receipts, the 2 invoices without a këst, every bill and credit note;
  - the contested bill with its receipt and last price, and the supplier payments;
  - an opening balance and one bank statement per account (data until 20 Nov);
  - the overdraft, the 60-line loan with 10 lines paid, and the planned payments.
- The amounts the fixtures leave open are filled so the totals still add up. Each is chosen in the loader and written down there: the dates, which supplier did each project's work, and how a supplier's total splits over its bills.
- `test/integration/finance-v2-fixtures.int-spec.ts`, 8 tests, reads every number back from the screens' routes:
  1. every këst status;
  2. each project's Paratë and margin row;
  3. the Pasqyra and tab-card totals;
  4. every supplier's balance and state;
  5. the contested bill and its check rows;
  6. Montimi Kappa's kartela with the "Mbuluar" marks;
  7. the loan;
  8. the 13 forecast weeks, month ends, lowest point, the supplier debt beside the chart and the këste without a date.

  All of them match `fixtures.json` to the cent.
- `scripts/test-integration.sh` runs this spec first, on the still-empty database (its totals are whole-company), then everything else.

**It found three real bugs, now fixed:**
1. **Bill check with two sources:** with a stock receipt and a last price on the same line, every check row got the whole line's difference and result. The cable's receipt (10,000 = 10,000) showed "mbi tolerancë €300", and the bill's difference was counted twice (€780 instead of €390). Now each row carries its own part of the difference: the quantity part at the billed price, and the price part for the rest. The parts add up to the line, a matching row says "ok · €0", and the bill's status is still decided per line. This affects the "Faturë e marrë · kontrolli" page and the "Vendimet që presin" amount. It is engine code (`engine/money-out.ts`) plus how `finance-bills.service.ts` stores the rows.
2. **The forecast ignored a fees setting:** salaries and taxes can come from a setting, but bank fees came only from last month's bank lines. Added the setting `monthly_fees_cents` (empty = the bank lines, as the spec says), the same pattern as `monthly_salaries_cents`.
3. **"Këste pa datë të pritur" also counted invoices without a këst.** Spec 6.7 and the label say këste only, so now it counts këste only. An invoice without a këst that has an expected date still goes into the forecast.

### Test 3 — no due date, "late" or reminder (spec 13.3)
The phase-1 test already scanned `features/finance`. It now also covers the live components that v2 reuses. The salary screens (SalariesTab and its two dialogs) are scanned in full. v2 opens the costs list only as expenses, never the old bill or invoice views (the test fails if FinanceV2Page imports them). Every "Me vonesë" / "Afati i pagesës" in the shared CostsTab sits behind its bill branch. The live page (flag off) keeps its due dates unchanged, as the spec says.

### Test 9 — reading a PDF or a photo (spec 13.9)
- Three synthetic files in `apps/api/test/fixtures/finance-reading/`, made with headless Chrome:
  - a Pro-Data-style invoice PDF (FSH-2026/0143, the fixture's Eta Elektro invoice);
  - a supplier bill PDF (Lambda Kabllo 2026-1187, the fixture's contested bill);
  - a phone photo of a bill (Transporti Besa TB-1402, rotated and blurred, JPEG).
- `finance-invoice-reader.spec.ts`, 9 tests with a stubbed model:
  - all three files map to the right form fields (cents, dates, VAT, lines, IBAN);
  - the bill proposes the known supplier, and the photo proposes a new one;
  - doubtful values are dropped;
  - a failure, an early stop, a refusal, no `ANTHROPIC_API_KEY` or an unreadable file type give "kontrollo": an empty form and nothing sent.
  - **No case writes anything.**
- The same three files against the real model: 3 more tests that run only with `ANTHROPIC_API_KEY` and `FINANCE_LIVE_READ=1` (a few cents per run): `FINANCE_LIVE_READ=1 ANTHROPIC_API_KEY=… npx jest finance-invoice-reader`. **Not run yet, since there is no key.**

### Test 11 — visual check against the reference screens (spec 13.11)
Every built screen was opened next to its page in `reference/ACE_Financa_screens.pdf` (pages 7–21), as Erza and as Edon. Every difference in content or order is listed in **`docs/financa/02-visual-check.md`**, page by page, with what section 8 already prescribes listed separately. Nothing was changed for it, apart from one broken line of wording on Pasqyra ("Gati nga me dorë nga pronari" → "Gati · me dorë nga pronari").

The differences that look like real gaps, most important first:
1. **Paratë is hidden at handover.** The project page hides the Paratë tab in phase 5 (Kyçja & dorëzimi), `skipStages: [5]` in `apps/web/src/config/projects.ts`, from before v2. That is exactly when the last këst is open. This is a Projektet decision, so it is left for Eriola.
2. **Bill check "Përputhja" (8.5):** one "Krahasuar me" column instead of one column per source (Porosia/proforma · Pranimi në Stoku · Çmimi i fundit · Fatura · Diferenca), and no summary pills.
3. **Pagesat & Banka (8.6):**
   - "Pagesat e planifikuara" is a small list at the bottom right, not full width at the top.
   - "Pagesat sipas furnitorit" has no "+ Shto pagesë me dorë".
4. **Bank freshness:**
   - an account without an import shows "ende pa import" and no "deri më …" date (A-7);
   - the Pasqyra Banka card does not list the four accounts (8.1).
5. **Contracts:** no "Alarmet e kontratave" card, and no "Garancitë bankare" component for when a guarantee is recorded.
6. **Furnitorët list:** no summary cards, no type filter pills and no bank-account status per supplier.
7. **Bill check, "Të dhënat e lexuara":** no "lexuar / kontrollo" mark per field, and the Dokumenti preview is an empty box.
8. **Detail pages** (bill, contract, supplier, loan) drop the Financa title and the two tab bars.
9. **Pasqyra:**
   - the extra "Financa · Puna që pret" card at the top;
   - the "Projektet dhe këstet" table is wider than the card at 1440 px.
10. **Supplier kartela:**
    - one signed "Shuma" column instead of Detyrim and Pagesë;
    - no Përshkrimi column, no closing "Detyrimi i hapur sot" row and no Shkarko button.
11. **Faturë e re:** Projekti is merged into the këst list, and the Klienti box has no fiscal details.
12. **Dokumentet:**
    - no Projekti and Muaji filters, and no Projekti and Ngarkoi columns;
    - "1 lidhje" instead of the linked record;
    - no "Afati i ruajtjes" row.
13. **Cut-off controls:**
    - the filter rows on Faturat e marra and Kontratat run under the search box;
    - "Projekte pa kontratë" and "Mungojnë" cut off their last row.

### Switching `FINANCA_V2` on in production
1. **Merge:** `feat/financa-v2` into `main` (one PR per phase, spec 14). Render's build runs `prisma migrate deploy`, which applies the five migrations in order:
   - `20261124120000_finance_v2_phase1`
   - `20261124140000_finance_audit_locked`
   - `20261125120000_finance_v2_money_out`
   - `20261125160000_finance_v2_bank`
   - `20261126090000_finance_v2_guarantees` (checkpoint 7)

   All are additive. Take a Neon backup branch first.
2. **Render environment** (API service):
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET`: without them, uploaded documents don't survive a deploy;
   - `ANTHROPIC_API_KEY`: optional; without it, PDF reading falls back to "kontrollo" and typing by hand.
3. **Copy the live received bills** once: `psql "$NEON_URL" -v ON_ERROR_STOP=1 -1 -f apps/api/scripts/finance-copy-live-bills.sql`. It can safely run twice. Production had 0 such rows at discovery.
4. **Erza's access:** set `customsFinance = true` on her user (it is the Financa right for a non-admin).
5. **Turn it on:** set `FINANCA_V2=true` on the API service and redeploy. The web needs nothing: it asks `/finance/v2/status` and shows the new Financa when the flag is on.
6. **Check:**
   - Financa opens with the ten tabs, and Pasqyra loads;
   - the live invoices are listed with "mungon numri i Pro-Data";
   - one upload to Dokumentet opens again after a redeploy (R2).
7. **Undo if needed:** set `FINANCA_V2=false` and redeploy. The live Financa is back unchanged; the new tables stay and nothing is lost.

### Tests after this checkpoint
- **API integration:** 96 tests (8 for the fixtures dataset, then 88 for the rest).
  - Runs 1 and 2: all green.
  - Run 3: one Terreni test (`terreni-flow`, "refuses field reports while the gate is closed") hit the 30 s timeout. That test took 261 s while ESLint and an API rebuild were running on the same machine. It is not a Financa test.
  - Run 3 again, on an idle machine: all 96 green.
- **API unit (jest):** 288 pass. 3 skip: the live PDF-reading tests, which need the key.
- **Web:** typecheck, ESLint, 158 tests (3 new for the wording check).

## Checkpoint 7 — the visual gaps fixed, Paratë at handover (26 Nov 2026)

Every gap in the "Real gaps" list of `02-visual-check.md` is fixed; that file now ends with a per-gap status.

### Migration
`20261126090000_finance_v2_guarantees`: a new `FinanceGuarantee` table (contract, bank, kind, amount, issued, expires, note, soft cancel). Additive. Applied to local `acsolar` by hand after a `pg_dump` backup, then `undo_attach_triggers()`.

### What changed
1. **Paratë at handover:** the tab is in every phase, including Kyçja & dorëzimi and Materiali (so the margin table's links always land on it).
2. **Bill check:** Përputhja has one column per source compared, the difference against the tolerance, and summary pills. The read data is marked "lexuar"/"kontrollo" with helper lines (NUI, duplicate, IBAN). Dokumenti says "Pa skedar" when there is no file. The list shows match pills, a description line and strip sub-texts.
3. **Pagesat & Banka:** planned payments are the first full-width table again; "Pagesat sipas furnitorit" is full width with "+ Shto pagesë me dorë" (new manual-payment dialog on the existing route).
4. **Bank freshness:** every account says "deri më …" (its last line, or its opening date "· pa import"); the Pasqyra Banka card lists the accounts. Display only: the bank total and the forecast start are unchanged.
5. **Contracts:** "Alarmet e kontratave" (contract end and guarantee expiry within `contract_reminder_days`), "Garancitë bankare" on Kontratat and the contract page, with add and cancel (note required, audited).
6. **Furnitorët:** the 4 summary cards, type pills and a bank-account column (E verifikuar / Pa verifikuar / Pa llogari).
7. **Detail pages** keep the Financa title and both tab bars, with their own tab marked (a layout route around the four detail routes).
8. **Pasqyra:** the Sot card moved down; "Projektet dhe këstet" fits at 1440 px.
9. **Kartela:** Detyrim and Pagesë columns, Përshkrimi, a closing "Detyrimi i hapur sot" row, CSV download, payments named by source.
10. **Faturë e re:** a separate Projekti field, the "Ngjarja" line, the client's fiscal details with a "të plota" pill, "E mbetur" below the amount.
11. **Dokumentet:** Projekti and Muaji filters, Projekti and Ngarkoi columns, linked records by number (KT-2026-004, PD-2601, supplier name…), the "Afati i ruajtjes · të paktën 6 vjet" row, and "Ngarko" on every Mungojnë row (uploads and links the file to that record).
12. **Projekti · Paratë:** "Hap te Financa", a new "Paratë e projektit · Pozicioni sot" card (collected from the client − paid on the project's bills, with TVSH, then the këste still to come in and the unpaid bill amounts still to go out), Puna dhe shërbimet as a table with a total, and the five cards as 3 + 2.
13. **Cut-off controls:** filter rows wrap; "Projekte pa kontratë" and "Mungojnë" show their first rows with "Shfaq të gjitha (n)" instead of an inner scroll.

### Assumptions to confirm
- **"Paguar" on the project cash card:** supplier payments are not tied to bills, so a project bill counts as paid as far as the supplier's ledger covers it, oldest first (the kartela's "Mbuluar" mark). Materiali from Stoku is not in this card.
- **Kartela notes:** a manual payment's stored note that mentions the bank is not shown (10 demo payments said "Pagesë me bankë").

### Browser check
All 10 tabs, the four detail pages and Paratë of projects 30 (HANDOVER) and 33 (INSTALLATION), as Edon, at 1440 and 390 px: no page error, no failed request, no horizontal page scroll (32 of 32).

### Tests after this checkpoint
Each suite was run three times on an idle machine:
- **API integration:** 98 tests per run (8 for the fixtures dataset, then 90 for the rest, including the new guarantees spec). All runs were green, and each printed "Migrations match the schema".
- **API unit (jest):** 288 pass. 3 skip: the live PDF-reading tests, which need the key.
- **API:** typecheck and ESLint are clean.
- **Web:** typecheck is clean, and 158 tests pass in each of the three runs.
- **Web ESLint:** 0 errors. The 57 warnings are all outside Financa, in files not changed here.
- **Colour lint:** the same 4 violations as before, none in Financa.
