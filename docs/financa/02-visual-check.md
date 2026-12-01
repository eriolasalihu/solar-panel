# Spec test 11 · Visual check against the reference screens

Date: 25 Nov 2026. Read-only: no code was changed. Status of each gap after the fixes: see the end of this file.

How: every screen was opened in the running app (web :5191, API :3011) with Playwright, as Erza (FINANCE) and as Edon (ADMIN), and compared with its page in `reference/ACE_Financa_screens.pdf` (pages 7-21). The full-page screenshots are in the session scratchpad (`vis-f-*.png` = Erza, `vis-a-*.png` / `vis-tok9-*.png` = Edon).

Pages opened: `/finance?tab=…` (all 10 tabs), the "Faturë e re" dialog (both tabs, plus one with a këst picked), `/finance/kontratat/7` (KT-2026-007, Parku solar, Gjakovë), `/finance/faturat-e-marra/14` (Alfa Solar AS-2026-0498, contested), `/finance/furnitoret/12` (Alfa Solar; the reference shows Çeliku Teta), `/finance/kredia/1`, `/projects/30?tab=money` and `/projects/33?tab=money`.

Every screen is affected in the same way by these points. They are not repeated under each page:
- No "Të dhëna demo" badge (8.0, expected).
- No `FK-/FM-/PG-` numbers. Pro-Data numbers and supplier numbers are shown instead (8.0, expected).
- Detail pages (contract, bill, supplier card, loan) show only a "← back" link and the page title. They do not show the "Financa" title and the two tab bars that the reference keeps on pages 11, 14 and 16. This is a difference (not covered by section 8).
- Tables show every row. The reference footer "9 nga 13 … · Shfaq të gjitha" is missing everywhere. This is a difference (minor).

---

## Page 7 · Pasqyra financiare (`?tab=pasqyra`)

Differences
- We show an extra card at the very top, before the month line: "Financa · 5 / Puna që pret në Financa sot", with "Shto kontratën e klientit: …" rows. It is not in the reference or in 8.1. It pushes the money cards down.
- The month shows as plain text "Nëntor 2026". The reference has a picker button with a calendar icon.
- The Banka card sub-line says "deri më 24 Nën · 2 pa lidhje". 8.1 says the sub-line should list the four accounts.
- "Projektet dhe këstet" is wider than the card at 1440 px. The columns Arkëtuar · Mbetur · Financuar nga ACE are cut off to the right and need a horizontal scroll.
- Vendimet që presin: the Faturo row's sub-line read "Gati nga me dorë nga pronari më 25 Nën" (broken wording; fixed the same day to "Gati · me dorë nga pronari më …"). Erza sees "Shiko" in place of "Faturo". No "Verifiko" row appears, perhaps because no supplier account is unverified in the data.
- Forecast: the side numbers sit above the chart, on the left, not beside it. The bars are labelled 1…13, without "J48 / 23 Nën" week names and dates, and the bars carry no amount labels. An extra line "Kufiri i sigurisë … · overdraft i lirë …" is shown.
- Marzha sipas projekteve: the "Hap projektin" button is missing. Under each project name we show the project code (PRJ-…), where the reference shows size and type ("1,22 MWp · tokë"). The margin column shows "deri sot €…" under the expected margin, where the reference shows a % under it. The note column adds "pa buxhet".

Expected by the spec
- Cards Banka / Për t'u arkëtuar / Borxhi ndaj furnitorëve / Gati për faturim, with no "me vonesë" (8.1, A-4).
- New card "Projektet dhe këstet", placed before Vendimet (8.1).
- No "Lista e pagesave" or "Mirato situacionin" rows. "Krijo faturën" becomes Faturo or Vendos (8.1, A-3).
- In Afatet e ardhshme, "pritet" rows are in a neutral colour and there are no invoice due dates (8.1, A-4).
- The "if këst 3 is 30 days late" scenario is gone. Instead we show the supplier-debt line and the "pa datë të pritur" note (8.1).
- Margin columns are Kosto deri sot and Financuar nga ACE, with the "Mbi buxhet" pill (8.1).

