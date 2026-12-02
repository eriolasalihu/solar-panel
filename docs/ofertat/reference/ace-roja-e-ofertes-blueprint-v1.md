# ACE app · Roja e ofertës (offer guard) — blueprint v1 (logic, checks, decision, data, screens)

**Date:** 24 Nov 2026 · **Canvas (Claude Design):** https://claude.ai/artifact/9dUNoVeEBHsG3DGGVkAM5R
**Status:** design proposal. Nothing is built. Every name, price, cost and limit on the screens is demo data.
**Builds on:** addition 5 of "ACE Solar: ten additions, specification" (19 Nov 2026), audit findings 15 and 17 (14 Nov 2026), n8n workflow 04 (Offer Draft Generator) and its `price_rules` table.

> **Reading taken (change it if wrong):** the guard is a gate between "offer prepared" and "offer sent". It never writes or changes an offer. It checks the offer against limits kept in tables and says what passes, what fails and who must decide. The checks are formulas: no AI decides anything. This follows the rules already agreed for ACE's agents: Claude never invents numbers, rules live in tables and not in prompts, and money or client steps need a person.

---

## 1. Why a guard

An offer is a promise of price, scope and performance. Three kinds of mistake cost an EPC company money:

| Mistake | Example | What it costs |
|---|---|---|
| Price | a missing zero, a line without cost, a discount that eats the margin, a cost from three months ago | a signed contract below cost |
| Scope | a ground project offered without its transformer station, a roof offered before the statics report | work done for free, or a dispute |
| Technical | one module too many per string, inverters above the approved grid capacity, a promised yield above what the site gives | a design that cannot be built as sold, or a yield claim ACE cannot keep |

The guard catches the first kind with the owners' limits, the second with a completeness list, the third with the lead engineer's technical limits.

## 2. Principles

1. **The guard never changes the offer.** It reports and routes.
2. **Rules live in tables.** Limits are settings with an owner, a start date and a trail, not code and not prompts.
3. **Three effects.** A check can warn, ask for approval, or block. A blocking check cannot be approved by anyone.
4. **Missing data is not a pass.** If a check cannot run, its result is *Mungon* and it is treated like a failure.
5. **One approval, one version.** Any change to price, quantities, discount, terms or equipment makes a new version, and the guard runs again.
6. **Nobody approves their own offer.**
7. **Every run is stored** with the values, the limits in force and the result, so an old decision can be explained.
8. **Exclusions are written.** A required cost group is either priced or excluded in words that print in the offer.

## 3. What goes in

| Source | What the guard reads |
|---|---|
| Projekti teknik | module and inverter (from the product catalogue with datasheet values), modules per string, strings, inverters, site and roof type, mounting, design temperatures, approved grid capacity, PVGIS estimate |
| Lista e materialit | the quantity of every item |
| Stoku | unit cost of every item, with its date and source (last purchase, supplier quote, contract, estimate) |
| The engineer | offer price, discount, payment plan, validity, promised yield, exclusions |
| Kufijtë | the limits, per project type (kulm / tokë) |

## 4. The checks (20, in three families)

Demo limits are in brackets. The owners set the real commercial limits, the lead engineer the technical ones.

### A. Price and profit — limits set by the owners (9)

| # | Check | Formula | Demo limit | Effect |
|---|---|---|---|---|
| A1 | Çmimi për Wp | price without VAT ÷ DC power in Wp | kulm [€0.50–0.75], tokë [€0.45–0.70] | approval |
| A2 | Marzha | (price − cost) ÷ price, before VAT | kulm ≥ [20%], tokë ≥ [18%]; floor [12%] | approval; under the floor both owners |
| A3 | Zbritja | 1 − offer price ÷ the price Kalkulo calculated; also per line | ≤ [8%] | approval |
| A4 | Vlera e ofertës | total without VAT | ≤ [€500,000] without an owner; above [€2,000,000] both owners | approval |
| A5 | Kosto e plotë | every line has a cost; if not, A2 shows Mungon | — | approval |
| A6 | Freskia e kostos | age of each cost and of the exchange rate | panels and inverters ≤ [45 days], rate ≤ [7 days] | warning |
| A7 | Avansi | first instalment ÷ price | ≥ [15%] | approval |
| A8 | Vlefshmëria | the offer has an end date | ≤ [30 days] | approval |
| A9 | Rezerva për rreziqe | reserve line ÷ cost | kulm ≥ [3%], tokë ≥ [5%] | approval |

### B. Completeness — list set by the lead engineer (3)

