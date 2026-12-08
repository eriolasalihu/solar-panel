# ACE Solar · Profili i punonjësit + Pushimet dhe mungesat
## Build specification for Claude Code — v1.1 (8 Dec 2026)

You are adding one thing to the ACE Solar admin app:

**Profili i punonjësit**: one page per person, opened from Struktura e kompanisë. A header and six tabs. One of the tabs is **Pushimet dhe mungesat**: the leave counters, a calendar and the history of that person, plus the dialog **Shto mungesë**.

**There is no new page and no new item in the side menu.** Leave and absences live inside the profile and open from it.

Nothing like this exists in the app today. Your job is to add it **without changing how any other page works**, except the small links listed in section 10.

Read this whole document before writing code.
- Where this document and the existing code disagree on *how* something is built (stack, naming, patterns, components), **the existing code wins**.
- Where they disagree on *what* the profile contains and how it behaves, **this document wins**.
- Where this document and the reference screens disagree, **this document wins**.
- If you are unsure, stop and ask.

---

## 0. Inputs (put them in `docs/profili/`)

| File | What it is | How to use it |
|---|---|---|
| `PROFILI-SPEC.md` | This document | The source of truth |
| `reference/ACE_Profili_UI_v2.pdf` | The new screens, 7 boards, exported from the design canvas https://claude.ai/artifact/XvDFiSmA9REoYuUuEgujea | Reference for **layout, order and wording**. Not a source of CSS |
| `reference/ref-1-pushimet.png`, `ref-2-shto-mungese.png`, `ref-3-profili.png` | The three reference images the screens were built from | Look and spacing |
| `reference/ACE_Profili_v1_logjika_dhe_UI.pdf` | The first proposal, 7 pages | Pages 1–2: the logic. Page 3: Struktura e kompanisë with the link. Pages 6–7: the two phone screens. Pages 4–5 (one long page) are **replaced** by the tabs |
| `reference/ace-profili-i-punonjesit-blueprint-v1.md` | The blueprint behind the first proposal | Background. This spec already contains what you need from it |

**About the screens.** Use the app's existing tokens and components (sidebar, top bar, cards, tabs, pills, tables, dialogs). Do not copy CSS from the canvas. Every personal value on the screens is demo data: surname, birth date, address, phones, salary, bonuses, leave days, degree, certificates.

Terminology: *pushim vjetor* = annual leave · *pushim mjekësor* = sick leave · *leje personale* = paid special leave (wedding, birth, death in the family, blood donation) · *pa pagesë* = unpaid day · *mungesë* = any absence · *aneks* = contract annex · *Pro-Data* = the accounting software where payroll is done.

People: Edon and Vigan (owners, the only admins) · Erza (finance) · Rroni and Agoni (engineers) · Besi (logistics and stock).

---

## 1. Mission and scope

**The mission in one sentence:** everything about a person in one place, private by default, and nobody counts days by hand.

### In scope
1. The profile page with six tabs (section 4 and 8).
2. The tab Pushimet dhe mungesat with its calendar, the dialog Shto mungesë, and the leave request on the phone (section 8).
3. The data model in section 5 and the leave engine in section 6, with tests.
4. Roles and rights (section 9), links to other pages (section 10), reminders (section 7), settings (section 11).

### Out of scope (do not build, do not touch)
- Payroll, net pay, tax or pension calculations. Pro-Data does that.
- Performance reviews, disciplinary notes, hour-by-hour attendance, company equipment.
- Any medical detail. Sick leave is the days plus an optional doctor's paper. **No diagnosis field anywhere.**
- Redesign of Struktura e kompanisë, Përdoruesit, Sot, Pasqyra or Financa beyond section 10.
- Dark mode work and n8n workflows.
- **Certifikata «Ndihma e parë»** (Eriola, 8 Dec 2026): not built. It is not seeded, not shown as demo, not in `required_certificates`. Certificates in general (section 8.2, phase 3) stay.

---

## 2. Phase 0 — Discovery (mandatory, before any change)

