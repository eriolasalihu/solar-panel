# ACE app · Financa — blueprint v2 (after the talk with Erza)

**Date:** 24 Nov 2026 (corrected the same day after a logic check, see section 21)
**Replaces:** `Finance/ace-financa-blueprint-v1.md` (kept for reference; its section 21 on Kosovo tax rules is still the reference)
**Based on:** the talk with Erza on 23 Nov 2026 (`Finance/ace-financa-erza-talk-2026-11-23.md`), and her answers of 24 Nov on what Pro-Data exports (invoices as PDF; kartela as Excel for one partner at a time; bank as Excel from date to date; four banks: RBKO, NLB, PCB, Paysera)
**Canvas (Claude Design):** https://claude.ai/artifact/C3wmnSKSEoY79HpoXSmrEM (17 artboards)
**Status:** design proposal. Nothing is built. The screens use demo data.

> **The one idea of v2:** Financa is **a window onto the money for Edon and Vigan**. Pro-Data does the accounting and Erza keeps working there. Erza types nothing twice. ACE works on trust, so approvals, payment lists, due dates and reminders are gone.

Points marked *(to confirm)* were not clear in the talk. Points marked *(assumption)* are a choice made where the talk gave no answer; change them if wrong. Nothing here is tax advice; tax points go to ACE's accountant.

---

## 1. What changed from v1, in short

| Area | v1 | v2 |
|---|---|---|
| Role of Financa | Working layer with controls | Viewing layer for the owners |
| Tabs | 10 | 5, plus the two existing small tabs |
| Client invoice | Form in the app, then Pro-Data | Issued only in Pro-Data; the app keeps the PDF and the number |
| Payment plan | 4 këste, 30% advance | Usually 3 këste, about 15% advance; 4 possible |
| Due dates, "Me vonesë", reminders | Yes | Removed. Only an optional "expected date" |
| When to invoice | A trigger creates a task | Edon or Vigan say so |
| Bill approval by amount | Yes | Removed |
| Bill that does not match | Approval flow | Note from Erza, Edon decides |
| Weekly payment list | Yes | Removed |
| Payments to suppliers | Per bill, with due dates | Per supplier, lump sums, no due date |
| "Paid" on a supplier bill | A status on each bill | The truth is the balance per supplier; "covered" on a bill is only a calculation |
| Currency | EUR and USD with rates | Euro only *(to confirm for imports)* |
| Bank | Statement import and matching | Bank Excel exported from Pro-Data, for four banks (RBKO, NLB, PCB, Paysera); no direct link |
| Loan and overdraft | Only a contract type | Own section with the amortisation plan |
| Owner overview | Cockpit with many numbers | Projects × këste grid first |
| Supplier type "qira" | Included | Removed |
| Internal numbers (FK-, FM-, PG-…) | Yes | Removed. One number: Pro-Data's or the supplier's |

## 2. Principles

1. **Pro-Data is the source of truth.** The app never issues an invoice and never calculates tax or payroll.
2. **Nothing typed twice.** A document enters the app as a file, or as an import from Pro-Data. The assistant reads it and fills the fields. A person only confirms.
3. **Owners look, they do not approve.** An owner decides in only two places: "invoice this këst" and "what to do with a bill that does not match".
4. **No dates that the contract does not have.** No due dates, no late status, no reminders to clients.
5. **Money in is read per project. Money out is read per supplier.** A project's cost is built from two things: the bills tagged to it and the material taken from stock for it.
6. **Every number says how fresh it is.** Bank numbers are as fresh as the last statement. The date is shown next to them.
7. **Nothing is deleted.** A wrong entry is cancelled with a note. Every action keeps who and when.
8. **The assistant proposes, a person confirms.**

## 3. Structure: five tabs

