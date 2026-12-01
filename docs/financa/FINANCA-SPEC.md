# ACE Solar · Financa
## Build specification for Claude Code — v1 (24 Nov 2026)

You are rebuilding the **Financa** page of the ACE Solar admin app. A simple Financa is live today with four tabs (Faturat e klientëve, Faturat e marra, Shpenzimet, Rrogat). Your job is to turn it into the module described here, **without losing any data that is in it today** and without changing any other page.

Two things define this build:

1. **The look and the structure are those of the first design** (`reference/ACE_Financa_screens.pdf`, 21 pages): ten tabs in two groups, the same cards, tables and dialogs.
2. **The rules are those ACE really works by**, learned from the finance person (Erza) after that design was drawn. Where the screens show something the rules forbid (approvals, a weekly payment list, due dates, "late" invoices, a USD account), section 8 says exactly what replaces it.

Read this whole document before writing code.
- Where this document and the existing code disagree on *how* something is built (stack, naming, patterns, components), **the existing code wins**.
- Where they disagree on *what* Financa contains and how it behaves, **this document wins**.
- Where this document and the reference screens disagree, **this document wins** (section 8 lists every difference).
- If you are unsure, stop and ask.

---

## 0. Inputs (this folder, `docs/financa/`)

| File | What it is | How to use it |
|---|---|---|
| `FINANCA-SPEC.md` | This document | The source of truth |
| `fixtures.json` | One demo dataset with expected results for every formula in section 6 | Unit tests for the calculation engine. Seed for a demo environment only, never for production |
| `reference/ACE_Financa_screens.pdf` | The first design, 21 pages (6 logic sheets, 15 screens) | Reference for **layout, order and wording** of the screens. Not a source of CSS |
| `reference/ACE_Financa_screens-index.md` | What is on each PDF page | Page numbers used in section 8 |
| `reference/prodata-regjistrimi-i-ekstraktit.png` | Screenshot of Pro-Data's bank statement screen, annotated by Erza | The real columns of the bank Excel (section 7.2) |
| `reference/ace-financa-blueprint-v2.md` | The logic after the talk with Erza | Background for the rules. This spec already contains what you need from it |
| `reference/ace-financa-blueprint-v1.md` | The logic behind the first design | Background for the screens, and section 21 for Kosovo tax rules |
| `reference/ace-financa-erza-talk-2026-11-23.md` | Summary of the talk with Erza | Background |

**About the reference screens.** They were recreated from screenshots of the live app; colours and the font were matched by eye. Do **not** copy their CSS. Use the app's existing tokens and components (sidebar, top bar, cards, tabs, pills, tables, dialogs). The PDF tells you what goes where and in which words. Every name and amount in it is demo data.

Terminology: *këst* = instalment of a client contract · *faturë e marrë* = supplier bill · *kartela* = ledger card of one partner in Pro-Data · *notë kreditore* = credit note · *TVSH* = VAT · *Pro-Data* = the accounting software ACE uses (Finance+) · *DUD* = customs declaration · *NUI* = business unique number · *Kontestuar* = contested.

People: Edon and Vigan (owners, the only admins) · Erza (finance) · Rroni and Agoni (engineers) · Besi (logistics and stock).

---

## 1. Mission and scope

**The mission in one sentence:** Financa is a window onto the money for Edon and Vigan. Pro-Data does the accounting and Erza keeps working there. **Erza types nothing twice.**

### In scope
1. Ten Financa tabs in two groups, and the tab **Projektet → Paratë** (section 4).
2. The data model in section 5, with a migration that keeps everything in the live Financa.
3. The calculation engine in section 6, tested against `fixtures.json`.
4. Three imports (section 7): invoice and bill PDFs read by the assistant; the bank Excel exported from Pro-Data; the loan's amortisation plan.
5. Roles and rights (section 9), links to the other pages (section 10), settings (section 11).
6. Tests and a build report (sections 13, 14).

### Out of scope (do not build, do not touch)
- Issuing invoices, numbering them, calculating TVSH, payroll or any accounting entry. Pro-Data does all of that.
- Any connection to a bank or to Pro-Data other than uploaded files.
- Approval limits, a weekly payment list that owners tick, payment due dates, "late" statuses, payment reminders to clients, a cash box, currency conversion screens.
- The pages Kalkulo, Stoku, Terreni, Projektet (except the new Paratë tab), Sot, Pasqyra, Raporti javor: you may read from them and send them events (section 10); do not redesign them.
- The separate proposals "Importi", "Ndryshimet", "Portali", "Garancia". If they do not exist yet, the hooks in section 10 stay dormant.
- n8n workflows, mobile redesign, dark mode work.

---

## 2. Phase 0 — Discovery (mandatory, before any change)

1. Find how the live Financa is built: routes, components, tables, API, and what data is in each of the four live tabs.
2. Find the platform pieces you must reuse: auth and roles, access rules, the audit trail, notifications, tasks in **Sot**, the AI assistant integration (the floating button), file upload and **where files are stored**.
3. **File storage check.** An earlier audit reported that uploads are lost when the server restarts. Financa stores legal documents, so it must not be built on storage that loses files. If uploads are not on durable object storage, say so in the discovery note and propose the fix as step one.
4. Find what the other pages can give Financa: project list with phases and the "won" state (Projektet), phase-done events (Terreni), offer budget by category (Kalkulo), stock receipts, stock issues to a project and whether stock items carry a price (Stoku).
5. Write `docs/financa/00-discovery.md`: one or two pages with the stack, what exists, the tables and files you will touch, the migrations you need, how the live Financa data maps to the new model, what is missing in other pages, and your open questions.
6. **Stop and wait for approval** of the discovery note. No migration, no dependency, no file change before that.

---

## 3. Rules

### A. Product rules (from the owners and from Erza; none of them is optional)
- **A-1 Pro-Data is the source of truth.** The app never issues an invoice, never creates an official number, never calculates tax or payroll.
- **A-2 Nothing typed twice.** A document enters as a file. The assistant reads it and fills the fields. A person confirms or corrects. Every field stays editable, but the normal path has no typing.
- **A-3 Owners look, they do not approve.** There are exactly two owner decisions in Financa: **"Faturo"** on a këst, and the decision on a **contested bill**. No approval by amount, no second signature, nothing blocks because an owner has not clicked.
- **A-4 No dates the contract does not have.** A këst has no due date. It may have an optional **expected date** (`data e pritur`). Nothing is ever shown as "late" against it and no reminder is sent to a client.
- **A-5 Money in is read per project; money out is read per supplier.** A payment to a supplier belongs to the supplier, not to a bill and not to a project.
- **A-6 A project's cost = material issued from stock + bills tagged to the project** (section 6.5). Bills for stock belong to no project.
- **A-7 Every bank number shows how fresh it is** ("të dhënat e bankës deri më …").
- **A-8 Nothing is deleted.** A wrong record is cancelled with a note. Every create, change, decision and import writes to the audit trail with who and when.
- **A-9 The assistant proposes, a person confirms.** It never saves by itself and it only shows what the user is allowed to see.
- **A-10 Everything is in euro.** Keep a `currency` column (default `EUR`) on money tables, but build no conversion, no rate table and no USD screens. (Imports from China in euro is still to be confirmed; see section 15.)
- **A-11 Salaries per person are hidden** from everyone except the owners and Erza, in the UI, in the API and in the assistant.

