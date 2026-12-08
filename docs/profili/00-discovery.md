# Profili i punonjësit: Phase 0, discovery

8 Dec 2026 · branch `feat/employee-profile` · no code, migration or dependency changed.

## 1. Stack

- **API:** NestJS + Prisma (schema split under `apps/api/prisma/schema/*.prisma`), Postgres (Neon in production, local `acsolar` for development).
- **Web:** Vite + React + Mantine v7 + Tailwind tokens, TanStack Query, zustand. Routes in `apps/web/src/routes/paths.ts`.
- **Hosting:** web on Vercel (main = production), API on Render (free plan), database on Neon.
- **Feature flags:** env variables read on every call (pattern: `apps/api/src/modules/ofertat/ofertat-flag.ts`, plus a `/…/me` endpoint that tells the web). `EMPLOYEE_PROFILE` follows the same pattern.

## 2. How people exist today

| What | Where | Notes |
|---|---|---|
| Person (Struktura e kompanisë) | `Employee` in `team.prisma` | `fullName` (one field), `email`, `phone`, `department` (enum MANAGEMENT…MARKETING), `role` (job title, free text), `responsibilities` (free text) |
| Login (Përdoruesit) | `User` in `users.prisma` | `User.employeeId` is optional and unique: **one login ↔ at most one person**. A person can exist without a login (spec 5 ✓) |
| Salary today | `EmployeeSalary` (one row per person, `monthlyEur`, overwritten) and `SalaryPayment` (one per month) in `finance.prisma`; shown in `components/finance/SalariesTab.tsx` | Conflicts with rule A-2 (nothing overwritten) and B-6 (cents). See question Q-3 |

Local data (8 people): Edon (Pronar, ADMIN), Erudit (Project manager, **pa llogari**), Rroni (Inxhinier, REQUESTER), Agoni (Teknik montimi, REQUESTER), Besi (Menaxher i stokut, MANAGER), Arta (Kontabiliste, VIEWER), Vigan (Pronar, **pa llogari locally**), Erza (Financa, VIEWER). Production may differ.

**Mapping to the profile:** the profile is keyed by `Employee.id`. The spec's `employees` table = the existing `Employee`, extended. Login-dependent parts (access chips, own profile, "Kërko pushim") use `User.employeeId`. A person without a login gets a full profile but cannot ask for leave on the phone.

## 3. Roles: how the spec's roles map to the app

| Spec | App today |
|---|---|
| Owners (Edon, Vigan) | `User.stockRole = ADMIN` (`isAdmin`), and `Employee.role = 'Pronar'` (`isOwner`, used for giving tasks). **I will use `isAdmin` for every owner right** |
| Erza (finance) | `User.customsFinance = true` (the finance role of Financa and Stoku doganor) |
| The employee | the logged-in `User` whose `employeeId` = the profile |
| Colleagues | every other logged-in STAFF user. FIELD_WORKER logins never reach these routes (the AuthGuard keeps them on `/terreni/my/*`) |

The spec names Arta nowhere. With this mapping she is a colleague (header, duties, platform work only), unless she has `customsFinance`.

## 4. Pieces to reuse

| Need | Exists | Where |
|---|---|---|
| Struktura e kompanisë | page and side panel | `pages/company/CompanyStructurePage.tsx`, `components/company/PersonCard.tsx`, `PersonPanel.tsx` |
| Llogaria → Profili | page with two tabs (details, password) | `pages/profile/ProfilePage.tsx` (route `/profile`) |
| Detail page with a header card and tabs | yes, just redesigned | project page (`components/projects/ProjectProfile.tsx`, `ProjectHeader.tsx`), Terreni project page |
| Modal forms | yes | Mantine `Modal`, many examples (`PersonFormModal`, `CalendarEntryModal`) |
| Month calendar | yes | `components/calendar/MonthGrid.tsx`, `WeekView`, `CalendarToolbar` (Takimet / Kalendari) |
| Phone layout | yes | `components/sidebar/MobileTabBar.tsx`, `MoreMenu.tsx` |
| Tasks and deadlines | `Task` (`dueDate`, `assigneeId` → Employee) | `modules/work`, `task-access.ts` |
| Field phases a person leads | `TerreniPhase.responsible` (a User) | `terreni.prisma` |
| Notifications | `Notification` (per User) | `modules/notifications` |
| "Kërkon vendimin tënd" on Pasqyra | **only for Transporti, and it was taken off Pasqyra on 4 Dec** (commit e915c70) | `features/transporti/components/TransportDecisions.tsx`. Spec 10 says: build the endpoint, leave a TODO |
| AI assistant | the chat is **not connected** yet (it answers "not connected"); Financa already exposes its tools at `GET/POST /finance/…/assistant/tools` behind the same rights | `finance-assistant-tools.service.ts`. The leave and contract tools will follow that pattern |
| Audit trail | no general one. Per-module logs: `FinanceAudit`, `TerreniAudit`, `ProjectActivity`, `CustomsHistory`. Plus **Zhbëj (undo)**: a database trigger on every table copies every changed row (before and after) into `ChangeRow` | `undo.prisma`, migration "undo". See Q-5 |
| Public holidays | **none** | new table `public_holidays`, seeded |
| Settings table | per module (`EngineerSettings`, `CustomsProductSettings`), no general one | a new small `employee_settings` (key/value) table for section 11 |

## 5. File storage (spec 2.3): not durable in production

