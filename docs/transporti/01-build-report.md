# Transporti · build report

**Date:** 3 December 2026. **Built from:** `ace-transporti-blueprint-v1.md` and the design boards (`canvas/project`: Main, Kerkesa, Plani, Ngarkimi, Pranimi, Projekti).
**Flag:** `TRANSPORTI_V1`. When it is off there is no tab, no Sot cards and no Stoku → Transporti, and every `/transporti` route answers 404 except `/transporti/me`.

## The screens

| Board | Where | Who |
|---|---|---|
| **Main**: Besi's desk | Stoku → **Transporti** (`/stock?stoku=transporti`) | Planners (stock manager/admin, owners) and finance (Erza) |
| **Kerkesa**: «Kërko transport» | `/projects/:id/transporti/kerko` (a full page) | Engineers, or anyone who may ask the stock |
| **Plani**: «Planifiko transportin» | `/transporti/kerkesat/:id/planifiko` (a full page) | Planners |
| **Ngarkimi** (phone) | `/transporti/:id/ngarko` | Depot (or the site, for a return) |
| **Pranimi** (phone) | `/transporti/:id/prano` | The site's receiver (or the depot, for a return) |
| **Projekti**: tab «Transporti» | `/projects/:id?tab=transport` | Everyone on the project; costs only for owners, Besi and finance |
| «Kthe material» | `/projects/:id/transporti/kthe` | Same as Kerkesa |

**Main.** It has four numbers: today, requests without a plan, this week, and trips with problems. Below them:

- **«Kërkesa pa plan»**: the load is counted for each request and a vehicle is proposed. A return gets «Bashkoje me KR-/TR-…».
- **«Plani i javës»**: one row per trip. Past days are folded, and a day with a request due but no plan shows a warning.
- **«Automjetet»**: free, busy or on the road.
- **«Kostoja sipas projektit»**: spending against the budget.

The header has «Automjetet» (the vehicle list: capacity, crane, usual price) and «Kërkesë e re» (pick a project, then the request page).

**Kerkesa.** Four answers:

1. What, in pallets (a −/+ counter).
2. From where: the depot, or **direct from customs** (one of the project's open releases).
3. When: two dates proposed from the Terreni phase (two working days before it starts, or the day it starts), or any other day.
4. How it is unloaded.

The navy panel counts pallets, tons, pieces and vehicles, and shows the usual price to those who may see it. «Kontrollet» lists the checks and «Çka ndodh pastaj» what happens next.

**Plani.** The left column has:

- The load and the route.
- The vehicles, ranked: the smallest one that carries the load is proposed, and a crane truck only when the site cannot unload. Each one is marked Nuk mjafton / Nuk hyn / Pa vinç, and free or busy that day.
- The day, the loading hour and the unloading window.
- The site's readiness.

The right column has:

- «Bashko një kthim»: a return from the same site rides back on the same trip.
- The cost: the agreed price, the budget, what is spent and what is left after this trip.
- The papers.
- The driver's message, which can be copied once the plan is confirmed.

**Ngarkimi.** The loader ticks each line, takes two photos (the load, the straps), and fills in the driver and the plate. The driver signs on the screen.

**Pranimi.** The receiver counts the pallets that arrived, then chooses «Krejt në rregull» or «Ka dëmtim ose mungesë». With damage or a shortage, the receiver enters counts, takes photos (pallet, panels) and writes the remark before signing. The screen also shows «Ku vendosen», «Çka bën aplikacioni», and a return handed to the driver. The receiver signs on the screen.

**Projekti.** It has:

- The «Kthe material» and «Kërko transport» buttons, «Hapi tani», and four numbers (panels on site and pallets, today, open requests, cost).
- The material table: needed, on site, coming, to send, and the state. A shortage shows «Shto X te KR-…».
- Every trip and return, with its cost. Tapping a trip opens its actions: ready, loading, receipt, «Prano kthimin», «Mbyll» with the final price and any extra, and cancel.
- The open requests, with «Bashkohet me …».
- The site profile and the delivery notes.
- The cost: budget, spent, left, by vehicle, extras.
- The problems: the issue, the photos, and the claim against the carrier with how many days it has been open.

## Demo data (local only)

`npm run seed:transporti:demo` (in apps/api) fills in the boards' sample on the Terreni demo projects:

- three vehicles and the site profiles;
- KR-118, KR-119 and KR-120 (a return) without a plan;
- this week's trips: TR-040 delivered, TR-041 on the road, TR-042 this afternoon, TR-043 from customs tomorrow, waiting for its release;
- the history of «Demo · Fabrika Ferizaj» (it plays Fabrika Vushtrri): TR-039 with 4 broken panels and an open claim, and €1.180 spent of a €1.600 budget.

It runs the Terreni demo seeds first. `npm run seed:transporti:demo:remove` takes it all out again. Demo trips move no stock, and the script refuses to run against production.

## Kinds of trip

- **Dorëzim në objekt**: depot to site. The request reserves the stock, and loading writes an OUT movement.
- **Direkt nga dogana**: from a customs release. Nothing is reserved and nothing leaves the depot. The trip waits («Pret zhdoganimin») until the release is cleared.
- **Kthim** («Kthe material»): good or damaged pieces and empty pallets go back to the depot, and nothing is reserved.
  - A return can ride on a delivery to the same site: the receiver hands it over at receipt, and Besi counts it in at the depot.
  - A return can also be its own trip, loaded on site and received at the depot.
  - Counting in: good pieces get an IN movement. Damaged pieces get an IN movement plus a damage report (in the warehouse, waiting for a decision).

## Rules the server enforces

- No request without the site profile, for a past date, or for more than is free in the depot (409, under a row lock).
- No loading before «Gati për pranim» for a delivery, or before customs clearance. Every line must be ticked; the driver, the plate and the signature are required.
- A receipt with damage or a shortage needs the written remark before signing. It opens a project issue and, when the trip has a carrier, a claim (HAPUR until closed with a resolution).
- Closing (MBYLLUR) needs the final price. An extra needs its reason, and admins and finance are notified.
- Prices are null in every answer for whoever may not see them.
- Signatures are PNG images (at most 80 kB of text). Photos: up to 12 per trip, 15 MB each, on the server's uploads disk. They are served through signed links.

## Cost and budget

The budget is the sum of the transport lines in the project's offer: the accepted one, otherwise the newest live one. A line counts when its cost group key contains "transport". Spent means every trip that is not cancelled: the agreed price plus any extra.

## Database

Migration `20261203120000_transporti_v1` only adds things; nothing is dropped or renamed. On top of the step 1 tables it adds:

- New tables: `TransportVehicle` and `TransportPhoto`.
- On a request: kind, destination depot, customs release, phase and empty pallets. `neededBy` becomes optional (a return can have no deadline).
- On a request line: its condition.
- On a trip:
  - destination depot, customs release and loading hour;
  - vehicle, price, extra and its reason, and who closed it and when;
  - both signature images;
  - the link to a project issue, and the claim fields.

## Added on 3 December (the 17 points of the audit)

**The trip page** (`/transporti/:id`): route, day and window, the crane's hours, the vehicle and carrier, the driver and plate, the fletëdërgesa, the DUD, the lines (planned, loaded, received, damaged, missing), every photo, both signatures, the remark, the claim, the cost and the bill. Every trip number on the board, the project tab and «Kërkon vendimin tënd» opens it.

**The papers** (`/transporti/:id/dokument/fletedergesa` and `…/porosia`): the delivery note (with the maker's handling lines, the remark and both signatures) and the order to the carrier (with the agreed price). Printed or saved as PDF from the browser; «Dërgo» shares the link.

**When something goes wrong** (blueprint §6):

- **«E mbajtur».** A watch runs every 5 minutes in the API (a timer, like Undo's; there is no scheduler). After **16:00**, a delivery due tomorrow without «Gati për pranim» is held and Besi is notified once. «Gati» or «Ditë tjetër» ends the hold.
- **«E kthyer».** At the site the receiver (or Besi) taps «Kamioni nuk mund të shkarkohet» with the reason and any extra cost. The material stays on the truck («në rrugë»), receipt is blocked, and Besi sets the new day. An extra cost notifies admins and finance.
- **Late.** **Two hours** after the window, a trip on the road that is not received notifies Besi once and shows «Me vonesë».
- **Missing pieces** stay «në rrugë» in the material table until Besi settles them: «Arritën më vonë» (they move to on site) or «Humbën» (a shortage, part of the claim).
- **«Kërkon vendimin tënd»** is on Besi's board (Stoku → Transporti; taken off Pasqyra on 4 December at Eriola's request). It lists held, bounced and late trips, damaged deliveries with an open claim, unsettled missing pieces, and extras from the last 14 days. A trip whose phase starts tomorrow, or whose date has passed, comes first («faza mund të ndalet»).

**Terreni.** Each field phase that uses material shows a card: on site, on the road, planned, asked, or not asked yet, plus the date it is needed by (two working days before the phase starts, in red once passed).

**Depot trips.** «Lëvizje depoje» on the board plans HYRJE_NE_DEPO (from a Furnitor, or from a customs release) and MES_DEPOVE. They are loaded and received on the same phone screens.

- From a Furnitor, the goods enter stock (IN) at receipt.
- From customs, Stoku → Doganor counts them in.
- Between depots the stock does not change, because the app keeps one stock per product.

**Money.**

- Carriers are Furnitorët of type «transport & shpedicion». The vehicle list picks them, and a vehicle cannot be tied to any other kind of supplier.
- ACE's own vehicle gets a rate per km. The site profile holds the distance from the depot, and the plan proposes rate × km × 2.
- One truck can serve two projects: a delivery joins a planned trip («Bashkoje me TR-…» on the plan page). The cost is then split by pallets in every cost view, and the second site must also say «Gati».
- Erza matches a carrier's bill from Financa to its closed trips in «Faturat e transportuesve», and sees the difference (the net bill minus the confirmed prices).

**Checks on the request.**

- **Too much on site:** a warning when the delivery would leave more than about **two weeks** (12 working days) of work on site. The rate per day is the project's quantity spread over the phase's planned working days.
- **Ground permit:** a warning when the project has an M2 «Lejohet ndërtimi» permit step that is not done yet. The plan page shows it too.

**The maker's lines.** The packing form takes up to six handling lines and the link to the maker's manual. The loading and receiving screens and the delivery note show them, and fall back to the general lines when a product has none.

**The roof.** The plan takes the crane's hours beside the truck's window and refuses hours that do not overlap the window. The driver message and the papers carry them.

**The field reporter** (FIELD_WORKER, phone + PIN):

- On `/raportuesi` the reporter sees «Materiali që vjen» for the trips to the own site, can tap «Gati për pranim», and receives at `/raportuesi/transporti/:id/prano`.
- The reporter gets no prices and cannot open other sites, the board or the project tab.
- The engineer can now pick a field reporter as the site's receiver.

**DUD.** A trip from customs shows the release's DUD numbers on the plan page, the board, the trip page, the papers and the driver message.

Tests: `test/integration/transporti-follow.int-spec.ts` (8 cases, including the field reporter's access).

## Added on 4 December (the second audit, 18 points)

A second check of the material against the code, from both the written
spec and the ten boards.

**Rule 5 now counts from the day the phase runs out.**
- Before, the "needed by" date was two working days before the phase *starts*. Now it is two working days before the phase *runs out* of material.
- How long the material lasts: what is on site, less the panels already mounted (Terreni tables and strings), at the phase's daily pace (`runsOutDay`, `workingDaysAfter` in `shared/transporti-load.ts`).
- When a running phase is already out, the app proposes the next working day.
- The request page checks against this day too.
- «Hapi tani» now ends with "Pa to, faza 7.4 ndalet …".

**Photos are required.**
- **At loading:** the two photos, every time (L2 step 4). A delivery needs NGARKESA and RRIPAT; a return needs KTHIM and RRIPAT. Both the server and the screen check this.
- **At receipt with damage:** at least one photo of the damage (PALETA or PANELET), so a claim is not lost (§6).
- **«Kthe material»:** needs a photo when material goes back. The photo sits on the request (`TransportPhoto.requestId`) and moves to the trip when the request is planned.

**Field reporters can ask for a return** for their own project: membership comes from `TerreniMember`.
- The page is `/raportuesi/transporti/projekti/:id/kthe`.
- The button «Kthe material» is on their home.

**A trip from a supplier straight to the site:**
- `TransportRequest.fromSupplierId`; on the request page it is the third choice, «Furnitori, direkt».
- Nothing is reserved in the depot and loading takes nothing out of it (`reservedTransportLineWhere` skips these requests).
- A truck carries either depot material or one supplier's material, never both.

**Rule 6, joining trips:**
- The plan page offers to join another delivery to the same site from the same depot, not only a return.
- Trucks already planned to the same site are listed first, marked "i njëjti objekt" and "dita që duhet".
- On the board, the «Bashkoje me …» chip also appears for deliveries on the same site and day.
- A full load (20 pallets or 20 t) of a product that is waiting at customs for this site gets the proposal «direkt nga dogana».

**No lifting equipment on site:** the check now says "kamion me vinç, ose një ditë tjetër".

**Days at customs:**
- The «Pret zhdoganimin» pill shows how many days the goods have waited, on the board, the project tab and the request page.
- Data: `customsRelease.waitingSince`.

**Doganor and Transporti are joined.** Stoku → Doganor, step 5 of a site release:
- With Transporti on, step 5 shows «Zhdogano dhe dërgo», which opens the request page with that release chosen (`?dogana=ZHD-…`).
- Once the release has a request, it shows the request number and a link to the plan.
- Once it has a trip, it shows the trip's state and «Ndjekja e dërgesës», which opens the trip page.
- Data: `GET /transporti/dogana/:number`.
- The customs steps themselves still run on the customs module's mock, as before.

**Stoku shows five places per product.** The product page has a «Ku është materiali» card: Doganor · Depo (which) · Në rrugë (which trips) · Në objekt (which projects) · Dëmtuar. Data: `GET /transporti/vendet/:productId`.

**Stock between depots.** Stock is still kept per product, in one depot.
- When a «Mes depove» trip moves the whole stock of a product, the product's depot changes to the new one.
- When it moves only part, no stock changes: a split per depot needs the stock module to keep quantities per depot.

**Money:**
- The project's **Paratë** tab shows the transport cost panel: budget, spent, left, forecast, by kind of vehicle.
- **Financa → Faturat** shows the carrier bills, for matching from there too.
- The cost panel adds the forecast: "Mbetet €420 · pas KR-118 rreth €260". It uses the vehicle the app proposes, at the route's price, then the km rate, then the usual price.
- The cost is split by kind of vehicle (kamion me vinç, rimorkio, kamion, furgon), not by vehicle name.

**Price per route:** each vehicle can have a price to a given site, `TransportRoutePrice`.
- It is set in «Automjetet» and wins over the km rate and the usual price, when planning and in the forecast.
- Only who sees prices sees it.

**Delivery notes** are listed in the project's **Dokumentet** tab, each linking to its printable page.

**The driver message** can be sent from the plan: «Dërgo me SMS» (with the driver's number) or «Dërgo me Viber». Both open the phone's app with the message filled in.

**Panels mounted:** the project tab's tile shows "22 nga 32 paleta · 756 të montuara".

**Smaller changes:** the receipt button reads «U pranua».

**Tests:**
- 4 new integration tests: photos and the supplier trip; route price, cost by kind and forecast; the field reporter's return photo; the five places and the customs link.
- 3 new unit tests for the run-out day.

## Added on 4 December, second round (the third audit)

**The customs release closes with its trip.** For a «Direkt nga dogana» trip:
- «U ngarkua» marks the release's step 5 done (a `CustomsReleaseStep` row) and moves it to step 6, waiting for receipt.
- «U pranua» marks step 6 done and completes the release: status COMPLETED, `receivedQuantity` = what arrived in good condition, `closedAt`, and the receipt note.
- The five-places card counts goods on a loaded truck once, under «Në rrugë», not also as "released" under Doganor.

**Rules now also on the server:**
- Rule 3: the plan refuses a vehicle that is too small, too big for the site's access, or without a crane where the site cannot unload. The plan's checklist row for access now compares the chosen vehicle with the site.
- Rule 5: «Dërgo kërkesën» computes on the server what waits on site and the phase's pace. It warns when the material would stand more than 10 working days (was 12), and when it arrives after the phase runs out.
- The «sa paleta mund të presin» limit counts the pallets already on site too.
- A return with material needs its photo before it is planned or joined to a trip.
- Damage at receipt needs both photos, the pallet and the panels.
- Depot trips need the two loading photos too.
- A carrier must be a Furnitor of type «transport & shpedicion», for vehicles and for a typed vehicle on the plan. A typed name is matched to such a Furnitor, or refused.

**Screens:**
- «Mbyll» keeps the extra and the reason written at «E kthyer».
- The Terreni phase card's "duhet në objekt deri" date is two working days before the phase runs out, the same day the request page proposes. Requests without a phase count for the phase whose material they carry.
- The delivery note shows the receivers' phone numbers.
- A receipt with only missing pieces shows «Me mungesë»; with damage, «Me dëmtim».
- The product page in Stoku shows the packing and lets whoever may edit it change it.
- The Transporti tab is in every project, from the first stage. Before stage 3 it is not the tab that opens first.
- A field worker can tap «U ngarkua» for the own site's return.
- The handling card adds the storage line (dry, level, slope under 10°, 30 cm between boxes, Jinko). It says which products have no maker's rules yet, in which case the general lines are shown.
- «Për t'u dërguar» shows an asked, unplanned amount with "KR-… · Pret planin".
- The five-places card counts missing pieces that are not settled yet under «Në rrugë».

**The 16:00 and two-hour checks** also run when someone opens the board, «Sot» or the app (at most once a minute). A free server that slept still catches up.

**Demo data:** the carriers «Transportuesi A» and «Transportuesi B» are Furnitorë of type transport, and the return KR-120 has its photo.

**Tests:** the customs release closing and the five places during and after the trip; the return photo at plan; the depot photos; carriers as Furnitorë. 3 new unit tests for the request checks.

## Not built yet

- **Client portal** («Materiali mbërriti në objekt»): the app has no client portal yet, so there is nothing to attach it to.
- **Field reporter on a ground project:** the reporter can receive. The ground (toke) templates have no permit track, so the M2 warning shows only where an M2 step exists.
- **Delivery notes sent by e-mail:** the driver message goes by SMS or Viber (the phone's app opens). The delivery note is printed or shared as a link. Sending it by e-mail is not built.
- **Stock per depot:** a partial move between depots changes no stock. This needs the stock module to keep quantities per depot.
- **The customs steps 1–4:** they still run on the customs module's mock. From step 5 on, a «Direkt nga dogana» trip moves the release itself (see "Added on 4 December, second round").
- **Photos in production:** R2 is not set on Render, so uploads are lost when the server restarts.

## Open questions (blueprint §12)

- **Besi:** vehicles, carriers, and who loads at the depot when he is away. For now «U ngarkua» is for the stock manager, admins and owners (and a field worker for the own site's return); a depot worker without that role cannot load.
- **Erza and the accountant:** the delivery note number series (FD-YYYY-NNN for now, e.g. FD-2026-001).
- **Rroni:** the timing numbers: 16:00, two hours, two weeks (10 working days), two working days before the phase runs out. All are proposals and live in `transporti-follow.service.ts` and `shared/transporti-load.ts`.
- **Erza:** the rate per km of ACE's van, and whether bills are compared net or gross (net for now).
