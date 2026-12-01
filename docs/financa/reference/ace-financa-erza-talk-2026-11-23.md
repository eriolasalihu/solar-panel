# ACE app · Financa — summary of the talk with Erza

**Date of the talk:** 23 Nov 2026 · **Written:** 24 Nov 2026
**Who:** Eriola with Erza (finance, ACE Solar), walking through the Financa screens of blueprint v1.
**Related doc:** `claude/ace-financa-blueprint-v1.md` (this summary lists what must change in it for v2).
**Source:** two voice transcripts of the talk. The transcripts were rough in places; points marked *(to confirm)* were not fully clear.

---

## 1. The main conclusion

Blueprint v1 was designed for a company that needs controls and approvals. ACE works on trust, and Pro-Data already does the accounting, and Erza finds it easy to use.

So Financa in the ACE app should be **a window onto the money for Edon and Vigan**, not a second accounting system for Erza. Erza must not type anything twice.

---

## 2. What we learned

### Pro-Data
- Pro-Data is the source of truth. Client invoices are issued there and get their official number there.
- Erza keeps working in Pro-Data in parallel. In the app she only attaches the invoice PDF and its official number, so Edon and Vigan can follow the whole process in one place without asking her for an invoice.
- A Pro-Data invoice holds: full client data including the business unique number (NUI), invoice date, due date, a reference (which project), description, quantity, unit, price without TVSH, discount % (rarely used), TVSH 18%, price and value with TVSH, totals before discount and without TVSH, amount paid and amount left.
- The description is usually "Faza 1", "Faza 2", or a sale of material or a service.

### Contracts and instalments (këste)
- Contracts are usually split into **3 instalments**: an advance of about 15% before the project starts, a second one at the start or middle of the project, and the last one after completion. Sometimes there are 4. The split differs per contract.
- The shares of instalments 2 and 3 *(to confirm)*.
- Contracts have **no fixed payment dates**. The parties agree between themselves.
- An invoice is issued when Edon or Vigan say so.
- Most clients are people the owners know. ACE does not chase them for payment right away.

### Bills from suppliers
- Purchases are not approved by anyone. Edon, Rroni and Besi buy what a project needs and settle it between themselves.
- The assistant that reads a bill (PDF or photo) and compares it with the order and the stock receipt is useful. A tolerance (for example 2%) is set by ACE.
- When something does not match (for example the price), Erza does her part, leaves a note and passes it on. Edon is notified and decides: accept the difference or ask for a credit note.
- Credit notes are rare. They happen mostly for returns.

### Payments and bank
- No direct link to the bank.
- The bank statement template is Raiffeisen's: date, beneficiary, description, debit, credit, balance. Pro-Data has a similar view by account (expenses, suppliers, buyers, ATK, customs and so on).
- Payments are made per supplier, not per project.
- Payments have no due dates. Bills from one supplier often pile up and are paid together (one recent lump payment was €22,000).
- Everything is paid in euro, with no conversion to other currencies *(to confirm, also for imports)*.

### Suppliers and contracts
- ACE has contracts with suppliers too.
- It is useful to see how much ACE owes each supplier.
- Supplier types are fine, except rent ("qira"): ACE has none.
- When a supplier asks to change its bank account, checking by a phone call stays.

### Loan and overdraft
- The company has a loan and an overdraft, and Erza wants to manage them in the app.
- The bank gives an amortisation plan: each monthly payment is interest plus principal.
- The goal: know how much is due each month and make sure there is enough money in the account.

### What the owners want to see
- For all projects at once (for example 10 projects): which instalments are done, the first, the second or the third.
- All costs, suppliers and subcontractors organised in one place.

### Seen with no change asked
- Rrogat (payroll) and the tax calendar / month close.

---

## 3. What changes in blueprint v1

| Area | In v1 | After the talk |
|---|---|---|
| Role of Financa | Working layer with controls | Viewing layer for the owners; Pro-Data does the work |
| Payment plan example | 4 instalments, 30% advance | 3 instalments, about 15% advance; 4 is possible |
| Due dates | Taken from the contract | None. Invoice when Edon or Vigan say so |
| Reminders at +3, +10, +30 days | Yes | Removed |
| "Me vonesë" by due date | Yes | Removed, or only against an optional expected date |
| Client invoice | Pre-filled form in the app, then Pro-Data | Issued only in Pro-Data; the app stores the PDF and the number against an instalment |
| Approval matrix for bills | By amount, one or two owners | Removed |
| Mismatch on a bill | Status "Kontestuar", approval flow | Status "Kontestuar", note, Edon decides |
| Weekly payment list | Owner ticks what to pay | Removed |
| Payments | Linked to bills and projects | Per supplier, lump sums allowed, no due date |
| Bank | Statement import and matching | Statement import in the Raiffeisen layout; no direct link |
| Supplier types | Included rent | Rent removed |
| Loan and overdraft | Only a contract type "bankë" | Own section with the amortisation plan |
| Owner overview | Finance cockpit with many numbers | Projects × instalments grid first |

**Stays as it was**
- The signal from Terreni or Projektet: when a phase is done, the linked instalment turns "Gati për faturim".
- The assistant reading bills, the comparison with order and stock receipt, and the tolerance.
- The phone call-back when a supplier changes its bank account.
- The credit note, as a rare case.
- Rrogat and the tax calendar.

**New**
- Projects × instalments grid (which instalment each project is on).
- Loan and overdraft section: amortisation plan, interest and principal per month, the next payment, and a check against the account balance.
- Debt per supplier, with the supplier's contracts.

---

## 4. What we can do better

1. **Import from Pro-Data instead of uploading one by one.** If Pro-Data can export invoices and bills (for example to Excel), Erza's extra work drops to almost nothing. This is the first question for her.
2. **Fewer tabs.** Ten tabs are too many for this team. Proposal, about five: Pasqyra · Faturat (klientë and të marra) · Furnitorët & Kontratat · Banka & Kredia · Dokumentet.
3. **An optional "expected date" per instalment.** Not a contractual due date, only a loose date Edon sets. Without it the app cannot tell whether there will be enough money for next month's loan payment, which Erza asked for.
4. **Check with the accountant when an invoice must be issued.** Blueprint v1 (section 21) notes a Kosovo rule on invoice timing and on TVSH for advances. "Invoice when Edon says" has to fit that rule.
5. **Next interview: one screen at a time, with a real example.** This talk covered about ten screens, and some answers were lost.

---

## 5. Open questions

1. The shares of instalments 2 and 3 in a typical contract.
2. Can Pro-Data export invoices, bills and the bank view, and in which format?
3. Supplier bills: uploaded by Erza as PDF, or taken from Pro-Data?
4. Is everything paid in euro, including imports?
5. The loan and overdraft: which bank, the amounts, and the amortisation plan file.
6. Should Rrogat and the tax calendar stay in the app as they are, or be cut because Pro-Data covers them?

---

## 6. Next step

Write blueprint v2 from this summary and update the Financa screens on the canvas.