### B. Additive and safe
- B-1 Back up the database before the first migration and say where the backup is.
- B-2 No destructive migration (drop, truncate, rename of a live column) and no deletion of files or data without an explicit OK in the chat. Old Financa tables are kept until the new module has run in production for a month.
- B-3 Every row that is in the live Financa today must be visible in the new one after migration. The migration is idempotent.
- B-4 Build behind a feature flag `FINANCA_V2`. With the flag off, the live Financa works exactly as today.
- B-5 Access rules use the app's existing mechanism. Every new table gets rules and role tests. Salary data gets its own stricter rule.
- B-6 No secrets in git. No test against production data. Files are served only through authorised, expiring links.
- B-7 Money is stored as integer cents. Percentages are stored as basis points or exact decimals, never floats.

### C. Process
- C-1 Work on a branch `feat/financa-v2`. Small commits that build and pass tests.
- C-2 Checkpoints that need Eriola's approval: (1) the discovery note, (2) migrations and the data mapping, (3) the end of each build phase in section 12, (4) before the flag goes on in production.
- C-3 All UI copy in Albanian with correct ë and ç; take the strings from the reference screens and from section 8. Code, comments and commits in English.
- C-4 Amount format as in the live app: `€592,400.00`. Dates as `21 Nën 2026` in the UI.

---

## 4. Structure

### 4.1 Tabs (as in the first design, PDF page 7)

Main tab bar, in this order: **Pasqyra · Faturat e klientëve · Faturat e marra · Pagesat & Banka · Shpenzimet · Rrogat**.
Second, quieter group at the right of the page title: **Kontratat · Furnitorët · TVSH & Mbyllja · Dokumentet**.
Outside Financa: a tab **Paratë** on the project page in Projektet.

The four tabs that are live today keep their names and their place.

| # | Tab | What it holds in this build | Build phase |
|---|---|---|---|
| 1 | Pasqyra | Money cards, projects × këste grid, decisions waiting, deadlines, 13-week forecast, margin per project | 1, completed in 3 and 4 |
| 2 | Faturat e klientëve | Invoices from Pro-Data, per këst or without one | 1 |
| 3 | Faturat e marra | Supplier bills: read, tagged, checked | 2 |
| 4 | Pagesat & Banka | Bank accounts, bank import from Pro-Data, payments per supplier, planned payments, loan and overdraft | 3 |
| 5 | Shpenzimet | **Unchanged from the live app** until decision D-6 | — |
| 6 | Rrogat | **Unchanged from the live app** until decision D-6, except rule A-11 | — |
| 7 | Kontratat | All contracts; client contracts with their këste | 1 |
| 8 | Furnitorët | Supplier register with the debt to each one; ledger card | 2 |
| 9 | TVSH & Mbyllja | Only the tax calendar in this build | 3 |
| 10 | Dokumentet | Archive of every finance file, with a "missing" list | 1, completed in 4 |
| — | Projektet → Paratë | The money of one project | 4 |

### 4.2 Routes
Follow the app's routing convention. Suggested names: `/financa` (Pasqyra) · `/financa/faturat-e-klienteve` · `/financa/faturat-e-marra` · `/financa/faturat-e-marra/:id` · `/financa/pagesat-banka` · `/financa/pagesat-banka/kredia/:id` · `/financa/shpenzimet` · `/financa/rrogat` · `/financa/kontratat` · `/financa/kontratat/:id` · `/financa/furnitoret` · `/financa/furnitoret/:id` · `/financa/tvsh-mbyllja` · `/financa/dokumentet` · `/projektet/:id/parate`.

### 4.3 Layers
Keep these four apart, whatever the stack:
1. **Storage**: the tables in section 5 and the file store.
2. **Engine**: pure functions for every formula in section 6. No database access inside them; they take rows and return numbers. This is what `fixtures.json` tests.
3. **Imports**: PDF reading, bank Excel parsing, amortisation plan parsing (section 7). Each import produces a *proposal* that a person confirms; only the confirmation writes rows.
4. **Screens**: read from the engine, never recompute a total in a component.

---

## 5. Data model

Map each table to what already exists; add a table or a column only when there is none. Every table has `id`, `created_at`, `created_by`, `updated_at`, `updated_by`, and soft cancel (`cancelled_at`, `cancelled_by`, `cancel_note`) instead of delete. Money columns are integer cents with the suffix `_cents`.

