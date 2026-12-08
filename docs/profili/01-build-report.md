# Profili i punonjësit · build report, phases 1–3

8 December 2026 · branch `feat/employee-profile` · **not committed**. Eriola commits once all phases are done (8 Dec).

Phases 2 (Pushimet dhe mungesat) and 3 (Paga, certificates, reminders) are in their own sections at the end. The sections before them describe phase 1.

Phase 1 of `PROFILI-SPEC.md` (section 12), with the decisions from `00-discovery.md` as agreed on 8 Dec ("OK me propozimet"). The «Ndihma e parë» certificate is not built anywhere.

## 1. What was built

| Part | Where | Notes |
|---|---|---|
| Flag `EMPLOYEE_PROFILE` | API `employee-profile-flag.ts` | Read on every request. Off: `/employee-profile/me` says `enabled:false`, every other profile route answers 404, Struktura and Profili look exactly as today (checked in the browser) |
| Rights (spec 9) | API `employee-profile.access.ts` | One place. Owner = Administrator (`stockRole ADMIN`), Financa = the "Financa" switch, self = the login linked to the person, everyone else = colleague. The API cuts each answer to what the viewer may see; the page draws only what arrives |
| Person ↔ login | existing `User.employeeId` | Already 1 login ↔ at most 1 person. Linked on Përdoruesit / Profili as today |
| Profile shell | `/company/:personId` and `/company/:personId/{personal,punesimi,dokumentet}` | Header card, tab bar with "3/4" on Dokumentet when papers are missing, "Punonjësit ▾" with search, owners: "Ndrysho profilin" and "⋯" (Shiko historikun, Shëno si të larguar / Kthe në Aktiv). Breadcrumb in the top bar |
| Përmbledhje | board 1 | Punësimi dhe kontrata, Të dhënat personale, Kërkon vëmendje (contract ending in ≤ 60 days or ended, probation ending in ≤ 14 days, missing papers) or "Asgjë për të vendosur." No leave ring (phase 2) |
| Profili personal | board 2 | Personal data, emergency contact, Arsimi with the diploma state. No certificates |
| Punësimi | board 4 | "Përgatit vazhdimin" banner within 60 days, Kontrata, Kontratat dhe anekset, Përgjegjësitë, Puna në platformë (live counts and access chips) |
| Dokumentet | board 6 | "N nga M · K mungon" with the bar, one row per required paper (annexes after the contract), Shiko / Ngarko, the other papers below, last change + Shiko historikun |
| Files | `employees/{id}/` in the shared storage | Only through signed links that expire in 15 minutes |
| Personal number | `PersonalDetails` | AES-256-GCM with `PROFILE_DATA_KEY`, shown as "•••• 4417". The audit lists field names, never values |
| Audit | `EmployeeProfileAudit` | One row per change: header, status, personal data, education, contract, duties, document, cancel |
| Nothing deleted (A-8) | | Wrong rows are cancelled with a note. With the flag on, deleting a person is refused (409): "Shëno si të larguar" instead |
| Struktura | `CompanyStructurePage`, `PersonCard`, `PersonPanel` | Flag on: the name on each card links to the profile, a "Larguar" tag, the panel gets "Kontrata deri" and "Hap profilin", and "Hiq" becomes "Shëno si të larguar". Only owners add or change people (the API refuses the others with 403) |
| Llogaria → Profili | `ProfilePage`, `UserMenu` | "Profili juaj i punonjësit · Hap profilin" on the Profili page, and "Profili im i punonjësit" in the user menu |

## 2. Database

Migration `apps/api/prisma/migrations/20261208100000_employee_profile_p1/`:

- `Employee`: `status` (AKTIV / LARGUAR, default AKTIV), `leftOn`, `reportsToId`.
- New tables: `EmploymentContract`, `JobDuty`, `PersonalDetails`, `Education`, `EmployeeDocument`, `EmployeeProfileAudit`. All links to the person are `ON DELETE RESTRICT`.
- `undo_attach_triggers()` now also leaves out `PersonalDetails`, `EmployeeDocument` and `EmployeeProfileAudit`, so private data never sits in the "Zhbëj" log. `scripts/undo-triggers.sql` has the same list.
- No diagnosis field anywhere (a test checks every `.prisma` file).
- Existing rows: every person becomes AKTIV, nothing else changes.