| # | Tab | Holds | Mostly for |
|---|---|---|---|
| 1 | **Pasqyra** | Projects × këste grid, money cards, what waits for an owner, costs per project, deadlines | Edon, Vigan |
| 2 | **Faturat** | Switch: *Klientë* (invoices from Pro-Data) and *Të marra* (supplier bills) | Erza adds, owners look |
| 3 | **Furnitorët & Kontratat** | Suppliers with the debt to each one; all contracts | Owners, Erza, Besi |
| 4 | **Banka & Kredia** | Account balances, statement import, payments to suppliers, loan, overdraft, "is there enough money?" | Erza, owners |
| 5 | **Dokumentet** | Every finance file in one archive, with a "missing" list | Everyone with rights |

- **Shpenzimet** and **Rrogat** exist in the live app today. They stay as they are, in a small quiet group next to the page title, until open question 6 is answered *(assumption)*.
- **Tax calendar:** kept as the card "Afatet" on Pasqyra, not as its own tab.
- **Parked from v1** (Pro-Data covers them, or nobody asked): TVSH view, month-end checklist and month lock, Pro-Data comparison, cash box, 13-week forecast, supplier rating *(assumption)*.
- Outside Financa, **Projektet → Paratë** shows the money of one project (section 11).

## 4. What Erza does in the app

This is all of it. Erza confirmed on 24 Nov what Pro-Data gives out: **invoices as PDF**, and **the financial cards (kartelat financiare) and the banks as Excel**. She added: a kartela is exported for **one supplier or one buyer at a time**; the bank is exported **from date to date**; and the bank is typed into Pro-Data by hand from four places: **RBKO (Raiffeisen), NLB, PCB (ProCredit) and Paysera**. So invoices come in one by one as PDF, the bank comes in as an Excel from Pro-Data, and a kartela is used only to check one partner.

| # | When | What Erza does | What the app does |
|---|---|---|---|
| 1 | She has issued a client invoice in Pro-Data | Adds the PDF | Reads the number, date and amounts; links it to the këst |
| 2 | A supplier bill arrives | Adds the PDF or a photo; confirms project and category | Reads it, checks it, adds it to the supplier's debt |
| 3 | A bill does not match | Writes one note | Notifies Edon |
| 4 | Once a week, after she has entered the banks in Pro-Data | Exports the bank from Pro-Data as Excel, from the last date to today, and uploads it | Updates paid and left per client, the payments and debt per supplier, the balances and the loan month. Nothing to confirm line by line *(to confirm on a sample file)* |
| 4b | Only when a number looks wrong | Exports the kartela of that one supplier or buyer and uploads it | Compares it with the app's numbers and shows the difference |
| 5 | Once | Uploads the loan's amortisation plan | Builds the loan table |

## 5. Money in: contract → këst → invoice from Pro-Data → paid

1. **Contract.** A won project gets its client contract: client, value without TVSH, TVSH, total, signing date, the signed file.
2. **Këste.** Usually three:
   - Kësti 1: advance, about 15%, before the project starts.
   - Kësti 2: at the start or the middle of the project. Share *(to confirm)*.
   - Kësti 3: after completion. Share *(to confirm)*.
   - A fourth is possible. The split is set per contract and must add up to the contract value.
3. **What makes a këst ready.** Each këst has one of three signals:
   - **Nënshkrimi** (contract signed): the normal signal for Kësti 1, because the advance comes before any work.
   - **Faza** (a phase is marked done in Projektet or Terreni): the normal signal for Kësti 2 and 3.
   - **Me dorë** (an owner marks it ready).
   When the signal comes, the këst turns **Gati për faturim**. It is a signal to the owners, nothing more.
4. **No due date.** A këst may carry an optional **data e pritur** (expected date), set loosely by Edon or Vigan. Nobody is chased by it. It is only used to see whether money will be in the account (section 9).
5. **The owner says so.** Edon or Vigan press "Faturo". The këst turns **Për faturim** and Erza sees it in Sot.
6. **Erza issues the invoice in Pro-Data**, as today, then adds the PDF. The këst turns **Faturuar**. A këst can have more than one invoice.
7. **Paid.** The app learns this in one of three ways, in this order:
   1. from the bank Excel exported from Pro-Data, where a line already says which buyer paid. This is the main way;
   2. from the buyer's kartela financiare, when Erza uploads it to check one client;
   3. Erza presses **Shëno të paguar** and gives the date and amount. This is the way that works from day one, before any import exists.
   Status: **Pjesërisht paguar** or **Paguar**.