## Page 8 · Faturat e klientëve (`?tab=klientet`)

Differences
- The "Gati për faturim" banner lacks the reference's second line about won projects ("Projektet e fituara kanë ende €… neto pa faturuar").
- Arkëtuar card sub-line says "Viti 2026". The reference says "Pagesat e barazuara me bankën".
- Table: we add a "Veprimet" column. The client/project column is narrow and wraps names over 3-4 lines. Partly paid rows have no "paguar €…" sub-line under the status. No PDF link is visible on the rows.
- Many migrated rows show "mungon numri i Pro-Data" in the number column.

Expected by the spec
- The "Me vonesë" card becomes "Pa faturuar nga kontratat" (8.2).
- Ageing card is renamed "Sa kohë presin", with buckets 0-30 / 31-60 / 61-90 / mbi 90 in one neutral colour (8.2).
- No "Me vonesë" filter. The "Afati" column becomes "Pritet" (8.2, A-4).
- The banner's "Krijo faturën" becomes Faturo for owners, or "pret vendimin e pronarit" (8.2, A-3).
- "Pa këst" pill and "Shëno të paguar" action (8.2).

## Page 9 · Dialog "Faturë e re"

Differences
- No separate "Projekti" field. Project and këst are merged into one "Kontrata dhe kësti" list. 8.3 keeps both fields.
- The Klienti box shows only the name. Missing: fiscal number, TVSH number, address and the "Të dhënat e faturimit të plota" pill.
- No "Ngjarja: …" helper under the këst.
- "E mbetur në këst" sits above the amount field. In the reference it is below.
- "Faturë pa kontratë" tab: "Projekti (opsional)" and "Klienti *" are present.

Expected by the spec
- Upload box moved to the top (8.3-1).
- No "Numri i brendshëm". "Numri zyrtar (Pro-Data)" is required (8.3-3).
- "Afati i pagesës" becomes "Data e pritur (opsionale)", with the help text (8.3-4).
- Buttons are Anulo / Ruaj faturën, with no draft (8.3-6). The "Mungojnë" note is shown (8.3-7).
- The blue line "Pas kësaj fature mbeten …" is present once a këst is picked (8.3-5).

## Page 10 · Faturat e marra (`?tab=faturat`)

Differences
- The status strip steps are boxes "1. E re 0" with no description line and no arrows between them. The reference has a sub-text per step ("Asistenti e lexoi", …).
- Bills closed with a credit note show the status "Mbyllur me notë kreditore", which is not one of the five strip steps.
- The filter row overflows: the "Kompania 12" pill is cut by the search box. We add a "+ Pa PDF" button and filter.
- The banner button is "Ngarko faturën" instead of "+ Faturë e marrë".
- Përputhja is shown as plain text ("Pa krahasim", "Çmimi i fundit / diferencë €…"), not as pills.
- The Furnitori column shows only the name. It has no description line under it ("Kabllo DC 6 mm² · 42,000 m").

Expected by the spec
- Cards are Fatura të marra / Borxhi ndaj furnitorëve / Të kontestuara / Avans i dhënë (8.4).
- Five-step strip and new filters (8.4).
- "Ku shkon" column. No "Afati", retention or "Në listën e pagesave" (8.4, A-4, A-5).
- Footer line "Pagesat bëhen sipas furnitorit…" (8.4).

## Page 11 · Faturë e marrë · kontrolli (`/finance/faturat-e-marra/14`)