Applied locally (backup first: `~/acsolar-backups/acsolar-2026-12-08-before-employee-profile.dump`). The integration run also builds it on an empty database and confirms it matches the schema.

## 3. Tests

| What | Result |
|---|---|
| API unit, `employee-profile.spec.ts`: engine (days, tenure text, current contract, checklist, attention), rights for all 4 viewers, encryption, no-diagnosis | 17 / 17 |
| API integration, `test/integration/employee-profile.int-spec.ts` (real API, throwaway database): flag off, owner fills the profile, signed link and forged link, self, finance, colleague, owner-only people and no delete, private tables out of Zhbëj | 8 / 8 |
| API: all unit tests, typecheck, lint | 466 passed, 0 errors |
| Web: typecheck, lint (0 errors), Prettier, lint:colors (the 6 old ones, none new), vitest | 207 passed |
| Browser (Chrome, throwaway database, demo people): every tab as owner, employee, Financa and colleague; dialogs: header, upload, annex, history, employee edits contacts; Struktura panel; own-profile link; flag off | all passed |

## 4. Differences from the boards (spec test 12)

1. **Header:** "Shto mungesë" is not shown (phase 2). Owners get a "⋯" button for Shiko historikun and Shëno si të larguar, which the boards do not draw.
2. **Tab bar:** 4 tabs, not 6 (Pushimet and Paga come in phases 2 and 3). The badge counts only the required papers (phase 1: contract, ID, diploma, primary-employer declaration), so the demo shows "3/4", not "5/6".
3. **Përmbledhje:** no Pushimet card and no ring (phase 2), and no "Paga bruto € •••• Shfaq" row (phase 3). With the Pushimet card gone, Kërkon vëmendje sits alone in the right column.
4. **Kërkon vëmendje:** no leave request and no certificate rows (phases 2 and 3; the «Ndihma e parë» row is gone for good). The contract row appears only from 60 days before the end, as the spec says. The board shows it at 83 days.
5. **Profili personal:** no "Certifikata dhe leje, me afat" block and no "Aplikacioni lajmëron 30 ditë…" line.
6. **Punësimi:** "Ndrysho" on Kontrata opens a small menu: Kontratë e re, Aneks i kontratës, Anulo kontratën. Under rule A-8 a contract is not edited in place. The tasks link says "Shiko detyrat e hapura" (Albanian names cannot be put in the genitive automatically) and opens the person in Struktura.
7. **Dokumentet:** no «Ndihma e parë» row. The "Ngarkoi …" date is the upload date. A contract or annex missing its file is uploaded from Punësimi (with its dates), not from the plain upload dialog.
8. **Breadcrumb:** in the app's top bar, as on the board. The board's search box and user chip are the app's own.

## 5. Not done yet / known gaps

- **File storage in production is not durable.** R2 is not set on Render, so uploaded contracts would be lost on the next deploy. **Do not switch the flag on in production before R2 is set** (spec step 3).
- No photo upload; the header shows initials.
- Settings (60 / 14 days, the required papers) are constants in `profile-engine.ts`; the settings table comes in phase 2.
- Financa and the stock manager can open a profile address, but not Struktura; their breadcrumb shows the name without a link.
- Pasqyra / Sot / Raporti javor targets (spec 10): nothing to send in phase 1.

## 6. Switching it on in production (in this order)

