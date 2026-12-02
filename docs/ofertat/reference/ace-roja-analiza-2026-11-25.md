# ACE Solar · Roja e ofertës — analysis, 25 Nov 2026

Written after reading the export of 25 Nov 2026 (4 documents, canvas index and 18 screens) and the 4-page PDF. Compared with the live app as recorded on 24 Nov 2026 (`ACE UI/ace-ui-live-screens-2026-11-24.md`), the ten additions and the Financa blueprints.

## 1. What was checked

- **Files:** the zip holds what its README lists: 4 documents, `canvas.json`, 18 screens. The blueprint says 15 artboards; the three "Ofertë e re" screens were added later, so 18 is right.
- **The PDF** has 4 pages and shows only the three "Ofertë e re" screens. The other 15 screens exist only as canvas files.
- **Numbers of both demo offers were recalculated and agree:**
  - OF-2026-032: 1,386 × 580 W = 803.88 kWp · lines €330,544.54 + reserve €9,916.34 = cost €340,460.88 (€0.424/Wp) · price at 23% €442,200 · margin 23.0% · price that passes 20% €425,600 · floor at 12% €386,887 · këste €66,330 / €243,210 / €132,660 · margin 19% gives €420,400.
  - OF-2026-031: lines €250,980.96 + reserve €7,529.43 = cost €258,510.39 · €318,000 gives margin 18.7% · price that passes €323,137.99 · both owners below €293,761.81 · with TVSH €375,240.
  - Technical: 52.0 V × 1.10 = 57.2 V per panel at −15 °C; 18 panels 1,029.6 V, 19 panels 1,086.8 V, 20 panels 1,144 V against 1,100 V · MPPT 680.8 V at 70 °C and 873.8 V at −15 °C · 2 × 14.20 A × 1.25 = 35.5 A against 40 A.
- **Consistency with what is already agreed:** rules in tables and not in prompts, no AI decides, nobody approves their own request, every change in Gjurmët, Agoni without prices, Erza sees cost. All match the earlier ACE decisions.

## 2. What the decision "instead of Kalkulo" changes

Live Kalkulo today is a two-step wizard: Klienti, Konsumi vjetor (9,000 kWh), Vendi për PVGIS, Lloji i çatisë (pjerrët · tjegull), Sipërfaqja e çatisë (48 m²), Distanca te inverteri, button "Llogarit". Those are the questions of a house system. ACE sells large roofs and ground fields, so replacing it fits the company.

The documents were written before this decision, with Kalkulo still in place. Five things follow:

| # | Where | Today in the design | To decide |
|---|---|---|---|
| 1 | Sidebar | The item is still named "Kalkulo" | Keep the name as a label, or rename it (for example "Ofertat") |
| 2 | Page tabs | Ofertat · **Kalkulatori** · Kufijtë e rojës · Raporti i rojës | Remove the tab "Kalkulatori", or keep the old calculator behind it for a while |
| 3 | Wording | "Çmimi i Kalkulos", "Zbritja nga Kalkulo", "standardi i Kalkulos: 23%" | The idea stays (the price at the standard margin, which the discount check A3 needs). Only the name changes, for example "Çmimi standard" |
| 4 | Financa | Financa v2 says "budget from Kalkulo" in Pasqyra and in Projektet → Paratë | Read it as "budget from the accepted offer". The cost lines of the accepted version become the budget |
| 5 | Old data | Whatever Kalkulo has saved so far | Check in the code whether anything is stored and whether it is worth keeping |

Nothing in the logic of the guard depends on the old calculator. The formulas of "Ofertë e re" (recipe × panels, cost from Stoku, cost ÷ (1 − margin)) take its place.

## 3. Points to fix or make clear