| Table | Fields | Notes |
|---|---|---|
| `partners` | `kind` (client / supplier / both), `supplier_type`, `name`, `nui`, `vat_no`, `country`, `address`, `contact`, `status` (active / blocked), `prodata_name` | `prodata_name` is the name exactly as Pro-Data writes it in the bank Excel column *Subjekti*; it is how lines are linked (7.2). Supplier types: prodhues jashtë vendit · furnitor vendor · nënkontraktor · transport & shpedicion · doganë & agjent doganor · shërbime · bankë & sigurim · institucion. There is no "qira" type |
| `partner_bank_accounts` | `partner_id`, `iban`, `bank`, `verified_by`, `verified_at`, `verify_note`, `active` | An account with no `verified_at` shows as "pa verifikuar" |
| `contracts` | `type` (client / supplier / subcontractor / service / bank / insurance), `partner_id`, `project_id`, `number`, `net_cents`, `vat_bp`, `gross_cents`, `signed_on`, `ends_on`, `status` (draft / active / finished), `file_id` | A client contract belongs to one project |
| `contract_annexes` | `contract_id`, `signed_on`, `net_change_cents`, `note`, `file_id` | An annex changes the contract value |
| `contract_installments` | `contract_id`, `no`, `label`, `share_bp`, `amount_gross_cents`, `signal` (signing / phase / manual), `phase_ref`, `expected_on` (nullable), `status`, `ready_at`, `invoice_requested_by`, `invoice_requested_at` | Statuses in 6.1. Shares of a contract add up to 100%; amounts add up to the contract gross plus annexes |
| `sales_invoices` | `prodata_no`, `partner_id`, `installment_id` (nullable), `project_id` (nullable), `issued_on`, `prodata_due_on` (nullable, stored, never used), `description`, `net_cents`, `vat_cents`, `gross_cents`, `status`, `file_id` | Unique on `prodata_no`. `installment_id` null = invoice without a këst |
| `sales_invoice_lines` | `invoice_id`, `description`, `qty`, `unit`, `unit_price_cents`, `discount_bp`, `net_cents` | As printed by Pro-Data |
| `receipts` | `invoice_id` (nullable), `partner_id`, `received_on`, `amount_cents`, `source` (bank_import / manual), `bank_line_id` (nullable) | A receipt with no invoice is "arkëtim pa faturë" |
| `credit_notes` | `prodata_no` or supplier's number, `direction` (to client / from supplier), `invoice_id` or `bill_id`, `partner_id`, `issued_on`, `gross_cents`, `file_id` | |
| `bills` | `partner_id`, `supplier_no`, `issued_on`, `received_on`, `net_cents`, `vat_cents`, `gross_cents`, `tag` (project / stock / company), `project_id` (nullable), `shipment_ref` (nullable), `category_id`, `status`, `note`, `decision` (accept_difference / request_credit_note), `decided_by`, `decided_at`, `file_id` | Unique on (`partner_id`, `supplier_no`). `project_id` required when `tag = project` |
| `bill_lines` | `bill_id`, `description`, `stock_item_id` (nullable), `qty`, `unit`, `unit_price_cents`, `net_cents` | |
| `bill_checks` | `bill_id`, `bill_line_id` (nullable), `compared_with` (proforma / contract / stock_receipt / last_price / none), `ref`, `expected`, `found`, `difference_cents`, `difference_bp`, `result` (ok / over_tolerance) | One row per comparison made |
| `cost_categories` | `name`, `kind` (project cost / overhead), `kalkulo_key` | Seed: Panele, Inverterë, Konstruksion, Material elektrik, Montim, Transport, Doganë, Projektim, plus the live expense categories |
| `supplier_payments` | `partner_id`, `paid_on`, `amount_cents`, `source` (bank_import / manual), `bank_line_id` (nullable), `note` | **No bill id here** (rule A-5) |
| `bank_accounts` | `name`, `bank` (RBKO / NLB / PCB / Paysera / other), `iban`, `currency`, `opening_balance_cents`, `opening_on`, `is_overdraft_account` | Seed the four |
| `bank_imports` | `bank_account_id`, `file_id`, `from_on`, `to_on`, `uploaded_by`, `lines_total`, `lines_linked`, `status` (proposed / confirmed) | One row per uploaded Excel |
| `bank_lines` | `bank_account_id`, `import_id`, `prodata_id`, `value_on`, `txn_type`, `account_code`, `account_name`, `subject`, `employee`, `description`, `reference`, `in_cents`, `out_cents`, `location`, `link_kind`, `link_id`, `link_state` (auto / confirmed / unlinked) | Columns mirror Pro-Data (7.2). Unique on (`bank_account_id`, `prodata_id`) so a re-import of an overlapping date range adds nothing twice |
| `loans` | `bank`, `contract_id`, `principal_cents`, `rate_bp`, `months`, `first_payment_on`, `plan_file_id`, `active` | A new plan from the bank creates a new set of lines and keeps the old (`plan_version`) |
| `loan_schedule_lines` | `loan_id`, `plan_version`, `no`, `due_on`, `payment_cents`, `interest_cents`, `principal_cents`, `balance_cents`, `paid_on`, `bank_line_id` | |
| `overdrafts` | `bank_account_id`, `limit_cents`, `rate_bp`, `ends_on`, `contract_id` | |
| `planned_payments` | `planned_on` (a date; a month-only entry is stored as the last day of the month with `month_only = true`), `amount_cents`, `what_for`, `partner_id` (nullable), `shipment_ref` (nullable), `done_at` | Optional planning, entered by an owner or Erza. Not an approval |
| `tax_deadlines` | `kind`, `due_on`, `label`, `status` (open / done), `done_by` | Seeded each month from settings (11) |
| `documents` | `type`, `file_key`, `file_name`, `mime`, `size`, `doc_date`, `partner_id`, `project_id`, `amount_cents`, `uploaded_by`, `extraction_json` | One row per file, stored once |
| `document_links` | `document_id`, `record_type`, `record_id` | A file can be linked to several records |
| `financa_settings` | Key and value | Section 11 |

Read from other modules (do not copy): projects and their phases; Kalkulo budget by category; stock receipts; **stock issues to a project** (`project_id`, `stock_item_id`, `qty`, `issued_on`) and the unit cost of a stock item. If Stoku holds no unit cost today, add `unit_cost_cents` on the stock item, filled from the latest bill line for that item, and say so in the discovery note.

**Migration of the live data.** Live client invoices → `sales_invoices` (their number goes to `prodata_no` only if it is the Pro-Data number; otherwise keep it in a `legacy_no` column and leave `prodata_no` empty with a "mungon numri i Pro-Data" mark). Live received bills → `bills` with `tag = company` and status `ne_rregull` unless the row says otherwise. Live expenses and salaries are **not moved**; those two tabs keep working on their own tables.

---

## 6. Logic

All of this lives in the engine (4.3) and is tested against `fixtures.json`.

### 6.1 Money in: contract → këst → invoice from Pro-Data → paid

1. A won project gets a **client contract**: client, net, TVSH (18% by default), gross, signing date, the signed file.
2. The contract is split into **këste**. Usual shape: three (an advance of about 15% before the start, one at the start or middle, one after completion). Four is possible. The split is free per contract. Save is refused unless the shares add up to 100% and the amounts add up to the contract gross plus annexes.
3. Each këst has one **signal**:
   - `signing`: the contract's `signed_on` is set. Default for këst 1.
   - `phase`: the linked phase is marked done in Projektet or Terreni. Default for the others.
   - `manual`: an owner marks it ready.
4. When the signal arrives the këst becomes **Gati për faturim**. Nothing is sent to anyone outside the app.
5. An owner presses **"Faturo"**. The këst becomes **Për faturim**, and a task for Erza appears in Sot ("Lësho faturën në Pro-Data: … kësti n").
6. Erza issues the invoice in Pro-Data and adds its PDF in the app (7.1). The këst becomes **Faturuar**. One këst may have several invoices.
7. **Paid** comes from, in this order: (a) a bank line imported from Pro-Data whose *Subjekti* is that client (7.2); (b) the button **"Shëno të paguar"** with a date and an amount (works from day one). Result: **Pjesërisht paguar** or **Paguar**.
8. An **invoice without a këst** (a sale of material, a service) is linked to a client and, optionally, to a project.
9. A **credit note** is issued in Pro-Data, stored next to its invoice, and lowers what is left to collect.
10. An **annex** adds a këst or changes the amount of one that is not yet invoiced.