8. **Invoices without a këst.** A sale of material or a service is not part of a contract. Such an invoice is linked to the client, and to a project if there is one. It shows in Faturat and in "Për t'u arkëtuar", and under the grid as the row "Shitje të tjera".
9. **Credit note.** Rare, mostly for returns. Issued in Pro-Data, stored next to the invoice it corrects, and it lowers what is left to collect.
10. **Annex.** An approved change to a contract adds a këst or changes the amount of one.

**Këst statuses:** I planifikuar → Gati për faturim → Për faturim → Faturuar → Pjesërisht paguar → Paguar.

**What the app keeps from a Pro-Data invoice** (read from the PDF, not typed): official number · client with NUI · invoice date · due date if Pro-Data prints one (stored, never used) · reference (project) · description ("Faza 1", "Faza 2", material, service) · quantity, unit, price without TVSH, discount % · TVSH 18% · totals without and with TVSH · paid and left.

**Rules**
- All invoices of a contract together should not be more than the contract value plus annexes. The app warns; it does not block.
- Money received with no invoice behind it shows a note for Erza: "arkëtim pa faturë".
- **For the accountant:** Kosovo has a rule on when an invoice must be issued (by the 15th of the month after the event), and TVSH on an advance becomes due when the advance is received (v1, section 21). "Invoice when Edon says" has to fit these two rules. Until the accountant answers, the app only shows the note above.

## 6. Money out: bill → check → debt to the supplier → payment

Nobody approves purchases. Edon, Rroni and Besi buy what a project needs.

1. **The bill comes in.** Erza adds the PDF or a photo (or it is imported from Pro-Data, open question 3).
2. **The assistant reads it:** supplier, number, date, amounts without and with TVSH, lines. The same supplier and number twice is refused.
3. **Tag.** Each bill goes to one of three places:
   - **A project** (subcontractor work, transport to the site, a service for that project).
   - **Stoku** (panels, inverters, cables bought for stock, and the costs of bringing them in). This cost reaches a project later, when Besi issues the material to it (section 7).
   - **Kompania** (general costs: bank, phone, office).
4. **Check.** The assistant compares the bill with what exists. It never needs a paper that ACE does not make:

   | What exists | What is compared |
   |---|---|
   | A proforma or a supplier contract with prices (normal for imports) | Quantity and price |
   | A stock receipt by Besi | Quantity |
   | Earlier bills from the same supplier for the same item | Price against the last price paid |
   | A subcontractor contract with rates | Rates; quantities from Terreni in a later step |
   | Nothing | No check |

   The tolerance is a setting chosen by ACE (start: 2%).
5. **Result.**
   - Fits, or nothing to compare with → **Në rregull**.
   - Does not fit → **Kontestuar**. Erza writes a note. Edon gets a notification and chooses: **Prano diferencën** or **Kërko notë kreditore**.
6. **Debt.** Every bill that is not cancelled adds to the debt to its supplier. The contested part is shown separately inside the debt ("nga të cilat të kontestuara").

**Bill statuses:** E re → Në rregull · Kontestuar → Pranuar me diferencë / Pritet notë kreditore → Mbyllur me notë kreditore · Anuluar.

**Payments**
- A payment belongs to a **supplier**, not to a bill and not to a project. It can be a lump sum of any size, on any day.
- **Debt to a supplier = all its bills − credit notes − all payments.** This number is always right, however the payments were made.
- Money paid before any bill exists (for example an advance to a manufacturer on a proforma) makes the balance negative. It shows as **Avans i dhënë** until the bill arrives.
- On the supplier's card, bills show a mark **Mbuluar** (covered). It is only a calculation: payments are spread over the oldest bills first, and contested bills are skipped. It is not a record, so it cannot disagree with Pro-Data.
- **Where the numbers come from.** Bills come from the PDFs Erza adds. Payments come from the bank Excel exported from Pro-Data. A kartela can only be exported for one supplier at a time, so it is not a weekly import: it is a check. A button "Krahaso me Pro-Data" on the supplier's card takes that supplier's kartela Excel and shows any difference, which usually means a bill PDF is missing in the app.