1. **The reserve check (A9) is not defined exactly.** The reserve is 3% of the cost *before* the reserve, which is 2.9% of the *total* cost. The "Ofertë e re" screen shows both "2.9%" and "3% e kostos" on the same card. If A9 divides by total cost, every offer fails the 3% limit. The rule should say: reserve ÷ cost before reserve.
2. **Rounding is not the same everywhere.** The offer page rounds the Kalkulo price and the passing price up to €100 (€442,200, €425,600). The floor price is not rounded (€386,887), and in the first demo the passing price is €323,137.99 and the Kalkulo price €336,000 (cost ÷ 0.77 rounded up to €100 would be €335,800). One rule is needed for all four numbers.
3. **Bifacial panels and the current check (C4).** The blueprint leaves the rear-side gain out of v1. The demo panel is bifacial and ACE's main stock item is a bifacial 560 W panel. In the demo, 2 × 14.20 A × 1.25 = 35.5 A against 40 A; with a 10% rear gain it is 39.05 A, almost at the limit. This check blocks an offer, so the gain should be in before real use. Rroni decides the percentage.
4. **The lowest temperature decides the string length.** With the demo datasheet, 19 panels give 1,086.8 V at −15 °C and 1,099.2 V at −20 °C (limit 1,100 V); at −25 °C only 18 fit. The value Rroni sets for Tmin changes the design of every project, so it is the first technical limit to confirm.
5. **The recipe covers one case.** Only "Kulm · panel sandwich" is written, with placeholder factors. Kulm with trapezoidal sheet and tokë need their own recipes (tokë has 13 cost groups, with transformer station, earthworks and fence).
6. **An owner as author, with both owners needed.** The rule "the author never approves" and "level 2 needs both owners" cannot both hold when Edon or Vigan writes a very big or very thin offer. It is open question 6 of the offer page and has no answer yet.
7. **Three këste here, four in Financa.** The demo plan is 15 / 55 / 30. The Financa grid has columns for këste 1 to 4 and its example is 30 / 40 / 20 / 10. Both work together, but the real standard plan must come from the owners and Erza (blueprint §16).
8. **Document names.** The blueprint and the canvas notes call the documents `ace-roja-e-ofertes-blueprint-v1.md` and `ace-oferte-e-re-page-v1.md`. They are saved under those names in this folder, so the references are right.

## 4. What the live app needs first

| Needed by the guard | In the live app on 24 Nov 2026 |
|---|---|
| Product catalogue with datasheet values (Voc, Vmp, Isc, coefficients; inverter voltage, MPPT window, inputs, current) | Stoku has 9 products (panels 560 W and 520 W, inverters 30 kW, 8 kW, 4 kW …) with name, code and category. No datasheet values. Audit finding 15 |
| Unit cost per product with date and source | The Stoku product table shows quantities only. No cost column was seen |
| Free and arriving quantity per product | Stoku Normal has "Mund të merren". Stoku Doganor has arriving goods, but it is a preview with sample data |
| Lista e materialit per project | Not built (addition 2) |
| Grid consent per project | Not built (addition 3, Leja dhe kyçja) |
| Panel count and roof type from the visit | "Projekt i ri" asks for kW and object type, not panels or roof type |
| "Kërkon vendimin tënd" on Pasqyra | Not built (addition 1). Sot has "Pret nga ti" |
| Gjurmët | Not built (addition 10) |
| Përmbledhja e mëngjesit, Paratë | Not built (additions 7 and 8) |
| Roles | Six logins exist. A "lead engineer" role for Rroni with level 0 rights is new |

The start "Nga zero" needs the fewest of these: a recipe, unit costs and the limits. It does not need the material list, the visit sketch or the grid consent.

## 5. A suggested first version

1. Catalogue: datasheet values and a unit cost with date for the panels and inverters ACE really sells.
2. One recipe for kulm and one for tokë, with Rroni's factors.
3. "Ofertë e re" with the start "Nga zero", the offer list, checks A1 to A5 and C1 to C5, and the lock on the PDF.
4. Approval by one owner, with the reason stored. The decision list and Gjurmët can start as a simple log.
5. Shadow mode: run five old offers through it with Rroni and compare with what was really offered, as planned in the blueprint.

Then the rest in the blueprint's order: versions, C6 with the grid consent, completeness and exclusions in the PDF, A6 to A9, the phone decision, the guard report.

## 6. Decisions still open

- From the blueprint §16: the commercial limits per project type, the two value limits, advance, validity and reserve, who sees cost, whether estimated costs are allowed, the technical limits, which checks block, the required cost groups and documents, who approves when an owner is away.
- From the offer page §8: how ACE sets a price today, the real recipe factors, where the panel count comes from, the delivery time, whether an owner may issue his own offer alone when all passes, the second voice for a two-owner offer, the standard terms.
- New from this analysis: the five Kalkulo points in section 2, and points 1 to 4 of section 3.
