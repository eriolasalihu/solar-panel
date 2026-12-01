# ACE app · Financa — blueprint v1 (logic, structure, data, screens)

**Date:** 21 Nov 2026 · **Canvas (Claude Design):** https://claude.ai/artifact/VTEFq9amFbGACWTg2CF19c
**Status:** design proposal. Nothing is built. The screens on the canvas use demo data.
**Sources:** five screenshots of the live Financa page (21 Nov 2026), the Pro-Data feature file (public pages of prodata-ks.com), Kosovo tax rules checked on the web (section 21), and the saved ACE project notes.

> **Reading taken (change it if wrong):** Pro-Data stays the official book. Tax invoices get their number there, and VAT, payroll calculation and the accounting ledger stay there. The ACE app becomes the working layer on top: who owes whom, by when, for which project, with which paper, and who approved it. Every document in the app carries its Pro-Data status and number.
> Why: Pro-Data Finance+ is on ATK's list of certified fiscal software, Erza already issues invoices in it, and one company should have one invoice number series.

---

## 1. What the live Financa has today

| Tab | What exists | What is missing |
|---|---|---|
| Faturat e klientëve | Totals (Faturuar, Arkëtuar, Për t'u arkëtuar, Me vonesë), monthly chart, 6 status filters, "+ Faturë e re" with project, one amount, dates, free text. A line says won projects still have €592,400 not invoiced. | No contract or payment plan behind an invoice, no TVSH split, no client billing data, no attached document, no reminders, no link to the bank. |
| Faturat e marra | Totals, paid / unpaid filter, search by supplier. | No supplier register, no order or contract to match against, no approval, no project or category, no document. |
| Shpenzimet | One total and "+ Shpenzim i ri". | No categories, receipts, project, approval or reimbursement. |
| Rrogat | Month picker, six people, "Vendos rrogën", "Shëno të paguar". | No gross-to-net, contributions, payslip or privacy. |

There is no place for suppliers, contracts, bank and cash, TVSH, deadlines or stored documents.

## 2. Principles (how a finance lead would set it up)

1. **One document, entered once.** Every money event starts from a document (contract, invoice, bill, receipt, bank line, payslip) saved with its file. No total is typed by hand; totals are calculated from documents.
2. **Four anchors.** Every document hangs on a *partner* (client or supplier), a *contract or order* when one exists, a *project or cost category*, and a *period* (month).
3. **Commitment before invoice.** Contracts and orders show as "committed" money before any bill arrives: budget → committed → invoiced → paid.
4. **Net, TVSH and gross are always separate.** Currency and exchange rate are stored on each document.
5. **Four eyes for money out.** The person who enters a bill is not the person who approves it. Large payments need an owner.
6. **Nothing is deleted.** A document is cancelled with a reason or corrected by a credit note. Closed months are locked. Every action is logged.
7. **AI proposes, a person confirms.** The assistant reads bills, suggests matches and drafts reminders. It shows its source and follows the user's permissions.
8. **Pro-Data stays the official book** (see the reading above).

## 3. What we take from Pro-Data

| From Pro-Data | In ACE's Financa |
|---|---|
| Entries post automatically from documents | Totals and statuses come only from saved documents (principle 1) |
| Klientët and furnitorët as shared registers | One partner register used by Financa, Projektet, Stoku and Importi |
| Purchase cycle: porosi → fatura hyrëse → pagesa | Order → receipt in Stoku → bill → three-way match → approval → payment |
| Sales cycle: order → fatura → payment received | Contract → payment plan → invoice → collection |
| Depo doganore as its own stage | Customs costs (DUD) are their own bill type and link to Stoku Doganor |
| Librat and TVSH | Monthly TVSH view built from documents, compared with the declaration |
| Bank statement as a source | Statement import and matching in "Pagesat & Banka" |
| Pagat: monthly calculation, payslips, contributions | Rrogat shows gross → net, contributions, payslip, payment status |
| Accounting-firm portal: deadlines with traffic lights, document requests | Tax calendar with green / amber / red and a list of missing documents |
| Luna: asks in Albanian, links to the source report, prepares but never saves without confirmation, follows permissions | Same rules for ACE's assistant inside Financa |
| Security in the cloud version: two-step login, new-device check, session timeout, per-user rights, daily backup. POS+ adds an action trail. | Same list, with the action trail, as the minimum for Financa |
| OneView real-time dashboard | "Pasqyra" tab of Financa |
| **Left in Pro-Data:** fiscalization, official numbering, chart of accounts and journal, statutory payroll and declarations | The app only stores their numbers, files and statuses |
| **Not relevant:** POS, restaurant, hotel, clinic, van sales | — |

## 4. Structure: Financa in ten tabs

| # | Tab | Holds | Main user |
|---|---|---|---|
| 1 | **Pasqyra** | Cash, to collect, to pay, decisions waiting, 13-week forecast, project margins, deadlines | Edon, Vigan |
| 2 | **Faturat e klientëve** | Invoices built from contract instalments, collections, reminders | Erza |
| 3 | **Faturat e marra** | Every incoming bill: read from the PDF, matched, approved | Erza, approvers |
| 4 | **Pagesat & Banka** | Weekly payment list, approvals, bank accounts, statement matching, cash box | Erza, owners |
| 5 | **Shpenzimet** | Small costs and reimbursements, with receipts and categories | Everyone enters, Erza checks |
| 6 | **Rrogat** | Monthly payroll overview, payslips, payment status | Erza, owners |
| 7 | **Kontratat** | All contracts (client, supplier, subcontractor, service, bank) with payment plans, guarantees, annexes | Owners, Erza |
| 8 | **Furnitorët** | Supplier register and ledger card; client billing data in the same register | Erza, Besi |
| 9 | **TVSH & Mbyllja** | TVSH view, tax calendar, month-end checklist, Pro-Data status | Erza, accountant |
| 10 | **Dokumentet** | Archive of every finance document, with a "missing" list | Everyone with rights |

Plus one tab outside Financa: **Projektet → Paratë** shows the money of one project.

The four existing tabs keep their names and place. Six are added.

On screen the tabs sit in two groups, because ten do not fit in one row: tabs 1 to 6 (daily money) stay in the main tab bar, and tabs 7 to 10 (registers and control) are a second, quieter group on the right of the page title.

## 5. Money in: from contract to cash

1. **Contract.** A won project gets a client contract in *Kontratat*: client, net value, TVSH rate, gross, signing date, deadline, retention, guarantees, warranty, the signed file.
2. **Payment plan (plani i pagesave).** Lines called *këste*: label, share or amount, trigger, payment term. Example: Kësti 1 avans 30% at signing · Kësti 2 40% when material is on site · Kësti 3 20% when installation is done · Kësti 4 10% at handover. The lines must add up to the contract value.
3. **Trigger.** A date, or an event from Projektet or Terreni (phase reached, report approved). When it fires, the line turns **Gati për faturim** and a task goes to Erza. This replaces the single line "won projects still have € … not invoiced".
4. **Invoice.** "Faturë e re" opens pre-filled from the line: client data, contract, description, net, TVSH, gross, due date from the contract's term. Erza issues the official invoice in Pro-Data, then stores its number and PDF. Status **E hapur**.
5. **Collection (arkëtimi).** A bank line is matched to the invoice: **Pjesërisht e paguar** or **E paguar**. Money received before any invoice is shown as *avans i pacaktuar* with a warning: TVSH becomes chargeable when an advance is received.
6. **Late.** After the due date the invoice is **Me vonesë**. The assistant drafts a reminder at +3, +10 and +30 days; a person sends it. Every reminder is logged on the invoice.
7. **Corrections.** An issued invoice is never edited: a *notë kreditore* corrects it.
8. **Retention (mbajtja).** If the client holds back a share until the end of the warranty, it is tracked as its own receivable with a release date and a reminder.
9. **Changes.** An approved change order creates an annex and a new or changed këst.

**Rules**
- An invoice cannot exceed what is left on its këst, and all invoices of a contract cannot exceed the contract value plus annexes.
- The due date comes from the contract, not from a fixed 15 days.
- An invoice needs the client's fiscal number, TVSH number and address (from the register) before it can be sent.
- Invoice by the 15th of the month after the chargeable event (Kosovo rule, section 21).

## 6. Money out: from order to payment

Three routes, one inbox.

| Route | Before the bill | Check when the bill arrives |
|---|---|---|
| **A. With an order** (materials, import) | Porosi blerëse (PO) → pranim in Stoku | Three-way match: order ↔ receipt ↔ bill (quantity and price) |
| **B. With a contract** (subcontractor, services) | Contract with rates → work confirmed (Terreni quantities or the engineer) | Bill ≤ confirmed work; retention held back |
| **C. No order** (rent, phone, bank fees) | — | Category and cost centre; approval by amount |

**Bill inbox, step by step**
1. Upload a PDF or photo, or forward the email.
2. The assistant reads it: supplier, number, dates, net, TVSH, total, currency, IBAN, lines.
3. Erza confirms or corrects. A duplicate (same supplier and number) is blocked.
4. Matching (route A, B or C). A difference above the tolerance sets the bill to **Kontestuar**.
5. Approval by the matrix in section 18.
6. The bill enters the weekly payment list.
7. Payment in e-banking; the bank line marks it **E paguar**.

**Import (China), one shipment = one bundle of bills**
- Supplier advance against the proforma (for example 30%), then the balance before shipping: both in USD, each with its exchange rate.
- Commercial invoice, freight, insurance, customs declaration (DUD: duty and import TVSH), broker fee, inland transport.
- All are linked to the shipment. Together they give the real cost per Wp, which goes to Stoku (stock value) and back to Kalkulo.

**Subcontractor**
- The contract holds unit rates or a lump sum, retention %, deadline and penalty.
- A *situacion* is built from quantities approved in Terreni × rates. The bill is checked against it.
- Retention is held on each bill and released after the agreed period.
- TVSH treatment may be *ngarkesë e kundërt* (reverse charge) for construction services: a field on the bill, confirmed by the accountant per project.

**Rules**
- No payment without an approved bill, and never more than what is left on it.
- A bill needs a file, a supplier, and a project or category.
- A supplier advance is tracked until the final invoice absorbs it.
- A supplier's bank account can only be added or changed with a second person's approval and a call-back to a known number.

## 7. Registers

### Furnitorët (suppliers)
- **Types:** prodhues jashtë vendit · furnitor vendor · nënkontraktor · transport & shpedicion · doganë & agjent doganor · shërbime (projektim, gjeodezi) · bankë & sigurim · institucion (ATK, Dogana, komuna, KEDS).
- **Card:** legal name, country, fiscal number and TVSH number, address, contacts, currency, payment terms, default category and TVSH treatment, bank accounts (each with "verified by, on"), status (aktiv / i bllokuar).
- **Tabs on the card:** Kartela (every bill, advance and payment with a running balance) · Kontratat · Porositë · Dokumentet · Vlerësimi (on-time deliveries, quality claims, price history).
- **Klientët** live in the same register with their billing data; the list has a switch Furnitorët | Klientët.

### Kontratat (contracts)
- **Types:** klient · furnitor · nënkontraktor · shërbim (qira, mirëmbajtje) · bankë (kredi, linjë garancish) · sigurim.
- **Card:** parties, project, net / TVSH / gross, currency, dates (signed, start, deadline, end), payment plan, retention, penalty, warranty, guarantees, signed file, annexes.
- **Guarantees:** bank guarantees given or received (advance, performance, warranty): amount, bank, cost, expiry, release condition.
- **Cross-check:** on a project, the client contract is compared with the supplier and subcontractor contracts (deadline, penalty, warranty). Gaps are flagged.
- **Alarms:** 30, 14 and 7 days before any expiry, deadline or release.

## 8. Pagesat & Banka

- **Accounts:** each bank account (EUR, USD) and the cash box (arka), with the balance from the last statement.
- **Statement import:** a file exported from e-banking. Each line is matched by amount, reference, invoice number and the partner's IBAN. The app suggests; a person confirms. A line with no match becomes a bank fee or an expense in one click.
- **Payment list (lista e pagesave):** built once a week from approved bills due in the next 7 days plus overdue ones. An owner ticks what to pay; Erza executes; the next statement confirms.
- **Cash box:** in and out with a receipt each. Payments between businesses above the legal cash limit are blocked.
- **Currency:** USD payments keep the rate of the payment day; the difference to the bill's rate is shown.

## 9. Shpenzimet

- Fields: date, amount, TVSH, category, paid from (bank, company card, cash box, employee's own money), project or cost centre, receipt photo, note.
- Categories (editable): karburant · udhëtime & akomodim · zyra · telefoni & internet · softuer · automjete · reprezentacion · provizione bankare · të tjera.
- An expense paid by an employee enters the reimbursement list.
- Above a set amount an expense needs approval.
- A fiscal receipt alone does not support a business expense; the entry is flagged "kërko faturë".

## 10. Rrogat

- Salary setup per person: gross, start date, bank account. Amounts are hidden by default and visible only to owners and finance.
- Monthly run: gross → employee pension → taxable → income tax → net; employer pension; total cost. Statuses: E hapur → E llogaritur → E miratuar → E paguar → E deklaruar.
- The official calculation and the declaration are done in Pro-Data and EDI. The app shows the figures, stores payslips, tracks payment through the bank and the declaration date.
- Rates are settings (section 21), not code.

## 11. TVSH & Mbyllja

- **TVSH view per month**, built from documents: TVSH on client invoices, TVSH on bills, import TVSH from customs declarations, reverse charge on both sides. Result: estimated amount to pay or carry. It is a check, not the declaration.
- **Tax calendar** with traffic lights: payroll tax and pension contributions (15th), TVSH (20th), withholding (15th), corporate income tax advances (15 April, July, October, January), annual return (31 March).
- **Month-end checklist:** all bank lines matched · all bills entered and approved · payroll paid · stock counted · TVSH view agrees with Pro-Data · documents complete · month locked.
- **Pro-Data status** on every document: Jo në Pro-Data → Dërguar → Kontabilizuar, with the Pro-Data number. A monthly comparison shows the app's totals next to Pro-Data's.

## 12. Dokumentet

- Every file is stored once and linked to its record (invoice, bill, contract, payment, expense, payslip, guarantee, DUD).
- Fields: type, partner, project, date, amount, uploaded by, linked record.
- Search by partner, number, project, month and type.
- "Mungojnë": payments without a document, contracts without a signed file, bills without a receipt.
- Records are kept at least six years; nothing can be removed inside that period.

## 13. Projektet → Paratë (one project's money)

- **Top:** contract (net), invoiced, collected, not yet invoiced.
- **Cost table by category:** budget (from Kalkulo) · committed (orders, contracts) · invoiced · paid · forecast at the end · difference.
- **Margin:** planned and forecast, in € and %.
- **Cash position:** collected minus paid, with the next money in and out.
- **Warnings:** a category above budget; invoicing behind field progress (Terreni % against invoiced %).

## 14. Pasqyra (the finance cockpit): what each number means

| Number | Formula |
|---|---|
| Faturuar | Gross of client invoices issued in the period, without cancelled ones, minus credit notes |
| Arkëtuar | Receipts matched in the period |
| Për t'u arkëtuar | Gross minus matched receipts, for every open invoice |
| Me vonesë | The same, where the due date has passed |
| Gati për faturim | Këste whose trigger has fired and that have no invoice |
| Pa faturuar | Contract value with annexes minus invoiced |
| Për t'u paguar | Gross minus paid, for every bill that is not cancelled |
| Parashikimi 13 javë | Balance + expected receipts (këste by due date) − planned payments (bills, orders, payroll, taxes, customs) per week |
| Marzha e projektit | Contract net with approved changes − forecast cost |

The cockpit also lists decisions waiting for the owner (bills to approve, the payment list, a changed bank account, a contested bill) and the next deadlines.

## 15. Statuses

| Document | Path |
|---|---|
| Client invoice | Draft → Për lëshim në Pro-Data → E hapur → Pjesërisht e paguar → E paguar · Me vonesë (calculated) · E anuluar (by credit note) |
| Këst | I planifikuar → Gati për faturim → Faturuar → Paguar |
| Bill | E re → Në kontroll → Për miratim → E miratuar → Në listën e pagesave → Pjesërisht e paguar → E paguar · Kontestuar · E anuluar |
| Order (PO) | Draft → E miratuar → E dërguar → E pranuar pjesërisht → E pranuar → E mbyllur |
| Contract | Draft → Aktive → E përfunduar → E mbyllur (after retention and warranty) |
| Payment | E propozuar → E miratuar → E ekzekutuar → E barazuar me bankën |
| Expense | E re → E miratuar → E paguar / E rimbursuar |
| Payroll month | E hapur → E llogaritur → E miratuar → E paguar → E deklaruar |
| Month | E hapur → Në mbyllje → E mbyllur |

## 16. Numbering

Internal numbers, one series per year: `FK-2026-0001` client invoice · `FM-2026-0001` bill · `KT-2026-001` contract · `PO-2026-001` order · `PG-2026-0001` payment · `SH-2026-0001` expense. The official invoice number is Pro-Data's and is stored next to the internal one.

## 17. Data model

| Table | Key fields | Links |
|---|---|---|
| partners | type (client / supplier), kind, legal name, fiscal no., TVSH no., country, currency, payment terms, status | — |
| partner_bank_accounts | IBAN, SWIFT, bank, currency, verified_by, verified_at, active | partner |
| contracts | type, number, net, vat_rate, gross, currency, signed, deadline, retention %, penalty, warranty, status | partner, project |
| contract_installments | label, share, amount, trigger type, trigger ref, term days, status | contract, invoice |
| guarantees | kind, direction (given / received), amount, bank, cost, expiry, release rule | contract |
| purchase_orders, po_lines | number, status, delivery date; item, qty, unit price | partner, project, contract |
| sales_invoices | internal no., Pro-Data no., type, issue, due, net, vat, gross, status, sent_at | partner, contract, installment, project |
| receipts, receipt_allocations | date, amount, account; amount per invoice | bank line, invoice |
| bills, bill_lines | internal no., supplier no., type, issue, received, due, currency, rate, net, vat, gross, vat treatment, retention, status; split by project / category | partner, PO or contract, shipment |
| bill_matches | kind (order, receipt, situacion), difference, result | bill, PO, stock receipt, Terreni |
| payment_lists, payments, payment_allocations | week, status, approved_by; date, amount, currency, rate, account, bank ref | bill, bank line |
| expenses | date, amount, vat, category, paid_from, employee, status | project, document |
| cost_categories | name, kind (project cost / overhead), Kalkulo key | — |
| salary_settings, payroll_months, payroll_lines | gross, valid from; month, status; gross, pension, tax, net, employer cost, paid_at | user |
| bank_accounts, bank_lines | name, currency, IBAN; date, amount, text, counterparty IBAN, match status | — |
| tax_periods, tax_deadlines | month, output, input, import, reverse charge, result; kind, due date, status | — |
| documents, document_links | type, file, date, amount, uploaded_by; record type and id | any record |
| fx_rates | date, currency, rate | — |
| approvals, audit_log | record, step, by, at, decision, reason; before / after | any record |
| prodata_sync | record, status, Pro-Data no., date | invoice, bill, payment |
| settings | TVSH rates, thresholds, tolerances, terms, reminder days, cash limit | — |

Money is stored in cents with its currency. Every table has created / updated by and at; no hard delete.

## 18. Controls and rights

**Approval matrix (proposed defaults, all are settings)**

| Case | Who approves |
|---|---|
| Bill up to €500 that matches an order or contract | Erza enters, system passes it |
| Bill €500 to €5,000 | One owner |
| Bill above €5,000, or any bill above its budget line | One owner, with the budget shown |
| Payment list above €20,000 in total | Both owners |
| New supplier, or a new or changed bank account | One owner, after a call-back |
| Change of a salary | One owner |
| Unlocking a closed month | Both owners, with a reason |

**Other controls:** nobody approves their own entry · tolerance for matching ±2% or ±€50 · duplicate check on supplier + number · closed months locked · every export logged.

**Rights**

| Role | Sees | Does |
|---|---|---|
| Edon, Vigan (admin) | Everything | Approve, settings, unlock |
| Erza (finance) | Everything in Financa | Enter and prepare; cannot approve her own entries above the limit |
| Rroni (engineer) | Money of his projects (budget, costs), no salaries, no bank | Confirms services and subcontractor work |
| Besi (stock) | Orders and receipts; prices only if switched on | Confirms goods received, adds import papers |
| Agoni | No finance | — |
| Kontabilisti (outside accountant, if any) | Read-only, exports | Marks "kontabilizuar" |
| Field reporter | Nothing | — |

## 19. How Financa talks to the rest of the app

| Event elsewhere | Effect in Financa |
|---|---|
| Kalkulo: offer accepted | Project budget by category is created |
| Projektet: project won | A client contract is asked for; phase 2 cannot close without value, signed file and payment plan |
| Projektet / Terreni: milestone reached | The linked këst turns "Gati për faturim"; task to Erza |
| Terreni: quantities approved | The subcontractor's situacion grows; a bill above it is contested |
| Ndryshimet: change approved | Annex to the contract; new or changed këst; budget line updated |
| Stoku: goods received | Receipt is matched to order and bill |
| Stoku: material issued to a project | Project material cost at stock value |
| Importi / Stoku Doganor: shipment arrives, customs paid | DUD bill; real cost per Wp to Stoku and Kalkulo; customs payment in the forecast |
| Financa → Sot | Tasks: approve bill, invoice këst, pay supplier, send reminder, add missing document |
| Financa → Pasqyra | Cards for money and the decision list |
| Financa → Raporti javor | Invoiced, collected, paid, overdue, next payments |
| Financa → Projektet | "Paratë" tab of each project |
| Financa ↔ Pro-Data | Invoice numbers and files in; monthly comparison |
| Assistant | Answers with numbers and links to the documents behind them |

## 20. The assistant inside Financa

- Reads a bill from a PDF or photo and fills the form; never saves by itself.
- Suggests the match for a bank line or a bill.
- Drafts a payment reminder in Albanian in the right tone for the delay.
- Answers questions such as "Kush na ka borxh mbi 30 ditë?" with the list and links.
- Shows only what the user may see. Every action is logged.

## 21. Kosovo rules checked on the web (21 Nov 2026)

These are settings to confirm with ACE's accountant. This is not tax or legal advice.

- **TVSH:** standard 18%, reduced 8% for listed goods (utilities, basic foods, IT equipment, medicines). Monthly return and payment by the 20th of the next month. Records kept six years. Source: PwC Worldwide Tax Summaries, Kosovo, reviewed 7 Aug 2026, https://taxsummaries.pwc.com/kosovo/corporate/other-taxes
- **Invoice timing:** by the 15th of the month after the chargeable event. A fiscal receipt alone does not support an expense. Same source.
- **Advance payments:** TVSH becomes chargeable when the payment is received, on the amount received. Source: Law 05/L-037 on VAT, https://www.atk-ks.org/wp-content/uploads/2017/07/LAW_NO._05_L-037_ON_VALUE_ADDED_TAX___ANNEX.pdf and ATK leaflet https://www.atk-ks.org/wp-content/uploads/2019/12/Engl-Fletepalosje-per-TVSH.pdf
- **Tax invoice content (business to business):** issue date, running number, fiscal and TVSH numbers of seller and buyer, names and full addresses, description, quantity, value without TVSH, rate, total with TVSH. Source: https://biznesi.rks-gov.net/Details/Fatur%C3%AB%20tatimore/1083?idMenu=98
- **Reverse charge in construction:** the recipient of construction services is liable; since 1 Jan 2020 this does not apply between main contractor and investor, where the contractor invoices with TVSH. Sources: PwC (above) and ATK, https://www.atk-ks.org/wp-content/uploads/2020/02/ATK-Ngarkesa-e-kundert-per-Sherbimet-ne-lemine-e-ndertimit-Shkurt-2020-1.pdf . Whether a solar installation falls under it must be confirmed per project.
- **Fiscalization:** the new rules use certified fiscal software (SEF). They cover sales to final consumers; business-to-business supplies use a tax invoice. "ProData Finance +" is on ATK's public list of certified SEF. Sources: https://apps.atk-ks.org/sefaplikimi/PublicSEF and the guide https://frytiaudit.com/udhezues/fiskalizimi-sef/ (secondary source on Instruction MF 01/2026).
- **Customs:** most goods from outside CEFTA and the EU carry 10% duty, with exemptions; imports are subject to TVSH. Source: PwC (above). The rate for panels and inverters must be confirmed by tariff code.
- **Payroll:** pension 5% employee + 5% employer; income tax withheld at 0%, 8%, 10% (annual bands €3,000 and €5,400); payroll records and payment by the 15th of the next month; salaries paid through a bank; a new employee is reported one day before starting. Sources: PwC https://taxsummaries.pwc.com/kosovo/individual/taxes-on-personal-income , https://taxsummaries.pwc.com/kosovo/individual/tax-administration and https://taxsummaries.pwc.com/kosovo/corporate/other-taxes
- **Payroll, order of calculation:** the pension trust describes it as pension first, then wage tax on what is left (https://trusti.org/?p=214). The demo payslip follows that order and uses monthly bands of €250 and €450, which are the annual bands divided by 12. One payroll calculator found online taxes the full gross instead, so the order and the monthly bands must be confirmed before anything is built on them.
- **Withholding:** rent 9%, services from non-residents 5%, interest and royalties 10%; paid by the 15th of the next month. Source: https://taxsummaries.pwc.com/kosovo/corporate/withholding-taxes
- **Corporate income tax:** annual return and final payment by 31 March; advances on 15 April, 15 July, 15 October, 15 January. Source: https://taxsummaries.pwc.com/kosovo/corporate/tax-administration
- **Cash between businesses:** must go through a bank or electronic payment above a limit. ATK's summary of Law 08/L-257 describes the limit going from €500 to €300 (seen in a search summary; the file itself could not be opened). Source: https://www.atk-ks.org/wp-content/uploads/2024/01/ENG-Ndryshimet-ligjore-sipas-Ligjit-Nr.08-L-257-per-Administrimin-e-Procedurave-Tatimore.pdf
- **Payment fraud:** in AFP's 2026 survey 76% of organisations met attempted or actual payments fraud in 2025 and 74% met business email compromise. This is the reason for the bank-account rule in section 6. Source: https://www.financialprofessionals.org/publications-data-tools/reports/survey-research-economic-data/Details/payments-fraud

## 22. Build order

| Phase | What | Why first |
|---|---|---|
| 1 | Partner register · document storage · Kontratat with payment plans · client invoices from këste · bill inbox with approval · marking payments | Gives structure to bills, suppliers and contracts, the core of the request |
| 2 | Bank statement import and matching · weekly payment list · Shpenzimet with receipts · reminders · Projektet → Paratë | Money becomes true to the bank |
| 3 | Orders and three-way match with Stoku · import bundle and real cost · subcontractor situacion from Terreni · retention and guarantees | Needs Stoku and Terreni data |
| 4 | Rrogat view · TVSH view and tax calendar · month close · Pro-Data comparison | Needs a full month of data |
| 5 | 13-week forecast · assistant questions · currency differences | Needs phases 1–3 |

Start of use: pick one cut-over date, enter open invoices and open bills as opening items, then enter everything new.

## 23. Open questions (for Erza, the owners and the accountant)

1. Is it Finance+ on a computer or ERP Cloud, and can it import or export invoices and bills? Is there an outside accountant?
2. Should the official client invoice stay in Pro-Data (assumed), or should the app issue it?
3. The real payment plans in current contracts.
4. Approval limits, and who approves when one owner is away.
5. Which banks, and in which format can statements be exported?
6. How is the subcontractor paid: lump sum or unit rates, and is there retention?
7. TVSH treatment of subcontractor bills, and duty and TVSH on panels and inverters at import.
8. Currency and payment method with the Chinese suppliers.
9. Who may see salaries, and what should Rrogat show if payroll is calculated in Pro-Data?
10. Open guarantees, loans or overdraft today.
11. Do clients hold retention?
12. The cut-over date and who enters the opening items.

## 24. Screens on the canvas

Canvas: https://claude.ai/artifact/VTEFq9amFbGACWTg2CF19c (21 artboards in four rows).

**Row 1, logic (6 sheets, in English):** Financa in one picture · Money in · Money out · How Financa talks to the rest of the app · How the data is stored · Who approves what and who sees what.

**Row 2, daily money:** Pasqyra · Faturat e klientëve · Faturë e re (dialog) · Faturat e marra · Faturë e marrë: kontrolli (three-way match) · Pagesat & Banka.

**Row 3, registers:** Kontratat · Kontrata: detaj (payment plan, comparison with supplier contracts) · Furnitorët · Furnitori: kartela · Dokumentet.

**Row 4, control:** Shpenzimet · Rrogat · TVSH & Mbyllja · Projekti → Paratë.

Notes on the screens:
- Screens are in Albanian and follow the live app: sidebar, top bar, white rounded cards, the same blues. Colours were measured from the screenshots; the font (Plus Jakarta Sans) was matched by eye.
- Every name and amount is demo data. All totals come from one demo dataset, so the screens agree with each other (for example the €147,343.20 to pay is the same on Pasqyra, Faturat e marra and Furnitorët).
- In Play mode the Financa tabs and the main buttons link the screens to each other.
- Salaries per person are hidden on the Rrogat screen by design; only totals show.