Differences
- Extra: a red "Kontestuar" banner under the title, an "Anulo" header button, and a "Notat kreditore" card.
- Step strip: no who/when lines under the steps ("Erza · 10 Nën 09:12", "11 fusha").
- Dokumenti: an empty grey box. There is no preview, no "Fatura e furnitorit · PDF, 1 faqe" line and no "no file" message, although the "Hap" button is there.
- Të dhënat e lexuara: no field carries a "lexuar" or "kontrollo" mark, although the subtitle says they do. The helper lines are missing ("Gjetur në regjistër…", "Nuk ka dublikatë", "I njëjtë me llogarinë e verifikuar"). Amounts are split over 3 rows. "Erdhi më" and "Përshkrimi" are extra.
- Përputhja: the summary pills ("Sasia përputhet / Pranimi përputhet / Çmimi nuk përputhet") are missing. The columns are Rreshti · Krahasuar me · Pritej · Në faturë · Diferenca · Rezultati, with one generic "Krahasuar me" column. 8.5 asks for one column per source compared: Porosia/proforma · Pranimi në Stoku · Çmimi i fundit · Fatura · Diferenca.
- Order: Historiku is a full-width card at the bottom, newest first. In the reference it is a right-hand card next to the note, oldest first.
- Data: the history shows "Shënimi i Erzës u ruajt" by Edon. The seed wrote it as Edon.

Expected by the spec
- No "Miratimi" or "Pagesa" steps. "Vendimi" is added (8.5).
- No due date in the data. "Ku shkon" replaces "Projekti dhe kategoria" (8.5).
- "Përputhja 3-fishe" is renamed "Përputhja", with tolerance from settings (8.5).
- "Propozimi i asistentit" becomes "Shënimi i Erzës" (8.5).
- "Kërko notë kreditore" and "Prano diferencën" are visible to all and enabled only for owners. Verified: disabled for Erza, enabled for Edon (8.5, A-3).

## Page 12 · Pagesat & Banka (`?tab=pagesat`)

Differences
- Order and position: the reference has the payment list as the full-width first block. We moved "Pagesat e planifikuara" to the bottom of the narrow right column, under Kredia and Overdrafti. 8.6 says to keep the table's place and look.
- "Pagesat e planifikuara" is a compact list with no column headers. The four columns of 8.6 (Përfituesi · Për çfarë · Data ose muaji · Shuma) are not there as columns.
- "Pagesat sipas furnitorit" sits inside the left column, not full width under both columns. It has no "+ Shto pagesë me dorë" button: its text says manual payments are added on the supplier card.
- The bank block is split into two cards, "Banka nga Pro-Data" and "Linjat e bankës". The line list opens filtered to "Pa lidhje".
- The NLB, PCB and Paysera cards show a balance with the sub-line "ende pa import" and no "deri më …" date. A-7 says every bank number shows how fresh it is.
- The Kredia link says "Shih planin" instead of "Hap planin e amortizimit". We add a "Kredi e re" button.

Expected by the spec
- One card per account (RBKO, NLB, PCB, Paysera) plus Linja pa lidhje. No USD or Arka (8.6, A-10).
- No checkboxes, "Mirato listën" or two-owner rule. Footer line about no deadlines (8.6, A-3).
- "Barazimi me bankën" becomes "Banka nga Pro-Data", with Lidh only on unlinked lines (8.6).
- Arka becomes Kredia. Valuta becomes Overdrafti (8.6).
- The new Kredia page exists at `/finance/kredia/1` (8.6, no reference page).

## Page 13 · Kontratat (`?tab=kontratat`)

Differences
- Extra card "Projekte pa kontratë · 5" between the cards and the filters. It scrolls inside itself and cuts its last row.
- The filter pills overflow: "Sigurim" is cut by the search box. "Sigurim" is an extra type.
- The "Afati i radhës" column is replaced by "Këstet" ("n nga m këste të paguara"), or "Skadon …" for non-client contracts.
- "Alarmet e kontratave" card is missing. No component exists for it. 8.7 keeps one alarm 30 days before `ends_on` or a guarantee's expiry. The card "Në 30 ditët e ardhshme · 6" only counts them.
- "Garancitë bankare" block: no component exists at all, so it cannot show even when a guarantee is recorded.