1. Find how people exist today: the table behind Struktura e kompanisë, the users table behind Përdoruesit, and how the two are linked (an earlier audit found people and users are not always the same record; Erza appears "pa llogari").
2. Find the pieces you must reuse: auth and roles, access rules, the audit trail, notifications, tasks in Sot, the "Kërkon vendimin tënd" block on Pasqyra if it exists, the AI assistant tools, file upload and **where files are stored**.
3. **File storage check.** An earlier audit reported that uploads are lost when the server restarts. Contracts and ID copies must not sit on storage that loses files. If uploads are not on durable object storage, say so and propose the fix as step one.
4. Find how the app does a detail page with tabs, a modal form, a month calendar (Takimet has one) and the phone layout with the bottom tab bar.
5. Write `docs/profili/00-discovery.md`: the stack, what exists, tables and files you will touch, migrations, how a person record maps to a profile, and your open questions.
6. **Stop and wait for approval.** No migration, no dependency, no file change before that.

---

## 3. Rules

### A. Product rules (none is optional)
- **A-1 One fact lives in one place.** The profile shows tasks, projects, roles and platform access live from the app. It never stores a copy.
- **A-2 Nothing is overwritten.** A salary change, a new contract, an annex, a bonus and an absence are new rows with a date and the name of who approved. Old rows stay.
- **A-3 Private by default.** Each tab has its own audience (section 9), enforced in the API, not only in the UI.
- **A-4 The salary opens hidden**, for owners too. It shows after "Shfaq" and hides again when the page is left. The same on the overview row "Paga bruto € ••••".
- **A-5 The app counts, people do not.** Working days, balances, deadlines and "edhe N ditë" are always computed by the engine (section 6), never typed.
- **A-6 Warnings, not blocks.** A late request, a request above the balance or a task that falls in the leave days shows a warning. An owner can still approve.
- **A-7 Sick leave needs no approval.** It is recorded and the owners are told.
- **A-8 Nothing is deleted.** A wrong record is cancelled with a note. A person who leaves ACE gets status "Larguar"; the profile stays.
- **A-9 The personal number and the bank account are stored encrypted and shown masked** (last 4 digits).
- **A-10 The assistant follows the same rights.** It answers a salary or leave question only for someone who may see that tab.
- **A-11 Legal numbers are settings, not constants** (section 11). They come from summaries of the Kosovo Labour Law and are not yet confirmed by the accountant.

### B. Additive and safe
- B-1 Back up the database before the first migration and say where the backup is.
- B-2 No destructive migration and no deletion of files or data without an explicit OK in the chat.
- B-3 Build behind a feature flag `EMPLOYEE_PROFILE`. With the flag off, the app works exactly as today.
- B-4 Access rules use the app's existing mechanism. Every new table gets rules and role tests. Salary, personal data and documents get their own stricter rules.
- B-5 Files are served only through authorised, expiring links. No secrets in git. No test against production data.
- B-6 Money is stored as integer cents.

### C. Process
- C-1 Work on a branch `feat/employee-profile`. Small commits that build and pass tests.
- C-2 Checkpoints that need Eriola's approval: the discovery note, the migrations, the end of each phase in section 12, and before the flag goes on in production.
- C-3 All UI copy in Albanian with correct ë and ç; take the strings from the reference screens and from section 8. Code, comments and commits in English.
- C-4 Dates in the UI as `28 shkurt 2027`, short form `28 Shk 2027`. Amounts as the live app writes them.

---

## 4. Structure

### 4.1 Where it lives

| Place | What changes |
|---|---|
| Sidebar | **No change.** No new item |
| Struktura e kompanisë | The name on every card is a link to the profile. The side panel keeps the tasks and gets two small facts (Pushim i mbetur, Kontrata deri) and the button **Hap profilin**. A person who is away shows the pill "Në pushim deri 9 Dhj". Reference: v1 PDF page 3 |
| Profili i punonjësit (new) | Header and six tabs. Breadcrumb: Struktura e kompanisë › Agon Krasniqi |
| Llogaria → Profili (existing) | Opens the same page for the logged-in person |
| Phone → Profili im | The same profile as a list of blocks that open, with the buttons **Kërko pushim** and **Jam i sëmurë**. Reference: v1 PDF pages 6–7 |

### 4.2 Tabs