| # | Check | Rule | Effect |
|---|---|---|---|
| B1 | Grupet e kostos | every required cost group is priced or excluded in writing | approval |
| B2 | Sasitë | a hand-typed quantity that differs from the material list by more than [5%] is flagged | warning |
| B3 | Dokumentet | roof statics report (kulm), grid consent (both), soil study (tokë). If one is missing the offer carries a written condition | approval |

Required cost groups: panels, inverters, mounting structure, DC cable, AC cable, protection and earthing, monitoring, installation, transport and customs, design and permits (10 for kulm). Tokë adds transformer station and MV line, earthworks and foundations, fence and cameras (13). "Sipas rastit": transformer station on a roof, crane and work-at-height safety.

### C. Technical — limits set by the lead engineer (8)

| # | Check | Formula | Demo limit | Effect |
|---|---|---|---|---|
| C1 | Raporti DC/AC | DC power ÷ inverter AC power | [1.10–1.30] | approval |
| C2 | Tensioni i vargut në të ftohtë | Voc × N × [1 + β_Voc × (Tmin − 25)] | below the inverter's maximum DC voltage, Tmin [−15 °C] | **blocks** |
| C3 | Dritarja MPPT | Vmp × N × [1 + γ × (T − 25)] at the hottest cell [70 °C] and at Tmin | inside the MPPT window | **blocks** |
| C4 | Rryma për MPPT | strings per MPPT × Isc × safety factor | factor [1.25], below the inverter's limit | **blocks** |
| C5 | Hyrjet e invertorit | strings per inverter | not more than its inputs | **blocks** |
| C6 | Fuqia AC dhe kyçja | inverter AC power | not above the approved grid capacity | approval |
| C7 | Prodhimi i premtuar | promised kWh/kWp | not above PVGIS + [3%] | approval |
| C8 | Montimi dhe kulmi | mounting type against roof type | must match | **blocks** |

Notes for the lead engineer:
- The guard is a pre-check for offers. The inverter maker's string-sizing tool stays the final word before ordering.
- γ (power coefficient) stands in for the Vmp coefficient when the datasheet gives none. This is the usual simplification.
- For bifacial modules the current check should add the rear-side gain to Isc. Not included in v1.
- The design temperatures, the 1.25 factor, the DC/AC band and the PVGIS tolerance are proposals to confirm.
- Without datasheet values in the product catalogue a check shows Mungon. Audit finding 15 (product specs from datasheets) is therefore a precondition.

## 5. Results and effects

| Result | Meaning |
|---|---|
| Kalon | inside the limit |
| Vërejtje | shown to the engineer and the approver; does not stop the offer |
| Dështon | outside the limit; the offer needs approval |
| Mungon | data is missing, so the check cannot run; treated like Dështon |
| Bllokon | the offer cannot be sent, with or without approval |

## 6. From result to decision

| Situation | Route |
|---|---|
| A blocking check fails | **Blocked.** Nobody approves. The engineer fixes the design: new version, new run |
| Every check passes and the value is ≤ [€500,000] | **Level 0.** The lead engineer creates the PDF |
| Any check is Dështon or Mungon, or the value is above [€500,000] | **Level 1.** One owner, whoever decides first; the other is told |
| The margin is under the floor [12%], or the value is above [€2,000,000] | **Level 2.** Both owners |

The owner has three choices: **approve as an exception** (written reason required), **approve with a condition** (the guard checks the condition before the PDF unlocks) or **return with a comment** (back to the engineer).

Other rules: the author never approves their own offer, so an owner's offer goes to the other owner · no answer in [1 working day] puts the item higher in "Kërkon vendimin tënd" and into the morning brief · an approved offer keeps the limits of its approval day, new limits apply to new versions only · an approval is valid until the offer's end date.

This keeps the rule of n8n workflow 04 (an owner above a threshold, the lead engineer below it) and adds the second level for big or thin offers.

## 7. Statuses and versions

Draft → Pret miratim → E miratuar or E kthyer → E dërguar → E pranuar, E refuzuar or E skaduar.
Also: Gati për PDF (level 0) · E bllokuar · E zëvendësuar (an older version).

Each version stores price, discount, payment plan, validity, exclusions, promised yield, lines and the technical sheet. The PDF of a version never changes. A refused offer stores the reason (price, deadline, competitor, project cancelled), which feeds the guard report.

## 8. What makes the guard run again

