# ACE Solar · Roja e ofertës — screens index

Canvas title: "ACE Solar · Roja e ofertës — logjika dhe UI". Two pages, 18 artboards. All figures are demo data. The UI screens use the live app's look (navy sidebar, white rounded cards, Plus Jakarta Sans) and are interactive in Play mode.

In every UI screen the sidebar item is still called **Kalkulo**, and the page has four tabs: Ofertat · Kalkulatori · Kufijtë e rojës · Raporti i rojës.

## Page 1 · "Roja e ofertës" (15 artboards, demo offer OF-2026-031, Depo Lipjan, 605.52 kWp)

### Row 1 · Logic (English)

| File | Title | What it shows |
|---|---|---|
| `L1-Pamja.dc.html` | Logic 1 · Roja in one picture | What goes in, the guard, the three outcomes, who is told |
| `L2-Kontrollet.dc.html` | Logic 2 · The checks | The 20 checks in three families (price and profit 9, completeness 3, technical 8) with effect |
| `L3-Vendimi.dc.html` | Logic 3 · From result to decision | Blocked, level 0, level 1 (one owner), level 2 (both owners); the owner's three choices |
| `L4-Rastet.dc.html` | Logic 4 · Use cases | The ten use cases |
| `L5-TeDhenat.dc.html` | Logic 5 · Data and links | Tables and how the guard talks to the rest of the app |

### Row 2 · Making an offer

| File | Title | What it shows |
|---|---|---|
| `Main.dc.html` | Kalkulo · Ofertat | Logged in as Rroni. Four money cards (Në punë €1,203,265.60 · Presin miratim €2,314,809.00 · Gati për dërgim €149,988.00 · Te klienti €454,905.60), status counters, filters, and the offer table: Oferta, Projekti, Vlera pa TVSH, Marzha, Roja, Statusi, Vlen deri. Nine demo offers, OF-2026-022 to 031, one per status |
| `Oferta.dc.html` | Oferta · artikujt, çmimi dhe roja | Three steps (Projekti teknik · Artikujt dhe çmimi · Miratimi dhe dërgimi). Eleven lines with quantity, source of quantity, unit cost, source and date of cost. Price field with the buttons "Çmimi i Kalkulos" and "Më i ulëti që kalon", payment plan 15/55/30, validity, promised yield, TVSH 18%, exclusions, and the guard's checks. Live: type a price and the checks recalculate. Cost can be hidden ("fshehur") for roles without cost access |
| `Teknike.dc.html` | Oferta · kontrollet teknike | Steppers for panels per string, inverters and lowest temperature; the string voltage window (under 200 V, 200–1,000 V MPPT, 1,000–1,100 V, above 1,100 V); the eight technical checks with required and current value |
| `DergoMiratim.dc.html` | Dërgo për miratim · dialog | What failed, who it goes to (any owner, Edon or Vigan), the engineer's reason (required), the date the client expects the offer, how long the approval is valid, the option to add the written condition |

### Row 3 · The owner's decision and sending

| File | Title | What it shows |
|---|---|---|
| `Vendimi.dc.html` | Vendimi i pronarit | "Pse është te ti" (margin 18.7% against 20%, statics report missing, panel cost 73 days old), cost by group with € per Wp and share of price, similar roof offers, the engineer's reason, what-if, and the three choices: Mirato si përjashtim · Mirato me kusht · Kthe me koment |
| `VendimiTelefon.dc.html` | Vendimi në telefon | The same decision on a phone: failed checks, Rroni's reason, "Çmimi që kalon €323,137.99" or "kosto më e ulët për €4,110.39", the owner's reason, Kthe / Mirato si përjashtim |
| `Miratuar.dc.html` | Oferta e miratuar · PDF dhe dërgimi | Approved as an exception by Edon, valid only for v2 until 24 Dhj 2026. PDF preview (price €318,000.00, TVSH 18% €57,240.00, total €375,240.00, three këste, what is included, what is not, the condition), versions v1 and v2, what happens when the client accepts (Projektet, Paratë, Financa, Stoku), sending (client email, language, Krijo ofertën PDF, Dërgo klientit) |