| # | Tab | Holds | Phase |
|---|---|---|---|
| 1 | Përmbledhje | Four cards: Punësimi dhe kontrata (short) · Të dhënat personale (short) · Pushimet dhe mungesat (ring) · Kërkon vëmendje | 1, ring in 2 |
| 2 | Profili personal | Të dhënat personale · Kontakti në rast emergjence · Arsimi dhe kualifikimet | 1, certificates in 3 |
| 3 | Punësimi | Kontrata with its files · Përgjegjësitë · Puna në platformë (live) | 1 |
| 4 | Pushimet | Four counters · the calendar · the open request · Historiku | 2 |
| 5 | Paga dhe bonuset | The agreed salary, hidden by default · Ndryshimet e pagës · Bonuset | 3 |
| 6 | Dokumentet | The checklist of papers with "5 nga 6" | 1 |

A tab the viewer may not see is **not rendered** (no greyed tab, no empty state).

### 4.3 Routes
Follow the app's routing convention. Suggested: `/struktura/:personId` (Përmbledhje) · `/struktura/:personId/personal` · `/punesimi` · `/pushimet` (`?year=` and `?month=`) · `/paga` · `/dokumentet` · `/profili` (own profile).

### 4.4 Layers
1. **Storage**: the tables in section 5 and the file store.
2. **Engine**: pure functions for everything in section 6. They take rows and return numbers. No database access inside them.
3. **Screens**: read from the engine. Never recompute a balance in a component.

---

## 5. Data model

Map each table to what already exists; add a table or a column only when there is none. Every table has `id`, `created_at`, `created_by`, `updated_at`, `updated_by` and soft cancel (`cancelled_at`, `cancelled_by`, `cancel_note`).

