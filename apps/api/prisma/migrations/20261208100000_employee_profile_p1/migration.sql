-- Profili i punonjësit, phase 1 (docs/profili/PROFILI-SPEC.md).
-- Additive only: new enums, tables and three nullable/defaulted columns on
-- "Employee". Nothing is dropped or renamed.

-- CreateEnum
CREATE TYPE "EmployeeStatus" AS ENUM ('AKTIV', 'LARGUAR');

-- CreateEnum
CREATE TYPE "ContractType" AS ENUM ('PA_AFAT', 'ME_AFAT', 'PUNE_SPECIFIKE');

-- CreateEnum
CREATE TYPE "ContractKind" AS ENUM ('CONTRACT', 'ANNEX');

-- CreateEnum
CREATE TYPE "EmployeeDocKind" AS ENUM ('KONTRATE', 'ANEKS', 'LETERNJOFTIM', 'DIPLOME', 'DEKLARATE_PRIMARE', 'CERTIFIKATE', 'RAPORT_MJEKU', 'TJETER');

-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "leftOn" DATE,
ADD COLUMN     "reportsToId" INTEGER,
ADD COLUMN     "status" "EmployeeStatus" NOT NULL DEFAULT 'AKTIV';

-- CreateTable
CREATE TABLE "EmploymentContract" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "kind" "ContractKind" NOT NULL DEFAULT 'CONTRACT',
    "type" "ContractType",
    "number" TEXT,
    "signedOn" DATE,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE,
    "probationEndsOn" DATE,
    "hoursPerWeek" INTEGER,
    "workplace" TEXT,
    "noticeDays" INTEGER,
    "documentId" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,

    CONSTRAINT "EmploymentContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobDuty" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" INTEGER,

    CONSTRAINT "JobDuty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalDetails" (
    "employeeId" INTEGER NOT NULL,
    "legalName" TEXT,
    "bornOn" DATE,
    "personalNoEncrypted" TEXT,
    "personalNoLast4" TEXT,
    "address" TEXT,
    "privatePhone" TEXT,
    "privateEmail" TEXT,
    "emergencyName" TEXT,
    "emergencyRelation" TEXT,
    "emergencyPhone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" INTEGER,

    CONSTRAINT "PersonalDetails_pkey" PRIMARY KEY ("employeeId")
);

-- CreateTable
CREATE TABLE "Education" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "degree" TEXT NOT NULL,
    "field" TEXT,
    "school" TEXT NOT NULL,
    "year" INTEGER,
    "documentId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,

    CONSTRAINT "Education_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeDocument" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "kind" "EmployeeDocKind" NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "note" TEXT,
    "uploadedById" INTEGER,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,

    CONSTRAINT "EmployeeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeProfileAudit" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "userId" INTEGER,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeProfileAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmploymentContract_employeeId_idx" ON "EmploymentContract"("employeeId");

-- CreateIndex
CREATE INDEX "JobDuty_employeeId_idx" ON "JobDuty"("employeeId");

-- CreateIndex
CREATE INDEX "Education_employeeId_idx" ON "Education"("employeeId");

-- CreateIndex
CREATE INDEX "EmployeeDocument_employeeId_kind_idx" ON "EmployeeDocument"("employeeId", "kind");

-- CreateIndex
CREATE INDEX "EmployeeProfileAudit_employeeId_createdAt_idx" ON "EmployeeProfileAudit"("employeeId", "createdAt");

-- AddForeignKey
ALTER TABLE "EmploymentContract" ADD CONSTRAINT "EmploymentContract_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmploymentContract" ADD CONSTRAINT "EmploymentContract_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "EmployeeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobDuty" ADD CONSTRAINT "JobDuty_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalDetails" ADD CONSTRAINT "PersonalDetails_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Education" ADD CONSTRAINT "Education_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Education" ADD CONSTRAINT "Education_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "EmployeeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfileAudit" ADD CONSTRAINT "EmployeeProfileAudit_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_reportsToId_fkey" FOREIGN KEY ("reportsToId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Zhbëj (undo): the private tables stay out of the general change log
-- (discovery Q-5). Their history is the profile's own audit (rule A-2).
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
        'PersonalDetails', 'EmployeeDocument', 'EmployeeProfileAudit'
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

DROP TRIGGER IF EXISTS zz_undo_record ON "PersonalDetails";
DROP TRIGGER IF EXISTS zz_undo_record ON "EmployeeDocument";
DROP TRIGGER IF EXISTS zz_undo_record ON "EmployeeProfileAudit";

SELECT undo_attach_triggers();
