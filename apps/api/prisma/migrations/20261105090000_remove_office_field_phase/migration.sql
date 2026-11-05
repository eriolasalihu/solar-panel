-- Field phase 0 "Puna në zyrë" (Zyra) goes: the permits, the design, the
-- order and the contractor are followed in the project's stages (2 Oferta
-- & kontrata, 3 Materiali). The field process starts at 1 Matja; phases
-- 1-9 keep their numbers (the step links use them, e.g. 8.4 -> 5.1).
--
-- Its rows go with it: the phase, its sub-phases (0.1-0.4) and checks,
-- any report sent on it (with its files' rows; an issue raised from one
-- stays, unlinked) and unsent drafts for it.

DELETE FROM "FieldReport" WHERE "phase" = 'OFFICE';
DELETE FROM "FieldCheck" WHERE "phase" = 'OFFICE';
DELETE FROM "FieldSubphase" WHERE "phase" = 'OFFICE';
DELETE FROM "FieldPhase" WHERE "phase" = 'OFFICE';
DELETE FROM "FieldReportDraft" WHERE "key" LIKE '%:OFFICE:%';

CREATE TYPE "FieldPhaseKey_new" AS ENUM ('SURVEY', 'SITE', 'PILES', 'STRUCTURE', 'TRENCHES', 'PANELS', 'INVERTERS', 'TESTING', 'HANDOVER');
ALTER TABLE "FieldPhase" ALTER COLUMN "phase" TYPE "FieldPhaseKey_new" USING ("phase"::TEXT::"FieldPhaseKey_new");
ALTER TABLE "FieldSubphase" ALTER COLUMN "phase" TYPE "FieldPhaseKey_new" USING ("phase"::TEXT::"FieldPhaseKey_new");
ALTER TABLE "FieldCheck" ALTER COLUMN "phase" TYPE "FieldPhaseKey_new" USING ("phase"::TEXT::"FieldPhaseKey_new");
ALTER TABLE "FieldReport" ALTER COLUMN "phase" TYPE "FieldPhaseKey_new" USING ("phase"::TEXT::"FieldPhaseKey_new");
ALTER TYPE "FieldPhaseKey" RENAME TO "FieldPhaseKey_old";
ALTER TYPE "FieldPhaseKey_new" RENAME TO "FieldPhaseKey";
DROP TYPE "FieldPhaseKey_old";
