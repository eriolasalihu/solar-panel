# Terreni · access matrix (SPEC §6 on this stack)

The SPEC's RLS matrix, implemented as API guards: every row below is a route in
`apps/api/src/modules/terreni/*.controller.ts` guarded by `AuthGuard` (login),
`TerreniGuard` (the capability of the route) and, for reporters, the project
scoping inside the services. Nothing is enforced in the browser only: the web
hides what a login may not do, the API refuses it anyway.

## 1. Who is what

The level is derived on every request from the database (never from the
token), in `terreni-access.ts` → `terreniAccessOf(user)`:

| Level | Who | How it is recognised |
|---|---|---|
| `ADMIN` | Edon, Vigan | `User.stockRole = ADMIN`, or the job title "Pronar" in Company structure |
| `INXHINIER` | Rroni | `User.terreniRole = INXHINIER` |
| `INXHINIER_ASISTENT` | Agoni | `User.terreniRole = INXHINIER_ASISTENT` |
| `LEXUES` | Besi (logjistika), anyone given read-only | `User.stockRole = MANAGER`, or `User.terreniRole = LEXUES` |
| `RAPORTUES` | the subcontractor's reporters (Fatos, Arben) | `User.kind = FIELD_WORKER` (phone + PIN login) |
| `NONE` | Erza (finance), sales, every other staff login | everything else |

`terreniRole` is set by an admin on "Përdoruesit" (the backend stream adds it
to `PATCH /users/:id`; the web stream adds the select). A field worker's
level never depends on `terreniRole`.

## 2. Capabilities

Each route asks for one capability (`@TerreniAccess('…')`); a level has it
or not. `TerreniGuard` answers **403 `Terreni nuk është i hapur për ju.`** for
`NONE`, and **403 `Nuk keni leje për këtë veprim në Terreni.`** for a level
below the route.

| Capability | ADMIN | INXHINIER | INXHINIER_ASISTENT | LEXUES | RAPORTUES | NONE |
|---|---|---|---|---|---|---|
| `read` — open the module, projects, phases, reports, Harta, members | ✓ | ✓ | ✓ | ✓ | ✓ own project | — |
| `report` — submit field reports, upload photos | ✓ | ✓ | ✓ | — | ✓ own project | — |
| `review` — approve / reject reports, tick steps and checks, open / resolve problems | ✓ | ✓ | ✓ | — | — | — |
| `manage` — instantiate, options, quantities, blocks, plan, phase status, rename "Etj.", decide proposals, members, mount type | ✓ | ✓ | — | — | — | — |
| `audit` — read `TerreniAudit` | ✓ | — | — | — | — | — |

`GET /terreni/me` returns the level and the five booleans, so the web shows
the right buttons without re-deriving the rules.

## 3. The reporter

A `FIELD_WORKER` is refused on every route by the `AuthGuard` except those
marked `@FieldWorkerAllowed()`: `GET /auth/me`, `/notifications`,
`GET /terreni/me`, `GET /terreni/template`, `POST /terreni/events/token`
and everything under **`/terreni/my/*`**. There:

- he is a `RAPORTUES` member of **exactly one** project (`TerreniMember`,
  trigger `terreni_member_one_project`); `/terreni/my/*` is scoped to it,
  a reporter without a membership gets **403 `Nuk jeni anëtar i asnjë
  projekti në terren. Kontaktoni zyrën.`**;
- he reads his project's blueprint view, his own reports and the reporter
  home; he never sees users, prices, other projects, the review screen, the
  audit, the Mirato / Fshi buttons of the engineer checks (the web hides
  them, the API refuses `review` / `manage`);
- `reporterId` is always the caller: the body carries no reporter;
- the live stream only carries the events of his project (membership
  re-read every 25 s);
- photos: he uploads to his own SENT reports; he reads photos through the
  same signed links as everyone (a link is the permission).

Staff may call `/terreni/my/*` too: they see the project they are a member
of (a supervising engineer on his phone).

## 4. Route by route