**Import (China).** One shipment groups its papers: proforma, supplier invoice, transport, insurance, customs (DUD), agent. All are tagged "Stoku". Everything in euro *(to confirm)*.

**Subcontractor.** Not discussed with Erza. For now a subcontractor bill is a normal bill tagged to its project. Checking it against Terreni quantities waits for open question 7.

**Supplier bank account.** When a supplier asks to change its account, someone calls a known phone number first. The app records who called and when. Until then the new account shows as "pa verifikuar".

## 7. What a project really costs

Panels and inverters are bought in bulk and go to stock, so their bills belong to no project. A project's cost has two parts:

| Part | Where it comes from |
|---|---|
| **Materiali** | What Besi issues from Stoku to the project × the unit cost of that item |
| **Puna dhe shërbimet** | Bills tagged to the project (subcontractor, transport to site, design, permits) |

**Unit cost of an item in stock**
- Step 1 (from the start): the price on the supplier's bill.
- Step 2 (later, phase 5): the **landed cost** = supplier invoice + transport + insurance + customs duty + agent, divided over the items of the shipment. Import TVSH is not part of the cost, because the company gets it back *(accountant to confirm)*.

**Numbers per project**
- **Kosto deri sot** = material issued + bills tagged.
- **Marzha deri sot** = invoiced (without TVSH) − cost so far. In the middle of a project this number moves a lot, so the app always shows it next to the next one.
- **Marzha e pritur** = contract value (without TVSH) − the larger of the Kalkulo budget and the cost so far. For a finished project it is simply contract value − cost.
- **Financuar nga ACE** = cost so far − collected. With a 15% advance and material bought early, ACE pays for most of a project before the client does. This number shows how much of ACE's own money, and of the loan, sits in each project. It is the reason the loan and the overdraft need watching.

## 8. Furnitorët & Kontratat

**Suppliers**
- **List:** name, type, bills this year, paid, **borxhi (debt)**, of which contested, last payment. Sorted by debt.
- **Types:** prodhues jashtë vendit · furnitor vendor · nënkontraktor · transport & shpedicion · doganë & agjent doganor · shërbime (projektim, gjeodezi) · bankë & sigurim · institucion (ATK, Dogana, komuna, KEDS). No "qira".
- **Card of one supplier:** Kartela (every bill, credit note and payment with a running balance) · Kontratat · Dokumentet · bank accounts with "verified by, on".

**Contracts**
- **Types:** klient · furnitor · nënkontraktor · shërbim · bankë (kredi, overdraft) · sigurim.
- **Card:** parties, project, value without TVSH / TVSH / total, signing date, the signed file, annexes. A client contract also has its këste. A bank contract links to the loan in Banka & Kredia.
- If a contract has an end date or a guarantee, one reminder 30 days before.

Clients are kept in the same register with name and NUI only, so that invoices and contracts can point at them. Their full billing data stays in Pro-Data.

## 9. Banka & Kredia

**Accounts and statement**
- **Four places hold money:** RBKO (Raiffeisen), NLB, PCB (ProCredit) and Paysera. Each is an account in the app with its own balance.
- No direct link to any bank. Erza types the bank movements into Pro-Data by hand, as today. Then she exports the bank from Pro-Data as Excel, from date to date, and uploads it. Whether it is one file for all four or one file per bank is to confirm (open question 2).
- **The real columns** (from Erza's screenshot of Pro-Data's "Regjistrimi i ekstraktit", 24 Nov):

  | Pro-Data column | What the app does with it |
  |---|---|
  | Data_Val | Date of the payment |
  | Lloji i transaksionit | Kind of line |
  | Kontoja, Emertimi Kontoja | The account: tells whether the line is a supplier, a buyer, ATK, customs, the loan or an expense |
  | Subjekti | The supplier, the buyer or the loan: the app links the line to that partner |
  | Punetori | The employee, for salary lines |
  | Pershkrimi, Referenca | Kept as text; an invoice number in them links the line to an invoice |
  | Hyrje, Dalje | Money in, money out |
  | Lokacioni | Kept, not used |

  The header of the statement has the document date, a reference, the currency (Valuta) and the rate (Kursi). The screen has no balance column, so the app takes the opening balance once and adds Hyrje minus Dalje. Which of the four banks a statement belongs to is not visible on the screenshot *(to confirm)*.