Expected by the spec
- "n nga m këste të paguara" for client contracts (8.7).
- Guarantees are shown only when one is recorded (D-8).
- No 14- or 7-day alarms (8.7).
- No "me vonesë" text (A-4).

## Page 14 · Kontrata · detaj (`/finance/kontratat/7`)

Differences
- Header buttons are reversed. The reference has "Shto aneks" first and "Kontrata e nënshkruar" second. We show "Kontrata e nënshkruar" first and the primary "Shto aneks" second.
- Kushtet kryesore: we show Klienti, Nënshkruar, Skadon, TVSH, Vlera me TVSH and a free note. Missing from the reference: "Afati i dorëzimit", "Penali për vonesë" and "Garancia e punimeve" (warranty appears only in the free note).
- Dokumentet: there is no "Mungon" row for an expected but missing document. The assistant button covers the row's "Hap" link.
- Extra: a full-width "Historiku" card (8.7 keeps history, so this is fine). Owners also see a "Shëno gati" button on planned rows.
- The middle "Garancitë bankare" card is absent, since there is no component for it.

Expected by the spec
- Plan columns are Kësti · Pjesa · Shuma me TVSH · Sinjali ("erdhi …") · Data e pritur · Statusi · Fatura, with the "100% · përputhet me kontratën" pill (8.7).
- The "Krahasimi me kontratat e furnitorëve" block is removed (8.7).
- No "Afati i pagesës" in terms. No "afati 27 Nën" on rows (A-4).

## Page 15 · Furnitorët (`?tab=furnitoret`)

Differences
- The 4 summary cards are missing: Furnitorë aktivë · Detyrime të hapura · Parapagime te furnitorët · Llogari për verifikim. 8.8 does not remove them.
- The type filter pills are missing (Prodhues jashtë vendit · Furnitor vendor · Nënkontraktor · Transport & doganë · Shërbime · Qira).
- The "Llogaria bankare" column (E verifikuar / Ndryshim në pritje) is missing. There is no account status anywhere in the list.
- Columns Shteti, Valuta, Kushtet e pagesës and Blerë 2026 are gone. The type line under the name is "—" for many suppliers.
- The search box moved to the left under the switch.

Expected by the spec
- Borxhi first, then Fatura · Nota kreditore · Pagesa · Kontestuar · Pagesa e fundit, sorted by debt (8.8).
- The Furnitorët | Klientët switch is kept (8.8).
- No Valuta (A-10). No "Kushtet e pagesës" terms (A-4, arguably).

## Page 16 · Furnitori · kartela (`/finance/furnitoret/12`)

Differences
- Header buttons are "Pagesë me dorë · Notë kreditore · Krahaso me Pro-Data". The reference has "Porosi e re · + Faturë e marrë".
- Extra: 4 cards (Borxhi · Fatura · Nota kreditore · Pagesa).
- Kartela: one signed "Shuma" column instead of separate Detyrim and Pagesë columns. No "Përshkrimi" column with the project line. No closing row "Detyrimi i hapur sot". No "Shkarko" button.
- Manual payments are labelled "Pagesë · me dorë" with the text "Pagesë me bankë". The two labels contradict each other.
- Layout and order: the reference has a right column with Të dhënat on top, then Llogaritë bankare. We put Llogaritë bankare (left) and Të dhënat fiskale (right) under the kartela. Të dhënat lacks "Kategoria e paracaktuar" and the TVSH rate. It adds Lloji, Shteti, Emri në Pro-Data and Statusi.

Expected by the spec
- Running balance with "Mbuluar" and the note that it is only a calculation. "Krahaso me Pro-Data" (8.8).
- Accounts show "verifikuar më … nga …". There is no blocked-change approval, and the warning text is kept (8.8).
- "Vlerësimi" and "Kontratat dhe porositë" are removed, since Stoku has no orders (8.8).
- No "Kushtet e pagesës" (A-4).

