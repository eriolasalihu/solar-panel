# Terreni · Raporti nga terreni v2 — access matrix

2 Dec 2026 · branch `feat/terreni-raporti` · SPEC §7

The spec asks for RLS. This app has no RLS: the same rules are enforced in the API, on every request, from the database (never from the token):

- **`TerreniGuard`** reads the user's Terreni level fresh and checks the route's capability (`@TerreniAccess(...)`, `terreni-access.ts`).
- **The services** then narrow by project and by reporter (`assertOwnProject`, `TerreniSheetService.assertCanSee`, the supersede check in `TerreniReportsService.prepare`).
- **Field reporters** (phone + PIN) are refused on every office route; theirs are `/terreni/my/*` only.
- Every v2 route answers **404 while `TERRENI_RAPORTI_V2` is off**.

## Who is who

| Spec role | Terreni level | Who |
|---|---|---|
| admin | `ADMIN` | stockRole ADMIN, or the owners (job title "Pronar") |
| inxhinier | `INXHINIER` | `terreniRole` INXHINIER (Rroni) |
| inxh. asistent | `INXHINIER_ASISTENT` | `terreniRole` INXHINIER_ASISTENT (Agoni) |
| logjistike | `LEXUES` | `terreniRole` LEXUES, or the stock manager |
| finance | `NONE` | anyone else: no Terreni at all |
| raportues | `RAPORTUES` | `kind` FIELD_WORKER, member of exactly one project |

Capabilities: `review` = admin, inxhinier, asistent · `manage` = admin, inxhinier · `archive` = review + logjistike · `report` = review + raportues.

## The matrix

| Action | admin | inxhinier | asistent | logjistike | finance | raportues | Enforced by | Proved by (`test/integration/terreni-raporti.int-spec.ts`) |
|---|---|---|---|---|---|---|---|---|
| Open the review queue | yes | yes | yes | no | no | no | `GET review-queue` · `review` | "step 4 · the queue …" |
| Decide a report (approve / return) | yes | yes | yes | no | no | no | `POST reports/:id/review` · `review` | tests 10–14 |
| Accept less than reported, with a reason | yes | yes | yes | no | no | no | same route; 0 ≤ accepted ≤ reported | tests 10, 11 |
| Override a `block` check | yes | yes | **no** | no | no | no | `review` route + `capabilities.manage` in the service | test 4 |
| Open the archive (day, month, search) | yes | yes | yes | read only | no | no | `GET archive/*` · `archive` | "opens to reviewers and logistics, not to a reporter or finance …" |
| Export PDF (one report, one day) | yes | yes | yes | **no** | no | no | `GET reports/:id/pdf`, `GET archive/day/pdf` · `review` | "PDF: one report and one day, for reviewers only" |
| Send a report | yes | yes | yes | no | no | own project | `POST …/reports` · `report` + `assertOwnProject` | tests 18–20 |
| Correct a returned report (`supersedes`) | yes | yes | yes | no | no | **own reports only** | `prepare`: returned only, once, and a reporter only his own | test 12; "Duhet korrigjuar …" |
| See own reports and decisions | yes | yes | yes | no | no | yes (own only) | `/terreni/my/*`; the sheet: `assertCanSee` | "lets a reporter open only his own reports …" |
| "Duhet korrigjuar" on the home | — | — | — | — | — | own, not yet replaced | `my/context` filters by `reporterId` | "Duhet korrigjuar …" |

## What the reporter never reaches

- **The queue, the archive, the PDFs:** office routes, refused for field workers (403). Proved for the archive and both PDFs.
- **Another project:** `assertOwnProject` on every read and write.
- **Another reporter's report:**
  - with the flag on, the sheet and `my/reports/:id` refuse it;
  - the home lists only his own;
  - a correction pointing at someone else's report is refused (403).
- **Prices:** no Terreni v2 response carries a price.

## Changes in step 7

- Both PDF routes require `review`. Logistics keeps the archive read only, as SPEC §7 says. The web hides the "PDF" and "Shkarko ditën (PDF)" buttons unless `capabilities.review`.
- Correcting a report now checks the owner. Before, a reporter could send a correction for a returned report of another reporter on the same project.
