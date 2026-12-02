# Ofertat — rights matrix (phases 1–2)

Source of truth in code: `apps/api/src/modules/ofertat/ofertat-access.ts`. The level is read from the database on every request, never from the login token.

| Level | Who (today) | How it is recognised |
|---|---|---|
| PRONAR | the owners | employee job title "Pronar" |
| ADMIN | admins | stockRole ADMIN without that title |
| KRYESOR | lead engineer | terreniRole INXHINIER |
| INXHINIER | engineer | terreniRole INXHINIER_ASISTENT |
| FINANCA | finance | customsFinance |
| LOGJISTIKA | stock manager | stockRole MANAGER |
| NONE | field workers, everyone else | — |

| Capability | PRONAR | ADMIN | KRYESOR | INXHINIER | FINANCA | LOGJISTIKA |
|---|---|---|---|---|---|---|
| Open Ofertat (the list) | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ (no values) |
| See costs, margin, profit (A-12) | ✓ | ✓ | ✓ | – | ✓ | – |
| See Kufijtë, Katalogu, Recetat, Raporti | ✓ | ✓ | ✓ | – | ✓ | – |
| Prepare an offer | ✓ | ✓ | ✓ | without prices | – | – |
| Open an offer | ✓ | ✓ | ✓ | ✓ (no values) | ✓ (read only) | accepted ones only |
| Set the price (margin, typed price, costs) | ✓ | ✓ | ✓ | – | – | – |
| Commercial terms (plan, validity, delivery, warranty, inclusions/exclusions) | ✓ | ✓ | ✓ | ✓ (spec §9) | – | – |
| Change the temperatures on one offer (Tmin, Tcell) | ✓ | ✓ | ✓ | – | – | – |
| Create the PDF (shkalla 0 or approved) | ✓ | ✓ | ✓ | – | – | – |
| Decide an approval (never own version) | ✓ | – | – | – | – | – |
| Change price/profit/approval limits | ✓ | ✓ | – | – | – | – |
| Change technical limits, documents, cost groups, mount table | ✓ | ✓ | ✓ | – | – | – |
| Move a check to/from «Bllokon» | ✓ | ✓ | – | – | – | – |
| Recipes and catalogue (datasheets, costs) | ✓ | ✓ | ✓ | – | – | – |

With `OFERTAT_V1` off every route except `GET /ofertat/me` answers 404. Covered by `apps/api/test/integration/ofertat.int-spec.ts`.