- The code already supports **Cloudflare R2** (`apps/api/src/integrations/storage/r2-store.ts`): when `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` are set, uploads go to a private bucket and reach the browser only through signed, expiring links. Otherwise they go to the disk (`UPLOADS_DIR`).
- **In production R2 is not set.** Render's free disk is wiped on every restart and deploy, so today every upload (projects, offers, transport photos) is lost.
- **Proposed step one, before phase 1 goes on:** create an R2 bucket in Cloudflare and set the four `R2_*` variables on Render. No code change is needed. This needs your Cloudflare account (or tell me to set the variables once you have the keys). Contracts and ID copies are not uploaded anywhere until this is done.

## 6. What I will add and touch

**New tables** (Prisma, one migration per phase, additive only, no drop or rename):
- Phase 1: `EmploymentContract`, `JobDuty`, `PersonalDetails`, `EmployeeDocument`, `Education`, `EmployeeProfileAudit`, `EmployeeSetting`; new optional columns on `Employee`: `firstName`, `lastName`, `status` (aktiv/larguar), `reportsToId`, `workPhone`, `workEmail`, `photoFileId`. `fullName` stays (everything else reads it) and is kept in step on save.
- Phase 2: `LeaveEntitlement`, `Absence`, `PublicHoliday`.
- Phase 3: `SalaryRecord`, `Bonus`, `PayDetails`, `Certificate`.

**Encryption:** personal number and bank account with AES-256-GCM, key in a new env variable `PROFILE_DATA_KEY` (Render and local `.env`, never in git); `…_last4` stored beside for display.

**API:** a new module `apps/api/src/modules/employee-profile/` (controller, service, access rules, the pure engine in `engine/` with its tests). Existing modules get small additions only:
- `company`: the facts for the Struktura side panel and the "Në pushim deri…" pill.
- `work`: a warning when a task is given for days the person is on leave.
- `notifications`: the reminders.
- `reports` (Raporti javor): one line of who was away.

**Web:** `apps/web/src/features/employee-profile/` (pages, components, queries), routes under `/company/:personId…` (the app's Struktura route is `/company`, not `/struktura`), a link on `PersonCard`/`PersonPanel`, and `/profile` opening the own profile when the flag is on.

**Migrations:** local `acsolar` was built with `db push`, so migration files are written with `prisma migrate diff` (never a shadow database against it). Before the first migration: a backup of local and production (`pg_dump`), stored outside git, path reported.

## 7. Conflicts with the spec found in the code

1. **Deleting people.** Struktura has "Fshi" on a person (`DELETE /employees/:id`), and the person's salary is deleted with them (cascade). Rule A-8 says nothing is deleted. Proposal: with the flag on, "Fshi" becomes "Shëno si të larguar" (status larguar), the delete endpoint refuses a person who has a profile record.
2. **Anyone logged in can create, edit and delete people.** `POST/PATCH/DELETE /employees` have no role check today. The profile's rights will be enforced on its own endpoints; I propose to also limit those three to admins (one small change, outside the profile).
3. **Salary today is one overwritten number** (`EmployeeSalary.monthlyEur`, euros as decimals) used by Financa → Pagat. See Q-3.
4. **The undo log copies salary and personal rows** (Q-5).

## 8. Open questions (need your answer before phase 1)

- **Q-1 Owners.** Owner rights = Administrator on Përdoruesit (`stockRole = ADMIN`)? Locally Vigan has no login; in production does he?
- **Q-2 Erza.** Erza's finance rights = the "Financa" switch on Përdoruesit (`customsFinance`)? And Arta (Kontabiliste): a colleague, or finance like Erza?
- **Q-3 Salary.** Proposal: `SalaryRecord` (history, cents) becomes the source; Financa → Pagat keeps working and reads the current salary from it; `EmployeeSalary` is filled from the latest row (kept for compatibility, never edited by hand when the flag is on). OK?
- **Q-4 Durable storage.** Will you create the R2 bucket (section 5), or should documents wait?
- **Q-5 Undo log.** Exclude the private tables (personal data, salary, bonus, pay details, documents) from the Zhbëj trigger, so salaries never sit in the general change log? Their history is kept anyway by rule A-2 and the profile's own audit.
- **Q-6 Deleting people** (section 7.1–7.2): OK to turn "Fshi" into "Larguar" with the flag on, and limit editing people to admins?
- **Q-7 Routes.** `/company/:personId`, `/company/:personId/pushimet` etc., instead of `/struktura/…`, to match the existing `/company` page. OK?
- **Q-8 Reference files.** I have only the spec. The PDF of the boards, the three reference images and the v1 PDF are not in the repo; the boards I can read from the canvas link. Please drop the files into `docs/profili/reference/`, or confirm the canvas is enough.
- **Q-9 Phone.** The phone screens follow v1 PDF pages 6–7, which I don't have (Q-8).

Excluded by your decision: **Certifikata «Ndihma e parë»** is not built (noted in the spec, Out of scope). On the canvas it appears in three places, which the build leaves out:
- board 1 (Përmbledhje), Kërkon vëmendje: the row «Certifikata «Ndihma e parë» · Skaduar · Ngarko»;
- board 2 (Profili personal), certificates: «Ndihma e parë · Skadoi më 2 nëntor 2026»;
- board 6 (Dokumentet): the row «Certifikata «Ndihma e parë» · Mungon». Without it the demo person's papers read «5 nga 5», not «5 nga 6 · 1 mungon» as in spec 8.6; the "missing" state is still built and tested with another paper.