**Këst statuses** (key → label): `planifikuar` I planifikuar → `gati` Gati për faturim → `per_faturim` Për faturim → `faturuar` Faturuar → `pjeserisht` Pjesërisht paguar → `paguar` Paguar.
**Invoice statuses:** `e_hapur` E hapur → `pjeserisht` Pjesërisht e paguar → `e_paguar` E paguar · `e_anuluar` E anuluar (by credit note).

**Warnings, never blocks:**
- The invoices of a këst add up to more than the këst, or the invoices of a contract to more than the contract plus annexes.
- A receipt with no invoice ("arkëtim pa faturë"): a note for Erza. Background: in Kosovo, TVSH on an advance becomes due when the advance is received, and an invoice must be issued by the 15th of the following month. The accountant decides what to do; the app only shows the note.

### 6.2 Money out: bill → tag → check → debt

1. Erza adds the bill's PDF or a photo. The assistant reads it (7.1). The same supplier and number twice is refused.
2. Each bill gets one **tag**:
   - `project`: subcontractor work, transport to the site, a service for that project. Goes straight into that project's cost.
   - `stock`: panels, inverters, cables and the cost of bringing them in (transport, customs, agent). Reaches a project only when material is issued from stock.
   - `company`: general costs.
3. **Check.** Compare the bill with whatever exists, in this order, and record each comparison in `bill_checks`:

   | If this exists | Compare |
   |---|---|
   | A proforma or supplier contract with prices, linked to the bill or its shipment | Quantity and unit price per line |
   | A stock receipt for these items from this supplier | Quantity per line |
   | An earlier bill from the same supplier with the same item | Unit price against the last one |
   | A subcontractor contract with rates | Rates |
   | None of these | No check (`compared_with = none`) |

   A line is over tolerance when the difference is above `tolerance_bp` (default 200 = 2%) **and** above `tolerance_min_cents` (default 5000 = €50).
4. **Result.** Nothing over tolerance → **Në rregull**. Something over → **Kontestuar**: Erza writes a note; Edon and Vigan get a notification; one of them chooses **Prano diferencën** (→ *Pranuar me diferencë*) or **Kërko notë kreditore** (→ *Pritet notë kreditore*, and → *Mbyllur me notë kreditore* when the credit note is stored).
5. No approval step exists for a bill that is not contested.

**Bill statuses:** `e_re` E re → `ne_kontroll` Në kontroll → `ne_rregull` Në rregull · `kontestuar` Kontestuar → `pranuar_me_diference` Pranuar me diferencë / `pritet_note` Pritet notë kreditore → `mbyllur_me_note` Mbyllur me notë kreditore · `e_anuluar` E anuluar.

### 6.3 Debt to a supplier

- `balance(supplier) = Σ bills not cancelled − Σ credit notes from the supplier − Σ supplier_payments`.
- `balance > 0` → **Borxh**. `balance = 0` → **Barazuar**. `balance < 0` → **Avans i dhënë** (money paid before the bill, for example an advance to a manufacturer).
- The contested part is shown inside the debt: `contested(supplier) = Σ gross of bills with status kontestuar or pritet_note`.
- **"Mbuluar" (covered) is display only.** On the supplier's card, spread the payments over that supplier's bills, oldest first, skipping contested ones; mark each bill *Mbuluar*, *Mbuluar €x* or *E pambuluar*. Never store it. It must be recalculated on every read.
- **"Krahaso me Pro-Data"**: on a supplier's card, Erza can upload that supplier's kartela Excel from Pro-Data. The app shows Pro-Data's closing balance next to its own and lists the differences. It changes nothing by itself. (The kartela can only be exported one partner at a time, so this is a check, not a routine import.)

### 6.4 Bank

- Four accounts: **RBKO (Raiffeisen), NLB, PCB (ProCredit), Paysera**. More can be added.
- Erza types bank movements into Pro-Data by hand, as today, then exports the bank from Pro-Data as Excel for a date range and uploads it (7.2).
- `balance(account, day) = opening_balance + Σ in − Σ out` up to that day. Pro-Data's export has no balance column.
- Freshness: `data_until(account) = latest value_on among its lines`. Show it next to every bank number. If it is older than `bank_stale_days` (default 7) the date is amber.
- A bank line becomes a **receipt** (subject is a client), a **supplier payment** (subject is a supplier), a **loan payment** (subject or account is the loan), or stays a plain line with its Pro-Data account (ATK, customs, salaries, fees, expenses).

### 6.5 What a project costs

- `material(project) = Σ over stock issues to the project of qty × unit_cost(item)`.
- `work(project) = Σ net of bills with tag = project and that project, not cancelled, minus their credit notes`.
- `cost_so_far = material + work`.
- `collected_net = Σ receipts on the project's invoices ÷ (1 + vat)`. `invoiced_net` likewise.
- `margin_so_far = invoiced_net − cost_so_far`. Always shown together with:
- `expected_margin = contract_net (with annexes) − max(budget, cost_so_far)`; for a finished project, `contract_net − cost_so_far`. `budget` is the Kalkulo budget of the accepted offer.
- `financed_by_ace = cost_so_far − collected_net` ("Financuar nga ACE"). When it is zero or below, show "E mbuluar".
- Unit cost of a stock item: at first, the unit price of the latest bill line for that item. Later (decision D-9): landed cost per shipment = supplier invoice + transport + insurance + duty + agent, without import TVSH, spread over the items.
- Payments are per supplier, so a project shows costs **as billed, never as paid**.

### 6.6 Loan and overdraft

- The amortisation plan is uploaded once (7.3): `no · due_on · payment · interest · principal · balance`.
- `next_payment` = the first line with no `paid_on`. A line is marked paid when a bank line for the loan with that amount (± €1) appears within 10 days of `due_on`, or by hand.
- Shown: next payment and date, paid so far, left to pay (`balance` of the last paid line), interest paid this year.
- Only interest is a cost. Principal is debt paid back.
- Overdraft: `used = max(0, −balance(overdraft account))`, `free = limit − used`.

### 6.7 Forecast: "Parashikimi i parave · 13 javë"

Build a running daily balance for the next 91 days and sample it at each week's end.

| | Item | Placed on | Source |
|---|---|---|---|
| Start | Sum of all bank balances | `data_until` | 6.4 |
| + | Each këst that is not fully paid and has an `expected_on` | `expected_on` | What is left on it |
| − | Each unpaid loan line | `due_on` | 6.6 |
| − | Net salaries | `salary_pay_day` of each month | The last salary total found in the bank lines (account or *Punetori* set), or the setting `monthly_salaries_cents` |
| − | Taxes and contributions | `tax_pay_day` of each month | Average of the last 3 months of bank lines to ATK and the pension trust, or the setting |
| − | Overdraft interest and bank fees | Last day of each month | Last month's, from bank lines |
| − | Planned payments not done | `planned_on` | `planned_payments` |

