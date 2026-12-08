-- Profili i punonjësit, phase 3: Paga dhe bonuset, certificates, reminders.
-- Additive only: new tables, no change to existing rows. Money in cents.

-- CreateEnum
CREATE TYPE "PayMethod" AS ENUM ('BANKE', 'TJETER');

-- CreateTable
CREATE TABLE "SalaryRecord" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "grossCents" INTEGER NOT NULL,
    "fromOn" DATE NOT NULL,
    "reason" TEXT,
    "approvedById" INTEGER,
    "annexDocumentId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,

    CONSTRAINT "SalaryRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bonus" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "paidOn" DATE NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "approvedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,

    CONSTRAINT "Bonus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayDetails" (
    "employeeId" INTEGER NOT NULL,
    "method" "PayMethod" NOT NULL DEFAULT 'BANKE',
    "bank" TEXT,
    "accountEncrypted" TEXT,
    "accountLast4" TEXT,
    "pensionEmployeeBp" INTEGER,
    "pensionEmployerBp" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" INTEGER,

    CONSTRAINT "PayDetails_pkey" PRIMARY KEY ("employeeId")
);

-- CreateTable
CREATE TABLE "Certificate" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "issuedOn" DATE,
    "expiresOn" DATE,
    "documentId" INTEGER,
    "confirmedById" INTEGER,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,

    CONSTRAINT "Certificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileReminder" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SalaryRecord_employeeId_fromOn_idx" ON "SalaryRecord"("employeeId", "fromOn");

-- CreateIndex
CREATE INDEX "Bonus_employeeId_paidOn_idx" ON "Bonus"("employeeId", "paidOn");

-- CreateIndex
CREATE INDEX "Certificate_employeeId_idx" ON "Certificate"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileReminder_key_key" ON "ProfileReminder"("key");

-- AddForeignKey
ALTER TABLE "SalaryRecord" ADD CONSTRAINT "SalaryRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRecord" ADD CONSTRAINT "SalaryRecord_annexDocumentId_fkey" FOREIGN KEY ("annexDocumentId") REFERENCES "EmployeeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bonus" ADD CONSTRAINT "Bonus_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayDetails" ADD CONSTRAINT "PayDetails_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "EmployeeDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileReminder" ADD CONSTRAINT "ProfileReminder_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Zhbëj (undo): salary, bonuses and pay details are private, so they stay
-- out of the general change log (discovery Q-5). Their history is kept by
-- the rows themselves (nothing is overwritten) and the profile audit.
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
        'Absence', 'SalaryRecord', 'Bonus', 'PayDetails'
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
SELECT undo_attach_triggers();