- The same screen has a button "Importo transaksionet". If it can read the file the bank gives, Erza would not need to type the lines by hand *(to ask her; this is about her work in Pro-Data, not about the app)*.
- The buttons "Apliko pagesen" and "Propozo" suggest that Pro-Data itself ties a payment to documents *(to confirm; it answers open question 9)*.
- Because the Excel comes from Pro-Data, each line already carries its account (supplier, buyer, ATK, customs, expenses), so the app links it without asking. Only a line with no account is shown to Erza.
- The app's bank numbers are only as fresh as Erza's last entry in Pro-Data. Every balance shows "sipas Pro-Data, deri më …". If that date is older than 7 days, it turns amber.

**Payments to suppliers**
- A list by supplier: date, amount. No payment list to prepare, no due dates.

**Loan (kredia)**
- Erza uploads the amortisation plan once. The app reads it into a table: month · payment · interest · principal · balance left.
- Shown: next payment and its date, paid so far, left to pay, interest paid this year.
- When the statement shows the payment, that month is marked paid.
- If the bank changes the rate, it gives a new plan. The new one is uploaded and the old one is kept.
- Only the interest is a cost. The principal is debt being paid back.

**Overdraft**
- Limit, used (the account balance when it is below zero), free, interest, end date *(fields to confirm with the bank papers)*.

**Planned payments (pagesa të planifikuara)**
- Supplier payments have no due dates, so the app cannot guess them. An owner or Erza can add a known large payment with a month and an amount: a lump sum to a supplier, the balance to a manufacturer, customs for a shipment on its way.
- For a shipment, the app proposes the customs line itself from the invoice value (duty and import TVSH; rates are settings, to confirm by tariff code).

**"Is there enough money?" — for each of the next 3 months**

| | Line | Source |
|---|---|---|
| Start | Balance | Last statement |
| + | Këste with an expected date in that month | Pasqyra grid |
| − | Loan payment | Amortisation plan |
| − | Net salaries | Last month's salary transfer in the statement |
| − | Taxes and contributions (TVSH, payroll tax, pension) | Average of the last 3 months' payments to ATK and the pension trust in the statement |
| − | Overdraft interest and bank fees | Last month |
| − | Planned payments | Entered by hand |
| = | **End balance** | |

- **Mjafton:** the end balance is above the safety amount (a setting).
- **Ngushtë:** between zero and the safety amount.
- **Me overdraft:** below zero, but inside the overdraft limit.
- **Nuk mjafton:** below the overdraft limit.
- Shown next to it, not subtracted: **the whole debt to suppliers**, and what the end balance would be if all of it were paid. The owners judge.
- Without expected dates on the këste, only the money-out side is known. That is what the expected date is for.

## 10. Pasqyra: what the owners see first

1. **Projects × këste grid.** One row per project, one column per këst (1 to 4). Each cell shows the share, the amount and a colour for its status. At the end of the row: contract value · invoiced · collected · left · **financuar nga ACE**. A last row "Shitje të tjera" holds invoices without a këst.
2. **Money cards:** Në bankë (with the statement date) · Për t'u arkëtuar · Gati për faturim · Borxhi ndaj furnitorëve · Kësti i ardhshëm i kredisë.
3. **Pret vendimin tënd:** këste that are "Gati për faturim" (button "Faturo") and bills that are "Kontestuar" (buttons "Prano diferencën" / "Kërko notë kreditore").
4. **A mjaftojnë paratë?** The three months from section 9, as three small tiles.
5. **Kostot sipas projektit:** budget from Kalkulo · material from stock · bills · cost so far · expected margin.
6. **Afatet:** the next loan payments and the tax calendar (payroll tax and pension on the 15th, TVSH on the 20th, the others from v1 section 11).