- Result per week and per month end: **Mjafton** (balance ≥ `safety_cents`) · **Ngushtë** (0 ≤ balance < safety) · **Me overdraft** (balance < 0 and ≥ −free overdraft) · **Nuk mjafton** (below that).
- Shown beside the chart, **not subtracted**: the whole debt to suppliers, and the lowest balance if all of it were paid (minus planned payments to those same suppliers, so nothing is counted twice).
- Shown as a note: the total of invoiced këste that have no expected date ("pa datë të pritur: €…"), because they are missing from the forecast.

### 6.8 Numbers on Pasqyra and on the tab cards

| Label | Formula |
|---|---|
| Banka | Σ `balance(account, data_until)` |
| Për t'u arkëtuar | Σ gross of invoices not cancelled − credit notes to clients − receipts on them |
| Gati për faturim | Σ amount of këste with status `gati`; shown separately: Σ with status `per_faturim` ("te Erza") |
| Pa faturuar | Σ contract gross with annexes − Σ invoiced on këste |
| Borxhi ndaj furnitorëve | Σ of positive supplier balances (6.3); contested and advances given are shown apart |
| Faturuar / Arkëtuar (year) | Σ gross of invoices issued in the year / Σ receipts in the year |
| Kësti i ardhshëm i kredisë | 6.6 |

---

## 7. Imports

Every import follows the same three steps: **upload → proposal → confirm**. Only the confirmation writes rows. The uploaded file is always stored in `documents`.

### 7.1 Reading a PDF or photo (client invoice, supplier bill, credit note)

- Use the app's existing assistant integration, server side. Ask for structured output and validate it against a schema; never trust free text.
- Return, per field, the value and a flag `read` / `not_found`. The form shows a small "lexuar" mark next to each read field and "kontrollo" where the assistant is unsure or the value fails a rule.
- **Client invoice from Pro-Data.** Fields: `prodata_no`, `issued_on`, `due_on` (if printed), client name, client NUI, reference (project), lines (description, qty, unit, unit price without TVSH, discount %, value), net, TVSH, gross, paid, left. Then propose the link: the client by NUI or name; the këst whose status is `per_faturim` for that client and whose amount equals the invoice gross (if none matches exactly, propose the closest and show the difference; if the client has no open këst, propose "pa këst").
- **Supplier bill.** Fields: supplier name, supplier NUI, `supplier_no`, `issued_on`, lines, net, TVSH, gross, IBAN if printed. Then propose: the supplier by NUI or name (or "furnitor i ri"); the tag and category from that supplier's last bills; the project when the description or a reference names one. If the IBAN on the bill differs from the supplier's verified account, show a warning; do not change the account.
- Arithmetic check before saving: `net + vat = gross` within one cent, and lines add up to net. A failure shows "kontrollo", it does not block.
- Photos: accept JPG and PNG; store the original.

### 7.2 Bank Excel from Pro-Data ("Regjistrimi i ekstraktit")

The real columns, from Erza's screenshot (`reference/prodata-regjistrimi-i-ekstraktit.png`):

| Pro-Data column | Field | Use |
|---|---|---|
| ID | `prodata_id` | Key against double import |
| Lloji i transaksionit | `txn_type` | Kept |
| Data_Val | `value_on` | Date of the payment |
| Kontoja | `account_code` | Tells the kind of line |
| Emertimi Kontoja | `account_name` | Shown to the user |
| Subjekti | `subject` | The supplier, the buyer or the loan |
| Punetori | `employee` | Salary lines |
| Pershkrimi | `description` | Text; searched for an invoice number |
| Referenca | `reference` | Text; searched for an invoice number |
| Hyrje | `in_cents` | Money in |
| Dalje | `out_cents` | Money out |
| Lokacioni | `location` | Kept, not used |

- **A real sample file has not been received yet.** Build the parser to find columns by header name (case and accent insensitive), not by position, and keep the header mapping in settings so it can be corrected without a release. Test with a file you generate from the table above. The first real file is a checkpoint: adjust, then confirm with Eriola.
- The user picks the bank account for the upload unless the file itself names it (unknown; decision D-3).
- **Linking, automatic:** `subject` equals a partner's `prodata_name` → a receipt (money in from a client) or a supplier payment (money out to a supplier). For a receipt, pick the invoice: an invoice number found in `description` or `reference`; else the oldest open invoice of that client with exactly that amount left; else the oldest open invoice; an amount larger than one invoice flows to the next. `subject` or `account_name` is the loan → the loan line (6.6).
- **Linking, learned:** when Erza links a line by hand, remember `account_code` + `subject` → partner or kind, and apply it next time.
- Lines with no subject and a known account (ATK, customs, salaries, bank fees, expenses) stay plain lines with `link_state = auto`. Only a line the app cannot place is `unlinked` and shown to Erza.
- The proposal screen shows: lines in the file, already imported (skipped), new and linked, new and unlinked. Confirm writes them.
- A partner named in the file but missing from the register is proposed as a new partner.

### 7.3 Amortisation plan

- Accept Excel or PDF from the bank. Excel: parse the table by header. PDF: read with the assistant into rows.
- Validate: every row `interest + principal = payment` within one cent; balance falls to zero; row count equals `months`. Show the table for confirmation before saving.
- `fixtures.json` contains a full 60-line plan to test the calculations.

### 7.4 Kartela Excel (one partner)

Only for "Krahaso me Pro-Data" (6.3). Read the closing balance and the lines; show them next to the app's ledger; write nothing except the stored file. No sample file yet: same approach as 7.2.

---

## 8. UI — screen by screen

Rule for every screen: **build it as on the reference page; change only what is listed here.** Page numbers refer to `reference/ACE_Financa_screens.pdf`. Pages 1–6 are logic sheets drawn before the talk with Erza; ignore them where they disagree with sections 3 and 6.

### 8.0 Things that change on every screen
- No column, card, pill, filter or text about **afati i pagesës**, **me vonesë** or **ditë vonesë**.
- No internal numbers (`FK-…`, `FM-…`, `PG-…`). The number shown is the Pro-Data number for a client invoice and the supplier's own number for a bill. Contracts keep `KT-…`.
- No "Të dhëna demo" badge in production.
- Bank numbers carry "të dhënat e bankës deri më …".

### 8.1 Pasqyra (page 7)

