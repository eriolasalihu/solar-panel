# ACE Solar · Ofertat (Ofertë e re + Roja e ofertës)
## Build specification for Claude Code — v1 (1 Dec 2026)

You are building the **offer module** of the ACE Solar admin app. It takes the place of the page that is called **Kalkulo** today. Kalkulo is a two-step calculator for a house roof (yearly consumption, tiled roof in m², distance to the inverter). ACE sells large roofs and ground fields, so that calculator is retired and three things replace it:

1. **Ofertë e re** — one page where an offer is written: the number of panels goes in; strings, inverters, quantities, cost and price follow.
2. **Roja e ofertës** — a gate between "offer prepared" and "offer sent". It runs 20 checks against limits kept in a table and says who must decide. It never changes an offer.
3. **Ofertat** — the list of offers with status, the owner's decision, the PDF, versions, the limit settings and the guard report.

Read this whole document before writing code.
- Where this document and the existing code disagree on *how* something is built (stack, naming, patterns, components), **the existing code wins**.
- Where they disagree on *what* the module contains and how it behaves, **this document wins**.
- Where this document and the reference screens disagree, **this document wins** (section 8.0 lists every difference).
- If you are unsure, stop and ask Eriola.

---

## 0. Inputs (this folder, `docs/ofertat/`)

| File | What it is | How to use it |
|---|---|---|
| `OFERTAT-SPEC.md` | This document | The source of truth |
| `fixtures.json` | Limits, one panel, one inverter, one recipe and 10 scenarios with the expected result of every formula and every check | Unit tests for the engine (section 6). Seed for a demo environment only, never for production |
| `reference/ace-roja-e-ofertes-blueprint-v1.md` | The logic of the guard (24 Nov 2026) | Background for sections 5 to 7. This spec already contains what you need from it |
| `reference/ace-oferte-e-re-page-v1.md` | The logic of the offer page (24 Nov 2026) | Background for sections 6 and 8 |
| `reference/ace-roja-in-simple-words.md` | The idea in plain words | Read it first; it takes five minutes |
| `reference/ace-roja-analiza-2026-11-25.md` | Analysis of 25 Nov 2026 | Why some rules here differ from the blueprint |
| `reference/ACE_Roja_screens-index.md` | What is on each screen | Screen names used in section 8 |
| `reference/ACE_Roja_e_ofertes_Oferte-e-re.pdf` | 4 pages: "Ofertë e re" opening, working page (2 pages), phone | Reference for **layout, order and wording** |
| `reference/canvas/*.dc.html` + `canvas.json` | The 18 design screens as source files | Open them as text. They hold the exact Albanian wording, the order of every block and the demo values. They are not a source of CSS and they do not render correctly in a browser |

**About the reference screens.** They were drawn to match the live app by eye (navy sidebar, white rounded cards, Plus Jakarta Sans). Do **not** copy their CSS or their colour values. Use the app's own tokens and components (sidebar, top bar, cards, tabs, pills, tables, dialogs, steppers). The screens tell you what goes where and in which words. Every name, price, cost, stock number and limit in them is demo data.

Terminology: *ofertë* = offer · *roja* = the guard · *kufijtë* = the limits · *marzha* = margin · *zbritja* = discount · *varg* = string · *invertor* = inverter · *kulm* = roof · *tokë* = ground · *pëlqimi për kyçje* = grid connection consent · *raporti statik* = roof statics report · *këst* = instalment · *TVSH* = VAT · *recetë* = recipe (the list of lines and factors for one project type) · *Gjurmët* = the audit trail.

People: Edon and Vigan (owners, the only admins) · Rroni (lead engineer) · Agoni (engineer) · Besi (logistics and stock) · Erza (finance).

---

## 1. Mission and scope

**The mission in one sentence:** an owner or the lead engineer gets a correct offer in minutes, and no offer leaves ACE below cost, with a forgotten cost group, or with a design that cannot be built.

### In scope
1. The sidebar item that replaces Kalkulo, with the pages in section 4.
2. The data model in section 5, additive.
3. The calculation engine and the 20 checks in section 6, tested against `fixtures.json`.
4. Approval, versions, statuses, expiry (section 7).
5. The screens in section 8, desktop and phone.
6. The offer PDF from a fixed template (8.9).
7. Roles (section 9), links to other pages (section 10), settings (section 11).
8. Tests and a build report (sections 13, 14).

### Out of scope (do not build, do not touch)
- The pages Pasqyra, Sot, Raporti javor, Projektet, Terreni, Stoku, Financa, Takimet, Shënime: you may read from them and send them events (section 10). Do not redesign them.
- The additions that do not exist yet: Lista e materialit, Leja dhe kyçja, Kërkon vendimin tënd, Gjurmët as a page, Përmbledhja e mëngjesit, Paratë. Where the guard needs them, section 10 gives the fallback and the hook stays dormant.
- Any AI in the decision. **No model call decides, calculates or fills a price.** The checks are formulas. Offer text written by the assistant and n8n workflow 04 are for later.
- Sending the offer by email from the app (the SMTP settings are not configured). The user downloads the PDF; "Dërgo klientit" records the sending (8.9).
- A string-sizing tool. The guard is a pre-check for offers; the inverter maker's tool stays the final word before ordering.
- Dark mode work, the English translation, the client portal.

---

## 2. Phase 0 — Discovery (mandatory, before any change)

1. Find how the live **Kalkulo** is built: route, components, tables, API, its settings (the gear icon), and whether any calculation or offer is saved. Count the rows.
2. Find the platform pieces you must reuse: auth and roles, the access-rule mechanism, the audit trail, notifications, tasks and the "Pret nga ti" block in **Sot**, file upload and **where files are stored**, how PDFs are produced today (Raporti javor), number and date formatting.
3. **File storage check.** An audit reported that uploads are lost when the server restarts. Offers keep signed-off PDFs and client documents. If uploads are not on durable object storage, say so and propose the fix as step one.
4. Find what **Stoku** holds per product: name, code, category, quantity free, quantity reserved, arriving goods with a date (Stoku Normal "Malli që vjen", Stoku Doganor), supplier, **unit cost with its date** (if any), datasheet values (if any).
5. Find what **Projektet** holds per project: client, site, municipality, object type, roof type, kW, phase, and what "won" and "lost" mean in the code.
6. Check whether `offers` and `price_rules` tables already exist (they were drafted for the n8n workflows; they may be in another database or not exist at all).
7. Write `docs/ofertat/00-discovery.md`: one or two pages with the stack, what exists, the tables and files you will touch, the migrations you need, what Kalkulo has saved and what happens to it, what is missing in other pages and which fallback of section 10 applies, and your open questions.
8. **Stop and wait for approval** of the discovery note. No migration, no dependency, no file change before that.

---

## 3. Rules

### A. Product rules (none of them is optional)
- **A-1 The guard never changes an offer.** It reads, calculates, reports and routes. A "fix" button on the offer page changes the offer because the *user* pressed it; the guard itself writes nothing to an offer.
- **A-2 Limits live in a table.** Every limit is a row with a value, a project type, an effect, an owner, a start date and a trail. No limit is a constant in code or a sentence in a prompt. The numbers in this document are demo defaults for the seed.
- **A-3 The checks are formulas.** Same input, same result, every time. No AI.
- **A-4 Missing data is not a pass.** A check that cannot run gives **Mungon**, and Mungon counts like a failure.
- **A-5 A limit left empty is not checked** and shows "pa kufi". A check switched off in Kufijtë is not counted (the header then says "19 nga 19").
- **A-6 Blocking checks cannot be approved by anyone**, owners included. The design must be fixed.
- **A-7 One approval is for one version.** Any change to price, quantities, discount, payment plan, validity, exclusions or equipment creates a new version, and the approval does not carry over.
- **A-8 Nobody approves their own offer.** This switch cannot be turned off.
- **A-9 Every guard run is stored** with the values, the limits in force and the result, so a decision can be explained a year later.
- **A-10 A required cost group is priced or excluded in writing.** Exclusions print in the PDF.
- **A-11 Every automatic value shows where it came from** (the visit sketch, the recipe, Stoku with date, a supplier quote, an estimate, typed by hand).
- **A-12 A role without cost access never receives cost, margin or profit**, in the UI, in the API or in the PDF preview. It sees each commercial check as pass or fail without the figures.
- **A-13 The page reserves nothing in Stoku.** Reservations start after a signed contract.
- **A-14 Nothing is deleted.** A wrong offer is cancelled with a note. The PDF of a version never changes once created.