- any edit of price, quantities, discount, payment plan, validity, exclusions or equipment (new version)
- a cost in Stoku that moves more than the tolerance while the offer is approved but not sent
- the material list changes
- the offer expires and is to be sent again (today's costs)
- limits change: drafts run again; approved offers do not

## 9. Who sees and does what (example, to be set by the owners)

| Role | Sees cost and margin | Prepares | Approves | Changes limits |
|---|---|---|---|---|
| Pronar (Edon, Vigan) | yes | yes | yes | yes |
| Inxhinier kryesor (Rroni) | yes | yes | level 0 | technical limits |
| Inxhinier (Agoni) | no | yes, without prices | no | no |
| Financa (Erza) | yes | no | no | no |
| Logjistikë (Besi) | no | no | no | no |

A role without cost access sees every commercial check as pass or fail, without the figures. On the offer screen this is a tweak ("showCosts").

## 10. Use cases

1. **A zero is missing.** €31,800 typed for €318,000: €0.053/Wp, far under the band. The engineer sees it at once.
2. **The client asks for a discount.** €336,000 → €318,000: margin 18.7% against 20%. The guard shows the price that would pass (€323,138). One owner approves as an exception or returns it.
3. **A cost is not known yet.** The margin shows Mungon. The engineer waits, or enters an estimate marked as one; an owner approves.
4. **Old costs.** The panel cost is 73 days old (limit 45): a warning with date and source.
5. **One module too many per string.** 20 instead of 19: 1,144 V in the cold against 1,100 V. Blocked.
6. **A cost group is forgotten.** A ground project without transformer station: Mungon, until priced or excluded in writing.
7. **Changed after approval.** +50 kWp after the owner approved: version 3 runs again; the approval of version 2 does not carry over.
8. **The offer expires.** After 30 days: E skaduar. Sending again needs a new run with today's costs.
9. **An owner writes the offer.** The other owner approves.
10. **The client accepts.** The offer's cost lines become the budget in Paratë, the payment plan becomes the këste in Financa, the material list opens the stock request after the contract.

## 11. Worked example (the demo offer OF-2026-031)

Roof with trapezoidal sheet, 58 strings × 18 modules = 1,044 modules × 580 W = **605.52 kWp**; 5 inverters × 100 kW = 500 kW AC.

Demo datasheets: module Voc 52.0 V, Vmp 43.5 V, Isc 14.20 A, β_Voc −0.25%/°C, γ −0.29%/°C; inverter 1,100 V max, MPPT 200–1,000 V, 10 MPPT × 2 inputs, 40 A per MPPT.

| Technical check | Calculation | Result |
|---|---|---|
| DC/AC | 605.52 ÷ 500 = 1.21 | passes |
| String voltage at −15 °C | 52.0 × 1.10 = 57.20 V per module × 18 = 1,029.6 V (most: 19 modules) | passes |
| MPPT window | 680.8 V at 70 °C, 873.8 V at −15 °C | passes |
| Current per MPPT | 2 × 14.20 × 1.25 = 35.5 A | passes |
| Inputs | 12 strings per inverter, 20 inputs | passes |
| Grid | 500 kW AC, consent 500 kW | passes |
| Yield | 1,290 kWh/kWp promised, PVGIS 1,285 (+0.4%) = 781.1 MWh a year | passes |

| Cost group | Cost |
|---|---|
| Panele 1,044 × €69.60 | €72,662.40 |
| Invertorë 5 × €4,480 | €22,400.00 |
| Konstruksion | €33,300.00 |
| Kabllo DC 11,600 m × €0.68 | €7,888.00 |
| Kabllo AC | €16,900.00 |
| Mbrojtje dhe tokëzim | €21,500.00 |
| Monitorim | €3,400.00 |
| Montim 605.52 kWp × €78 | €47,230.56 |
| Transport dhe doganë (estimate) | €13,900.00 |
| Projektim dhe leje (estimate) | €11,800.00 |
| Rezervë 3% | €7,529.43 |
| **Cost** | **€258,510.39 (€0.427/Wp)** |

Price from Kalkulo €336,000 (€0.555/Wp, margin 23.1%). Offer price €318,000 (€0.525/Wp): discount 5.4%, profit €59,489.61, **margin 18.7%**.
Result: 17 pass, 1 fails (margin), 1 is missing (roof statics report), 1 warning (panel cost 73 days old) → level 1, one owner.
To pass without an exception: price ≥ €323,137.99 (€0.534/Wp), or cost lower by €4,110.39. Both owners would be needed below €293,761.81 (12% floor).
Payment plan 15 / 55 / 30%: €47,700 · €174,900 · €95,400. With 18% TVSH the total is €375,240.

## 12. Data model

| Table | Key fields |
|---|---|
| offers | number (OF-2026-031), project, client, site type, status, current version, end date, prepared by |
| offer_versions | version, price, discount, payment plan, validity, exclusions, promised yield, created by and at |
| offer_lines | cost group, item, quantity and its source (list / hand), unit cost with source and date, currency and rate, excluded + note |
| tech_sheets | module, modules per string, strings, inverter, inverters, Tmin, hottest cell, grid capacity, mounting, roof type, PVGIS |
| guard_rules | check key, family, limits per project type, effect (warn / approve / block), approver level, active, valid from, set by |
| guard_runs | version, time, rule set in force, overall result, level required |
| guard_results | run, check, value, limit, result, message |
| approvals | version, level, asked by, reason, approver, decision, condition, comment, valid until |
| offer_documents | version, PDF, sent to, sent at |

`price_rules` and `offers` already exist in the Supabase schema made for the n8n workflows; `guard_rules` extends `price_rules` (which already holds `margin_pct` and `edon_approval_threshold_eur`), so workflow 04 and the app read the same limits. Every write goes to Gjurmët.

## 13. How it talks to the rest of the app

| Event | Effect |
|---|---|
| Lista e materialit changes | quantities update, the guard runs again |
| Stoku: a cost changes | cost freshness and margin recalculated |
| Leja dhe kyçja: grid consent saved | check C6 gets its limit |
| Approval needed | item in "Kërkon vendimin tënd" on Pasqyra, ranked by value blocked |
| Decision, exception, limit change | entry in Gjurmët |
| Waiting more than a working day | line in Përmbledhja e mëngjesit |
| The client accepts | project moves to phase 2 (Oferta & kontrata); budget in Paratë; këste in Financa; stock request from the list after the contract |
| Project closed | real margin from Paratë is shown next to the offered margin in the guard report |
| n8n workflow 04 | writes the offer text; it never writes a price |

## 14. Screens on the canvas (15 artboards, four rows)

**Row 1, logic (English):** Roja in one picture · The checks · From result to decision · Use cases · Data and links.

**Row 2, making an offer:** Kalkulo · Ofertat (list with guard result and status) · Oferta: artikujt, çmimi dhe roja (live: type a price, the checks recalculate) · Oferta: kontrollet teknike (live: modules per string, inverters, lowest temperature) · Dërgo për miratim (dialog).

**Row 3, decision and sending:** Vendimi i pronarit (why it is with him, where the price comes from, similar offers, what-if, three choices) · Vendimi në telefon · Oferta e miratuar (PDF preview, sending, versions, trail, client answer).

**Row 4, settings and control:** Kufijtë: çmimi, fitimi dhe miratimi (limits per project type, approval levels, roles) · Kufijtë: plotësia dhe teknika (technical checks, cost groups, documents, design temperatures) · Raporti i rojës (which check stops offers most, approved exceptions, waiting time, offered against real margin).

The screens follow the live app's look as measured for the Financa canvas (sidebar, top bar, white rounded cards, Plus Jakarta Sans). In Play mode the tabs and main buttons link the screens.

## 15. What this adds to the 19 Nov specification

- a third effect, **Bllokon**, for technical checks no owner should be able to overrule, and **Vërejtje** for warnings
- the completeness family (cost groups, quantities, documents) and written exclusions
- cost freshness, advance, validity and reserve as checks
- two approval levels, conditions, and approvals tied to one version
- the guard report, which shows the owners whether a limit is out of date

## 16. Decisions needed before building

| Decision | Who |
|---|---|
| Price per Wp bands, lowest margin, margin floor, highest discount, per project type | Owners |
| The value an engineer may issue alone, and the value that needs both owners | Owners |
| Lowest advance, longest validity, lowest reserve | Owners, with Erza |
| Which roles see cost and margin | Owners |
| Whether estimated costs are allowed in an offer, and with what effect | Owners |
| DC/AC band, design temperatures, safety factor, PVGIS tolerance | Rroni |
| Which checks block and which only ask for approval | Rroni, confirmed by the owners |
| The required cost groups for kulm and tokë, and the documents wanted before a firm offer | Rroni |
| Who approves when one owner is away | Owners |

## 17. Build order

1. Product catalogue with datasheet values (audit 15) and the material list per project. Without them most checks show Mungon.
2. `guard_rules` with the commercial checks A1–A5 and the lock on "Krijo ofertën PDF". This alone gives the 19 Nov scope.
3. Approval: send, decide, return; item in "Kërkon vendimin tënd"; entries in Gjurmët. Versions.
4. Technical checks C1–C5, then C6 once Leja dhe kyçja stores the grid consent.
5. Completeness (B1–B3) and written exclusions in the PDF.
6. A6–A9, the phone decision screen, the guard report.

Start by running the guard in shadow mode on five old offers with Rroni, the same way the price calculator was to be tested.