### Row 4 · Limits and report

| File | Title | What it shows |
|---|---|---|
| `Kufijte.dc.html` | Kufijtë e rojës · çmimi, fitimi dhe miratimi | Limits per project type (kulm / tokë) with effect and an on/off switch: price per Wp, lowest margin, margin floor, highest discount, lowest advance, longest validity, lowest reserve, age of cost, age of exchange rate, estimated cost in an offer. Roles table (who sees cost, prepares, approves, changes limits). Approval levels 0, 1, 2 and Bllokim, value limits, answer deadline, "Autori nuk e miraton ofertën e vet · nuk fiket" |
| `Katalogu.dc.html` | Kufijtë e rojës · plotësia dhe teknika | Set by the lead engineer: the technical checks with limit and effect, the documents wanted before a firm offer (roof statics report, grid consent, soil study), the required cost groups for kulm (10) and tokë (13), the design temperatures, and where each piece of data comes from |
| `Raporti.dc.html` | Raporti i rojës | 31 offers checked in 2026: 13 passed without approval, 14 needed approval, 4 blocked. Which check stops offers most (margin 8, cost freshness 7, full cost 6, documents 5 …), approved exceptions with reason, waiting time for approval (average 0.8 working days), offered against real margin for closed projects, and what the report suggests |

## Page 2 · "Ofertë e re" (3 artboards, demo offer OF-2026-032, Fabrika Kaçanik, 803.88 kWp)

| File | Title | What it shows | PDF page |
|---|---|---|---|
| `OferteReFillimi.dc.html` | Ofertë e re · si hapet | Logged in as Edon. Three starts (Nga një projekt · Nga një ofertë e ngjashme · Nga zero), the projects in phase 1 with roof type and the panel count from the visit sketch, project type, roof type, number of panels, "Hap ofertën". Parts 2 to 5 closed with "Mbushet vetë". Right column: what happens after opening, and the quick price for a phone call | 1 |
| `OferteRe.dc.html` | Ofertë e re · faqja e punës | Five parts on one page. **Sistemi:** steppers for panels (1,386), panels per string (18), inverters (7); panel and inverter with stock ("1,240 në stok · 146 nga dërgesa 12 Dhj"); DC 803.88 kWp, AC 700 kW, DC/AC 1.15, 1,045.0 MWh a year; eight technical chips. **Kostot:** four groups with share, total €340,460.88, €0.424/Wp. **Çmimi:** target margin stepper, price field, "Rrumbullakos në €1,000", "Marzha standarde", price per Wp, discount from Kalkulo, the ruler "Ku qëndron çmimi" (red under €386,887, amber under €425,600, green above). **Kushtet:** closed chips (Pagesa 15 · 55 · 30, Vlen 30 ditë, Afati 10 javë nga avansi, Garancia e punimeve 2 vjet, 3 përjashtime). Right column, always in view: price €442,200, margin 23.0%, profit €101,739, cost €340,461; the guard (19 nga 20 kalojnë, "Kërkon miratim. Vendos Vigani, sepse ti je autori i ofertës", "Ngarko raportin statik", "Dërgo për miratim", "Shiko si del PDF-ja"); similar roof offers | 2–3 |
| `OferteReTelefon.dc.html` | Ofertë e re në telefon | The same calculation on a phone: price card, panels, inverters, target margin, the guard, PDF / Dërgo për miratim, bottom tab bar | 4 |

## The PDF

`ACE_Solar___Roja_e_ofertës___logjika_dhe_UI.pdf`, 4 pages, only the page "Ofertë e re" of the canvas. In the export the right-hand cards "Çfarë ndodh pasi e hap", "Për një çmim të shpejtë" and "Oferta të ngjashme në kulm" print with an empty band above their text. That is a print effect of the export and not part of the design.