### B. Additive and safe
- B-1 Back up the database before the first migration and say where the backup is.
- B-2 No destructive migration (drop, truncate, rename of a live column) and no deletion of files or data without an explicit OK in the chat. The Kalkulo tables and code stay until the new module has run in production for a month.
- B-3 Build behind a feature flag `OFERTAT_V1`. With the flag off, Kalkulo works exactly as today. With the flag on, the sidebar item, the route and the pages of section 4 replace it, and the old route redirects.
- B-4 Access rules use the app's existing mechanism. Every new table gets rules and role tests. Cost fields get their own stricter rule (A-12).
- B-5 No secrets in git. No test against production data. Files are served only through authorised, expiring links.
- B-6 Money is stored as integer cents. Percentages as basis points or exact decimals. Electrical values as exact decimals. Never floats for money.
- B-7 Demo data never enters production: the seed for production contains the limit rows and the cost groups only; products, recipes, costs and offers come from ACE.

### C. Process
- C-1 Work on a branch `feat/ofertat-v1`. Small commits that build and pass tests.
- C-2 Checkpoints that need Eriola's approval: (1) the discovery note, (2) migrations, (3) the end of each build phase in section 12, (4) before the flag goes on in production.
- C-3 All UI copy in Albanian with correct ë and ç. Take the strings from the canvas files and from section 8. Code, comments and commits in English.
- C-4 Formats as in the live app. In this module: money with two decimals in tables (`€340,460.88`) and without decimals in the big figures (`€442,200`); price per Wp with three decimals (`€0.550/Wp`); power `803.88 kWp`; percentages with one decimal (`23.0%`); dates `24 Dhj 2026`.
- C-5 Loading, empty and error states on every screen. Never show "0" or "asnjë" while data loads.
- C-6 No dependency without a one-line reason in the build report.

---

## 4. Structure

### 4.1 Place in the app
One sidebar item in the PUNA group, in the position Kalkulo has today (after Terreni, before Stoku). Label: **Ofertat** (decision D-1). Same icon family as the other items.

Tabs on the page, in this order: **Ofertat · Kufijtë e rojës · Raporti i rojës**. The button **Ofertë e re** sits at the top right of the Ofertat tab. The tab "Kalkulatori" of the reference screens is not built (D-1).

### 4.2 Routes
Follow the app's routing convention. Suggested names:

```
/ofertat                         the list
/ofertat/e-re                    Ofertë e re · how it opens
/ofertat/:id                     the offer page (working page while Draft or E kthyer; read-only otherwise)
/ofertat/:id/kontrollet          all 20 checks, with the calculations of the technical ones
/ofertat/:id/vendimi             the owner's decision
/ofertat/:id/dergimi             approved offer: PDF, versions, sending, client answer, trail
/ofertat/kufijte                 limits: price, profit and approval
/ofertat/kufijte/teknika         limits: completeness and technical
/ofertat/kufijte/recetat         recipes
/ofertat/kufijte/katalogu        datasheet values and cost prices
/ofertat/raporti                 the guard report
/kalkulo  →  redirect to /ofertat   (flag on)
```

### 4.3 Layers
Keep these four apart, whatever the stack:
1. **Storage**: the tables in section 5 and the file store.
2. **Engine**: pure functions for every formula and check in section 6. No database access inside them; they take plain objects (system, lines, terms, rules, product data) and return numbers and results. `fixtures.json` tests this layer. **The same engine runs on the server and in the browser**, so the page answers at once while the user steps a value, and the server result is the one that counts.
3. **Workflow**: versions, guard runs, approvals, statuses, expiry, events (section 7). Server only.
4. **Screens**: read from the engine and the workflow. A component never recomputes a total or decides a result.

---

## 5. Data model

Map each table to what already exists; add a table or a column only when there is none. Every table has `id`, `created_at`, `created_by`, `updated_at`, `updated_by`, and soft cancel (`cancelled_at`, `cancelled_by`, `cancel_note`) instead of delete. Money columns are integer cents with the suffix `_cents`.

### 5.1 Offers

| Table | Fields | Notes |
|---|---|---|
| `offers` | `number` (`OF-2026-032`), `project_id` (nullable), `client_name`, `site_name`, `municipality`, `project_type` (kulm / toke), `roof_type` (nullable), `status`, `current_version_id`, `valid_until`, `prepared_by`, `start_kind` (project / similar / zero), `copied_from_offer_id` | `number` is permanent, per year, from a counter, never reused. An offer started "Nga zero" has no project until it is linked |
| `offer_versions` | `offer_id`, `version_no`, `price_cents` (without VAT), `price_source` (margin / typed), `target_margin_bp`, `standard_price_cents`, `vat_bp`, `payment_plan` (array of {share_bp, label, trigger}), `validity_days`, `delivery_weeks`, `workmanship_warranty_years`, `inclusions` (array), `exclusions` (array), `conditions` (array), `promised_yield_kwh_kwp`, `recipe_id`, `recipe_snapshot`, `locked_at` | A version is locked when it is sent for approval or when its PDF is created. A locked version never changes |
| `offer_tech_sheets` | `version_id`, `panel_product_id`, `panels_per_string`, `strings`, `inverter_product_id`, `inverters`, `panel_snapshot`, `inverter_snapshot`, `tmin_c`, `tcell_max_c`, `grid_consent_kw` + `grid_consent_source` (leja / typed), `mount_type`, `pvgis_kwh_kwp`, `sketch_panel_count` | The snapshots copy the datasheet values used, so an old run can be explained after the catalogue changes |
| `offer_lines` | `version_id`, `sort`, `cost_group_key`, `label`, `product_id` (nullable), `qty`, `unit`, `qty_source` (recipe / material_list / hand), `qty_recipe` (what the recipe gave), `basis`, `factor`, `unit_cost_cents`, `cost_source` (purchase / supplier_quote / contract / estimate), `cost_date`, `currency`, `lead_time_weeks`, `is_reserve`, `excluded`, `exclusion_note` | A hand-changed quantity stays when the panel count changes and can be reset to the recipe value |
| `offer_documents` | `offer_id`, `version_id` (nullable), `kind` (statics_report / grid_consent / soil_study / offer_pdf / other), `file_id`, `uploaded_by` | An `offer_pdf` row also holds `sent_to`, `sent_at`, `sent_by` |
| `offer_client_answers` | `offer_id`, `version_id`, `answer` (accepted / refused), `answered_on`, `refusal_reason` (cmimi / afati / konkurrenti / projekti_u_anulua / tjeter), `note`, `recorded_by` | Feeds the guard report |

### 5.2 Guard

| Table | Fields | Notes |
|---|---|---|
| `guard_rules` | `check_key`, `family` (A / B / C), `project_type` (kulm / toke / all), `limit_min`, `limit_max`, `unit`, `effect` (warn / approve / block), `active`, `valid_from`, `set_by`, `change_reason` | One row per check and project type. A change **adds a new row** with a new `valid_from`; old rows stay. If `price_rules` exists, extend it instead of creating a second table and say so in the discovery note |
| `guard_settings` | Key and value | Section 11 |
| `guard_runs` | `version_id`, `ran_at`, `trigger` (edit / cost_change / rule_change / resend / manual), `rules_snapshot`, `inputs_snapshot`, `route` (shkalla_0 / shkalla_1 / shkalla_2 / bllokuar), `n_pass`, `n_fail`, `n_missing`, `n_warning`, `n_block` | Stored on the server when a version is saved, sent for approval, approved, or its PDF is created. The live recalculation in the browser is not stored |
| `guard_results` | `run_id`, `check_key`, `value`, `limit_text`, `result` (kalon / verejtje / deshton / mungon / bllokon / mbi_kufi / pa_kufi), `message`, `fix_kind`, `fix_value` | One row per check per run |
| `offer_approvals` | `version_id`, `level` (1 / 2), `asked_by`, `asked_at`, `reason`, `client_expects_by`, `approver_id`, `decision` (approved_exception / approved_condition / returned), `decision_reason`, `condition_text`, `decided_at`, `valid_until` | Level 2 has one row per owner |
| `offer_events` | `offer_id`, `version_id`, `at`, `actor` (user or `roja`), `kind`, `text`, `data` | The trail shown on the offer. Every event also goes to the app's audit trail if one exists |