| Route | Capability | Notes |
|---|---|---|
| `GET /terreni/me` | read | reporters too |
| `GET /terreni/template` | read | reporters too |
| `POST /terreni/template/checks/:id/decide` | manage | template-wide, audited |
| `GET /terreni/projects` | read | every mount type |
| `GET /terreni/review-queue` | review | |
| `GET /terreni/projects/:id` | read | |
| `GET /terreni/projects/:id/harta` | read | |
| `POST /terreni/projects/:id/blueprint` | manage | TOKE only |
| `PATCH /terreni/projects/:id/options/:key` | manage | audited |
| `PUT /terreni/projects/:id/quantities` | manage | audited |
| `PUT /terreni/projects/:id/blocks` | manage | |
| `PATCH /terreni/projects/:id/plan` | manage | |
| `PATCH /terreni/projects/:id/mount-type` | manage | audited |
| `PATCH /terreni/projects/:id/phases/:code/status` | manage | audited |
| `PATCH /terreni/projects/:id/phases/:code` | manage | |
| `PATCH /terreni/projects/:id/steps/:code/done` | review | |
| `PATCH /terreni/projects/:id/steps/:code/title` | manage | editable slots only |
| `PATCH /terreni/checks/:id` | review | |
| `GET /terreni/projects/:id/problems` | read | |
| `POST /terreni/projects/:id/problems` | review | |
| `POST /terreni/problems/:id/resolve` | review | |
| `GET /terreni/projects/:id/members` | read | |
| `PUT /terreni/projects/:id/members` | manage | |
| `GET /terreni/reporters`, `POST /terreni/reporters`, `PATCH /terreni/reporters/:id` | manage | the phone + PIN logins (replaces `/field/workers`) |
| `GET /terreni/staff` | manage | office logins for the members picker |
| `GET /terreni/projects/:id/audit` | audit | |
| `GET /terreni/projects/:id/reports` | read | |
| `POST /terreni/projects/:id/reports` | report | staff reports as themselves |
| `POST /terreni/projects/:id/reports/check` | report | |
| `GET /terreni/reports/:id` | read | a reporter: own project only (403 otherwise) |
| `PUT /terreni/reports/:id/photos/:clientPhotoId` | report | own report (reporter) or any SENT report (staff) |
| `POST /terreni/reports/:id/review` | review | audited |
| `GET /terreni/photos/:id/content?exp&sig` | public, signed | 1 hour |
| `POST /terreni/events/token` | read | reporters too |
| `GET /terreni/events?token` | public, token | scoped per user |
| `GET /terreni/my/context` | read | reporter |
| `GET /terreni/my/project` | read | reporter |
| `GET /terreni/my/reports`, `GET /terreni/my/reports/:id` | read | own reports |
| `POST /terreni/my/reports`, `POST /terreni/my/reports/check` | report | own project |
| `PUT /terreni/my/reports/:id/photos/:clientPhotoId` | report | own report |

## 5. Data the levels never see

- **Finance / sales / other staff (`NONE`)**: nothing of Terreni, not even
  the list — the sidebar entry is hidden and every call is 403.
- **Logistics (`LEXUES`)**: reads everything (projects, phases, reports,
  photos, Harta, members), writes nothing — the UI shows no buttons.
- **Reporters**: no other project, no user list, no audit, no review.
- **Audit**: admins only (`TerreniAudit` is also outside the 31-day undo
  window: it is never deleted).

## 6. Where it is tested

`apps/api/test/integration/terreni-access.int-spec.ts` runs the matrix over
HTTP on a real database: each level's `me`, 403 for `NONE`, 403 vs 200 per
capability, the reporter kept to `/terreni/my`, the stream token, plus the
database rules (one project per reporter, non-negative quantities, table
ranges, append-only audit, mount type default).
`terreni-flow.int-spec.ts` is SPEC §9.2 on the API: a reporter reads and
submits for his project only and never names another reporter, the finance
login gets 403, the assistant reviews but cannot change quantities or
decide proposals, instantiate on a roof → the Albanian error and on a park
→ 19/51/51/40/17, a review applied once, cap / order refused then overridden
with an audited reason, the idempotent submit, the closed gate, an option
off, the stage links, the 17:05 reminder, the reporter logins.