| Part | Keep | Change |
|---|---|---|
| Month picker and freshness line | Yes | — |
| Four money cards | Layout | **Banka** (sum of the four accounts; sub-line lists them) · **Për t'u arkëtuar** (sub-line: number of invoices; no "me vonesë") · **Borxhi ndaj furnitorëve** in place of "Për t'u paguar" (sub-line: "nga të cilat të kontestuara €…") · **Gati për faturim** (sub-line: "te Erza: €…" for `per_faturim`) |
| **New card: "Projektet dhe këstet"** | — | Insert between the money cards and "Vendimet që presin". One row per project with a client contract; columns Kësti 1…4 (share, amount, status pill, and "pritet …" when an expected date is set), then Kontrata · Faturuar · Arkëtuar · Mbetur · Financuar nga ACE. Last row "Shitje të tjera" for invoices without a këst. Totals row. This is the first thing the owners asked for |
| Vendimet që presin | Card and row layout | Only two kinds of row: a këst that is `gati` with the button **Faturo**; a bill that is `kontestuar` with the button **Vendos** (opens 8.5). Also, as information with the button **Verifiko**: a supplier bank account that is "pa verifikuar". Remove "Lista e pagesave" and "Mirato situacionin" |
| Afatet e ardhshme | Yes | Rows come from: unpaid loan lines, `tax_deadlines`, contract `ends_on` within 30 days, këste with an expected date (shown as "pritet", in neutral colour). No invoice due dates |
| Parashikimi i parave · 13 javë | Chart and side numbers | Computed by 6.7. Side numbers: lowest point and its week · expected in · planned out. Under them: the result pill of the lowest week, the supplier-debt line and the "pa datë të pritur" note. Remove the "if a këst is 30 days late" scenario |
| Marzha sipas projekteve | Table | Columns: Projekti · Kontrata (neto) · Faturuar (bar) · Kosto deri sot · Marzha e pritur · **Financuar nga ACE** · Shënim. The note pill says "Mbi buxhet" when cost so far is above budget |

Until phases 3 and 4 are built, the forecast card and the margin table show an empty state ("Pas importit të bankës" / "Pas lidhjes me Stokun").

### 8.2 Faturat e klientëve (page 8)

| Part | Keep | Change |
|---|---|---|
| Four cards | Layout | Faturuar · Arkëtuar · Për t'u arkëtuar · **Pa faturuar nga kontratat** in place of "Me vonesë" |
| "Gati për faturim" banner | Yes | Lists këste that are `per_faturim` (button **Shto faturën nga Pro-Data**) and `gati` (text "pret vendimin e pronarit"; owners see **Faturo**). "Shiko planin" opens the contract |
| Chart by month | Yes | — |
| Vjetërsia e borxhit | Card | Rename **"Sa kohë presin"**. Buckets by days since the invoice date: 0–30 · 31–60 · 61–90 · mbi 90. One neutral colour; no red |
| Filters | Pills | Të gjitha · E hapur · Pjesërisht e paguar · E paguar · E anuluar |
| Table | Layout | Columns: Nr. (Pro-Data) · Klienti dhe projekti · Kësti (or the pill "Pa këst") · Lëshuar · **Pritet** (expected date or —) · Shuma me TVSH · E mbetur · Statusi. Row action **Shëno të paguar** on open invoices; a link to the PDF |

### 8.3 Dialog "Faturë e re" (page 9)

Keep the dialog, its two tabs ("Nga kësti i kontratës" / "Faturë pa kontratë") and its layout. Change the order of work:

1. The **upload area moves to the top**: "Ngarko PDF-në e faturës nga Pro-Data". After upload, the assistant fills every field below, each with a "lexuar" mark.
2. Projekti, Kontrata dhe kësti, Klienti, Përshkrimi, Shuma pa TVSH, Norma e TVSH-së and the totals box stay, pre-filled and editable.
3. **Remove** "Numri i brendshëm". "Numri zyrtar (Pro-Data)" becomes required and is read from the PDF.
4. "Afati i pagesës" becomes **"Data e pritur (opsionale)"** with the help text "Nuk është afat. Përdoret vetëm për parashikimin e parave."
5. The blue line at the bottom stays ("Pas kësaj fature mbeten … pa faturuar në këtë kontratë").
6. Buttons: **Anulo** · **Ruaj faturën**. No draft: the invoice already exists in Pro-Data.
7. Saving without a PDF is allowed only for migrated rows and shows the document in "Mungojnë" (8.11).

### 8.4 Faturat e marra (page 10)