### 5.3 Catalogue, recipes, cost groups

| Table | Fields | Notes |
|---|---|---|
| `product_specs` | `product_id` (the Stoku product), `kind` (panel / inverter), **panel:** `pmax_w`, `voc_v`, `vmp_v`, `isc_a`, `imp_a`, `beta_voc_pct_c`, `gamma_pmax_pct_c`, `bifacial`; **inverter:** `pac_kw`, `vdc_max_v`, `mppt_min_v`, `mppt_max_v`, `mppt_count`, `inputs_per_mppt`, `imax_per_mppt_a`; `datasheet_file_id`, `entered_by`, `confirmed_by`, `confirmed_at` | A product with no confirmed specs can be chosen, but every technical check that needs a missing value shows Mungon. If Stoku already stores some of these, read them from there |
| `cost_prices` | `product_id` or `service_key`, `unit_cost_cents`, `unit`, `source` (purchase / supplier_quote / contract / estimate), `cost_date`, `currency`, `note` | Used **only if** Stoku has no unit cost with a date. If Stoku has it, read from Stoku and do not create this table. A new price adds a row; the latest row is the current one |
| `cost_groups` | `key`, `label`, `required_kulm` (duhet / sipas_rastit / jo), `required_toke`, `sort`, `financa_category_key` | Seed in 6.6 |
| `offer_recipes` | `name`, `project_type`, `roof_type` (nullable), `mount_type`, `reserve_bp`, `active`, `confirmed_by`, `confirmed_at`, `is_demo` | One active recipe per project type and roof type |
| `offer_recipe_lines` | `recipe_id`, `sort`, `cost_group_key`, `label`, `product_id` or `service_key`, `basis` (per_panel / per_inverter / per_kwp / fixed), `factor`, `unit`, `lead_time_weeks` | The unit cost is **not** in the recipe; it comes from Stoku or `cost_prices` at the moment the offer is opened |
| `mount_roof_matrix` | `mount_type`, `roof_type`, `allowed` | For check C8 |

### 5.4 What happens to Kalkulo's data
Nothing is moved and nothing is dropped. If Kalkulo has saved calculations, list them in the discovery note; the default is to leave them readable through the old route for admins (`/kalkulo/arkivi`) and build nothing else for them.

---

## 6. Logic — the engine

All of this lives in the engine (4.3) and is tested against `fixtures.json`. Checks are always evaluated on **unrounded** values; rounding is only for display and for proposed prices.

### 6.1 System

| Value | Formula |
|---|---|
| Panels | `strings × panels_per_string` |
| DC power (Wp) | `panels × pmax_w` |
| AC power (kW) | `inverters × pac_kw` |
| DC/AC | `kWp ÷ AC kW` |
| Module Voc in the cold | `voc_v × [1 + beta_voc_pct_c/100 × (tmin_c − 25)]` |
| String Voc in the cold | module Voc in the cold `× panels_per_string` |
| String Vmp, hot | `vmp_v × [1 + gamma_pmax_pct_c/100 × (tcell_max_c − 25)] × panels_per_string` |
| String Vmp, cold | the same with `tmin_c` |
| Most panels per string | `floor(vdc_max_v ÷ module Voc in the cold)` |
| Strings per inverter | `ceil(strings ÷ inverters)` |
| Strings per MPPT | `ceil(strings per inverter ÷ mppt_count)` |
| Current per MPPT | `strings per MPPT × isc_a × (1 + bifacial_gain_pct/100 if the panel is bifacial) × isc_safety` |
| Suggested inverters | `max(1, round(kWp ÷ dcac_target ÷ pac_kw))` |
| Yield per year (MWh) | `kWp × promised_yield_kwh_kwp ÷ 1000` |

`gamma_pmax` stands in for the Vmp coefficient, the usual simplification. `tmin_c` and `tcell_max_c` come from the limits and can be changed per offer by the lead engineer.

**Opening an offer from a panel count.** Default panels per string = most panels per string − 1 (Propozim, D-9). Strings = `floor(panel count ÷ panels per string)`. If the count does not divide, the page shows "x panele mbeten jashtë vargjeve" and uses the full strings (D-10). Inverters = suggested inverters.

### 6.2 Cost

1. Lines come from the recipe of the project type and roof type: `qty = basis value × factor`, where the basis value is panels, inverters, kWp or 1.
2. `line cost = qty × unit cost`, rounded to the cent. The unit cost comes from Stoku (or `cost_prices`) with its date and source.
3. `cost before reserve = Σ line costs` of lines that are not excluded.
4. `reserve = cost before reserve × reserve share`, rounded to the cent. The reserve share comes from the recipe and starts at the limit for the project type.
5. `cost = cost before reserve + reserve`. `cost per Wp = cost ÷ Wp`.
6. The four groups on the offer page are sums of cost groups: **Pajisjet kryesore** (panele, invertorë) · **Konstruksioni dhe elektrika** (konstruksion, kabllo DC, kabllo AC, mbrojtje dhe tokëzim, monitorim) · **Punët dhe shërbimet** (montim, transport dhe doganë, projektim dhe leje, and for tokë the three extra groups) · **Rezerva për rreziqe**. The share shown next to each is `group ÷ cost`.

### 6.3 Price

| Value | Formula |
|---|---|
| Standard price | `cost ÷ (1 − standard margin)`, rounded **up** to €100 |
| Offer price, from the target margin | `cost ÷ (1 − target margin)`, rounded **up** to €100 |
| Offer price, typed | exactly what was typed; the margin is then calculated from it |
| Margin | `(price − cost) ÷ price`, before VAT |
| Profit | `price − cost` |
| Price per Wp | `price ÷ Wp` |
| Discount | `max(0, 1 − price ÷ standard price)` |
| Price that passes | `cost ÷ (1 − lowest margin)`, rounded **up** to €100 |
| Floor price | `cost ÷ (1 − margin floor)`, rounded **down** to €1 |
| Cost reduction that passes | `cost − price × (1 − lowest margin)`, when positive |
| Instalment n | `price × share n` |
| VAT, total | `price × vat`, `price + VAT` |

The target margin steps by 0.5 points, between 5% and 40%. "Rrumbullakos në €1,000" sets a typed price of `round(price ÷ 1000) × 1000`. "Marzha standarde" returns to the standard margin and clears the typed price.

**The price ruler** ("Ku qëndron çmimi") runs from `cost` to `standard price × 1.15`. Red zone: below the floor price. Amber zone: from the floor price to the price that passes. Green: above. Two markers: the offer price and the standard price.

### 6.4 Two rules that differ from the blueprint (on purpose)

1. **Reserve check.** The reserve share is `reserve ÷ cost before reserve`. (The blueprint says "reserve ÷ cost", which would make a 3% reserve read as 2.9% and fail its own limit.) On the cost card, show the share of total cost like the other three groups, and the text "3% e kostos pa rezervë, sipas kufirit për kulm".
2. **One rounding rule.** Standard price and passing price are rounded up to €100 everywhere. On the reference screens of offer OF-2026-031 the standard price is €336,000 and the passing price €323,137.99; by this rule they are €335,800 and €323,200. `fixtures.json` follows this rule.

### 6.5 The 20 checks

Each check returns: `result`, the value now, the limit as text, an Albanian message, and where one exists a fix (`fix_kind`, `fix_value`). Demo limits in brackets come from `guard_rules`.

**A · Çmimi dhe fitimi — limits set by the owners**