| Number | How it is calculated |
|---|---|
| Në bankë | Balance on the last uploaded statement, per account |
| Për t'u arkëtuar | Invoices issued (with TVSH) − credit notes − what was received on them |
| Gati për faturim | Këste whose signal has come and that have no invoice |
| Pa faturuar | Contract value with annexes − invoiced |
| Borxhi ndaj furnitorëve | Bills not cancelled − credit notes − payments, per supplier; advances given are shown apart |
| Kësti i ardhshëm i kredisë | Next unpaid line of the amortisation plan |
| Financuar nga ACE | Cost so far − collected (without TVSH), per project |

## 11. Projektet → Paratë

- **Top:** contract value · invoiced · collected · left, with the këste of this project and their signals.
- **Costs:** Materiali (issued from stock, by item) and Puna dhe shërbimet (bills, by supplier), each against the Kalkulo budget.
- **Margin:** so far and expected (section 7).
- **Financuar nga ACE** for this project.
- **One warning:** work on site (Terreni %) is well ahead of what has been invoiced.
- Payments are per supplier, so this page shows costs as billed, not as paid.

## 12. Who sees what

Not discussed with Erza; taken from v1 *(assumption)*.

| Role | Sees |
|---|---|
| Edon, Vigan | Everything. Only they press "Faturo" and decide on contested bills |
| Erza | Everything in Financa; adds files, confirms what the assistant read, writes notes |
| Rroni | Costs of his projects; no bank, no loan, no salaries |
| Besi | Stock receipts, shipments and the bills tagged "Stoku"; prices only if switched on |
| Agoni | No finance |
| Field reporter | Nothing |

Salary amounts per person stay hidden for everyone except the owners and Erza.

## 13. The assistant inside Financa

- Reads an invoice, a bill, a bank statement or the amortisation plan and fills the fields. It never saves by itself.
- Compares a bill with what exists (section 6) and shows the difference.
- Suggests what a bank line is.
- Answers questions with numbers and a link to the paper: "Sa i kemi borxh furnitorit X?", "Cilat projekte janë te kësti i dytë?", "Sa para tonat janë në projektin Y?".
- No reminders to clients.

## 14. How Financa talks to the rest of the app

| Event | Effect in Financa |
|---|---|
| Kalkulo: offer accepted | Project budget is created |
| Projektet: project won | A client contract with its këste is asked for |
| Contract signed | Kësti 1 turns "Gati për faturim" |
| Projektet / Terreni: phase done | The linked këst turns "Gati për faturim" |
| Owner presses "Faturo" | Task for Erza in Sot |
| Stoku: goods received | The receipt is there for the bill check |
| Stoku: material issued to a project | Project cost grows by quantity × unit cost |
| Importi: shipment on its way | A proposed customs line in the planned payments |
| Ndryshimet: change approved | Annex; a këst is added or changed |
| Bill does not fit | Notification to Edon |
| Statement uploaded | Invoices, supplier debts and the loan month update |
| Financa → main Pasqyra and Raporti javor | Invoiced, collected, debt to suppliers, next loan payment |

## 15. Statuses in one place

| Thing | Path |
|---|---|
| Këst | I planifikuar → Gati për faturim → Për faturim → Faturuar → Pjesërisht paguar → Paguar |
| Client invoice | Faturuar → Pjesërisht paguar → Paguar · Korrigjuar me notë kreditore |
| Supplier bill | E re → Në rregull · Kontestuar → Pranuar me diferencë / Pritet notë kreditore → Mbyllur me notë kreditore · Anuluar |
| Supplier balance | Borxh · Barazuar · Avans i dhënë |
| Loan month | Për t'u paguar → Paguar |
| Bank line | E re → E lidhur |
| Contract | Draft → Aktive → E përfunduar |

## 16. Data model

