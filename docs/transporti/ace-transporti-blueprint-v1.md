# ACE Solar · Transporti — blueprint v1

**Date:** 25 November 2026 · **Status:** proposal, not built · **Author:** Claude, for Eriola
**Canvas (logic + screens):** the source files are in the folder `canvas/` of this package. The original link (https://claude.ai/artifact/CmfWfgZJyX8b24peNnu5nz) opens only in the account where it was made.
**Scope, as Eriola answered:** movement of material inside Kosovo only. ACE's own vehicle for small loads, hired carriers for big ones.
**Changed on 25 Nov, on Eriola's request:** Transporti is a tab inside every project, called "Transporti", with all the transport information of that project (section 2a).

All project names, trip numbers, dates, prices, vehicles and carriers on the canvas are demo values.

---

## 1. What Transporti is

Every movement of material inside Kosovo:

- from the customs terminal or a depot to a project site,
- between depots,
- back from a site to a depot.

Outside the scope: the way from the factory to the customs terminal. That is Importi, a separate proposed page. It hands over to Transporti when the goods stand at customs. Service cars and the team's own travel are not transport of material.

**The idea in one line:** one request, one trip, five states, and every person taps once. Nobody types a weight or does a sum.

## 2. Where it lives in the app

No new item in the side menu.

| Place | What is there | Who uses it |
|---|---|---|
| **Inside a project → tab "Transporti"** (the home) | Everything about this one project's transport: what is needed and what has arrived, every delivery and return, the open requests, how the site receives material, the cost, the papers and the problems. Buttons "Kërko transport" and "Kthe material". | Engineers and owners. Agoni sees quantities, not prices. |
| Stoku → tab "Transporti" | The same trips, for all projects together, so that Besi can plan the trucks: requests without a plan, the plan of the week, the vehicles | Besi plans. Owners see everything. |
| Phone → Sot | Two cards on the day they are due: "Ngarko sot" and "Prano sot" | The loader and the receiver. A field reporter sees only the receipts of the own site, without prices. |

Why Stoku keeps a tab: one truck often serves two projects, and Besi has to see all requests side by side to fill a truck and to bring returns back.

### 2a. The project tab "Transporti", top to bottom

The project's tabs become: Përmbledhja · Fazat · Materiali · **Transporti** · Paratë · Leja dhe kyçja · Dokumentet · Portali.

1. **Hapi tani** — one line: what is waiting and what happens if it stays so (example: "KR-118 pret planin e Besit… pa to, faza 7.4 ndalet të hënën").
2. **Four numbers** — panels on site against needed · today's delivery · open requests · transport cost against the budget.
3. **Materiali: sa duhet dhe sa ka mbërritur** — one row per material: needed, on site, coming, still to send, state. The list comes from the tab "Materiali". Damaged pieces show here as a shortage, with a button to add them to an open request.
4. **Dërgesat dhe kthimet** — every trip of this project, newest first: number, day, from → to, load, vehicle, state, cost. Tapping a row opens the photos, the signatures and the fletëdërgesa.
5. **Kërkesat e hapura** — requests that are not a trip yet, with their state ("Pret planin e Besit", "Bashkohet me …").
6. **Objekti: si pranohet materiali** — filled in once per project: access for the truck, lifting equipment, place for the pallets, receiver and backup, receiving hours, how much may wait on site. Every request takes these from here, which is why a request takes one minute.
7. **Fletëdërgesat** — one per trip, with both signatures; "signed with a remark" is marked.
8. **Kostoja e transportit** — budget from the offer, spent and planned, what remains, split by kind of vehicle, extras with their reason. Shown to owners, Besi and Erza only.
9. **Problemet** — damage or shortage, the open claim and its age.

## 3. The model

### Four places
Material is always in one of them, or "në rrugë" between two.

- **Dogana** — the customs terminal (in the app: Stoku → Doganor)
- **Depo** — Depo kryesore, Depo alternative
- **Objekti** — the project site, a roof or a field
- **Furnitori vendor** — a supplier inside Kosovo, when ACE collects the goods itself

### Five kinds of trip

| Kind | From → to | When | What is special |
|---|---|---|---|
| 1 · Dorëzim në objekt | Depo → Objekt | The everyday case: material for the next field phase | Must be on site before the phase runs out of material |
| 2 · Direkt nga dogana | Dogana → Objekt | A full truck or container for one project | Skips the depot, so panels are lifted one time less. Waits for customs clearance. This is today's "Zhdogano dhe dërgo". |
| 3 · Hyrje në depo | Dogana or Furnitor → Depo | Stock that is not for one project yet | Besi receives it. No project pays for it yet. |
| 4 · Mes depove | Depo ↔ Depo | Moving stock to where it will be needed | A company cost, not a project cost |
| 5 · Kthim | Objekt → Depo | Leftover material, damaged panels, empty pallets | Photo and quantity. Good material returns to free stock, broken to "Dëmtuar". Rides on a truck that is there anyway. |

Kinds 3 and 4 belong to no project, so they show only in Stoku → Transporti.

### Two things to keep apart
- **Kërkesa (the request):** who needs what, where and by when. Written by the engineer, from the project's tab "Transporti".
- **Transporti (the trip):** one vehicle, one day, one route. Planned by Besi. One trip can carry several requests and bring a return back.

### Five states

| State | Who taps | What the stock does |
|---|---|---|
| Kërkuar | The engineer sends the request | Reserved for the project, still in the depot |
| Planifikuar | Besi sets the vehicle, the day and the hour | Still in the depot. The papers are written. |
| Në rrugë | The loader taps "U ngarkua" at the depot | Out of the depot, shown as "në rrugë" |
| Dorëzuar | The receiver taps "U pranua" on site | Shown as "në objekt". The field phase sees it. |
| Mbyllur | Besi confirms the price. Erza matches the bill. | The cost sits on the project |

Side states: "Pret zhdoganimin" (trip from customs, not cleared yet), "E mbajtur" (site did not answer), "E kthyer" (truck could not unload), "Me dëmtim" / "Me mungesë" (received with a remark).

### The existing stock rule stays
Today: a request, Besi approves, the unloading from the depot is confirmed. Transport is not a second process beside it. It is the same request with a destination and a truck:
"Kërkuar" = the request · "Planifikuar" = Besi's approval · "U ngarkua" = the confirmed unloading.

## 4. One trip, step by step

| Step | Who | Where in the app | What the person does | What the app does |
|---|---|---|---|---|
| 1 · Ask | Engineer | Projekti → tab "Transporti", "Kërko transport" | Answers four questions: what (in pallets, from the project's material list), from where, by when, how it will be unloaded | Counts panels, tons and trucks. Warns if it is more than the project still needs or too late for the field phase. Reserves the stock. |
| 2 · Plan | Besi | Stoku → Transporti | Picks the vehicle the app proposes, the day and the hour. Joins a return or a second request when offered. | Checks that the site can unload. Writes the fletëdërgesa, the order for the carrier and the message for the driver. Tells the engineer and the receiver the hour. |
| 3 · The day before | Receiver | Phone → Sot | Taps "Gati për pranim" | With no tap by 16:00 (proposal) it tells Besi, who calls or moves the trip |
| 4 · Load | Loader at the depot | Phone → "Ngarko sot" | Ticks each line, two photos, driver and plate, driver signs | Stock: depot → "në rrugë". Sends the receiver the expected hour. |
| 5 · Receive | Receiver on site | Phone → "Prano sot" | Counts pallets, not panels. "Krejt në rregull" or "Ka dëmtim ose mungesë", photos, signs. | Stock → "në objekt". The field phase shows its material as there. |
| 6 · Close | Besi, then Erza | Stoku → Transporti, Financa | Besi confirms the final price (agreed + any extra with its reason). Erza matches the carrier's bill. | Cost on the project, split by pallets when one truck served two projects. Compared with the transport line of the offer. |

Every step shows at once in the project's tab "Transporti". The driver has no account. He gets one message (SMS or Viber) and carries the paper.

## 5. The rules, as automatic checks

1. **Count the load, never guess it.** A truck is full by weight or by floor space, whichever comes first. Each catalogue product carries three numbers from its packing list: pieces per pallet, weight of a pallet, whether two may stand on each other. The engineer picks pallets; the app shows panels, tons and trucks.
2. **The smallest vehicle that can do it.** Own vehicle for small loads, a carrier's trailer for full loads, a crane truck only where the site cannot unload. Vehicles are set once (tons, pallet places, crane yes/no). The app proposes; Besi can choose another.
3. **No truck leaves for a site that cannot unload.** Five points on the plan: the truck can get in · something can lift the pallets · there is a place for them (dry, level) · a receiver is named · the receiver said "ready" the day before. The first four come from the project tab's card "Objekti: si pranohet materiali".
4. **On a roof, the crane and the truck share the same hours.** Pallets go from the truck to the roof in one lift, each where the statics plan allows, one pallet high. The plan shows the truck's window beside the crane's.
5. **In step with the field phase: not late, not too early.** The needed date comes from the Terreni phase: two working days before the phase would run out (proposal). A warning when a delivery would leave more on site than about two weeks of work (proposal).
6. **Fewer lifts, fuller trucks.** For a full load for one project: straight from customs. Same site and day: join requests. A truck going to a site with a waiting return: bring it back.
7. **The maker's handling rules on the phone of the person at the truck.** Three or four short lines on the loading and receiving screens, taken from the manual of the product on that truck. Examples read in the manuals: forks at least three quarters as deep as the pallet; at most two pallets high on a truck; pallets fixed to the platform; nylon sling for crane lifting, no wire rope; storage dry and level, slope under 10°, 30 cm between boxes; no stacking when moving inside the site.
8. **The price is agreed before, and the cost lands on the project.** The plan holds the agreed price. An extra (waiting time, a second crane hour) needs one line of reason. Own vehicle: a rate per kilometre, to set with Erza.

## 6. When something goes wrong

- **Damage or shortage:** the receiver writes it on the fletëdërgesa before signing and photographs the pallet, the packaging and the panels. The app puts broken pieces in "Dëmtuar", opens a problem in the project and prepares the claim. What is missing stays "në rrugë" until Besi settles it. In the project tab the damaged pieces show as a shortage in the material table.
- **The site is not ready:** no "Gati për pranim" the day before → the trip is held and Besi decides. Truck already there and cannot unload → "E kthyer", extra cost written with its reason.
- **The truck is late:** not delivered two hours after the window (proposal) → Besi is told. If the field phase would stop, it shows on Pasqyra under "Kërkon vendimin tënd".
- **Customs has not released the goods:** the trip waits as "Pret zhdoganimin" and cannot be loaded before the clearance is marked in Stoku → Doganor.

**The paper:** goods on the road travel with a fletëdërgesë. A trip cannot be marked "U ngarkua" before its numbered fletëdërgesa exists. To confirm with Erza and the accountant: which document is issued today, and whether the app must follow that number series.

## 7. Links to the rest of the app

| Module | The link |
|---|---|
| Stoku | Five places for every item: Doganor, Depo, Në rrugë, Në objekt, Dëmtuar. A trip moves stock between them; nobody changes a quantity by hand. |
| Stoku → Doganor | "Zhdogano dhe dërgo" becomes a trip of the kind "Direkt nga dogana". "Ndjekja e dërgesës" is that trip's own page. |
| Terreni | Each field phase shows whether its material is on site, on the road or not asked for yet, and gives the needed date. The field reporter is the usual receiver. |
| Projektet | The tab "Transporti" sits beside "Materiali" and takes its material list from it. Answers two change-list points: the returned-material button (photo + quantity) and the project's transport cost. |
| Financa | Carriers are Furnitorët of type "transport & shpedicion". A carrier's bill is matched to its trips. Cost shows in the project's Paratë. |
| Pasqyra, Sot | Pasqyra: "Kërkon vendimin tënd" for a damaged delivery, a held trip, an extra cost. Sot: today's loadings and receipts. |
| Leja dhe kyçja | A delivery to a ground site before M2 "Lejohet ndërtimi" gets a warning. |
| Importi (proposed) | Ends when goods stand at the customs terminal. |
| Portali i klientit | Optional: the client sees "Materiali mbërriti në objekt". Nothing about carriers or costs. |

## 8. Roles

- **Owners (Edon, Vigan):** see everything; decide on exceptions shown on Pasqyra.
- **Besi:** plans, sets vehicles and carriers, confirms prices.
- **Engineers (Rroni, Agoni):** ask and receive. Agoni sees quantities, not prices.
- **Field reporter:** receives for the own site; no prices.
- **Erza:** all costs; matches bills.
- **Driver:** no account.

## 9. Data fields

- **Kërkesa:** project, field phase, lines (product, pallets or pieces), from, to, needed by, how it is unloaded, receiver, requester, state.
- **Transporti:** number (TR-…), kind, vehicle, carrier, driver, plate, day and window, requests carried, state, fletëdërgesa number, DUD reference (trips from customs), agreed price, extras with reason, photos, two signatures, remarks.
- **Automjeti:** name, ACE's or a carrier's, limit in tons, pallet places, crane yes/no, price per route or rate per km.
- **Product packing (in the catalogue):** pieces per pallet, weight of a pallet, stackable yes/no, link to the maker's handling manual.
- **Site profile (per project):** access for which truck, lifting equipment and until when it is booked, place for the pallets, receiver and backup, receiving hours, how much may wait on site.
- **Stock place:** Doganor · Depo (which) · Në rrugë (which trip) · Në objekt (which project) · Dëmtuar.

## 10. Screens on the canvas

Row 1, logic (English): 1 Transport in one picture · 2 One trip, step by step · 3 The rules the app checks · 4 Where it lives and what it touches.

Row 2, app screens (Albanian). One story: the last 10 pallets of panels for the roof of Fabrika Vushtrri.

1. **Stoku: skeda Transporti** — Besi's board for all projects on Wednesday 25 Nov 2026.
2. **Projekti: Kërko transport** — the engineer's request, opened from the project tab. Works in Play: pallets and answers change the load, the vehicle and the warnings.
3. **Stoku: Planifiko transportin** — Besi plans it; it becomes TR-044.
4. **Telefon: Ngarkimi në depo.**
5. **Telefon: Pranimi në objekt** — with one damaged pallet. Works in Play: switch between "all fine" and "damage".
6. **Projekti: skeda Transporti** — the project's own tab with all the transport information of Fabrika Vushtrri (section 2a). The story starts here.

Not drawn yet: the page of a trip after delivery, the list of vehicles and carriers, the form "Kthe material".

## 11. Demo values and assumptions

- 36 panels and about 1,17 t per pallet; 20 pallets on a 24 t trailer. Real numbers come from each product's packing list.
- Vehicles "Furgoni i ACE-s", "Transportuesi A", "Transportuesi B" and all prices are examples.
- Fabrika Vushtrri on the project tab: 1.152 panels needed, 792 on site (4 of them damaged at TR-039), 360 asked for with KR-118; seven trips for €1.180 against a budget of €1.600. All demo.
- The project's tabs are drawn as on the earlier designs. If the live project page has no tabs, "Transporti" becomes a section of the project page.
- The canvas was not checked visually; board heights are calculated.

## 12. To confirm

**With Besi**
1. Which vehicles ACE owns and what each may carry.
2. The carriers ACE uses and the usual price of each route.
3. Who loads at the depot when Besi is away.
4. How much material may wait on a site, and who guards it.
5. Who pays for waiting time and for a crane truck.
6. Whether he still wants the all-projects board in Stoku, or plans from each project.

**With Erza and the accountant**
7. Which fletëdërgesë is issued today, by whom, and whether the app's number must follow that series.
8. The rate per kilometre for ACE's own vehicle.

**With Rroni**
9. The two timing numbers: two working days before the phase runs out; at most about two weeks of work on site.
10. Roof deliveries: who marks the pallet places from the statics plan.

## 13. Build order

1. The project tab with the request, and the two phone screens, with the stock moving by itself. That alone replaces the phone calls.
2. Besi's board and the vehicle proposal.
3. Costs, the bill matching and the "join a return" suggestions.

## 14. Sources (read 25 Nov 2026)

- JinkoSolar, Storage and Unpacking Instruction of PV Modules — https://www.jinkosolar.com/uploads/STORAGE%20AND%20UNPACKING%20INSTRUCTION%20Of%20PV%20Module-1.pdf
- JinkoSolar, Handling, Storage and Unpacking Instructions (EU, 20 Oct 2023) — https://www.siblik.com/fileadmin/mam/medias/docus/168/Handling-Storage-and-Unpacking-Instructions-guide-v1%20231020.pdf
- Jolywood, Installation Manual, N-type double glass module — https://manualshive.com/en/manual/jolywood/hd120n/2025731?page=6
- DAS Solar, User Manual of DAS Solar Modules — https://manualedistruzioni.it/das-solar/control-unit/wh108pa/user-manual/wumj
- DMEGC, PV Modules Logistics, Unloading and Unpacking Manual — https://www.dmegcsolar.com/upload/img/2024-11/67319aac9f721.pdf
- A Commercial Court verdict in Kosovo about goods found without the accompanying fletëdërgesë. The link was not kept; re-check with the accountant before it becomes a rule in the app.

Makers differ in details. The lines shown to the team must come from the manual of the product that is on the truck.
