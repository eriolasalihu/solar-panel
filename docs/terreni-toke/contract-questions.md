# Terreni · contract questions and the choices made

Where the SPEC, the blueprint and the decisions left something open, the
contract chose what fits a real PV site best. Each item says what was
chosen and where it lives, so Eriola or the engineer can overrule it with
one change.

1. **Forecast day count.** SPEC §5.6 says "the date reached after
   ⌈remaining ÷ rate⌉ project workdays from today". Chosen: the N-th
   workday *after* today (today's work is already in the approved
   reports). Drenas F7: 790 m at 30 m/day = 27 workdays → 2026-12-10. The
   prototype's demo forecast dates (2 Dec, 16 Dec, 20 Nov, 9 Dec) are
   hand-typed and not consistent with any single rule, so they are not
   reproduced. `addWorkdays()` in `terreni-progress.ts`.

2. **Rate of a sequential phase.** "Approved quantity on the phase's unit"
   is read as the quantity of the phase's *progress step* (F3.6 bolts, F5.3
   trays, F7.7 backfill), because that is what `doneQty` measures. For
   F2/F4/F6/F8/F10 it is the phase-level lines. `rate7d()` and
   `TerreniProjectsService` deltas.

3. **"A raportues is a member of exactly one live project."** Prisma
   cannot write a partial unique index and `migrate diff` would report it
   as drift, so a trigger (`terreni_member_one_project`) keeps a RAPORTUES
   in one project *at a time*; "live" is handled by moving him when a
   project closes (`PUT …/members`). Staff may be members of many.

4. **Who is "finance", who is "sales".** Neither exists as a role in the
   app. Chosen: every staff login that is not admin/owner, not
   `terreniRole` INXHINIER / INXHINIER_ASISTENT / LEXUES and not the stock
   manager gets **NONE** — Erza, Blerta and future logins see no Terreni
   until an admin gives them a role. `LEXUES` (read-only) was added so
   read access can be granted without code. The stock manager (Besi) is
   LEXUES by his stock role, as decided.

5. **Mount type backfill.** Existing projects: a project with an old
   `FieldPlan` becomes TOKE (the old Terreni was the piles-and-tables
   process), `siteType HOME → SHTEPI`, `INDUSTRY → FABRIKE`, everything
   else `KULM`; new projects default to KULM. Editable at
   `PATCH /terreni/projects/:id/mount-type`. Please check the TOKE guess
   against the real list before the production migration runs.

6. **Photos and the offline queue.** A report *declares* its photos
   (`clientPhotoId`), the bytes come afterwards one by one, each upload
   idempotent; the minimum (1, or 3 for 8.7) is enforced at **approval**,
   not at submit, so a report whose photos are still queued is not lost.
   Signed photo links last 1 hour (SPEC C-5) rather than the app's 12 h.

7. **Harta auto-distribution.** A line that names its table / segment is
   applied first; the totals then fill the next tables in block order
   (A1, A2, …). Panels go to tables with purlins first; clamps to full
   tables first; a trench segment counts a layer only when that layer's
   metres reach the segment's end. `syncTables()` / `syncSegments()`.

8. **An option turned off on a KRYER phase.** As in the prototype: the
   phase stays KRYER (data is never lost) but is not applicable, so it
   leaves the counts (19 → 18) until the option is back on.

9. **Closing a checklist phase.** KRYER needs every *applicable* step done
   and every MIRATUAR check ticked; proposals (PROPOZIM) never block. A
   phase with no steps and no unit (P4, F9, F12) is closed by the engineer
   when its checks are done.

10. **Phases → project stage.** `terreni-stage-links.ts`: P1 → 1.1, 1.2;
    P2 → 2.1; P6 → 3.2, 3.3, 3.4; F1 → 4.1; F3 → 4.2; F4 → 4.3; F5 → 4.5;
    F10 → 4.4; F12 → 4.6, 5.2, 5.3 (5.3 wins the deal). 2.2 Kontrata,
    3.1, 5.1 Kyçja me KEDS and 5.4 Garancia stay with the team / stock.
    The stage moves forward (forced, reason "Nga Terreni: …"), never back.

11. **Generated columns.** `piles_per_table` / `panels_per_table` are not
    stored (Prisma has no generated columns); `BlueprintView.derived`
    carries them from the engine.

12. **The audit is append-only** through a trigger that refuses UPDATE;
    DELETE is left to the undo system (it is the only thing that removes
    rows an action inserted, and it records itself). Audit rows have no
    foreign keys, so they outlive projects and reports.

13. **Soft delete.** Reports and problems carry `deletedAt` for the
    future; the contract has no delete route (approved reports are
    immutable, rejected ones are kept). Projects use the app's trash.

14. **Reviewing twice.** The second review answers 409 ("applies once");
    a different decision afterwards is also 409 — reopening an approved
    report is not in the contract (correct with a new report, or adjust
    quantities / phase status, both audited).