| Table | Key fields |
|---|---|
| partners | type (client / supplier), kind, name, NUI, status |
| partner_bank_accounts | IBAN, bank, verified_by, verified_at |
| contracts | type, partner, project, net, vat, gross, signed date, file |
| contract_installments | contract, number, share, amount, **signal (signing / phase / manual)**, linked phase, **expected_date (optional)**, status, said_by, said_at |
| sales_invoices | Pro-Data number, client, **installment (optional)**, project (optional), date, net, vat, gross, paid, left, **paid_source (Pro-Data / statement / by hand)**, file |
| credit_notes | Pro-Data number, invoice or bill, amount, file |
| bills, bill_lines | supplier, supplier's number, date, net, vat, gross, **tag (project / stock / company)**, project, shipment, category, status, note, decision, decided_by; item, qty, unit price |
| bill_checks | bill, compared with (proforma, receipt, last price, contract), difference, result |
| supplier_payments | supplier, date, amount, bank line |
| shipments | supplier, proforma, arrival, linked bills, landed cost per item |
| stock_issues (from Stoku) | project, item, qty, unit cost |
| bank_accounts, bank_lines | name, IBAN; date, beneficiary, description, debit, credit, balance, linked record |
| loans, loan_schedule_lines | bank, amount, start, rate, plan file; month, payment, interest, principal, balance, paid_at |
| overdrafts | bank, limit, interest, end date |
| planned_payments | month, amount, what for, supplier or shipment, entered_by |
| documents, document_links | type, file, date, uploaded_by; linked record |
| tax_deadlines | kind, date, status |
| audit_log | record, action, by, at |
| settings | tolerance %, TVSH rate, duty rate, safety amount, statement-age warning |

Removed from v1: approvals, payment lists, payment-to-bill allocations, exchange rates, tax periods, Pro-Data sync status. Money is stored in cents. No hard delete.

## 17. Build order

| Phase | What | Needs |
|---|---|---|
| 0 | Answered: invoices as PDF; kartela as Excel, one partner at a time; bank as Excel from Pro-Data, from date to date; four banks. Still needed: one sample of each file, and whether there are written orders with prices | The sample files decide the columns of the import |
| 1 | Client contracts with këste and signals · projects × këste grid · "Faturo" · add the Pro-Data invoice PDF · "Shëno të paguar" · invoices without a këst | — |
| 2 | Supplier register · bill upload read by the assistant · the three tags · "Kontestuar" with note and Edon's decision · debt per supplier from bills and payments · "Krahaso me Pro-Data" with one partner's kartela (Excel) | Sample kartela file |
| 3 | Bank Excel from Pro-Data for the four accounts (RBKO, NLB, PCB, Paysera) · payments per supplier and receipts per client from it · loan and overdraft · planned payments · "Is there enough money?" | Sample bank file, amortisation plan |
| 4 | Project cost from stock issues and tagged bills · Projektet → Paratë · "Financuar nga ACE" · bill check against receipts and last prices · Dokumentet with the "missing" list | Stoku data |
| 5 | Shipment bundle and landed cost · subcontractor check from Terreni · what is decided for Rrogat, Shpenzimet and the tax calendar | Open questions 4, 6, 7 |

Start of use: pick one date, enter the invoices and supplier balances that are open on that day, then add everything new.

## 18. Screens (canvas v2)

**Logic, in English (4 sheets):** Financa in one picture · Money in · Money out and project cost · Bank, loan and "is there enough money?".

**Screens, in Albanian (13):**

| # | Screen | Tab |
|---|---|---|
| 1 | Pasqyra | Pasqyra |
| 2 | Faturat · Klientë | Faturat |
| 3 | Shto faturën nga Pro-Data (dialog) | Faturat |
| 4 | Faturat · Të marra | Faturat |
| 5 | Faturë e marrë · kontrolli (a contested bill) | Faturat |
| 6 | Furnitorët | Furnitorët & Kontratat |
| 7 | Furnitori · kartela | Furnitorët & Kontratat |
| 8 | Kontratat | Furnitorët & Kontratat |
| 9 | Kontrata · detaj (këste) | Furnitorët & Kontratat |
| 10 | Banka & Kredia | Banka & Kredia |
| 11 | Kredia · plani i amortizimit | Banka & Kredia |
| 12 | Dokumentet | Dokumentet |
| 13 | Projekti · Paratë | Projektet |