## Page 17 · Dokumentet (`?tab=dokumentet`)

Differences
- The "Projekti" and "Muaji" filter buttons are missing.
- The "Projekti" and "Ngarkoi" (who uploaded) columns are missing.
- "Lloji dhe lidhja" shows "1 lidhje" instead of the linked record (e.g. "KT-2026-004"). We add a "Veprimet" column with "Anulo".
- Mungojnë rows all have "Hap". The reference has "Ngarko" or "Kërko faturë". The card scrolls inside itself and cuts its rows.
- Si ruhen: the "Afati i ruajtjes · të paktën 6 vjet" row is missing. We add "Lidhja e skedarit · skadon pas 12 orësh".
- Data: some files are named just "2026.pdf".

Expected by the spec
- The type list matches 8.11 exactly. "Mungojnë" covers invoice without PDF, bill without file, contract without signed file and loan without plan (8.11).
- No delete, only "Anulo" with a note (8.11, A-8).

## Page 18 · Shpenzimet (`?tab=shpenzimet`)

Differences
- Everything on the reference page beyond the live screen: 3 of 4 cards, filters, the "Paguar nga" and Projekti columns, document pills, Gjendja, "Sipas kategorisë" and "Rimbursimet".
- The live screen has a red "x" action per row (delete?). This may conflict with A-8 if it really deletes.

Expected by the spec
- Not rebuilt. It stays as the live app inside the new tab bar (8.10, D-6).

## Page 19 · Rrogat (`?tab=rrogat`)

Differences
- Everything on the reference page beyond the live screen: the status flow, "Shfaq shumat", "Mirato rrogat", "Si llogaritet" and "Muajt e fundit".

Expected by the spec
- Not rebuilt (8.10, D-6). Per-person amounts are visible to the owners and Erza only (A-11). Edon sees them. The "Mirato rrogat" approval is gone (A-3).

## Page 20 · TVSH & Mbyllja (`?tab=tvsh`)

Differences
- No date badge per row ("15 Dhj" tile). The date is a sub-line, with a "pas N ditësh" pill.
- All open rows are green (20+ days left). Amber and red were not visible in this data.

Expected by the spec
- Only "Kalendari tatimor" with "Shëno të kryer", plus the quiet card "TVSH-ja dhe mbyllja e muajit bëhen në Pro-Data." (8.9, D-6).
- No TVSH view, month-end checklist, Pro-Data comparison or top cards (8.9).

## Page 21 · Projekti · Paratë (`/projects/:id?tab=money`)

Differences
- **The Paratë tab is not offered for projects in phase 5 (Kyçja & dorëzimi).** `config/projects.ts` has `skipStages: [5]`. `/projects/30?tab=money` (HANDOVER) shows the Dokumentet tab, and the tab list is Terreni · Dokumentet · Problemet · Historiku. This applies to 5 of the demo projects, including those with the last këst still open. Project 33 (INSTALLATION) shows the tab.
- No "Hap te Financa" button.
- The "Paratë e projektit / Pozicioni sot" cash card is missing (arkëtuar − paguar, with in/out lines).
- "Puna dhe shërbimet" is a list of bills, not a table with column headers.
- The cards are on two rows (3 + 2), with an empty gap on the second row.

Expected by the spec
- Top cards are Kontrata · Faturuar · Arkëtuar · Kosto deri sot · Financuar nga ACE. The "Marzha e parashikuar" card becomes the Marzha card, with both numbers and the sentence (8.12).
- The këste are shown as a strip (8.12).
- Costs are split into Materiali (budget · issued · left) and Puna dhe shërbimet, with no "I paguar" column (8.12, 6.5).
- The "Paralajmërime" card is reduced to the one Terreni-vs-invoiced warning, shown only when it applies (8.12). The code exists. It did not show for project 33.
- The tab sits inside the existing project page rather than as a separate full page. The spec says not to redesign Projektet (scope).