| Key | Check | Passes when | If not | Message when it fails | Fix |
|---|---|---|---|---|---|
| `A1_price_per_wp` | Çmimi për Wp | price per Wp is inside the band (kulm [0.500–0.750], tokë [0.450–0.700]) | Dështon | "Çmimi {€/Wp} është jashtë brezit {min}–{max}." If price per Wp is below half the lower limit, add "Duket si gabim shtypi." | — |
| `A2_margin` | Marzha | margin ≥ lowest margin (kulm [20%], tokë [18%]) | Dështon. Below the floor [12%] the route is level 2. If A5 is Mungon, A2 is Mungon | "Marzha {x}% është nën {min}%." | "Vendos çmimin {price that passes}" |
| `A3_discount` | Zbritja | discount ≤ [8%] | Dështon | "Zbritja {x}% kalon {max}%." | — |
| `A4_value` | Vlera e ofertës | price ≤ [€500,000] | **Mbi kufi** (not a failure, but it needs an owner). Above [€2,000,000]: level 2 | "Vlera kalon {limit}: vendos pronari." | — |
| `A5_full_cost` | Kosto e plotë | every line that is not excluded has a unit cost | Mungon | "{n} rreshta pa kosto." | — |
| `A6_cost_age` | Freskia e kostos | the cost of every panel and inverter line is not older than [45 days] | Vërejtje | "Panelet {n} ditë, nga {date}." | "Përditëso koston" (takes today's cost from Stoku) |
| `A7_advance` | Avansi | first instalment ≥ [15%] | Dështon | "Avansi {x}% është nën {min}%." | — |
| `A8_validity` | Vlefshmëria | validity ≤ [30 days] | Dështon | "Vlefshmëria {n} ditë kalon {max}." | — |
| `A9_reserve` | Rezerva për rreziqe | reserve ÷ cost before reserve ≥ (kulm [3%], tokë [5%]) | Dështon | "Rezerva {x}% është nën {min}%." | — |

Two notes. A cost whose source is `estimate` is shown as "vlerësim" inside A5 ("10 nga 10 rreshta · 2 vlerësime"); the setting `estimate_effect` (none / warn) decides whether it also gives a Vërejtje (default none). The exchange-rate age of the blueprint is not built, because everything is in euro; keep `currency` on the line and add the check only if a non-euro cost appears.

**B · Plotësia — list set by the lead engineer**

| Key | Check | Passes when | If not | Message | Fix |
|---|---|---|---|---|---|
| `B1_cost_groups` | Grupet e kostos | every cost group marked "Duhet" for the project type has a priced line or a written exclusion | Mungon | "Mungon grupi: {label}. Vendos çmim ose shkruaj përjashtimin." | — |
| `B2_quantities` | Sasitë | no hand-typed quantity differs from its recipe (later: material list) value by more than [5%] | Vërejtje | "{label}: {qty} me dorë, receta jep {qty_recipe}." | "Kthe sasinë e recetës" |
| `B3_documents` | Dokumentet | kulm: statics report and grid consent are on file · tokë: grid consent and soil study | Mungon. The offer may go out with a written condition after approval | "Raporti statik i kulmit mungon. Oferta mund të dalë me kusht, pas miratimit." | "Ngarko raportin statik" |

When B3 is Mungon and the offer is sent for approval, the matching condition is added to the version: statics → "Çmimi vlen nëse raporti statik e konfirmon mbajtjen e kulmit." · soil study → "Çmimi i themeleve vlen sipas studimit gjeoteknik." The grid consent counts as on file when a file is uploaded or when `grid_consent_kw` comes from Leja dhe kyçja.

**C · Teknika — limits set by the lead engineer**

| Key | Check | Passes when | If not | Message | Fix |
|---|---|---|---|---|---|
| `C1_dcac` | Raporti DC/AC | DC/AC inside [1.10–1.30] | Dështon | "Raporti DC/AC {x} është jashtë {min}–{max}." | "Vendos {n} invertorë" |
| `C2_voc_cold` | Tensioni i vargut në të ftohtë | string Voc in the cold ≤ `vdc_max_v` | **Bllokon** | "Tensioni i vargut {V} V kalon {max} V të invertorit." | "Kthe në {n} panele për varg" |
| `C3_mppt` | Dritarja MPPT | string Vmp hot ≥ `mppt_min_v` and string Vmp cold ≤ `mppt_max_v` | **Bllokon** | "Tensioni i punës del jashtë dritares MPPT." | — |
| `C4_current` | Rryma për MPPT | current per MPPT ≤ `imax_per_mppt_a` | **Bllokon** | "Rryma {A} A kalon {max} A për MPPT." | — |
| `C5_inputs` | Hyrjet e invertorit | strings per inverter ≤ `mppt_count × inputs_per_mppt` | **Bllokon** | "{n} vargje për invertor, por invertori ka {m} hyrje." | "Vendos {n} invertorë" |
| `C6_grid` | Fuqia AC dhe kyçja | AC kW ≤ `grid_consent_kw` | Dështon. No consent value: Mungon | "Fuqia AC {x} kW kalon pëlqimin për kyçje {y} kW." | — |
| `C7_yield` | Prodhimi i premtuar | promised kWh/kWp ≤ PVGIS × (1 + [3%]) | Dështon. No PVGIS value: Mungon | "Prodhimi {x} kWh/kWp është {p}% mbi PVGIS." | — |
| `C8_mount` | Montimi dhe kulmi | (`mount_type`, `roof_type`) is allowed in `mount_roof_matrix`. Tokë: passes when the mount type is a ground type | **Bllokon** | "Montimi «{mount}» nuk përputhet me kulmin «{roof}»." | — |

Any datasheet value a check needs and does not have → that check is Mungon with the message "Mungon {value} në fletën teknike të {product}."

### 6.6 Cost groups (seed)

| Key | Label | Kulm | Tokë |
|---|---|---|---|
| `panele` | Panele | Duhet | Duhet |
| `invertore` | Invertorë | Duhet | Duhet |
| `konstruksion` | Konstruksion | Duhet | Duhet |
| `kabllo_dc` | Kabllo DC | Duhet | Duhet |
| `kabllo_ac` | Kabllo AC | Duhet | Duhet |
| `mbrojtje_tokezim` | Mbrojtje dhe tokëzim | Duhet | Duhet |
| `monitorim` | Monitorim | Duhet | Duhet |
| `montim` | Montim | Duhet | Duhet |
| `transport_dogane` | Transport dhe doganë | Duhet | Duhet |
| `projektim_leje` | Projektim dhe leje | Duhet | Duhet |
| `trafostacion_tm` | Trafostacion dhe linjë TM | Sipas rastit | Duhet |
| `pune_tokesore` | Punë tokësore dhe themele | – | Duhet |
| `rrethoje_kamera` | Rrethojë dhe kamera | – | Duhet |
| `vinc_siguri` | Vinç dhe siguri në lartësi | Sipas rastit | – |

Kulm: 10 required. Tokë: 13.

### 6.7 From results to a route

| Situation | Route | What it means |
|---|---|---|
| Any check is Bllokon | `bllokuar` | Nobody approves. The author fixes the design; a new version runs again |
| Margin is under the floor, or price is above the level-2 value | `shkalla_2` | Both owners |
| Any check is Dështon or Mungon, or A4 is Mbi kufi | `shkalla_1` | One owner, whoever decides first; the other is told |
| Otherwise (Vërejtje does not count) | `shkalla_0` | No approval. The lead engineer or an owner creates the PDF |

Evaluate in this order: blocked first, then level 2, then level 1. The header count is "{n} nga {total} kalojnë", where a check counts as passing only when its result is Kalon.

### 6.8 Stock on the offer page

Per product line, from Stoku: free now, arriving (with the date of the next shipment). `in stock = min(need, free)` · `from shipment = min(need − in stock, arriving)` · `to order = the rest`. Text: "1,240 në stok · 146 nga dërgesa 12 Dhj" or "mungojnë 300 · porosi e re". A line bought per project shows its lead time from the recipe: "Porositet · 3 javë". Services show "Shërbim". If Stoku cannot give arriving quantities, show only "në stok" and "mungojnë", and say so in the build report.

---

## 7. Workflow

### 7.1 Statuses

| Key | Label | Meaning |
|---|---|---|
| `draft` | Draft | Being written. The page saves by itself |
| `pret_miratim` | Pret miratim | Sent to the owners. Locked for changes |
| `e_kthyer` | E kthyer | Returned with a comment. Editable; an edit makes a new version |
| `e_miratuar` | E miratuar | Approved as an exception or with a condition. PDF unlocked |
| `e_derguar` | E dërguar | The PDF was sent to the client |
| `e_pranuar` | E pranuar | The client accepted |
| `e_refuzuar` | E refuzuar | The client refused; the reason is stored |
| `e_skaduar` | E skaduar | The end date passed without an answer |
| `e_anuluar` | E anuluar | Cancelled with a note |

Shown in the list but **derived**, not stored: **Gati për PDF** (a draft whose last run is `shkalla_0`) and **E bllokuar** (a draft whose last run is `bllokuar`). An older version of an offer is shown as **E zëvendësuar**.

### 7.2 Versions
- Version 1 is created when the offer is opened. While a version is not locked, edits change it in place and the page saves by itself (debounced), showing "ruhet vetë, e fundit në 12:54".
- A version locks when it is sent for approval or when its PDF is created.
- Editing an offer whose current version is locked creates the next version as a copy (button "Version i ri" on a sent or approved offer; automatic on a returned one). The approval of the old version does not apply to the new one.
- Each version keeps its lines, its technical sheet, its terms, its guard runs and, once created, its PDF.

### 7.3 Sending for approval
Dialog "Dërgo për miratim" (8.6). The author writes the reason (required), may give the date the client expects the offer, and confirms the written condition when a document is missing. The server runs the guard, stores the run, locks the version, creates the approval request(s) and notifies the approver(s).

Who can decide:
- Level 1: either owner who is **not the author**. If an owner wrote the offer, it goes to the other owner, and the page says "Vendos {emri}, sepse ti je autori i ofertës."
- Level 2: both owners. If an owner is the author, see D-6: the default is that the other owner decides alone and the offer is marked "shkalla 2 · një miratues i pavarur" in the trail.
- A user is "the author" if they created or edited that version.

### 7.4 The owner's decision
Three choices, each with a required text:
- **Mirato si përjashtim** — the reason is stored. Status `e_miratuar`. The PDF unlocks for that version.
- **Mirato me kusht** — the reason and a condition text. The condition is added to the version's `conditions` and prints in the PDF under "Kusht:". The PDF unlocks. (The blueprint lets the guard verify a condition before the PDF unlocks. In v1 a condition is printed text only. For a change to the offer itself, the owner uses "Kthe me koment".)
- **Kthe me koment** — status `e_kthyer`, the author is notified, nothing unlocks.

Rules: a decision cannot be changed; a second click returns the first decision. The approval is valid for that version until the offer's end date. An approved version keeps the limits of its approval day; new limits apply to new versions and to drafts.

No answer within `answer_working_days` [1]: the request moves up in the approver's list and is flagged "pret prej {n} ditësh".

### 7.5 What makes the guard run again

| Event | Effect |
|---|---|
| Any edit of a draft | Live recalculation in the browser; the server stores a run on save points (7.2) |
| A limit changes | Drafts and returned offers run again. Approved and sent offers do not |
| A unit cost used by an offer that is approved or Gati për PDF but **not yet sent** moves more than `cost_move_tolerance_bp` [200] | The offer shows "Kostot kanë ndryshuar që nga miratimi", the PDF locks again, and the author must press "Rillogarit" (a new version with today's costs) |
| The offer passes its end date | Status `e_skaduar` (a daily job). "Dërgo përsëri" creates a new version with today's costs and a new end date, and the guard runs again |

### 7.6 When the client answers
- "Shëno të pranuar": status `e_pranuar`, the events in section 10 fire.
- "Shëno të refuzuar": status `e_refuzuar` with a reason from the list (çmimi, afati, konkurrenti, projekti u anulua, tjetër).

---

## 8. UI — screen by screen

Rule for every screen: **build it as on the reference; change only what is listed here.** Screen names are the titles in `reference/ACE_Roja_screens-index.md`; file names are in `reference/canvas/`.

### 8.0 Differences from the reference screens (they apply everywhere)

| On the reference | Build |
|---|---|
| Sidebar item "Kalkulo" | **Ofertat** (D-1) |
| Tab "Kalkulatori" | Not built |
| "Çmimi i Kalkulos" · "Kalkulo €442,200" (ruler) · "Zbritja nga Kalkulo" · "standardi i Kalkulos: 23%" · "nga çmimi i Kalkulos" | **"Çmimi standard"** · "Standard €442,200" · **"Zbritja nga çmimi standard"** · "marzha standarde: 23%" · "nga çmimi standard". Keep all of these strings in one file so the wording can be changed in one place |
| "3% e kostos, sipas kufirit për kulm" | "3% e kostos pa rezervë, sipas kufirit për kulm" (6.4) |
| OF-2026-031: standard price €336,000, passing price €323,137.99 | By the rounding rule (6.4) |
| The badge "Të dhëna demo" | Only in a demo environment, never in production |
| "Tekstin e shkruan asistenti" on the PDF card | "Teksti vjen nga shablloni i ofertës." (8.9) |
| "Gjuha e ofertës" selector | Shqip only; hide the selector (D-11) |
| "Shiko te Gjurmët" links | Link to the app's audit trail if it exists; otherwise show the offer's own trail and hide the link |
| The five logic sheets (L1–L5) | Not screens. Background only |
| Empty bands in the right-hand cards of the PDF | A print effect of the export. Ignore |

### 8.1 Ofertat — the list (`Main.dc.html`)
- Four cards: **Në punë** (value and count of drafts, returned, blocked) · **Presin miratim** · **Gati për dërgim** · **Te klienti** (with "vlen edhe {n} ditë" for the nearest end date).
- A status strip with a count per status.
- Filter pills: Të gjitha · Presin veprimin tim · Presin miratim · Te klienti · Të mbyllura. "Presin veprimin tim" = my drafts and returned offers, plus requests waiting for my decision.
- Table: **Oferta** (number, version, date) · **Projekti** (name, type, kWp) · **Vlera pa TVSH** (with €/Wp below) · **Marzha** · **Roja** (result of the last run: "Të gjitha kalojnë", "1 dështon · 1 mungon", "1 bllokon") · **Statusi** (with one line of context: "te ti, për t'u dërguar", "një pronar · para 2 ditësh", "vlen edhe 12 ditë") · **Vlen deri**. Newest first. Footer "9 nga 31 oferta të vitit 2026" with "Shfaq të gjitha".
- A role without cost access sees no Marzha column and no value cards (A-12).
- Empty state: "Asnjë ofertë ende." with the button "Ofertë e re".

### 8.2 Ofertë e re · si hapet (`OferteReFillimi.dc.html`, PDF page 1)
- A strip with the five parts: 1 Projekti · 2 Sistemi · 3 Kostot · 4 Çmimi · 5 Kushtet.
- Card "Nga çka nis oferta" with three choices:
  - **Nga një projekt** (default): the list "Projektet në fazën 1 · Kërkesa & vizita" with client, site, visit date, roof type and the panel count from the visit sketch. Takes over client, site, project type, roof type, grid consent and panel count where the project has them. A project without a panel count leaves the field empty for the user.
  - **Nga një ofertë e ngjashme**: a search over past offers. Copies the system, the lines' structure and the terms. **Costs are today's.**
  - **Nga zero**: only project type, roof type (for kulm) and number of panels.
- Fields under the list: Lloji i projektit · Lloji i kulmit · Numri i paneleve (with "nga skica e vizitës" when it came from the project). Button **Hap ofertën**.
- Parts 2 to 5 are shown closed with the pill "Mbushet vetë".
- Right column: "Çfarë ndodh pasi e hap" (five lines: Sistemi, Sasitë, Kostot, Çmimi, Roja) and "Për një çmim të shpejtë".
- If no confirmed recipe exists for the chosen type: "Nuk ka recetë për {lloji}. E shton inxhinieri kryesor te Kufijtë e rojës › Recetat." and the button stays disabled.

### 8.3 Ofertë e re · faqja e punës (`OferteRe.dc.html`, PDF pages 2–3)
One page, five cards in the left column, one sticky column on the right. The strip at the top jumps to each part and shows a tick on a part with no open problem.

**1 Projekti.** Name, client, site, how it started, pills for project type and roof type, "Pëlqimi për kyçje {n} kW" (or "Pëlqimi për kyçje mungon" with a field to type it), button "Ndrysho".

**2 Sistemi.**
- Three steppers: **Panele** (± one string; sub-line "{n} vargje · skica e vizitës: {n}") · **Panele për varg** (12 to 24; sub-line "më së shumti {n} në {t} °C") · **Invertorë** (sub-line "sugjeruar: {n} për DC/AC {target}").
- Two product rows with a dropdown to change the product: name, code, the key datasheet values ("Voc 52.0 V · Isc 14.20 A", "deri 1,100 V · 20 hyrje"), and the stock pill (6.8).
- Four value boxes: Fuqia DC · Fuqia AC · Raporti DC/AC · Prodhimi në vit.
- "KONTROLLET TEKNIKE": eight chips (DC/AC, Tensioni i vargut, Dritarja MPPT, Rryma, Hyrjet, Kyçja, Prodhimi, Montimi), green with a tick or red, and the link "Shiko llogaritjet" (opens 8.5).

**3 Kostot.**
- Sub-line: "Sasitë vijnë nga receta «{name}» dhe ndjekin numrin e paneleve. Kostot vijnë nga Stoku."
- Four group cards (6.2), each with amount, share, a bar and one line of what it holds. The first shows the stock pill of the whole group ("Në stok", "Pjesë nga dërgesa 12 Dhj", "Duhet porosi e re").
- "Shfaq të {n} artikujt" opens the table: Artikulli (with the factor: "€55.00 për kWp", "11 m për panel · €0.68 për m", "shumë e plotë · vlerësim") · Sasia · Kosto · Stoku. Each quantity and each unit cost can be edited; an edited quantity gets the mark "me dorë" and a reset link; an edited cost asks for its source. "Shto artikull" adds a line with a cost group. A line can be excluded with a written note.
- Footer: "Kosto gjithsej {€} {€/Wp}".

**4 Çmimi.**
- Left: **Marzha e synuar** stepper with "marzha standarde: 23%".
- Middle: **Çmimi i ofertës, pa TVSH (€)** field. Help text "Nga marzha e synuar, rrumbullakuar lart në €100." or, after typing, "E shkruar me dorë. Marzha llogaritet nga çmimi." Buttons "Rrumbullakos në €1,000" and "Marzha standarde".
- Right: two boxes, **Çmimi për Wp** with "brezi {min}–{max}" and **Zbritja nga çmimi standard** with "deri {max}% pa miratim".
- "KU QËNDRON ÇMIMI": the ruler (6.3) with its legend "nën {floor}: të dy pronarët · nën {passing}: kërkon miratim · mbi të: kalon".

**5 Kushtet.** Closed by default: chips "Pagesa 15 · 55 · 30", "Vlen 30 ditë", "Afati 10 javë nga avansi", "Garancia e punimeve 2 vjet", "3 përjashtime", and the button "Ndrysho". Open: the payment plan (choices from settings, with the three këste, their trigger text and amounts), Vlefshmëria e ofertës, Afati i realizimit, Garancia e punimeve, TVSH, the lists PËRFSHIHET and NUK PËRFSHIHET with "Shto". All defaults come from settings (section 11).

**Right column (sticky).**
1. The navy price card: "Çmimi i ofertës, pa TVSH", the big price, "{€/Wp} · {kWp} kWp", a bar split into kostoja and fitimi, then Marzha · Fitimi · Kostoja.
2. **Roja e ofertës**: the pill "{n} nga 20 kalojnë", then one state box:
   - `shkalla_0`: "Gati për dërgim. Të gjitha kontrollet kalojnë." → button **Krijo ofertën PDF**.
   - `shkalla_1`: "Kërkon miratim." + who decides → button **Dërgo për miratim**.
   - `shkalla_2`: "Kërkon të dy pronarët. Marzha është nën dysheme ose vlera kalon {limit}." → **Dërgo për miratim**.
   - `bllokuar`: "E bllokuar. Projekti teknik duhet rregulluar. Askush nuk e miraton." → no send button.
   Under it, one row per check that is not Kalon: the result pill (Bllokon, Dështon, Mungon, Mbi kufi, Vërejtje), the message from 6.5, and the fix button where one exists. Order: Bllokon, Dështon, Mungon, Mbi kufi, Vërejtje. Then "Shiko si del PDF-ja" (a preview with a watermark "Draft") and "Shiko të 20 kontrollet" (opens 8.5).
3. **Oferta të ngjashme** for the same project type: up to three past offers with kWp, status, €/Wp and margin. Hidden when there are none.

A role without cost access sees parts 1, 2 and 5, the quantities of part 3 without costs, no part 4, and in the right column only the guard with pass or fail per commercial check.

### 8.4 Ofertë e re në telefon (`OferteReTelefon.dc.html`, PDF page 4)
The same engine. Price card on top, then Sistemi (panels and inverters steppers), Çmimi (target margin stepper, the two buttons), the guard with its rows and fix buttons, and a fixed bar at the bottom: **PDF** · **Dërgo për miratim** (or Krijo ofertën PDF). The app's bottom tab bar stays. Costs detail and terms open as sheets. "Nga zero" must work in under a minute on a phone.

### 8.5 Të gjitha kontrollet (`Oferta.dc.html` and `Teknike.dc.html`)
The detail view behind "Shiko të 20 kontrollet" and "Shiko llogaritjet". Two tabs:
- **Çmimi dhe plotësia**: the 12 checks of families A and B as rows: name, "Kërkohet: …", "Tani: …", the result pill. Under them the box "Për të kaluar: çmimi së paku {price} ({€/Wp}), ose kosto më e ulët për {€}."
- **Teknika**: the steppers for panels per string, inverters and lowest temperature (the temperature only for the lead engineer and owners); the string voltage window drawn as a bar with four zones (under MPPT, MPPT window, above MPPT, above the inverter maximum) and three markers (Voc in the cold, Vmp hot, Vmp cold); the eight checks as rows with required and current value and the calculation written out ("18 panele × 57.20 V").
For a locked version this page is read-only and shows the stored run.

### 8.6 Dërgo për miratim · dialog (`DergoMiratim.dc.html`)
What is outside the limits (the rows from the guard) · "KUJT I SHKON" with the rule that applies and the names · **Arsyetimi (i detyrueshëm)** · "Klienti e pret ofertën deri më" (optional; puts the request higher in the owner's list) · "Miratimi vlen deri në skadimin e ofertës, vetëm për versionin v{n}" · a checkbox for the written condition when a document is missing · the note "Pas dërgimit, oferta mbyllet për ndryshime derisa pronari të vendosë." · Anulo · Dërgo për miratim.

### 8.7 Vendimi i pronarit (`Vendimi.dc.html`, phone: `VendimiTelefon.dc.html`)
- Header: number, version, project, kWp, price, who sent it and when.
- **Pse është te ti**: the checks that are not Kalon, each with "Kërkohet" and "Tani", then "{n} kontrolle të tjera kalojnë, mes tyre të 8 teknike." and the link "Shiko ofertën e plotë".
- **Nga vjen çmimi**: cost by group with € per Wp and share of the price, then total cost, profit, price.
- **Oferta të ngjashme**.
- **Arsyetimi i inxhinierit** with name, time and the client's date.
- **Çfarë nëse**: the price that passes and its distance from this offer · the cost reduction that passes · the standard price with its margin · the floor price.
- **Vendimi yt**: the three choices of 7.4, the text field (required), the condition field (only for "Mirato me kusht"), the buttons **Mirato** and **Kthe**, and the line "Miratimi vlen vetëm për versionin v{n} dhe deri më {date}."
- **Kush vendos**: the rule in one sentence, how long it has waited, the answer deadline.
- Phone: failed checks, the engineer's reason, "Çfarë nëse" in two lines, the reason field, **Kthe** and **Mirato si përjashtim**.
- The author of the version sees this page read-only with "Nuk mund ta miratosh ofertën tënde."

### 8.8 Kufijtë e rojës (`Kufijte.dc.html`, `Katalogu.dc.html`)
Sub-tabs: **Çmimi, fitimi dhe miratimi** · **Plotësia dhe teknika** · **Recetat** · **Katalogu**.

- **Çmimi, fitimi dhe miratimi** (owners edit): the table of limits with a value for Kulm and one for Tokë, the effect and an on/off switch (Çmimi për Wp nga–deri, Marzha më e ulët, Dyshemeja e marzhës, Zbritja më e lartë, Avansi më i ulët, Vlefshmëria më e gjatë, Rezerva së paku, Mosha e kostos, Kosto e vlerësuar në ofertë). "Ruaj kufijtë" asks for a reason. Then "Kush çka sheh dhe bën" (read-only table from the roles), "Shkallët e miratimit" (the four routes, the two value limits, the answer deadline, "Kur një pronar mungon", and the fixed line "Autori nuk e miraton ofertën e vet · nuk fiket"), "Si zbatohen ndryshimet", and "Ndryshimi i fundit" with who, when, what and why.
- **Plotësia dhe teknika** (lead engineer edits; a change of an effect between "Kërkon miratim" and "Bllokon" needs an owner): the technical checks with limit and effect, the documents wanted before a firm offer, the cost groups with Duhet / Sipas rastit / – per type and "Shto grup", the design temperatures, and "Nga vijnë të dhënat".
- **Recetat** (no reference screen; build it like the cost-group table): one card per recipe with project type, roof type, mount type, reserve, and its lines (Grupi, Artikulli, Baza: për panel / për invertor / për kWp / shumë e plotë, Faktori, Njësia, Afati i porosisë). A recipe is used only after the lead engineer presses "Konfirmo recetën". Editing a confirmed recipe creates a new one; offers keep the snapshot they were made with.
- **Katalogu** (no reference screen): the panels and inverters of Stoku with their datasheet values, a mark "Pa fletë teknike" on those without, an upload for the datasheet PDF, and "Konfirmo vlerat" (lead engineer). If Stoku has no unit cost, a second list "Çmimet e kostos" with unit cost, source and date per product and per service.

### 8.9 Oferta e miratuar · PDF dhe dërgimi (`Miratuar.dc.html`)
- Header with the status and the approval line ("Edoni e miratoi sot në 14:20. Arsyeja: … Miratimi vlen vetëm për v2, deri më 24 Dhj 2026.").
- **Oferta PDF · v{n}** with a preview and "Shkarko PDF".
- **Versionet**: version, date, price, €/Wp, margin, guard result, state.
- **Kur klienti e pranon**: the four lines (Projektet, Paratë, Financa, Stoku).
- **Dërgimi**: "Krijo ofertën PDF" (locks the version and stores the file), then "Dërgo klientit": the user downloads the PDF and records to whom and when it was sent; status `e_derguar`. "Vlen deri më …" and "Version i ri".
- **Përgjigjja e klientit**: "Shëno të pranuar" · "Shëno të refuzuar" with the reason.
- **Gjurmët e ofertës**: the events, newest last, with the guard's own lines ("Roja · 18 kalojnë, 1 mungon, 1 vërejtje").

**The PDF** (fixed template, ACE letterhead, reuse the app's PDF tooling): offer number and version, date, "vlen deri më" · Për (client) · Objekti · the system in one line (kWp, panels, inverters, expected yield in MWh and kWh/kWp) · Çmimi pa TVSH, TVSH, Gjithsej · PLANI I PAGESAVE with the këste, their trigger and amounts · ÇKA PËRFSHIHET · ÇKA NUK PËRFSHIHET · Kusht (each condition) · Afati i realizimit · Garancia. **The PDF never contains cost, margin, profit, the guard's results or internal notes.** A test checks this.

### 8.10 Raporti i rojës (`Raporti.dc.html`)
Year filter. Four cards: Oferta të kontrolluara · Kaluan pa miratim · Kërkuan miratim (approved / returned / waiting) · Të bllokuara. "Cili kontroll ndalon më shpesh" (bars: how many offers each check stopped on their **first** run, with its effect). "Përjashtimet e miratuara" (offer, check with value and limit, approver, date, reason). "Pritja për miratim" (average, longest, decided inside the deadline, waiting now). "Marzha e ofruar dhe marzha reale" for closed projects: shows the offered margin, and the real one only when Financa or Paratë can give it; until then the card says "Pas lidhjes me Financën." "Çfarë tregon raporti": up to three sentences from fixed rules (for example: a check that stopped more than a quarter of the offers; more than three approved exceptions on the same check). No AI text.

---

## 9. Roles and rights

| Role | Sees cost and margin | Prepares an offer | Creates the PDF | Decides an approval | Changes limits |
|---|---|---|---|---|---|
| Edon, Vigan (admin) | yes | yes | yes, when `shkalla_0` or approved by the other owner | yes, never their own | all |
| Rroni (lead engineer) | yes | yes | yes, when `shkalla_0` or approved | no | technical limits, cost groups, documents, recipes, catalogue |
| Agoni (engineer) | no | yes, without prices: parts 1, 2, 5 and quantities | no | no | no |
| Erza (finance) | yes | no (read-only) | no | no | no |
| Besi (logistics) | no | no. Sees the list without values and the quantities of accepted offers | no | no | no |
| Field reporter | nothing | — | — | — | — |

Enforce in the API and the access rules, not only in the UI. The rule "the author does not decide" is checked on the server against the version's editors. Follow the roles that exist in the app; if they differ from this table, say so in the discovery note. The owners decide the final table (D-4).

---

## 10. Links to the rest of the app

| Needs or event | Source if it exists | Fallback in this build |
|---|---|---|
| Unit cost with date and source | Stoku | `cost_prices`, kept in Katalogu (5.3) |
| Datasheet values | Stoku product | `product_specs` |
| Free and arriving quantity | Stoku Normal, Stoku Doganor | Free only; arriving hidden |
| Quantities from the material list | Lista e materialit (addition 2) | The recipe. `qty_source = recipe`. When the list exists, B2 compares against it |
| Grid consent | Leja dhe kyçja (addition 3) | Typed on the offer, with an uploaded file |
| Panel count, roof type from the visit | Projektet, phase 1 | Typed. If Projektet has no such fields, propose adding two optional fields in the discovery note; do not change the project form without approval |
| An approval is needed | "Kërkon vendimin tënd" on Pasqyra (addition 1) | A notification and an item in **Sot → Pret nga ti** for the approver |
| Waiting more than the deadline | Përmbledhja e mëngjesit (addition 7) | The item is flagged in Sot. Expose an endpoint with waiting approvals for the brief |
| Every run, decision, exception, limit change | Gjurmët (addition 10) | `offer_events` plus the app's existing audit trail |
| Offer accepted → project | Projektet | The project moves to phase 2 "Oferta & kontrata" if it is in phase 1. An offer without a project asks to link or create one. Do not change what "won" means |
| Offer accepted → budget | Financa (6.5 of its spec reads "the Kalkulo budget of the accepted offer") | Expose `GET` budget of the accepted version by cost group, mapped through `cost_groups.financa_category_key`. This is the "Kalkulo budget" Financa refers to |
| Offer accepted → këste | Financa → Kontratat | Expose the payment plan of the accepted version as a proposal for the contract's këste. Create nothing in Financa |
| Offer accepted → stock request | Stoku, after the contract | Dormant. Expose the lines of the accepted version |
| Real margin of a closed project | Financa / Paratë | Empty state in the guard report |
| Main Pasqyra and Raporti javor ("waiting offers") | — | Expose counts and values per status. Do not redesign those pages |

If a source does not exist yet, build the fallback and leave a clear TODO in the build report.

---

## 11. Settings and seed

All editable by admins unless noted. **Every value is a demo default** and is replaced by the owners (A, approval) and Rroni (B, C) before the flag goes on.

| Key | Kulm | Tokë |
|---|---|---|
| Price per Wp, band (€) | 0.50 – 0.75 | 0.45 – 0.70 |
| Lowest margin | 20% | 18% |
| Margin floor | 12% | 12% |
| Highest discount | 8% | 8% |
| Lowest advance | 15% | 15% |
| Longest validity | 30 days | 30 days |
| Lowest reserve | 3% | 5% |
| Age of cost, panels and inverters | 45 days | 45 days |
| DC/AC band · target | 1.10 – 1.30 · 1.20 | same |
| Lowest temperature · hottest cell | −15 °C · 70 °C | same |
| Isc safety factor | 1.25 | same |
| Bifacial rear gain in C4 | 0% (D-8) | same |
| PVGIS tolerance | 3% | same |
| Quantity tolerance (B2) | 5% | same |

| Key | Default |
|---|---|
| `standard_margin_bp` | 2300 |
| `level1_above_cents` (value an engineer may issue alone) | 50000000 (€500,000) |
| `level2_above_cents` (both owners) | 200000000 (€2,000,000) |
| `answer_working_days` | 1 |
| `cost_move_tolerance_bp` | 200 |
| `estimate_effect` | none |
| `vat_bp` | 1800 |
| `payment_plans` | 15·55·30 (default), 20·50·30, 30·40·30; triggers "para fillimit", "kur materiali arrin në objekt", "pas përfundimit dhe dorëzimit" |
| `validity_days` | 30 |
| `delivery_weeks` | 10, "nga avansi" |
| `workmanship_warranty_years` | 2 |
| `default_inclusions` | Pajisjet dhe konstruksioni · Kabllot dhe mbrojtja · Montimi · Transporti dhe dogana · Projektimi, lejet, kyçja |
| `default_exclusions_kulm` | Përforcimi i kulmit, nëse e kërkon raporti statik · Punët në rrjetin e operatorit · Lejet që i takojnë pronarit të objektit |
| `offer_number_format` | `OF-{YYYY}-{NNN}` |

Seed for production: `guard_rules`, `guard_settings`, `cost_groups`, `mount_roof_matrix` (empty until Rroni fills it; C8 then shows Mungon). Seed for demo only: the panel, the inverter and the recipe of `fixtures.json`, marked `is_demo`.

---

## 12. Build phases

Each phase ends with a demo to Eriola and her approval.

| Phase | Build | Done when |
|---|---|---|
| 0 | Discovery note | Approved |
| 1 | Flag and the new sidebar item · tables · the engine with all formulas and the 20 checks, green against `fixtures.json` · Kufijtë (both limit tabs) · Katalogu with datasheet values and cost prices · Recetat | A recipe and two products can be entered and confirmed; the engine reproduces every scenario to the cent |
| 2 | Ofertë e re: opening (three starts) and the working page with live recalculation, fixes, autosave, stock pills · Ofertat list · "Të gjitha kontrollet" | An owner writes an offer "Nga zero" in under five minutes and sees the right light |
| 3 | Versions and locking · guard runs stored · "Dërgo për miratim" · the owner's decision on desktop and phone · notifications and the Sot item · the PDF and the page "Oferta e miratuar" · client answer · expiry job · the trail | Scenario 13.10 passes end to end |
| 4 | Ofertë e re on the phone · the cost-change trigger · the guard report · the events and endpoints of section 10 · "Nga një ofertë e ngjashme" · similar offers | All of section 13 |
| Shadow run | With Rroni: enter five old ACE offers and compare price, margin and results with what was really offered. Adjust recipes and limits, not code | Rroni and one owner sign off the limits and the recipes |
| Later | Offer text by the assistant, sending by email, the material list as the source of quantities, structured conditions, real margin from Financa, English PDF | Only after a decision |

---

## 13. Tests (must pass before each checkpoint)

1. **Engine against `fixtures.json`**, to the cent and to the result: every value under `expected.system` and `expected.money`, every key under `expected.results`, and `expected.decision` (route, counts, `pdf_unlocked`) for all 10 scenarios.
2. Rounding: standard and passing price up to €100; floor price down to €1; a check on an exact boundary (margin exactly 20.0%, DC/AC exactly 1.10 and 1.30, Voc exactly at the inverter maximum) passes.
3. Each of the 20 checks: one passing case, one failing case, one Mungon case where data can be missing. An empty limit gives `pa_kufi`; a switched-off check is not counted.
4. Routes: blocked beats level 2 beats level 1; a Vërejtje alone gives `shkalla_0`; A4 above the value limit alone gives `shkalla_1`.
5. Versions: an edit of a locked version creates a new one; the old approval does not unlock the new PDF; a version's PDF is byte-identical after later changes to limits, costs and recipes.
6. Approval: the author cannot decide (API returns a refusal for an owner on their own version); a level-1 request is closed by the first owner and the other is notified; level 2 needs both; a decision cannot be changed; a returned offer is editable again.
7. A blocking check cannot be approved or overridden by any role, through UI or API.
8. Rights: every row of section 9 on the API. For Agoni and Besi no response in this module contains a cost, a margin or a profit (scan the JSON keys and values of every endpoint).
9. The PDF contains none of: cost, margin, profit, "Roja", limit values, internal notes (text scan of three generated PDFs).
10. End to end: Rroni opens "Nga zero", 1,386 panels, kulm, panel sandwich → 19 of 20 pass, statics missing → sends with a reason → Vigan sees the item in Sot, approves as an exception → PDF created, version locked → marked sent → marked accepted → the project is in phase 2 and the budget endpoint returns the cost groups. Every step has an event in the trail.
11. Triggers: a limit change re-runs drafts and leaves approved offers alone; a cost move above the tolerance locks the PDF of an approved, unsent offer; an offer past its end date becomes `e_skaduar`.
12. Autosave: a browser refresh in the middle of editing loses nothing; two tabs on the same draft do not overwrite each other silently.
13. With the flag off, Kalkulo is unchanged. With it on, `/kalkulo` redirects and Kalkulo's tables are untouched.
14. Visual check: open each built screen next to its reference and list every difference in content or order in the build report, apart from those in section 8.0.

---

## 14. Deliverables

One PR per phase from `feat/ofertat-v1`, plus:
- `docs/ofertat/00-discovery.md`
- `docs/ofertat/rights-matrix.md` (the tested version of section 9)
- `docs/ofertat/01-build-report.md`, updated each phase: what was built, files touched, migrations in order, how to run locally, test results, differences from the reference beyond 8.0, which fallbacks of section 10 are in use, known gaps, TODOs waiting on other pages, and the exact steps to switch `OFERTAT_V1` on.

Done means: all tests in section 13 green; Kalkulo's data intact; the demo dataset reproduces `fixtures.json`; the shadow run is signed off; the three documents exist.

---

## 15. Open decisions (build with the default; keep each as a setting or a small switch; ask Eriola before changing)

| # | Question | Who | Default in this build |
|---|---|---|---|
| D-1 | The sidebar name now that Kalkulo is replaced, the "Kalkulatori" tab, and the wording "Çmimi i Kalkulos" | Eriola, owners | "Ofertat"; no Kalkulatori tab; "Çmimi standard" |
| D-2 | The commercial limits per project type (price per Wp, lowest margin, floor, discount, advance, validity, reserve) | Owners, with Erza | Section 11 |
| D-3 | The value an engineer may issue alone and the value that needs both owners | Owners | €500,000 and €2,000,000 |
| D-4 | Which roles see cost and margin | Owners | Section 9 |
| D-5 | May an owner create the PDF of his own offer when every check passes? | Owners | Yes |
| D-6 | An owner writes an offer that needs both owners: who is the second voice? | Owners | The other owner decides alone; marked in the trail |
| D-7 | Who approves when one owner is away | Owners | The other owner |
| D-8 | Rear-side gain of bifacial panels in the current check (ACE's main stock panel is bifacial) | Rroni | 0%, as in the blueprint. Kept as a limit so it can be set without a release |
| D-9 | Design temperatures, DC/AC band, safety factor, PVGIS tolerance, default panels per string | Rroni | Section 11; default string = most − 1 |
| D-10 | A panel count that does not divide into equal strings | Rroni | Full strings; the rest is shown as left out |
| D-11 | Offer language | Owners | Shqip only |
| D-12 | Which checks block and which ask for approval | Rroni, confirmed by the owners | Section 6.5 |
| D-13 | Required cost groups and documents per project type | Rroni | 6.5 and 6.6 |
| D-14 | Are estimated costs allowed in an offer, and with what effect | Owners | Allowed, shown as "vlerësim", no warning |
| D-15 | How ACE sets a price today (target margin, price per Wp, or a markup on cost) and the standard | Owners | Target margin 23% |
| D-16 | Standard terms: payment plan, validity, delivery time, workmanship warranty, exclusions | Owners, with Erza | Section 11 |
| D-17 | Real recipe factors for kulm (trapezoidal, sandwich) and tokë | Rroni | None in production; the demo recipe only in the demo environment |
| D-18 | What happens to calculations saved in Kalkulo | Eriola | Left readable for admins |

Still to receive from ACE before the shadow run: datasheets of the panels and inverters in stock, current unit costs with dates, five old offers with their real cost lines, and the mount type per roof type.