| Part | Keep | Change |
|---|---|---|
| Four cards | Layout | Fatura të marra · **Borxhi ndaj furnitorëve** · **Të kontestuara** · **Avans i dhënë** |
| Status strip | Layout | Five steps: E re · Në kontroll · Në rregull · Kontestuar · Pritet notë kreditore, each with its count |
| Upload banner | Yes | Text: "Hidh këtu faturën e furnitorit (PDF ose foto). Asistenti e lexon; ti e konfirmon dhe zgjedh ku shkon." |
| Filters | Pills | Të gjitha · Kontestuar · Pritet notë kreditore · Projekt · Stoku · Kompania |
| Table | Layout | Columns: Nr. dhe data (supplier's number) · Furnitori · **Ku shkon** (tag pill, then project or category) · Përputhja (what it was compared with and the result) · Shuma (with TVSH below) · Statusi. No "Afati", no retention line, no "Në listën e pagesave" |
| Under the table | — | One line: "Pagesat bëhen sipas furnitorit. Sa i kemi borxh secilit shihet te Furnitorët." |

### 8.5 Faturë e marrë · kontrolli (page 11)

Keep the page: header with status, the document preview, "Të dhënat e lexuara", the comparison table and the history.
- Step strip: Ngarkuar · Lexuar nga asistenti · Konfirmuar · Përputhja · **Vendimi** (only when contested). Remove "Miratimi" and "Pagesa".
- "Të dhënat e lexuara": remove the due date; "Projekti dhe kategoria" becomes "Ku shkon" (tag, then project or category).
- "Përputhja 3-fishe" is renamed **"Përputhja"**. Its columns adapt to what was compared (6.2): Porosia / proforma (if any) · Pranimi në Stoku (if any) · Çmimi i fundit (if any) · Fatura · Diferenca. The tolerance is shown from settings.
- The card "Propozimi i asistentit" (draft email) is replaced by **"Shënimi i Erzës"**: a text field Erza fills; saving it sends the notification to the owners.
- The two header buttons **Kërko notë kreditore** and **Prano diferencën** are visible to everyone and enabled only for the owners. The decision is stored with name and time and shown in the history.

### 8.6 Pagesat & Banka (page 12)

| Part | Keep | Change |
|---|---|---|
| Top cards | Layout | One card per bank account (RBKO, NLB, PCB, Paysera), each with "deri më …", then **Linja pa lidhje** (count). Remove "Llogaria USD" and "Arka" |
| "Lista e pagesave · java 48" | The table's place and look | Becomes **"Pagesat e planifikuara"**: rows Përfituesi · Për çfarë · Data ose muaji · Shuma, with **+ Shto pagesë** and a "Kryer" action. **No checkboxes, no "Mirato listën", no approvals, no "mbi €20,000 duhen dy pronarë".** Footer: the total planned and one line "Pagesat ndaj furnitorëve nuk kanë afate. Kjo listë është vetëm për planifikim." |
| "Barazimi me bankën" | Card | Becomes **"Banka nga Pro-Data"**: the button **Ngarko Excel-in nga Pro-Data**, the last import (dates, lines, linked), and the list of lines. Linked lines show the pill "E lidhur"; only `unlinked` lines show **Lidh**. No "Konfirmo" on lines that were linked automatically |
| "Arka" card | Position | Becomes **"Kredia"**: next payment and date, of which interest and principal, left to pay, and the link **Hap planin e amortizimit** |
| "Valuta" card | Position | Becomes **"Overdrafti"**: limit, used, free, interest, end date |
| New section | — | **"Pagesat sipas furnitorit"** under the two columns: supplier · date · amount · source (banka / me dorë), newest first, with **+ Shto pagesë me dorë** |

**New page: Kredia · plani i amortizimit** (no reference page; build it like the detail pages 14 and 16): cards (kredia, kësti mujor, mbetur, interes i paguar këtë vit, kësti i ardhshëm), the table of plan lines with a status pill (Paguar / I ardhshmi / Për t'u paguar), the button **Ngarko plan të ri**, and a side card for the overdraft and the stored documents.

### 8.7 Kontratat (page 13) and Kontrata · detaj (page 14)

- List: all contract types. For client contracts the list shows "n nga m këste të paguara".
- Bank guarantees: keep the block, shown only when a guarantee is recorded (decision D-8).
- Alarms: one reminder 30 days before a contract's `ends_on` or a guarantee's expiry. Remove the 14- and 7-day alarms.
- Detail, payment plan table: Kësti · Pjesa · Shuma me TVSH · **Sinjali** (with "erdhi …" when it has arrived) · **Data e pritur** · Statusi · Fatura. Owners see **Faturo** on a `gati` row. A pill "100% · përputhet me kontratën" or a red one when the plan does not add up.
- Remove the "comparison with supplier contracts" block (not in this build).
- Keep terms, documents and history.

### 8.8 Furnitorët (page 15) and Furnitori · kartela (page 16)

- List: the **Borxhi** column comes first after the name and type; then Fatura · Nota kreditore · Pagesa · Kontestuar · Pagesa e fundit. Sorted by debt. The switch Furnitorët | Klientët stays.
- Kartela: every bill, credit note and payment with a running balance, and the "Mbuluar" mark (6.3) with the note that it is only a calculation. Button **Krahaso me Pro-Data**.
- Bank accounts: each shows "Verifikuar me telefon nga …, më …" or the pill "Pa verifikuar". The action **Shëno të verifikuar** asks for who was called and on which number. It needs **no owner approval**. Remove the "blocked change request" approval flow; keep the warning text about calling a known number.
- Remove the "Vlerësimi" (rating) tab and the "Porositë" tab unless Stoku already has orders to show.

### 8.9 TVSH & Mbyllja (page 20)

Build only the **tax calendar** card: `tax_deadlines` with green / amber / red by days left, and "Shëno të kryer". In the place of the TVSH view, the month-end checklist and the Pro-Data comparison, show one quiet card: "TVSH-ja dhe mbyllja e muajit bëhen në Pro-Data." Do not build those three (decision D-6).

### 8.10 Shpenzimet (page 18) and Rrogat (page 19)

**Do not rebuild them.** They stay exactly as they are in the live app, inside the new tab bar. The only change: apply rule A-11 to Rrogat (per-person amounts visible to owners and Erza only). Pages 18 and 19 are for a later decision (D-6).

### 8.11 Dokumentet (page 17)

As on the reference. Types: Faturë klienti · Faturë e marrë · Notë kreditore · Kontratë · Aneks · Ekstrakt banke (Excel) · Kartelë (Excel) · Plan amortizimi · DUD · Dëshmi pagese · Tjetër. "Mungojnë" lists: a client invoice with no PDF; a bill with no file; an active contract with no signed file; a loan with no plan file. Nothing can be removed; a wrong upload is cancelled with a note.

### 8.12 Projektet → Paratë (page 21)

Keep the layout. Top: contract · invoiced · collected · cost so far · **Financuar nga ACE**. The këste of the project as a strip. Costs in two tables: **Materiali** (stock issues by item: budget · issued · left from budget) and **Puna dhe shërbimet** (tagged bills by supplier). Margin so far and expected margin, always together, with one sentence on why the first moves. One warning: Terreni progress % is more than 15 points above invoiced %. **Remove every "paid" column**: costs are shown as billed (6.5).

---

## 9. Roles and rights

| Role | Sees | Does |
|---|---|---|
| Edon, Vigan (admin) | Everything | "Faturo", decision on a contested bill, settings, planned payments |
| Erza (finance) | Everything in Financa | Adds files, confirms what the assistant read, tags bills, writes notes, imports the bank, marks paid, planned payments. Cannot press "Faturo"; cannot decide a contested bill |
| Rroni (engineer) | Projektet → Paratë of his projects, without salaries, bank or loan | — |
| Besi (stock) | Bills tagged `stock` and their documents; prices only if the setting `besi_sees_prices` is on | — |
| Agoni (engineer) | No finance | — |
| Field reporter | Nothing | — |

Enforce in the API and the access rules, not only in the UI. The assistant answers within the same rights. Follow the roles that exist in the app; if they differ from this table, say so in the discovery note.

---

## 10. Links to the rest of the app

| Event | Effect |
|---|---|
| Kalkulo: offer accepted | The project's budget by category is available to 6.5 |
| Projektet: project marked won | Prompt to create the client contract with its këste |
| Contract `signed_on` set | Këste with signal `signing` → `gati` |
| Projektet / Terreni: a phase is marked done | Këste linked to that phase → `gati` |
| Owner presses "Faturo" | Task for Erza in Sot; closed automatically when the invoice is saved on that këst |
| Bill becomes `kontestuar` | Notification to Edon and Vigan; a row in "Vendimet që presin" |
| Stoku: goods received | Available to the bill check (6.2) |
| Stoku: material issued to a project | Project cost grows (6.5) |
| Bank import confirmed | Receipts, supplier payments and loan lines update; affected këste and invoices change status |
| Financa → main Pasqyra and Raporti javor | Expose: invoiced, collected, to collect, debt to suppliers, next loan payment. Do not redesign those pages; give them an endpoint |
| Assistant | Tools to answer, with links: debt per supplier, open invoices per client, which këst each project is on, financed by ACE per project |

If an event source does not exist yet, build the receiving side and leave a clear TODO in the build report.

---

## 11. Settings (defaults; all editable by admins)

| Key | Default |
|---|---|
| `vat_bp` | 1800 |
| `tolerance_bp`, `tolerance_min_cents` | 200, 5000 |
| `bank_stale_days` | 7 |
| `safety_cents` | 3000000 (€30,000) |
| `salary_pay_day`, `tax_pay_day`, `vat_pay_day` | 10, 15, 20 |
| `monthly_salaries_cents`, `monthly_taxes_cents` | empty (use the bank lines) |
| `contract_reminder_days` | 30 |
| `contested_notify` | admins |
| `besi_sees_prices` | false |
| `bank_excel_headers`, `kartela_excel_headers` | the names in 7.2 |
| `financing_warning_points` | 15 |

Tax calendar seed, each month: payroll tax and pension contributions on the 15th; TVSH on the 20th; quarterly corporate income tax advances on 15 April, July, October, January; annual return 31 March. These dates are from a web check on 21 Nov 2026 and must be confirmed by ACE's accountant; keep them as editable rows.

---

## 12. Build phases

Each phase ends with a demo to Eriola and her approval.

| Phase | Build | Done when |
|---|---|---|
| 0 | Discovery note | Approved |
| 1 | Flag, tab bar with all ten tabs (not yet built ones show a quiet empty state) · durable file storage · partners (clients) · Kontratat and Kontrata detaj with këste and signals · "Faturo" with the Sot task · dialog "Faturë e re" with PDF reading · Faturat e klientëve · "Shëno të paguar" · the grid and the money cards on Pasqyra · Dokumentet · migration of live invoices | An owner can follow a project from contract to paid këst without asking Erza; live invoices are all visible |
| 2 | Furnitorët and kartela · Faturat e marra with PDF reading, the three tags and the check · page kontrolli with Erza's note and the owners' decision · credit notes · manual supplier payments · debt per supplier · migration of live bills | The debt to every supplier is on one screen; a contested bill reaches an owner and gets a decision |
| 3 | Pagesat & Banka: four accounts, bank Excel import with linking, payments per supplier from the bank, planned payments · loan with plan upload and the Kredia page · overdraft · the forecast card · tax calendar · "Krahaso me Pro-Data" | One weekly upload updates receipts, supplier payments and the loan; the forecast runs. **Checkpoint: the first real Excel from Erza** |
| 4 | Project cost from stock issues and tagged bills · Projektet → Paratë · "Financuar nga ACE" in the grid and the margin table · bill check against stock receipts and last prices · "Mungojnë" complete · assistant tools | The margin table and Paratë match hand calculations for two real projects |
| Later | Shpenzimet and Rrogat redesign, TVSH view and month close, landed cost per shipment, subcontractor check against Terreni, guarantees | Only after the decisions in section 15 |

---

## 13. Tests (must pass before each checkpoint)

1. **Engine against `fixtures.json`**, to the cent: every këst status and amount; totals in `expected.totals`; supplier balances, contested and advance; the "Mbuluar" marks of the fixture ledger; the contested bill's differences; project cost, margins and "financed by ACE"; the 60 loan lines, next payment and left to pay; the month-end balances and results in `expected.forecast`.
2. Këste: a plan that does not add up to 100% or to the contract value is refused; each of the three signals moves a këst to `gati`; "Faturo" is refused for non-owners; saving an invoice moves the këst to `faturuar` and closes the Sot task.
3. No due date, "late" status or reminder exists anywhere: a test that fails if those strings appear in the Financa UI bundle ("me vonesë", "afati i pagesës", "ditë vonesë").
4. Bills: duplicate supplier + number refused; tolerance rule on both thresholds; each comparison source; no check when nothing exists; the contested flow end to end; a non-contested bill needs no owner action.
5. Bank import: header mapping by name; an overlapping date range imports nothing twice; linking by subject; linking by invoice number in the text; an over-payment flowing to the next invoice; an unknown subject stays unlinked; a learned link is applied on the next import.
6. Loan: plan validation; a bank line marks the right month paid.
7. Rights: every row of section 9, on the API. Salary amounts are not returned to Rroni, Besi, Agoni or the assistant acting for them.
8. Migration: row counts before and after; run twice, nothing changes; with the flag off, the live Financa is unchanged.
9. PDF reading: use three synthetic PDFs you generate (a Pro-Data style invoice, a supplier bill, a photo of a bill). A failed read shows "kontrollo" and lets the user type; it never saves by itself.
10. End to end: contract with three këste → sign → këst 1 `gati` → owner "Faturo" → Erza adds PDF → bank import with the client's payment → këst 1 `paguar`, cards and grid updated, audit rows exist.
11. Visual check: open each built screen next to its reference page and list every difference in content or order in the build report, apart from those in section 8.

---

## 14. Deliverables

One PR per phase from `feat/financa-v2`, plus `docs/financa/01-build-report.md` updated each phase: what was built, files touched, migrations in order, how the live data was mapped, how to run locally, test results, differences from the reference screens beyond section 8, known gaps, TODOs waiting on other pages, and the exact steps to switch `FINANCA_V2` on.

Done means: all tests in section 13 green; the live data is intact; the demo dataset reproduces `fixtures.json`; the discovery note and the build report exist.

---

## 15. Open decisions (build with the default; keep each as a setting or a small switch; ask Eriola before changing)

| # | Question | Default in this build |
|---|---|---|
| D-1 | The usual shares of këste 2 and 3 | No default split beyond 15% for këst 1; the user types the shares |
| D-2 | Does Pro-Data have one report with the balance of every partner, exportable to Excel? | Not built. Debt comes from bills and payments; "Krahaso me Pro-Data" per partner |
| D-3 | Is the bank export one file for all four banks or one per bank, and does the file name the bank? | The user picks the account on upload |
| D-4 | Can "Apliko pagesen" in Pro-Data tell which bills a payment closed? | Not used; "Mbuluar" is calculated |
| D-5 | Is everything paid in euro, including imports from China? | Yes; `currency` column kept |
| D-6 | Should Shpenzimet, Rrogat, the TVSH view and month close be rebuilt, or left to Pro-Data? | Left as they are |
| D-7 | How is the subcontractor paid (lump sum or rates), and is anything held back? | A subcontractor bill is a normal bill tagged to its project |
| D-8 | Do clients hold back money until the end of the warranty; are there bank guarantees? | Guarantees block hidden unless one is recorded; no retention logic |
| D-9 | Landed cost per shipment, and whether import TVSH is fully recovered (accountant) | Unit cost = latest bill price |
| D-10 | Who decides a contested bill: Edon only, or either owner? | Either owner; both are notified |
| D-11 | Does "invoice when the owner says" fit the Kosovo invoice timing rule and the TVSH rule on advances? (accountant) | The app shows the "arkëtim pa faturë" note and nothing more |
| D-12 | The start date, and who enters what is open on that day | Opening balances per bank account and per supplier can be entered as opening rows dated the start date |

Still to receive from Erza: one Pro-Data invoice PDF, one bank Excel, one kartela Excel, the loan's amortisation plan.