| Table | Fields | Notes |
|---|---|---|
| `employees` (extend the existing person record) | `first_name`, `last_name`, `position`, `department`, `reports_to_id`, `status` (aktiv / larguar), `work_phone`, `work_email`, `photo_file_id`, `user_id` (nullable) | "Në pushim" is not stored; it is computed from absences. A person can exist without a login |
| `employment_contracts` | `employee_id`, `type` (pa_afat / me_afat / pune_specifike), `number`, `signed_on`, `starts_on`, `ends_on` (nullable), `probation_ends_on` (nullable), `hours_per_week`, `workplace`, `notice_days`, `file_id`, `kind` (contract / annex), `note` | A new contract or annex is a new row. The current contract is the latest non-cancelled row of kind `contract` |
| `job_duties` | `employee_id`, `position` (order), `text` | Four to six lines, written by an owner |
| `leave_entitlements` | `employee_id`, `year`, `annual_days`, `extra_days`, `extra_reason`, `carried_over_days`, `carry_deadline` | Created by the engine at the start of each year; an owner can raise `annual_days`, never below the legal default |
| `absences` | `employee_id`, `kind` (vjetor / mjekesor / leje / pa_pagese), `leje_reason` (martese / lindje / vdekje / dhurim_gjaku, only for `leje`), `from_on`, `to_on`, `excluded_dates` (list), `working_days` (computed, stored at save), `state` (kerkuar / aprovuar / refuzuar / anuluar), `requested_by`, `requested_at`, `decided_by`, `decided_at`, `covered_by_id` (nullable), `note`, `file_id` (doctor's paper) | No diagnosis field. `excluded_dates` holds days the user unticked in the dialog |
| `salary_records` | `employee_id`, `gross_cents`, `from_on`, `reason`, `approved_by`, `annex_file_id` | The current salary is the latest row with `from_on` ≤ today |
| `bonuses` | `employee_id`, `paid_on`, `amount_cents`, `reason`, `approved_by` | |
| `pay_details` | `employee_id`, `method` (banke / tjeter), `bank`, `account_encrypted`, `account_last4`, `pension_employee_bp`, `pension_employer_bp` | |
| `education` | `employee_id`, `degree`, `field`, `school`, `year`, `file_id` | |
| `certificates` | `employee_id`, `name`, `issued_on`, `expires_on` (nullable), `file_id`, `confirmed_by`, `confirmed_at` | The employee adds, an owner confirms |
| `personal_details` | `employee_id`, `legal_name`, `born_on`, `personal_no_encrypted`, `personal_no_last4`, `address`, `private_phone`, `private_email`, `emergency_name`, `emergency_relation`, `emergency_phone` | One emergency contact only |
| `employee_documents` | `employee_id`, `kind` (kontrate / aneks / leternjoftim / diplome / deklarate_primare / certifikate / raport_mjeku / tjeter), `file_id`, `uploaded_by`, `uploaded_at`, `linked_type`, `linked_id` | One row per file. The required list per person gives "5 nga 6" |
| `public_holidays` | `on_date`, `name` | Seeded per year from Kosovo's official calendar; an owner confirms the list each January |
| Audit trail (existing) | who, what, when | Every create, change, decision and upload. Shown as "Shiko historikun" |

---

## 6. Logic (the engine)

### 6.1 Working days
`working_days(from, to, excluded) =` days from `from` to `to` inclusive that are Monday–Friday, not in `public_holidays`, and not in `excluded`. Stored on the absence at save, and recomputed if the holiday list changes before the leave starts.

### 6.2 The annual entitlement
- Default `annual_days` = `leave_annual_days` (20).
- `+1` day for every full 5 years since the first contract's `starts_on` (`leave_seniority_step_years`).
- `extra_days` (mother of a child under 3, single parent, disability: 2 days) are typed by an owner with a reason. The app does not ask why.
- First year: before 6 months of work, `1.5` days for each full month worked; from 6 months, the full entitlement.
- An owner can give more than the result, never fewer.

### 6.3 Balances for a person and a year
| Number | Formula |
|---|---|
| Vjetor · të përdorura | Σ `working_days` of absences `kind = vjetor`, `state = aprovuar`, in the year |
| Vjetor · të mbetura | `annual_days + extra_days + carried_over_days − të përdorura` |
| Mjekësor | Σ `working_days` of `kind = mjekesor` in the year, shown as "3 nga 20" (`sick_paid_days`) |
| Leje personale | Σ `working_days` of `kind = leje`, `state = aprovuar` |
| Pa pagesë | Σ `working_days` of `kind = pa_pagese`, `state = aprovuar` |
| Ditë të marra | The sum of the four |

- A request (`kerkuar`) is **not** taken from the counter. The screens show "pas aprovimit i mbeten N ditë".
- Unused annual days of a year carry over and must be used by `carry_deadline` (30 June of the next year). After that date they drop to zero with an audit row.
- Sick days that fall inside approved annual leave give the annual days back.

### 6.4 The request and its three checks
When someone picks a kind and dates, the engine returns the working days and three results, shown as short lines with a green tick or an amber mark:

1. **Balance** (vjetor only): "Ka ditë të mjaftueshme. Pas aprovimit i mbeten 5 ditë." or "Kërkon 3 ditë më shumë se sa i kanë mbetur."
2. **Notice** (vjetor only): requested at least `leave_notice_days` (15) ahead, or "Kërkesë e vonë: 6 ditë përpara."
3. **Work**: any open task with a deadline, or any field phase the person leads, that falls in those days. "Asnjë detyrë me afat nuk bie në këto ditë." or the list.

Paid special leave: the reason sets the maximum (`leje_days`: martesë 5, vdekje 5, lindje 3, dhurim gjaku 1). More days than that shows a warning.

### 6.5 States and who moves them
| Who | Action | Result |
|---|---|---|
| Employee, phone, "Kërko pushim" | vjetor, leje, pa pagesë | `kerkuar`; a row under "Kërkon vendimin tënd" for the owners |
| Employee, phone, "Jam i sëmurë" | mjekësor | `aprovuar` at once; owners are told; the doctor's paper can be added later |
| Owner, "Shto mungesë" | any kind | `aprovuar` at once, `decided_by` = that owner |
| Owner, "Aprovo" / "Refuzo" | on a request | `aprovuar` / `refuzuar`; the employee is told |
| Owner or the employee, before it starts | "Anulo" | `anuluar`, with a note |

### 6.6 "Në pushim" and "Kërkon vëmendje"
- A person is "në pushim deri D" today when an approved absence covers today; `D` is its `to_on`.
- "Kërkon vëmendje" on a profile lists only what needs a decision, newest risk first: an open leave request · a certificate that expired or expires within `cert_reminder_days` · a contract that ends within `contract_reminder_days` · probation that ends within `probation_reminder_days` · a required document that is missing · last year's days still unused after 1 May · sick days at or above `sick_warning_days`.
- "Edhe N ditë" = calendar days from today to the date.

---

## 7. Reminders

| When | To whom | Where |
|---|---|---|
| A contract ends in 60 days | Owners | Pasqyra "Kërkon vendimin tënd" and the profile |
| Probation ends in 14 days | Owners | The same |
| A certificate expires in 30 days | The employee and owners | Notification and the profile |
| Last year's days still unused on 1 May | The employee and owners | Notification |
| Sick days reach 15 of 20 | Owners | The profile only |
| A required document is missing | Owners | The profile and the Dokumentet tab |

One notification per event, not one per day. All numbers come from settings.

---

## 8. UI — screen by screen

Board numbers refer to `reference/ACE_Profili_UI_v2.pdf`. Build each screen as on its board.

### 8.0 On every profile tab
- **Top row:** breadcrumb, the search "Kërko punonjës…", the user menu. Use the app's existing top bar.
- **Header card:** initials or photo · name · status pill (Aktiv / Në pushim deri … / Larguar) · position, department, "Raporton te …" (a link to that profile) · work email and phone · buttons **Punonjësit ▾** (jump to another person), **Shto mungesë** (owners), **Ndrysho profilin** (owners).
- **Tab bar** under the header. The Pushimet tab carries a small count when a request is open. The Dokumentet tab carries "5/6" when something is missing.
- A colleague who opens a profile sees the header and nothing else, plus Përgjegjësitë and Puna në platformë (section 9).

### 8.1 Përmbledhje (board 1)
Two columns.
- **Punësimi dhe kontrata:** Në ACE që nga (with "2 vjet e 9 muaj") · Lloji i kontratës · Përfundon më (with the amber pill "Edhe 83 ditë" inside the reminder window; hidden for pa afat) · Orari · Vendi i punës · **Paga bruto € ••••** with the link "Shfaq" (opens the Paga tab; the row is absent for viewers without the right) · the contract PDF row with "Hap". Link "Të gjitha" opens the Punësimi tab.
- **Të dhënat personale:** Datëlindja · Adresa · Arsimi (degree, school, year) · Kontakti emergjent. Link "Profili i plotë".
- **Pushimet dhe mungesat:** a ring with the annual days left in the middle and used / left / total beside it; three small tiles Mjekësor "3 nga 20", Leje personale, Pa pagesë; link "Hap kalendarin e mungesave" (opens the Pushimet tab of this profile).
- **Kërkon vëmendje:** the rows of 6.6, each with a state pill and one action word that opens the right tab (Vendos → Pushimet, Ngarko → Profili personal, Përgatit → Punësimi). When the list is empty the card shows "Asgjë për të vendosur."

### 8.2 Profili personal (board 2)
- **Të dhënat personale:** Emri dhe mbiemri · Datëlindja · Numri personal (masked) · Adresa · Telefoni privat · Email privat. The employee edits address, phone and email; an owner edits all.
- **Kontakti në rast emergjence:** name, relation, phone. One contact.
- **Arsimi dhe kualifikimet:** the diploma card with "E ngarkuar" or "Mungon"; then the certificates with the pill Vlen / Skadon së shpejti / Skaduar and, on an expired one, the button "Ngarko të renë". Button "+ Shto".

### 8.3 Punësimi (board 3)
- An amber banner only when the contract is inside the reminder window: the days left, one sentence, and the button "Përgatit vazhdimin" (opens the form for a new contract or annex, pre-filled from the current one).
- **Kontrata:** Data e fillimit · Lloji · Numri (with the signing date) · Përfundon më · Puna provuese · Orari · Vendi i punës · Afati i njoftimit. Under it "Kontratat dhe anekset": every file, newest first.
- **Përgjegjësitë:** four to six lines, edited by an owner.
- **Puna në platformë:** three live numbers (detyra të hapura, projekte, faza të udhëhequra), the access chips from Përdoruesit, and the link "Shiko detyrat". Nothing here is typed.

### 8.4 Pushimet (board 4)
The whole of "Pushimet dhe mungesat" for one person. It opens from the tab, from "Hap kalendarin e mungesave" on Përmbledhje and from "Vendos" in Kërkon vëmendje.
- **Top card:** the title "Pushimet dhe mungesat", the year switcher, the button **Shto mungesë** (owners), and four counters: Pushim vjetor (days left, "12 të përdorura nga 20") · Pushim mjekësor ("3 nga 20 ditë") · Leje personale · Pa pagesë.
- **Calendar:** Muaji / Viti switch, month arrows, the button Sot. Monday first. Each day of an absence is tinted in the colour of its kind; a request is dashed with "Në pritje"; a public holiday is grey with "Festë"; weekends are muted; today has the navy ring. A click on an empty working day opens Shto mungesë with that date. A click on an absence opens it.
- **Viti view:** twelve small months with the same colours.
- **Kërkesë për pushim:** shown only when a request is open. Kind and dates, working days, when it was asked, the three checks of 6.4, and the buttons **Refuzo** and **Aprovo**. After the decision the pill changes, the calendar days turn solid, the counter goes down, and one line says who decided.
- **Historiku:** the absences of the year with kind, dates and days, newest first; link "Historiku i të gjitha viteve".
- Colours of the four kinds, used the same everywhere: vjetor blue · mjekësor red · leje personale purple · pa pagesë amber. Never rely on colour alone: every tinted day and row also carries its word.
- The employee sees the same tab for themself, without Aprovo and Refuzo, with the button "Kërko pushim" in place of "Shto mungesë".

### 8.5 Paga dhe bonuset (board 5)
- A navy card: the lock line "E shohin vetëm pronarët, financa dhe Agoni" (the name changes per profile) · the gross monthly salary · "Që nga …" · pay method with the masked account · pension split · the button **Shfaq / Fshih**. **Hidden on open** (rule A-4): every amount on the tab shows "€ ••••" until Shfaq. The board is drawn open so the layout can be judged.
- **Ndryshimet e pagës:** date · old → new · reason and approver. Button "+ Ndrysho pagën" (owners): amount, from date, reason, optional annex file. It adds a row.
- **Bonuset:** date · amount · reason and approver. Button "+ Shto bonus" (owners).
- The grey note at the bottom stays: net pay and the payroll list are done in Pro-Data.

### 8.6 Dokumentet (board 6)
- A progress line "5 nga 6 · 1 mungon" and the button "Ngarko dokument".
- One row per required paper: Kontrata e punës · Anekset · Kopja e letërnjoftimit · Diploma · Deklarata e punëdhënësit primar · each required certificate. Columns: name and detail · who uploaded and when · the pill Në rregull / Mungon · Shiko or Ngarko.
- The footer line: the last change in the profile and "Shiko historikun" (the audit trail for this person).

### 8.7 Shto mungesë, the dialog (board 7)
Order of the fields:
1. The person, fixed: the dialog always opens from a profile. With "i mbeten 8 ditë pushim vjetor".
2. **Lloji i mungesës:** four buttons, one selected.
3. **Arsyeja**, only for Leje personale: Martesë · Lindje e fëmijës · Vdekje në familjen e ngushtë · Dhurim gjaku, each with its legal days.
4. **Nga data · Deri më.**
5. The grey box: "N ditë pune", one chip per working day (a chip can be unticked, for a day that is not taken), and the result lines of 6.4.
6. **Ngarko raportin e mjekut**, only for Pushim mjekësor.
7. **Kush e mbulon?** and **Shënim (opsionale)**.
8. **Anulo · Ruaj mungesën.** Saved by an owner it is approved at once.

The field "Orari i punës" from reference image 2 is **not built**: hours are on the contract and everyone at ACE works Monday to Friday. If part-time schedules appear later, the engine reads them from the contract.

### 8.8 Phone
Build "Profili im" and "Kërko pushim" as on v1 PDF pages 6–7, with two changes: the four kinds are named as in this spec (Pushim vjetor, Pushim mjekësor, Leje personale, Pa pagesë), and the blocks follow the six tabs. "Jam i sëmurë" asks only: from today until (default today), and an optional photo of the doctor's paper.

---

## 9. Roles and rights

| Part | Edon, Vigan (owners) | Erza (finance) | The employee, own profile | Colleagues |
|---|---|---|---|---|
| Header | See and edit | Sees | Sees | See |
| Përmbledhje | All four cards | Punësimi and Pushimet cards | All four cards | No |
| Profili personal | See and edit; confirm certificates | No | Sees; edits address and contacts; adds certificates | No |
| Punësimi: Kontrata | See and edit | Sees | Sees | No |
| Punësimi: Përgjegjësitë, Puna në platformë | See and edit | Sees | Sees | See |
| Pushimet (tab) | See and approve | Sees | Sees and asks | Only "në pushim deri…" on Struktura and Sot |
| Paga dhe bonuset | See and edit | Sees | Sees | No |
| Dokumentet | See and upload | Pay documents only (contract, annexes, primary-employer statement) | Sees and uploads | No |

Enforce every row in the API and the access rules. A field the viewer may not see is not sent to the browser. Follow the roles that exist in the app; if they differ from this table, say so in the discovery note.

---

## 10. Links to the rest of the app

| Module | The link |
|---|---|
| Struktura e kompanisë | Name link, "Hap profilin", the two small facts, the "Në pushim deri…" pill |
| Përdoruesit | Login and permissions stay there. The profile reads the access chips from it |
| Sot | Who is away today, in the place the app shows the team |
| Jep detyrë | A warning before a task is given to someone for days they are on leave |
| Pasqyra | "Kërkon vendimin tënd": open leave requests and contracts that end. If that block does not exist yet, build the endpoint and leave a TODO |
| Raporti javor | Who was away in the week (one line) |
| Financa | An endpoint for Erza: the month's absences per person, with unpaid and sick days separated. No new screen in this build |
| AI assistant | A tool for "sa ditë pushim i kanë mbetur Agonit?" and "kur mbaron kontrata e …?", within the caller's rights |

If a target does not exist yet, build the sending side and list the TODO in the build report.

---

## 11. Settings (defaults; editable by owners)

| Key | Default |
|---|---|
| `leave_annual_days` | 20 |
| `leave_seniority_step_years`, `leave_seniority_extra_days` | 5, 1 |
| `leave_first_year_months`, `leave_first_year_days_per_month` | 6, 1.5 |
| `leave_notice_days` | 15 |
| `leave_carry_deadline` | 30 June |
| `leave_unused_reminder` | 1 May |
| `sick_paid_days`, `sick_warning_days`, `sick_paper_after_days` | 20, 15, 3 |
| `leje_days` | martesë 5 · vdekje 5 · lindje 3 · dhurim gjaku 1 |
| `contract_reminder_days`, `probation_reminder_days`, `cert_reminder_days` | 60, 14, 30 |
| `required_documents` | kontratë · letërnjoftim · diplomë · deklaratë primare |
| `required_certificates` (per position) | empty until decision D-4 |
| `leave_approvers` | owners |

These leave numbers were read on 7 Dec 2026 from 2026 summaries of the Kosovo Labour Law (No. 03/L-212), not from the Official Gazette. Keep them as editable rows until the accountant confirms.

---

## 12. Build phases

Each phase ends with a demo to Eriola and her approval.

| Phase | Build | Done when |
|---|---|---|
| 0 | Discovery note | Approved |
| 1 | Flag · durable file storage · person ↔ user link · the profile shell (header, tab bar, rights) · Përmbledhje without the ring · Profili personal without certificates · Punësimi · Dokumentet · the link from Struktura and from Llogaria → Profili · audit rows | An owner opens any person from Struktura and sees contract, personal data and papers; a colleague sees only the header |
| 2 | Engine 6.1–6.6 with tests · public holidays · the Pushimet tab with the calendar · Shto mungesë · phone "Kërko pushim" and "Jam i sëmurë" · approval · "në pushim" on Struktura and Sot · the Jep detyrë warning · the ring on Përmbledhje | A request made on the phone is approved in one tap and every counter and calendar agrees |
| 3 | Paga dhe bonuset · certificates with expiry · the reminders of section 7 · Kërkon vëmendje complete · "Shiko historikun" · the Financa endpoint · the assistant tool | The salary is hidden by default for every role; an expired certificate and an ending contract appear without anyone looking for them |

---

## 13. Tests (must pass before each checkpoint)

1. **Working days:** a range over a weekend; over a public holiday; with an excluded day; one day; a range that ends before it starts is refused.
2. **Entitlement:** 20 by default; +1 at 5 full years and +2 at 10; first-year accrual at 2, 5 and 6 months; an owner cannot save fewer than the default.
3. **Balances** for the demo person: 12 used, 8 left, 3 sick, 0 leje, 1 unpaid, 16 taken. A request does not change them; approval of 3 days gives 15 used and 5 left; refusal changes nothing.
4. **Carry-over:** unused days move to the next year and drop after the deadline, with an audit row.
5. **Checks:** enough / not enough balance; 21 days ahead passes and 6 days ahead warns; a task with a deadline inside the range is listed. None of them blocks the save.
6. **States:** every row of 6.5, including sick leave approved at once and sick days inside annual leave giving the days back.
7. **Rights:** every cell of section 9, on the API. Salary, personal number, bank account and documents are not returned to a colleague, nor to the assistant acting for one. Erza gets no personal data.
8. **Salary hidden:** the page loads with no amount in the DOM for any role until "Shfaq" is pressed.
9. **No diagnosis:** a test that fails if a field or column named for a diagnosis or illness exists.
10. **Nothing overwritten:** a salary change, an annex and a cancelled absence each leave the old row readable.
11. **End to end:** owner opens Agon from Struktura → Agon asks 28–30 December on the phone → the request appears on the profile (Kërkon vëmendje and the Pushimet tab) and on Pasqyra → owner approves → the counter shows 5, the calendar is solid, Struktura shows "Në pushim deri 30 Dhj" on those days, audit rows exist.
12. **Visual check:** open each built screen next to its board and list every difference in content or order in the build report.

---

## 14. Deliverables

One PR per phase from `feat/employee-profile`, plus `docs/profili/01-build-report.md` updated each phase: what was built, files touched, migrations in order, how to run locally, test results, differences from the boards, known gaps, TODOs waiting on other pages, and the exact steps to switch `EMPLOYEE_PROFILE` on.

---

## 15. Open decisions (build with the default; keep each as a setting or a small switch)

| # | Question | For whom | Default in this build |
|---|---|---|---|
| D-1 | Do the owners later want one calendar for the whole team (who is away, all people on one screen)? | Owners | Not built. "Në pushim deri…" on Struktura and Sot answers who is away today |
| D-2 | May an employee see the own salary history and bonuses? | Owners | Yes |
| D-3 | Does ACE give more than the legal minimum of leave, and to whom? | Owners | No; 20 days |
| D-4 | Which certificates are required from engineers and from field reporters? | Owners, Rroni | None required; expiry is still watched |
| D-5 | Who approves leave when both owners are away? | Owners | Either owner, from the phone |
| D-6 | Do subcontractor workers get a short profile (name, phone, company, certificates)? | Owners | Not built |
| D-7 | The leave and sick-leave numbers against the law as it stands today, including the effect of the 2026 health insurance law on the 20 sick days at 100% | Accountant | The settings in section 11 |
| D-8 | A father's paid days at birth: 3 or 2 | Accountant | 3 |
| D-9 | How long the data of a person who left must be kept | Accountant | Kept; nothing is purged |
| D-10 | Which documents the payroll needs per person | Erza | The four in `required_documents` |
| D-11 | The real job-description lines for each person | The team | Empty until an owner writes them |

---

## 16. Kickoff prompt (paste into Claude Code)

```
Read docs/profili/PROFILI-SPEC.md from start to end, then the files in docs/profili/reference/.
Do Phase 0 only: explore the codebase as section 2 says and write docs/profili/00-discovery.md.
Change no code, add no dependency and run no migration.
Stop when the discovery note is written and wait for my approval.
Rules that always hold: back up the database before any migration, delete nothing without my OK in this chat,
build behind the flag EMPLOYEE_PROFILE, and ask when the spec and the code disagree on what to build.
```
