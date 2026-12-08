-- Profili i punonjësit, phase 2: Pushimet dhe mungesat (docs/profili/PROFILI-SPEC.md 5, 6).

-- CreateEnum
CREATE TYPE "AbsenceKind" AS ENUM ('VJETOR', 'MJEKESOR', 'LEJE', 'PA_PAGESE');

-- CreateEnum
CREATE TYPE "LejeReason" AS ENUM ('MARTESE', 'LINDJE', 'VDEKJE', 'DHURIM_GJAKU');

-- CreateEnum
CREATE TYPE "AbsenceState" AS ENUM ('KERKUAR', 'APROVUAR', 'REFUZUAR', 'ANULUAR');

-- CreateTable
CREATE TABLE "Absence" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "kind" "AbsenceKind" NOT NULL,
    "lejeReason" "LejeReason",
    "fromOn" DATE NOT NULL,
    "toOn" DATE NOT NULL,
    "excludedDates" TEXT[],
    "workingDays" INTEGER NOT NULL,
    "state" "AbsenceState" NOT NULL,
    "requestedById" INTEGER,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedById" INTEGER,
    "decidedAt" TIMESTAMP(3),
    "coveredById" INTEGER,
    "note" TEXT,
    "documentId" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Absence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveEntitlement" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "annualDays" DECIMAL(5,1),
    "extraDays" DECIMAL(5,1) NOT NULL DEFAULT 0,
    "extraReason" TEXT,
    "carriedOverDays" DECIMAL(5,1),
    "carryDroppedAt" TIMESTAMP(3),
    "carryDroppedDays" DECIMAL(5,1),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" INTEGER,

    CONSTRAINT "LeaveEntitlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicHoliday" (
    "id" SERIAL NOT NULL,
    "onDate" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "confirmedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,

    CONSTRAINT "PublicHoliday_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Absence_employeeId_fromOn_idx" ON "Absence"("employeeId", "fromOn");

-- CreateIndex
CREATE INDEX "Absence_state_idx" ON "Absence"("state");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveEntitlement_employeeId_year_key" ON "LeaveEntitlement"("employeeId", "year");

-- CreateIndex
CREATE INDEX "PublicHoliday_onDate_idx" ON "PublicHoliday"("onDate");

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_coveredById_fkey" FOREIGN KEY ("coveredById") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "EmployeeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveEntitlement" ADD CONSTRAINT "LeaveEntitlement_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Zhbëj (undo): absences hold sick days (health data), so they stay out of
-- the general change log like the other private tables. Their history is
-- the profile's own audit.
CREATE OR REPLACE FUNCTION undo_attach_triggers() RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  t record;
  added integer := 0;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema()
      AND c.relkind = 'r'
      AND c.relname NOT IN (
        'ChangeSet', 'ChangeRow', '_prisma_migrations', 'FinanceAudit',
        'GuardRun', 'GuardResult', 'GuardRule', 'GuardChange', 'OfferEvent',
        'OfferClientAnswer', 'OfferApproval', 'OfferCounter',
        'PersonalDetails', 'EmployeeDocument', 'EmployeeProfileAudit',
        'Absence'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_trigger g
        WHERE g.tgrelid = c.oid AND g.tgname = 'zz_undo_record'
      )
  LOOP
    EXECUTE format(
      'CREATE TRIGGER zz_undo_record AFTER INSERT OR UPDATE OR DELETE ON %I '
      'FOR EACH ROW EXECUTE FUNCTION undo_record_row()',
      t.relname
    );
    added := added + 1;
  END LOOP;
  RETURN added;
END;
$$;

DROP TRIGGER IF EXISTS zz_undo_record ON "Absence";

SELECT undo_attach_triggers();

-- Kosovo's official holidays 2026–2027 (Law No. 03/L-064), not confirmed:
-- an owner confirms the list each January (spec 5). The two Bajrams follow
-- the moon and are the expected dates; a holiday on a Sunday is followed
-- by a day off on Monday. Wrong rows are cancelled from the Pushimet tab.
INSERT INTO "PublicHoliday" ("onDate", "name") VALUES
  ('2026-01-01', 'Viti i Ri'),
  ('2026-01-02', 'Viti i Ri (dita e dytë)'),
  ('2026-01-07', 'Krishtlindjet ortodokse'),
  ('2026-02-17', 'Dita e Pavarësisë'),
  ('2026-03-20', 'Fitër Bajrami'),
  ('2026-04-06', 'Pashkët katolike (e hëna)'),
  ('2026-04-09', 'Dita e Kushtetutës'),
  ('2026-04-13', 'Pashkët ortodokse (e hëna)'),
  ('2026-05-01', 'Dita e Punëtorëve'),
  ('2026-05-09', 'Dita e Evropës'),
  ('2026-05-27', 'Kurban Bajrami'),
  ('2026-12-25', 'Krishtlindjet katolike'),
  ('2027-01-01', 'Viti i Ri'),
  ('2027-01-02', 'Viti i Ri (dita e dytë)'),
  ('2027-01-07', 'Krishtlindjet ortodokse'),
  ('2027-02-17', 'Dita e Pavarësisë'),
  ('2027-03-10', 'Fitër Bajrami'),
  ('2027-03-29', 'Pashkët katolike (e hëna)'),
  ('2027-04-09', 'Dita e Kushtetutës'),
  ('2027-05-01', 'Dita e Punëtorëve'),
  ('2027-05-03', 'Pashkët ortodokse (e hëna)'),
  ('2027-05-10', 'Dita e Evropës (e hëna)'),
  ('2027-05-17', 'Kurban Bajrami (e hëna)'),
  ('2027-12-25', 'Krishtlindjet katolike');