---

## Real gaps worth fixing (most important first)

1. **Paratë is hidden for projects in phase 5** (`skipStages: [5]` for `money` in `apps/web/src/config/projects.ts`). Owners cannot see a project's money at handover, when the last këst is open.
2. **Bill check, Përputhja table** (8.5): one generic "Krahasuar me" column instead of a column per source (Porosia/proforma · Pranimi në Stoku · Çmimi i fundit · Fatura · Diferenca). The match-summary pills are also missing.
3. **Pagesat & Banka layout** (8.6): "Pagesat e planifikuara" lost its place (full width, top) and its four columns. "Pagesat sipas furnitorit" is not full width and has no "+ Shto pagesë me dorë" button.
4. **Bank freshness** (A-7): NLB, PCB and Paysera show balances with "ende pa import" and no "deri më …". The Pasqyra Banka sub-line does not list the four accounts (8.1).
5. **Contract alarms** (8.7): there is no "Alarmet e kontratave" card. There is no "Garancitë bankare" component at all, for the list or the detail (needed once a guarantee is recorded, D-8).
6. **Furnitorët list** (page 15): the 4 summary cards, the type filters and the per-supplier bank-account status ("Pa verifikuar") are missing from the list.
7. **Bill check, "Të dhënat e lexuara"**: no "lexuar" or "kontrollo" marks and no helper lines. The Dokumenti preview is a blank box with no message.
8. **Detail pages lose the Financa header and tab bars** (bill, contract, supplier, loan). The reference keeps them.
9. **Pasqyra**: an extra "Financa · 5 / Puna që pret" card sits above the month picker. The "Projektet dhe këstet" table overflows at 1440 px. The Faturo row reads "Gati nga me dorë nga pronari".
10. **Kartela** (page 16): no Detyrim/Pagesë split, no Përshkrimi column, no "Detyrimi i hapur sot" closing row and no Shkarko. Manual payments are mislabelled "Pagesë me bankë".
11. **Faturë e re**: the Projekti field is merged into the këst list. The Klienti box lacks fiscal details and the "të plota" check.
12. **Dokumentet**: the Projekti and Muaji filters, the Projekti and Ngarkoi columns and the linked record number are missing. The "6 vjet" retention row is missing.
13. **Overflowing filter rows** on Faturat e marra ("Kompania") and Kontratat ("Sigurim"). Inner-scroll cards cut their last row (Kontratat "Projekte pa kontratë", Dokumentet "Mungojnë").

---

## Status after the fixes (26 Nov 2026)

All 13 gaps are fixed (see `01-build-report.md`, checkpoint 7). The detail-page header point at the top of this file is fixed too (gap 8).

| Gap | Status |
|---|---|
| 1 · Paratë in phase 5 | Fixed: the tab shows in every phase |
| 2 · Përputhja columns and pills | Fixed |
| 3 · Pagesat & Banka layout | Fixed |
| 4 · Bank freshness, Banka card | Fixed |
| 5 · Contract alarms, guarantees | Fixed (new table, migration `20261126090000`) |
| 6 · Furnitorët cards, filters, account status | Fixed |
| 7 · "lexuar/kontrollo", Dokumenti preview | Fixed. The marks appear only on bills saved after reading a file; none of the local bills has one yet |
| 8 · Detail pages keep the Financa header | Fixed |
| 9 · Pasqyra card order, table width | Fixed |
| 10 · Kartela | Fixed |
| 11 · Faturë e re | Fixed |
| 12 · Dokumentet | Fixed |
| 13 · Overflowing filters, cut cards | Fixed |

Page 21 extras are also done: "Hap te Financa", the "Pozicioni sot" card, Puna dhe shërbimet as a table, and the 3 + 2 cards.

Still different on purpose: no "Të dhëna demo" badge, Pro-Data numbers instead of `FK-/FM-/PG-`, and an "Anulo" action column where the reference has none.
