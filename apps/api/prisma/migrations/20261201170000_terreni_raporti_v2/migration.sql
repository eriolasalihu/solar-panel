-- Terreni · Raporti nga terreni v2 (docs/terreni-raporti/SPEC.md §4).
-- Additive only: new enums, new nullable / defaulted columns, a backfill,
-- then the constraints and the number trigger. Nothing is dropped,
-- renamed or rewritten; "hasProblem" stays and is still written.
-- Order matters: the unique number index comes after the backfill.

-- 1. Columns ------------------------------------------------------------

-- CreateEnum
CREATE TYPE "TerreniProblemLevel" AS ENUM ('NONE', 'NOTE', 'BLOCKING');

-- CreateEnum
CREATE TYPE "TerreniNoWorkReason" AS ENUM ('SHI', 'MATERIAL', 'EKIPI', 'VENDIM', 'TJETER');

-- AlterTable
ALTER TABLE "TerreniBlueprint" ADD COLUMN     "reportDeadline" TEXT NOT NULL DEFAULT '17:00',
ADD COLUMN     "reportSeq" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "TerreniReport" ADD COLUMN     "autoChecks" JSONB,
ADD COLUMN     "crewCount" INTEGER,
ADD COLUMN     "isNoWork" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "noWorkReason" "TerreniNoWorkReason",
ADD COLUMN     "openedAt" TIMESTAMP(3),
ADD COLUMN     "openedById" INTEGER,
ADD COLUMN     "problemLevel" "TerreniProblemLevel" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "reportNo" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "submittedLate" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "TerreniReportLine" ADD COLUMN     "correctionReason" TEXT,
ADD COLUMN     "qtyAccepted" DECIMAL(12,2),
ADD COLUMN     "unitLabels" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "TerreniReportPhoto" ADD COLUMN     "projectStepId" INTEGER,
ADD COLUMN     "unitLabel" TEXT;

-- 2. Backfill (reproducible; rows that already have a value are skipped) --

-- The problem level of the old reports: "Ka problem" -> NOTE.
UPDATE "TerreniReport" SET "problemLevel" = 'NOTE'
WHERE "hasProblem" AND "problemLevel" = 'NONE';

-- Report numbers per project, in the order of the work day, then the time
-- sent, then the id: stable for the same data. Deleted reports keep a
-- number too, so a number is never given twice.
UPDATE "TerreniReport" r
SET "reportNo" = n.next_no
FROM (
  SELECT x."id",
         COALESCE((SELECT max(y."reportNo") FROM "TerreniReport" y
                   WHERE y."projectId" = x."projectId"), 0)
         + row_number() OVER (PARTITION BY x."projectId"
                              ORDER BY x."reportDate", x."submittedAt", x."id") AS next_no
  FROM "TerreniReport" x
  WHERE x."reportNo" = 0
) n
WHERE r."id" = n."id";

-- Each project's counter starts after its last number.
UPDATE "TerreniBlueprint" b
SET "reportSeq" = GREATEST(b."reportSeq", m.last_no)
FROM (
  SELECT "projectId", max("reportNo") AS last_no
  FROM "TerreniReport" GROUP BY "projectId"
) m
WHERE b."projectId" = m."projectId";

-- 3. Constraints ---------------------------------------------------------

-- CreateIndex
CREATE UNIQUE INDEX "TerreniReport_projectId_reportNo_key" ON "TerreniReport"("projectId", "reportNo");

-- CreateIndex
CREATE INDEX "TerreniReport_reportDate_idx" ON "TerreniReport"("reportDate");

-- CreateIndex
CREATE INDEX "TerreniReport_openedById_idx" ON "TerreniReport"("openedById");

-- CreateIndex
CREATE INDEX "TerreniReportPhoto_projectStepId_idx" ON "TerreniReportPhoto"("projectStepId");

-- AddForeignKey
ALTER TABLE "TerreniReport" ADD CONSTRAINT "TerreniReport_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReportPhoto" ADD CONSTRAINT "TerreniReportPhoto_projectStepId_fkey" FOREIGN KEY ("projectStepId") REFERENCES "TerreniStep"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Every report has a number (the trigger below gives it).
ALTER TABLE "TerreniReport"
  ADD CONSTRAINT "TerreniReport_reportNo_check" CHECK ("reportNo" >= 1);

-- A no-work day says why.
ALTER TABLE "TerreniReport"
  ADD CONSTRAINT "TerreniReport_noWork_check" CHECK (NOT "isNoWork" OR "noWorkReason" IS NOT NULL);

ALTER TABLE "TerreniReport"
  ADD CONSTRAINT "TerreniReport_crewCount_check" CHECK ("crewCount" IS NULL OR "crewCount" >= 0);

-- What the engineer accepts is never negative.
ALTER TABLE "TerreniReportLine"
  ADD CONSTRAINT "TerreniReportLine_qtyAccepted_check" CHECK ("qtyAccepted" IS NULL OR "qtyAccepted" >= 0);

ALTER TABLE "TerreniBlueprint"
  ADD CONSTRAINT "TerreniBlueprint_reportDeadline_check" CHECK ("reportDeadline" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

-- 4. The report number ---------------------------------------------------

-- A new report takes the next number of its project, whatever creates it
-- (the API, a seed, a test). The counter row is locked by the UPDATE, so
-- two reports sent at once get two numbers. A report put back by undo
-- keeps its number and the counter never goes below it.
--
-- The counter update is kept out of the undo history (app.change_set is
-- cleared for it and put back): undoing a report removes the report but
-- not the number, so the number is never given again.
CREATE OR REPLACE FUNCTION terreni_report_number() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  tag text := current_setting('app.change_set', true);
  next_no integer;
BEGIN
  PERFORM set_config('app.change_set', '', true);
  IF NEW."reportNo" IS NULL OR NEW."reportNo" = 0 THEN
    UPDATE "TerreniBlueprint" SET "reportSeq" = "reportSeq" + 1
    WHERE "projectId" = NEW."projectId"
    RETURNING "reportSeq" INTO next_no;
    IF next_no IS NULL THEN
      PERFORM set_config('app.change_set', COALESCE(tag, ''), true);
      RAISE EXCEPTION 'Projekti % nuk ka fazat e Terrenit', NEW."projectId";
    END IF;
    NEW."reportNo" := next_no;
  ELSE
    UPDATE "TerreniBlueprint" SET "reportSeq" = NEW."reportNo"
    WHERE "projectId" = NEW."projectId" AND "reportSeq" < NEW."reportNo";
  END IF;
  PERFORM set_config('app.change_set', COALESCE(tag, ''), true);
  RETURN NEW;
END;
$$;

CREATE TRIGGER terreni_report_number
  BEFORE INSERT ON "TerreniReport"
  FOR EACH ROW EXECUTE FUNCTION terreni_report_number();

-- A report's number is permanent: it never changes once given.
CREATE OR REPLACE FUNCTION terreni_report_number_fixed() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."reportNo" IS DISTINCT FROM OLD."reportNo" THEN
    RAISE EXCEPTION 'Numri i raportit nuk ndryshohet (nr. %)', OLD."reportNo";
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER terreni_report_number_fixed
  BEFORE UPDATE OF "reportNo" ON "TerreniReport"
  FOR EACH ROW EXECUTE FUNCTION terreni_report_number_fixed();