15. **Who is the reporter of a staff report.** The prototype's form has a
    "Raportuesi" select; the API always records the caller. Agoni
    reporting for Fatos is Agoni's report. If the engineer wants to enter
    a worker's report on his behalf, add an optional `onBehalfOfUserId`
    (manage) later.

16. **Report date.** Must not be in the future; no lower bound (a report
    for last Saturday typed on Monday is fine). The engineer sees the date
    in the review.

17. **Decimals.** The DTO accepts up to 2 decimals for any quantity
    (metres); the engine does not force whole numbers for pila / tabela /
    panele. If the engineer wants whole counts enforced, it is one
    `@IsInt()` per unit code.

18. **Notifications.** Submit → reviewers (admins + Rroni + Agoni);
    review → the reporter; a problem → reviewers; 17:05 "Ende pa raport
    sot" → reviewers + the project manager. WhatsApp is the next round.

19. **Unit codes.** Kept exactly as the blueprint writes them, diacritics
    included (`inverterë`, `copë`); the UI shows them as they are.

20. **The web's `/terreni` vs the old `/engineer/field`.** The contract
    keeps the SPEC's URLs (`/terreni`, `/raportuesi`,
    `features/terreni/routes.ts`); the old addresses redirect once the old
    module is removed.

21. **`LEXUES` for logistics writes nothing** — including problems. If
    Besi should be able to open a problem (a missing material on site),
    give him INXHINIER_ASISTENT or add a `problem` capability.

## Added while building the backend (12 Nov 2026)

22. **The reporters' logins.** The old `/field/workers` went with the old
    module; `GET/POST /terreni/reporters`, `PATCH /terreni/reporters/:id`
    (capability `manage`: Rroni and the admins) create and change the phone
    + PIN logins and attach each to his one project. Contractors are
    still managed where they were (Company / partners); the reporter only
    points at one.

23. **A staff list for the members picker.** `GET /users` is admins-only;
    the engineer needs a list to pick MBIKEQYRES / INXHINIER members, so
    `GET /terreni/staff` (manage) answers the active office logins with
    their Terreni access.

24. **`PUT …/quantities` merges.** Keys not sent keep their value, so the
    Plani tab may save one input at a time; the stored object is always
    the full one.

25. **`BlueprintView.warnings`** (optional, additive): the only warning
    today is the blocks' table count against `quantities.tabela`.

26. **Line labels** are structural, not the step's title:
    `"+2 tabela · 8.3.2 (B7)"`, `"+52 panele (A7)"`, `"✓ 8.6.1"`,
    `"+30 m · 8.7.1 (seg. 3)"`. The web may rebuild its own from
    `stepCode` / `unitCode` / `qtyDelta`.

27. **A reporter's `overrideReason` is dropped** on submit; only a login
    with `review` can carry one (an engineer entering a report himself).

28. **Ticking a step of a KRYER phase** is refused (409 "… hapeni përsëri
    për ta ndryshuar."): the phase is reopened first, so the audit shows
    the reopening.

29. **The stage move is inside the phase's transaction**
    (`ProjectsService.changeStageIn(tx, …)`), not a second request; the
    old "a stage moved by hand closes the field phases behind it"
    catch-up is gone — only Terreni moves the project now, never the other
    way (decision 4).

30. **What the old module's removal changed elsewhere.** The header
    search's REPORT hits are Terreni reports (`id` is a UUID string, `tag`
    is the status); the calendar's FIELD items are Terreni phases with
    plan dates (link `/terreni/:id/faza/:code`); the weekly report's
    `projects.field` counts are Terreni reports sent / approved / rejected;
    a stage summary's "Terreni" lines come from `TerreniReport`; a project
    delete also removes `terreni/{projectId}/` on the storage; the trash
    labels name the Terreni tables; `FieldModule`'s routes answer 404 and
    old `FIELD_*` notifications keep their old links (`/engineer/field/…`
    — the web should redirect them to `/terreni/:id`). Field-worker
    logins, `User.kind` and `POST /auth/pin-login` are unchanged.

31. **Reminder switch.** `TERRENI_REMINDERS=off` (the old
    `FIELD_REMINDERS=off` still counts) and `NODE_ENV=test` keep the 17:05
    timer off; the once-a-day lock is the `reminder.sent` audit row under
    a Postgres advisory lock.

32. **Open: the old files.** `field/{reportId}/` folders on the storage
    (R2) are orphaned by the drop migration; delete them after the Neon
    backup is confirmed.

33. **Open: "Raport i shpejtë".** The engineer's site report
    (`POST /engineer/projects/:id/reports`, a `ProjectReport` with photos
    and a voice message) was kept: it is the Projects workspace's
    "Raportet", not the old field module. Say if it should go too.

34. **Open: ESLint.** `@typescript-eslint/no-unused-vars` now ignores
    `_name` parameters (apps/api/.eslintrc.js), the convention the contract
    stubs already used.