Dropped from v1: the "Faturë e re" form, the weekly payment list, TVSH & Mbyllja, the "Controls" logic sheet. Shpenzimet and Rrogat are not redrawn; they stay as in the live app.

Every name and amount on the screens is demo data, computed from one dataset so the screens agree with each other. Check values: bank €98,912.35 · to collect €189,872.00 · ready to invoice €127,440.00 · debt to suppliers €102,370.00 (contested €6,372.00, advance given €24,000.00) · next loan payment €5,926.22 · financed by ACE €252,808.47.

## 19. Open questions

From the talk with Erza:
1. The shares of këste 2 and 3 in a typical contract.
2. Answered (24 Nov): invoices as PDF; kartela as Excel for one supplier or buyer at a time; bank as Excel from date to date; the bank is typed into Pro-Data by hand from RBKO, NLB, PCB and Paysera. Still to ask: one sample of each file; is the bank export one file for all four banks or one per bank; does Pro-Data have one report with the balance of every supplier and buyer (a list of balances) that can be exported; how often does Erza enter the banks in Pro-Data?
3. Answered: supplier bills come in as PDF.
4. Is everything paid in euro, including imports from China?
5. The loan and overdraft: which bank, the amounts, and the amortisation plan file.
6. Should Rrogat, Shpenzimet and the tax calendar stay in the app, or be cut because Pro-Data covers them?

Found in the logic check:
7. How is the subcontractor paid: lump sum or unit rates? Is anything held back?
8. Are there written orders or proformas with prices for local purchases, or only for imports?
9. To check on a sample kartela: does it show which bills a payment closed?
10. Does Stoku hold a price per item today?

For the accountant:
11. Does "invoice when Edon says" fit the invoice timing rule and the TVSH rule on advances?
12. Is import TVSH fully recovered, so that it stays out of the cost of stock? Duty rate for panels and inverters by tariff code.

Still open from v1:
13. Do clients hold back part of the money until the end of the warranty? Are there bank guarantees today?
14. The start date for the app and who enters what is open on that day.

Answered by Erza on 24 Nov: invoices as PDF · kartela as Excel, one partner at a time · bank as Excel from date to date, typed into Pro-Data from RBKO, NLB, PCB and Paysera.
Answered by the talk: the official invoice stays in Pro-Data · no approval limits · a loan and an overdraft exist.

## 20. Next interview with Erza

One screen at a time, with one real example each: one real contract with its këste · one real Pro-Data invoice · one real supplier bill that did not match · one bank Excel from Pro-Data · the amortisation plan · one lump payment to a supplier and how she closed it in Pro-Data.

## 21. Logic check of 24 Nov: what was corrected

| # | Problem in the first v2 | Fix |
|---|---|---|
| 1 | Project cost came only from tagged bills, so bulk material from stock was missing | Section 7: cost = material issued from Stoku + tagged bills; bills now have three tags |
| 2 | "Is there enough money?" left out taxes and supplier payments | Section 9: taxes subtracted, planned payments added, whole supplier debt shown beside the result, four results including the overdraft |
| 3 | An invoice could only sit on a këst | Section 5.8: invoices without a këst |
| 4 | "Paid" had no source before the bank statement exists | Section 5.7: three sources, with "Shëno të paguar" from day one |
| 5 | Kësti 1 had no signal | Section 5.3: signal "Nënshkrimi" |
| 6 | Oldest-first payments could disagree with Pro-Data, and counted contested bills | Section 6: the truth is the balance per supplier; "Mbuluar" is only a calculation and skips contested bills |
| 7 | Agoni was given finance access by mistake | Section 12: no finance, as in v1 |
| 8 | The bill check assumed written orders exist | Section 6.4: compare with whatever exists, including the last price paid |
| 9 | Advances to manufacturers had no place | Section 6: negative balance shown as "Avans i dhënë" |
| 10 | Bank numbers had no date | Principle 6 and section 9: statement date shown, amber after 7 days |
