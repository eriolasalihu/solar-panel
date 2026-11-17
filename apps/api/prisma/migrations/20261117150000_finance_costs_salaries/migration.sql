-- "Financa" for Erza: bills received and expenses (FinanceCost), monthly
-- salaries per person (EmployeeSalary) and their payments (SalaryPayment).
-- Additive only.

-- CreateEnum
CREATE TYPE "FinanceCostKind" AS ENUM ('BILL', 'EXPENSE');

-- CreateEnum
CREATE TYPE "FinanceCostCategory" AS ENUM ('MATERIAL', 'TRANSPORT', 'CUSTOMS', 'SUBCONTRACTOR', 'RENT', 'UTILITIES', 'FUEL', 'OFFICE', 'SERVICES', 'TAXES', 'OTHER');

-- CreateTable
CREATE TABLE "FinanceCost" (
    "id" SERIAL NOT NULL,
    "kind" "FinanceCostKind" NOT NULL,
    "date" DATE NOT NULL,
    "amountEur" DECIMAL(12,2) NOT NULL,
    "category" "FinanceCostCategory" NOT NULL DEFAULT 'OTHER',
    "party" TEXT,
    "documentNumber" TEXT,
    "description" TEXT,
    "dueDate" DATE,
    "paidAt" DATE,
    "projectId" INTEGER,
    "fileName" TEXT,
    "storagePath" TEXT,
    "fileMime" TEXT,
    "fileSize" INTEGER,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceCost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeSalary" (
    "employeeId" INTEGER NOT NULL,
    "monthlyEur" DECIMAL(12,2) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeSalary_pkey" PRIMARY KEY ("employeeId")
);

-- CreateTable
CREATE TABLE "SalaryPayment" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER,
    "employeeName" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "amountEur" DECIMAL(12,2) NOT NULL,
    "paidAt" DATE NOT NULL,
    "note" TEXT,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalaryPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinanceCost_kind_date_idx" ON "FinanceCost"("kind", "date");

-- CreateIndex
CREATE INDEX "FinanceCost_projectId_idx" ON "FinanceCost"("projectId");

-- CreateIndex
CREATE INDEX "FinanceCost_createdById_idx" ON "FinanceCost"("createdById");

-- CreateIndex
CREATE INDEX "SalaryPayment_month_idx" ON "SalaryPayment"("month");

-- CreateIndex
CREATE INDEX "SalaryPayment_createdById_idx" ON "SalaryPayment"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryPayment_employeeId_month_key" ON "SalaryPayment"("employeeId", "month");

-- AddForeignKey
ALTER TABLE "FinanceCost" ADD CONSTRAINT "FinanceCost_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceCost" ADD CONSTRAINT "FinanceCost_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalary" ADD CONSTRAINT "EmployeeSalary_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryPayment" ADD CONSTRAINT "SalaryPayment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryPayment" ADD CONSTRAINT "SalaryPayment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

