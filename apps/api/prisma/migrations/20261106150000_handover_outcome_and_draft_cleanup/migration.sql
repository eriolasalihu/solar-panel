-- Data left behind by earlier migrations. No schema change.

-- 1. The 5-stage migration ticked 5.3 (Dorëzimi) for projects already handed
--    over but kept them OPEN. In "Kyçja & dorëzimi" a done 5.3 means the deal
--    is won, as the app does it from now on.
WITH won AS (
  UPDATE "Project" p
  SET "outcome" = 'WON', "closedAt" = COALESCE(p."closedAt", now())
  WHERE p."outcome" = 'OPEN'
    AND p."stage" = 'HANDOVER'
    AND EXISTS (
      SELECT 1 FROM "ProjectChecklistItem" i
      WHERE i."projectId" = p."id" AND i."code" = '5.3' AND i."state" = 'DONE'
    )
  RETURNING p."id"
)
INSERT INTO "ProjectActivity" ("projectId", "text")
SELECT "id", 'Projekti u dorëzua (5.3) dhe u shënua si i fituar' FROM won;

-- 2. Removing the Zyra phase deleted its reports but not the edit drafts that
--    pointed at them ("report:<id>"); sending one would fail.
DELETE FROM "FieldReportDraft"
WHERE "reportId" IS NOT NULL
  AND "reportId" NOT IN (SELECT "id" FROM "FieldReport");
