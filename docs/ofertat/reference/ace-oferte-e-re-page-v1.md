# ACE app · Ofertë e re — the everyday offer page, v1

**Date:** 24 Nov 2026 · **Canvas:** https://claude.ai/artifact/9dUNoVeEBHsG3DGGVkAM5R#page-oferte-re (page "Ofertë e re" of the Roja e ofertës canvas)
**Status:** design proposal. Nothing is built. Every name, price, cost, stock number and limit on the screens is demo data.
**Belongs to:** `ace-roja-e-ofertes-blueprint-v1.md` (the guard's 20 checks and approval levels are defined there and are not repeated here).

> **Reading taken (change it if wrong):** the page is designed for an owner who is also an engineer. He writes offers himself, or opens Rroni's before they go out, and wants a correct result in minutes. The same page serves the lead engineer. Roles without cost access would see it without costs and margin.

---

## 1. What he asks, in his order

| His question | What the page gives |
|---|---|
| Is the system right? | Panels → strings → inverters, with eight technical checks under the numbers |
| What does it cost me today? | Quantities from a recipe, costs from Stoku, four cost groups with their share |
| What can I ask and what do I keep? | Target margin and price linked both ways, price per Wp, profit in euro, a ruler from cost to market |
| Can I deliver? | What is in stock, what comes with the next shipment, what must be ordered |
| Can it go out? | The guard's light, what stops the offer, and a button that fixes it where a fix exists |

## 2. Design decisions

1. **One page, five parts, in the order he thinks:** Projekti → Sistemi → Kostot → Çmimi → Kushtet. No wizard and no separate pages. A strip at the top jumps to each part.
2. **One number drives everything.** He gives the number of panels. Strings, inverter suggestion, quantities, cost and price follow.
3. **The key figures never leave the screen.** A column on the right stays in view while he scrolls: price, price per Wp, margin, profit, cost, and the guard.
4. **Defaults stay closed.** Kushtet (payment plan, validity, delivery time, warranty, exclusions) opens only when he wants to change the standard. The eleven cost lines open only when he wants the detail.
5. **Two ways to set the price.** Step the target margin, or type the price. The other one is calculated. One button rounds to €1,000, one returns to the standard margin.
6. **Every warning says how to fix it.** "Vendos çmimin €425,600", "Vendos 7 invertorë", "Kthe në 19 panele për varg", "Ngarko raportin statik".
7. **Every automatic value shows where it came from** (the visit sketch, the recipe, Stoku, the supplier quote, an estimate).
8. **It saves by itself.** No save button; the last save time is shown.
9. **The author does not approve his own offer.** When an owner writes it and a check fails, the other owner decides. When everything passes he creates the PDF himself.
10. **The phone runs the same calculation**, reduced to panels, inverters, margin and the guard, for the moment a client asks for a price on a call.

## 3. How it opens

Three starts, in one card:

| Start | What is taken over |
|---|---|
| Nga një projekt (default) | client, site, roof type, grid consent and the panel count from the visit sketch. The list shows the projects in phase 1, Kërkesa & vizita |
| Nga një ofertë e ngjashme | system, items and terms of the old offer. Costs are today's |
| Nga zero | only project type and number of panels |

The other four parts are shown closed with "Mbushet vetë" until the offer is opened.

## 4. What is calculated from what

| Value | Formula |
|---|---|
| Panels | strings × panels per string |
| DC power | panels × module power |
| Suggested inverters | DC power ÷ target DC/AC [1.2] ÷ inverter power, rounded |
| Most panels per string | inverter maximum voltage ÷ module Voc at the lowest temperature, rounded down |
| Quantities | recipe of the project type: per panel, per kWp or fixed |
| Cost | Σ quantity × unit cost from Stoku, plus the reserve [3%] |
| Kalkulo price | cost ÷ (1 − standard margin [23%]), rounded up to €100 |
| Offer price | cost ÷ (1 − target margin), rounded up to €100; or the typed price |
| Margin | (price − cost) ÷ price |
| Discount | 1 − price ÷ Kalkulo price |
| Price that passes | cost ÷ (1 − lowest margin [20%]), rounded up to €100 |

**Demo recipe "Kulm · panel sandwich"** (placeholders, to be replaced by Rroni's real factors): panel €69.60 each · inverter €4,480 each · structure €55/kWp · DC cable 11 m per panel at €0.68/m · AC cable and trays €28/kWp · protection and earthing €35.50/kWp · monitoring €3,400 · installation €78/kWp · transport and customs €23/kWp (estimate) · design, permits and connection €12,500 (estimate) · reserve 3%.

**The price ruler** runs from cost to 15% above the Kalkulo price. Red: under the floor [12%], both owners. Amber: under the lowest margin [20%], approval. Green: passes. One marker for the offer, one for the Kalkulo price.

## 5. Stock on the page

Stoku gives two numbers per product: free now and arriving, with the date. The page splits the need: "1,240 në stok · 146 nga dërgesa 12 Dhj", or "mungojnë 300 · porosi e re". Items bought per project show their lead time ("Porositet · 3 javë").

The page reserves nothing. Reservations start in phase 2 with a signed contract (audit finding 12).

## 6. Worked example (demo offer OF-2026-032, Fabrika Kaçanik)

77 strings × 18 = 1,386 panels × 580 W = **803.88 kWp** · 7 inverters × 100 kW = 700 kW AC · DC/AC 1.15 · grid consent 700 kW · 1,045.0 MWh a year at 1,300 kWh/kWp.

| Cost group | Cost | Share |
|---|---|---|
| Pajisjet kryesore (panels €96,465.60, inverters €31,360.00) | €127,825.60 | 37.5% |
| Konstruksioni dhe elektrika (structure €44,213.40, DC cable €10,367.28, AC €22,508.64, protection €28,537.74, monitoring €3,400.00) | €109,027.06 | 32.0% |
| Punët dhe shërbimet (installation €62,702.64, transport €18,489.24, design €12,500.00) | €93,691.88 | 27.5% |
| Rezerva 3% | €9,916.34 | 2.9% |
| **Cost** | **€340,460.88 (€0.424/Wp)** | |

Standard margin 23% → price **€442,200** (€0.550/Wp), profit €101,739, payment plan 15 / 55 / 30%: €66,330 · €243,210 · €132,660.
Price that passes the 20% limit: €425,600. Floor at 12%: €386,887.
Stock: 1,240 panels free and 146 from the shipment of 12 Dhj; 4 inverters free and 3 from the same shipment.
Guard: 19 of 20 pass. The roof statics report is missing, so the other owner decides. With the report loaded all 20 pass and the PDF unlocks.

What the live screen shows when he plays with it, each from the starting state:
- target margin 19% → €420,400, margin fails, "Vendos çmimin €425,600"
- 20 panels per string → 1,144 V against 1,100 V, blocked, "Kthe në 19 panele për varg"
- 8 inverters → DC/AC 1.00 and 800 kW against the 700 kW consent, two checks fail
- 12 more strings → 929.16 kWp and €501,300, above €500,000, so the other owner decides; DC/AC is also 1.33

## 7. What must exist before it can be built

| Needed | Where it comes from |
|---|---|
| Product catalogue with datasheet values | audit finding 15 |
| Recipes per project type and roof type (lines, factor, basis) | new table `offer_recipes`; factors from Rroni, tested against five old offers like the price calculator |
| Unit costs with date and source | Stoku |
| Free and arriving quantities per product | Stoku and Stoku Doganor |
| Standard margin and the limits | `price_rules` / `guard_rules` |
| Panel count and roof type from the visit | Projektet, phase 1 |
| Grid consent | Leja dhe kyçja |
| Past offers with price per Wp, margin and outcome | `offers` |

`offer_lines` gets one more field: whether the quantity is from the recipe or changed by hand. A hand-changed quantity stays when the panel count changes and can be reset.

## 8. Open questions

1. How does ACE set a price today: target margin, price per Wp, or a markup on cost? What is the standard?
2. The real recipe factors per project type, and which lines Rroni always changes by hand.
3. Does the panel count always come from a layout made outside the app? Should the page accept a count that does not divide into equal strings?
4. Does the offer promise a delivery time, and how is it worked out today?
5. May an owner issue his own offer without the other owner when every check passes? The design says yes.
6. When an owner writes an offer that needs both owners, who is the second voice?
7. Which terms are really standard (payment plan, validity, workmanship warranty, exclusions)?

## 9. Screens

| Screen | What it shows |
|---|---|
| Ofertë e re · si hapet | the three starts, the project list, the four closed parts |
| Ofertë e re · faqja e punës | the live page: five parts, the price column, the guard with fixes, similar offers |
| Ofertë e re në telefon | the same calculation on a phone |

The earlier screens "Oferta · artikujt, çmimi dhe roja" and "Oferta · kontrollet teknike" stay as the detail views behind "Shiko të 20 kontrollet" and "Shiko llogaritjet". The button "Ofertë e re" on the offer list now opens the new page.