1. Review and commit; merge to main (deploys Vercel and Render).
2. **Neon backup** before the migration runs.
3. Render, `acsolar-api` environment:
   - `R2_*` from a new Cloudflare R2 bucket (Eriola).
   - `PROFILE_DATA_KEY`: 32 random bytes in base64 (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`). Keep a copy outside git: without it the stored personal numbers cannot be read.
4. Deploy; the migration runs on start.
5. Set `EMPLOYEE_PROFILE=true` on Render. Turning it off again only hides the pages; nothing is lost.
6. Owners fill in the contracts and papers; link each login to its person on Profili / Përdoruesit if missing.

Locally the flag and a key are already in `apps/api/.env` (gitignored).

---

# Phase 2 · Pushimet dhe mungesat

Built on 8 December 2026 on the same branch, also **not committed**. Spec section 12, phase 2: engine 6.1–6.6 with tests, public holidays, the Pushimet tab with the calendar, Shto mungesë, phone "Kërko pushim" and "Jam i sëmurë", approval, "në pushim" on Struktura and Sot, the Jep detyrë warning, and the ring on Përmbledhje.

**Done when** ("a request made on the phone is approved in one tap and every counter and calendar agrees"): checked in Chrome and in the integration test. Agon asks for 28–30 Dec. The days show dashed "Në pritje", the counter stays at 8 ("3 në pritje"), the tab shows "1", and the owners get a bell notification. Vigan sees the row in Kërkon vëmendje and presses Aprovo once. The counter shows 15 used / 5 left, the calendar days turn solid "Vjetor", the ring shows 5, Agon is notified, and audit rows exist.

## P2.1 What was built

| Part | Where | Notes |
|---|---|---|
| Engine | API `engine/leave-engine.ts` | Pure functions: working days (Mon–Fri, not holidays, not unticked), the yearly entitlement (20, +1 per 5 full years, first year 1.5 per full month before 6 months, the owner may give more, never fewer), balances, carry-over (used first, dropped after 30 June), the checks of 6.4, "në pushim deri" (runs through weekends and holidays into the next approved leave), and the attention rows |
| Rights | `employee-profile.access.ts` | New `seeLeave`, `decideLeave`, `askLeave`. Owner: sees, approves, adds. Financa: sees. The employee: sees and asks. A colleague: only "Në pushim deri" (dates, never the kind) |
| Endpoints | `leave.controller.ts`, `leave.service.ts`, `holidays.service.ts`, `leave-overview.service.ts`, `leave-data.ts` | `GET :id/leave?year`, `POST :id/leave/preview`, `POST :id/absences` (multipart, optional doctor's paper), `POST absences/:id/approve · refuse · cancel · paper`, `PUT :id/leave/entitlement`, holidays (`GET`, `POST`, `POST :id/cancel`, `POST confirm`), `GET leave/decisions` (Pasqyra), `GET leave/away` (Sot, Jep detyrë) |
| States (6.5) | `leave.service.ts` | Owner's absence → approved at once. Employee's sick leave → approved at once, owners notified. Employee's other kinds → request, owners notified. Aprovo / Refuzo → the employee is notified; two owners pressing at once: only the first counts (409 for the second). Anulo with a note: owners any time, the employee before it starts. Overlaps are refused, except sick leave inside other leave (it gives the annual days back) |
| Përmbledhje | `overview/` (`OverviewTab`, `LeaveCard`) | The ring card (board 1) for owner, employee and Financa; Kërkon vëmendje gets the open request first, then last year's unused days after 1 May, and sick days at 15 or more |
| Header | `header/ProfileHeader.tsx` | Pill "Në pushim deri 9 Dhj"; owners "Shto mungesë"; the employee "Jam i sëmurë" and "Kërko pushim"; the Pushimet tab carries the open-request count |
| Pushimet tab | `leave/` (`LeaveTab`, `Counters`, `Calendar`, `MonthGrid`, `RequestCard`, `History`) | Board 4: four counters with the year switcher; the calendar with Muaji / Viti, Monday first, kind colours, dashed "Në pritje", grey "Festë", today's navy ring; a click on an empty working day opens the dialog on that date, a click on an absence opens it; "Kërkesë për pushim" with the three checks and Refuzo / Aprovo; Historiku |
| Dialogs | `leave/` (`AbsenceModal` with `useAbsenceForm`, `SickModal`, `AbsenceSheet`, `EntitlementModal`, `HolidaysSheet`) | Board 7 "Shto mungesë" / "Kërko pushim" (person line with days left, 4 kinds, Arsyeja for leje, dates, chips that can be unticked, result lines, doctor's paper, Kush e mbulon, Shënim); "Jam i sëmurë" (from today until, optional photo); one absence (state, who, paper upload, Anulo, Aprovo/Refuzo); "Ditët e vitit"; "Festat zyrtare" |
| Struktura | `PersonCard`, `PeopleRow`, `PersonPanel` | Card pill "Në pushim deri …"; panel "Në pushim deri" and "Pushim i mbetur" (where allowed) |
| Sot | `AwayTodayCard.tsx` on `TodayPage` | "Sot mungojnë", right column, only when someone is away |
| Jep detyrë | `AssignTaskModal.tsx` | A warning when the person is on approved leave on the due date. It does not block |
| Phone | `MoreMenu.tsx` | A "Profili im" row under the account card |
| Colours | `theme.css`, `tailwind.config.ts` | `leave-*` tokens (light and dark) from the board: vjetor blue, mjekësor red, leje purple, pa pagesë amber, holiday grey |

## P2.2 Database

Migration `20261209100000_employee_profile_p2_leave/` (after phase 1):

- New tables `Absence`, `LeaveEntitlement` (with `carriedOverDays`), `PublicHoliday`; enums `AbsenceKind`, `LejeReason`, `AbsenceState`. No medical field: a sick day is dates plus an optional paper.
- `Absence` is kept out of "Zhbëj" (it sits with the private tables); holidays and entitlements are not private.
- Seeds the 2026–2027 Kosovo holidays **unconfirmed**. Bajram dates are estimates and holidays on a Sunday move to Monday. An owner must check them in "Festat" and press "Konfirmo listën".

Applied locally after a backup (`~/acsolar-backups/acsolar-2026-12-09-before-employee-profile-p2.dump`). The integration run builds it from empty and confirms it matches the schema.

## P2.3 Tests

| What | Result |
|---|---|
| API unit, `leave-engine.spec.ts`: spec 13 tests 1–6 (working days, entitlement, demo balances 12/8/3/0/1/16 → 15/5 after approval, refusal changes nothing, year split, carry-over and drop, checks, states, sick inside annual, away-until) | 23 / 23 |
| API unit, rights (`employee-profile.spec.ts`), leave cells added | 17 / 17 |
| API integration, `employee-profile-leave.int-spec.ts`: test 11 end to end, notifications, decisions endpoint, double approval, clash, legal minimum, sick at once, refusal, the employee's cancel, rights for Financa and a colleague, holidays recount future leave, Absence out of Zhbëj, flag off | 9 / 9 (with phase 1: 17 / 17) |
| API all unit tests, typecheck, lint | 489 passed, 0 errors |
| Web typecheck, ESLint (0 errors, no new warnings), lint:colors (the 6 old ones, none new), vitest | 207 passed |
| Browser (Chrome, throwaway database, board-4 demo data) | the whole flow above, as Agon (desktop and phone), Vigan, Erza and Rron; no page errors |

## P2.4 Differences from the boards

1. **Board 4, request card:** after a decision the board shows a "Kthe" link; there is no undo here (rule A-8: a decision stands; cancel the absence with a note instead).
2. **Board 4, header row:** owners also get "Festat" and "Ditët e vitit" beside the year switcher (not drawn on the board).
3. **Board 4, cover line:** "E mbulon Rron" shows only when someone was chosen. The notice line says "Kërkuar N ditë përpara" (the board text comes from the 7 Dec sample; here it was 20 days on 8 Dec).
4. **Board 7:** the result lines are one per check (tick or amber mark), not one sentence. Unticked chips are drawn dashed and struck through.
5. **Phone (v1 PDF pages 6–7):** not available to me. The phone uses the same profile page with the buttons in the header, plus a "Profili im" row in "Më shumë". The tab bar wraps on a narrow screen; the accordion layout of the v1 PDF is not built.
6. **Historiku:** "Historiku i të gjitha viteve" is the year switcher; there is no separate link.

## P2.5 Gaps and TODOs

- **Pasqyra:** done after phase 2 (see P3.1).
- **Raporti javor, Financa endpoint, assistant tool:** done in phase 3.
- **Settings** (20 days, notice 15, 30 June, 1 May, sick 20/15/3, leje days) are constants in `leave-engine.ts` (`LEAVE_SETTINGS`); no settings table yet.
- **History before the app:** carry-over starts in 2026. Days carried into a year are 0 unless an owner types them in "Ditët e vitit" ("Të bartura nga …"). **Before January 2027 an owner should type each person's unused 2026 days** if 2026 leave was not all entered.
- **The dropped-days audit row:** written when the tab is opened after 30 June, and from phase 3 also by the hourly reminder pass.
- **Reminders of section 7:** done in phase 3.
- **Found, not changed (from PR #8, already live):** with the sidebar open, a press anywhere on a page folds it on pointer-down. The page shifts under the cursor, so that first click can miss its target. Worth a small fix (fold on click, not on pointer-down).

## P2.6 Switching phase 2 on in production

Same steps as phase 1 (section 6). The phase 2 migration runs after phase 1's. After the flag is on: an owner opens any profile → Pushimet → "Festat", checks the dates (Bajrams) and presses "Konfirmo listën". Then they type last year's carried days where needed.

---

# Phase 3 · Paga dhe bonuset, certificates, reminders

Built on 8 December 2026 on the same branch, also **not committed**. Spec section 12, phase 3: Paga dhe bonuset, certificates with expiry, the reminders of section 7, Kërkon vëmendje complete, "Shiko historikun", the Financa endpoint, the assistant tool. Before it, the Pasqyra card that phase 2 left as a TODO.

**Done when** ("the salary is hidden by default for every role; an expired certificate and an ending contract appear without anyone looking for them"):
- **Salary:** the Paga tab's first answer from the API carries no amount at all, for owner, Financa and the employee. The amounts come only from `?show=1` after "Shfaq", are never cached, and are gone when the tab is left. Përmbledhje shows only "Paga bruto € •••• Shfaq". Checked in the integration test (the JSON has no amount) and in Chrome (the page has no amount before Shfaq).
- **Expired certificate:** it appears in Kërkon vëmendje by itself. The hourly pass sends one notification to the employee and the owners, and never a second one.
- **Ending contract:** contracts within 60 days and probation within 14 appear on Pasqyra in "Kërkon vendimin tënd", and in Kërkon vëmendje on the profile.

## P3.1 What was built

| Part | Where | Notes |
|---|---|---|
| Pasqyra card | web `ProfileDecisions.tsx` on `StatisticsPage`; API `GET leave/decisions` | Owners only, under the greeting. Rows: open leave requests, contracts ending within 60 days or already ended, probation ending within 14 days. Each row opens the right tab. Nothing is drawn when nothing waits or the flag is off |
| Paga dhe bonuset | API `pay.service.ts`, `pay.controller.ts`; web `pay/` (`PayTab`, `SalaryModal`, `BonusModal`, `PayDetailsModal`) | Board 5: the navy card with the lock line ("E shohin vetëm pronarët, financa dhe Agon"), the salary, "Që nga …", the pay method with the masked account, the pension split, Shfaq / Fshih; Ndryshimet e pagës (old → new, reason, who approved, annex); Bonuset; the grey Pro-Data note. Owners: "+ Ndrysho pagën" (amount, date, reason, optional annex, which is also filed under Dokumentet as Aneks), "+ Shto bonus", "Ndrysho mënyrën e pagesës". A wrong row is cancelled with a note and stays, struck through |
| Money | | Integer cents in the database (B-6). The account is AES-256-GCM with `PROFILE_DATA_KEY`, shown as "•••• 4821". The audit names the change, never the amount |
| Financa → Pagat (discovery Q-3) | `finance-salaries.service.ts`, `SalariesTab.tsx` | The profile is the source. Every change keeps `EmployeeSalary` equal to the current salary, so Pagat keeps working. A row dated in the future takes over on its day, through the hourly pass. With the flag on, Pagat refuses a typed salary (409) and shows "Paga te profili" instead of "Ndrysho rrogën". Flag off: exactly as before. Before the first change is written on a profile, the Paga tab shows Pagat's number ("Siç është te Financa → Pagat") |
| Rights | `employee-profile.access.ts` | New `seePay`, `editPay`, `addCertificate`, `confirmCertificate`. Paga tab: owners see and change; Financa and the employee see (D-2: yes); a colleague gets 403 and no tab |
| Certificates | `certificates.service.ts`, `personal/CertificateRow.tsx`, `pay/CertificateModal.tsx` | Board 2 "Certifikata dhe leje, me afat": name, "Vlen deri më …" / "Skadoi më …", the pill Vlen / Skadon së shpejti / Skaduar, "Ngarko të renë" on an expired or soon-expiring one, and "Aplikacioni lajmëron 30 ditë…". The employee adds a certificate (the owners are told and confirm it); an owner's own entry is confirmed at once. The file is filed under Dokumentet as Certifikatë. A newer certificate with the same name replaces the old one in the reminders |
| Kërkon vëmendje complete (6.6) | `profile-engine.ts` | Expired or soon-expiring certificates come right after open leave requests, then contract, probation, missing papers, carried days after 1 May, sick days at 15. Each row's action word opens its tab ("Ngarko" → Profili personal) |
| Reminders (section 7) | `profile-reminders.service.ts` | An hourly pass, only while the flag is on: a certificate within 30 days, and again when it has expired → the employee and the owners; last year's days unused between 1 May and 30 June → the employee and the owners. One per event: a `ProfileReminder` row is the lock, written in the same transaction. Contracts and probation are on Pasqyra and the profile only; sick days and missing papers are on the profile only (as the table says). The pass also writes the dropped-days audit row after 30 June and keeps Pagat in step. `PROFILE_REMINDERS=off` stops it |
| Shiko historikun | `modals/AuditSheet.tsx` | Filters: Të gjitha · Punësimi · Pushimet · Paga · Personale · Dokumentet. Automatic rows show "Aplikacioni" |
| Financa endpoint | `GET /employee-profile/finance/absences?month=2026-12` | Owners and Financa. For each person: annual, leje, sick and unpaid working days that fall in the month (with the dates and whether a doctor's paper exists). Sick days inside annual leave count as sick. No new screen (spec 10) |
| Assistant tools | `profile-assistant-tools.service.ts` | `GET/POST /employee-profile/assistant/tools[/:name]`: `leave_left` ("sa ditë pushim i kanë mbetur Agonit?") and `contract_end` ("kur mbaron kontrata e …?"), optional name, accents ignored. Each person is filtered by the caller's own rights (A-10): a colleague gets only themself. No salary tool. The chat is still not connected (as with Financa's tools) |
| Raporti javor | `AwayWeekLine.tsx` on `WeeklyReportPage` | One line, "Mungonin këtë javë: Rron Gashi (7–9 dhjetor)": dates only, each name links to the profile |

## P3.2 Database

Migration `20261210100000_employee_profile_p3_pay/` (after phase 2), additive only:
- New tables `SalaryRecord`, `Bonus`, `PayDetails`, `Certificate`, `ProfileReminder`, and the enum `PayMethod`.
- Nothing is copied from `EmployeeSalary`. Seeding salary rows would make every paid person undeletable while the flag is off (the links are `RESTRICT`), and that would change today's app.
- `SalaryRecord`, `Bonus` and `PayDetails` are kept out of Zhbëj, like the other private tables. `scripts/undo-triggers.sql` has the same list.

Applied locally after a backup (`~/acsolar-backups/acsolar-2026-12-08-before-employee-profile-p3.dump`). The integration run builds it from empty, and the schema matches.

## P3.3 Tests

| What | Result |
|---|---|
| API unit, `pay-engine.spec.ts`: current salary (future and cancelled rows), changes with the replaced amount, nothing replaced, pension text, certificate states at 30/31 days, due list and renewal, certificates in Kërkon vëmendje, the Financa month (sick inside annual, holiday, requests not counted) | 9 / 9 |
| API unit, rights: the pay and certificate cells for all 4 viewers | in `employee-profile.spec.ts` |
| API integration, `employee-profile-pay.int-spec.ts`: starts from Pagat and Pagat refuses a typed salary; a change adds a row and moves Pagat; hidden by default for every role (no amount in the JSON); colleague 403; only owners change; bonus cancelled and still readable; account encrypted; the employee's certificate, owners notified, confirm; reminders once only; renewal; Pasqyra contract and probation; Financa month; assistant rights; out of Zhbëj; flag off | 13 / 13 (all three profile suites: 30 / 30) |
| The phase 2 suite | now counts only its own users' notifications, because the suites share the test database |
| API all unit tests, typecheck, lint | see the rounds below |
| Browser (Chrome, throwaway database, demo data) | 19 / 19 checks, no page errors: Agon sees "€ ••••" on Përmbledhje and Paga with no amount in the page, sees the amounts after Shfaq, and they are hidden again after leaving; Agon adds an expired certificate; Vigan sees it in Pasqyra's bell, Kërkon vëmendje and Profili personal, confirms it, changes the salary 1.100 → 1.200 and adds a bonus; Financa → Pagat shows 1.200 with "Paga te profili"; Raporti javor shows the away line; Erza sees Paga hidden with no buttons and no Profili personal; Rron has no Paga tab and its address falls back to Punësimi; phone view |

## P3.4 Differences from the boards

1. **Board 5:** owners also get "Ndrysho mënyrën e pagesës" in the navy card (the board has no way to set the account or pension). Amounts use the app's own euro format ("1.200,00 €"), not "€1.200" (spec C-4). When nothing is set, the card says "Mënyra e pagesës: pa plotësuar".
2. **Board 5, rows:** an owner gets a small × on each row to cancel it with a note. A cancelled row stays, struck through, with who cancelled it and why. A row dated in the future says "fillon më vonë".
3. **Board 2, certificates:** the sub line also says "pa konfirmuar" and "pa skedar" when true. Owners get "Konfirmo" and ×. For an owner, "+ Shto" in the card adds education (as in phase 1), and a separate "+ Certifikatë" link sits beside the certificates heading. For the employee, "+ Shto" adds a certificate.
4. **Pasqyra:** the boards do not draw Pasqyra. The card uses the app's Panel, as the Transporti decisions card did.

## P3.5 Gaps and TODOs

- **Settings (spec 11)** are still constants (`LEAVE_SETTINGS`, `PROFILE_SETTINGS`, `PAY_SETTINGS`), not a table owners can edit. Every number is in one place per file.
- **Raporti javor:** the away line is on the page only. The PDF and the email do not carry it yet.
- **Assistant:** the tools exist behind the rights, but the chat is not connected to them (as with Financa).
- **Phone (v1 PDF pages 6–7):** still the same profile page, without the accordion layout.
- **Required certificates per position (D-4):** none, as the spec's default; the Dokumentet checklist adds no certificate rows.
- **R2 is still not set on Render:** annexes and certificate files would be lost on the next deploy. Do not switch the flag on in production before R2 is set.

## P3.6 Switching phase 3 on in production

Same steps as phase 1 (section 6); the phase 3 migration runs after phase 2's. After the flag is on:
1. Owners open each profile → Paga dhe bonuset and write the current salary once ("+ Ndrysho pagën"). Until then, the tab shows Pagat's number, and Pagat can no longer be typed while the flag is on.
2. Owners fill in the pay method, the account and the pension split.
3. Employees add their certificates; owners confirm them.

## Code layout (8 Dec, before the commit)

The large files were split by job; nothing changed in what the app does
(same tests, same browser checks).

- **Web, `features/employee-profile/components/`**: one folder per tab, each
  with an `index.ts`: `header/`, `overview/`, `personal/`, `employment/`,
  `leave/`, `pay/`, `documents/`, `modals/`. One component per file;
  `components/index.ts` exports the same names as before. The page's 18
  dialogs live in `ProfileDialogs.tsx`; the absence form's state and preview
  in the hook `leave/useAbsenceForm.ts`.
- **Web, shared**: `shared/form.ts` (accepted file types, the dialog props,
  `submit`, `trim`), once instead of three copies. `api/` holds the calls in
  `employeeProfile.ts` and the types in `profileTypes.ts`, `leaveTypes.ts`,
  `payTypes.ts`; `queries/` is split into `profile.ts`, `leave.ts`, `pay.ts`
  and `keys.ts`.
- **API**: `profile-edits.service.ts` (the phase 1 writes and documents),
  `holidays.service.ts`, `leave-overview.service.ts` (Pasqyra, Financa's
  month, who is away), `certificates.service.ts`; `profile-shared.ts` holds
  `must`, `profileToday`, `notifyOwners` and `Tx`, once instead of three copies;
  `leave-text.ts` the Albanian words of the leave notices.
