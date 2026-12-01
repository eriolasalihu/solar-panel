-- Financa v2, phase 1 (docs/financa/FINANCA-SPEC.md, behind FINANCA_V2).
-- Additive only: new enums and tables, new nullable columns, and two
-- NOT NULL constraints dropped (Invoice.projectId for an invoice without a
-- project, Payment.invoiceId for money received before an invoice).
-- Nothing is dropped, renamed or truncated. With the flag off the live
-- Financa reads and writes exactly what it did before.

-- CreateEnum
CREATE TYPE "FinanceContractType" AS ENUM ('CLIENT', 'SUPPLIER', 'SUBCONTRACTOR', 'SERVICE', 'BANK', 'INSURANCE');

-- CreateEnum
CREATE TYPE "FinanceContractStatus" AS ENUM ('DRAFT', 'ACTIVE', 'FINISHED');

-- CreateEnum
CREATE TYPE "FinanceInstallmentWorkflow" AS ENUM ('PLANIFIKUAR', 'GATI', 'PER_FATURIM');

-- CreateEnum
CREATE TYPE "FinanceInstallmentSignal" AS ENUM ('SIGNING', 'PHASE', 'MANUAL');

-- CreateEnum
CREATE TYPE "FinanceDocumentType" AS ENUM ('CLIENT_INVOICE', 'BILL', 'CREDIT_NOTE', 'CONTRACT', 'ANNEX', 'BANK_STATEMENT', 'KARTELA', 'LOAN_PLAN', 'DUD', 'PAYMENT_PROOF', 'OTHER');

-- CreateEnum
CREATE TYPE "FinanceReceiptSource" AS ENUM ('MANUAL', 'BANK_IMPORT');

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "cancelNote" TEXT,
ADD COLUMN     "cancelledById" INTEGER,
ADD COLUMN     "expectedOn" DATE,
ADD COLUMN     "installmentId" INTEGER,
ADD COLUMN     "netEur" DECIMAL(12,2),
ADD COLUMN     "partnerId" INTEGER,
ADD COLUMN     "prodataNo" TEXT,
ADD COLUMN     "updatedById" INTEGER,
ADD COLUMN     "vatBp" INTEGER,
ADD COLUMN     "vatEur" DECIMAL(12,2),
ALTER COLUMN "projectId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "cancelNote" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cancelledById" INTEGER,
ADD COLUMN     "createdById" INTEGER,
ADD COLUMN     "partnerId" INTEGER,
ADD COLUMN     "source" "FinanceReceiptSource" NOT NULL DEFAULT 'MANUAL',
ALTER COLUMN "invoiceId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Partner" ADD COLUMN     "address" TEXT,
ADD COLUMN     "nui" TEXT,
ADD COLUMN     "prodataName" TEXT,
ADD COLUMN     "vatNo" TEXT;

-- CreateTable
CREATE TABLE "FinanceContract" (
    "id" SERIAL NOT NULL,
    "type" "FinanceContractType" NOT NULL,
    "number" TEXT NOT NULL,
    "partnerId" INTEGER,
    "supplierId" INTEGER,
    "projectId" INTEGER,
    "netEur" DECIMAL(12,2) NOT NULL,
    "vatBp" INTEGER NOT NULL DEFAULT 1800,
    "grossEur" DECIMAL(12,2) NOT NULL,
    "signedOn" DATE,
    "endsOn" DATE,
    "status" "FinanceContractStatus" NOT NULL DEFAULT 'DRAFT',
    "terms" TEXT,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceContractAnnex" (
    "id" SERIAL NOT NULL,
    "contractId" INTEGER NOT NULL,
    "no" INTEGER NOT NULL,
    "signedOn" DATE,
    "netChangeEur" DECIMAL(12,2) NOT NULL,
    "note" TEXT,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceContractAnnex_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceInstallment" (
    "id" SERIAL NOT NULL,
    "contractId" INTEGER NOT NULL,
    "no" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "shareBp" INTEGER,
    "amountGrossEur" DECIMAL(12,2) NOT NULL,
    "signal" "FinanceInstallmentSignal" NOT NULL,
    "phaseRef" TEXT,
    "expectedOn" DATE,
    "workflow" "FinanceInstallmentWorkflow" NOT NULL DEFAULT 'PLANIFIKUAR',
    "readyAt" TIMESTAMP(3),
    "readySource" TEXT,
    "invoiceRequestedById" INTEGER,
    "invoiceRequestedAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceInstallment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceInvoiceLine" (
    "id" SERIAL NOT NULL,
    "invoiceId" INTEGER NOT NULL,
    "no" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "qty" DECIMAL(14,3) NOT NULL,
    "unit" TEXT,
    "unitPriceEur" DECIMAL(12,4) NOT NULL,
    "discountBp" INTEGER NOT NULL DEFAULT 0,
    "netEur" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "FinanceInvoiceLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceDocument" (
    "id" SERIAL NOT NULL,
    "type" "FinanceDocumentType" NOT NULL,
    "storagePath" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileMime" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "docDate" DATE,
    "partnerId" INTEGER,
    "supplierId" INTEGER,
    "projectId" INTEGER,
    "amountEur" DECIMAL(12,2),
    "extraction" JSONB,
    "uploadedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinanceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceDocumentLink" (
    "id" SERIAL NOT NULL,
    "documentId" INTEGER NOT NULL,
    "recordType" TEXT NOT NULL,
    "recordId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinanceDocumentLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceSetting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "FinanceAudit" (
    "id" SERIAL NOT NULL,
    "tableName" TEXT NOT NULL,
    "rowId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" INTEGER,
    "projectId" INTEGER,
    "before" JSONB,
    "after" JSONB,
    "note" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinanceAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FinanceContract_number_key" ON "FinanceContract"("number");

-- CreateIndex
CREATE INDEX "FinanceContract_type_status_idx" ON "FinanceContract"("type", "status");

-- CreateIndex
CREATE INDEX "FinanceContract_partnerId_idx" ON "FinanceContract"("partnerId");

-- CreateIndex
CREATE INDEX "FinanceContract_supplierId_idx" ON "FinanceContract"("supplierId");

-- CreateIndex
CREATE INDEX "FinanceContract_projectId_idx" ON "FinanceContract"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceContractAnnex_contractId_no_key" ON "FinanceContractAnnex"("contractId", "no");

-- CreateIndex
CREATE INDEX "FinanceInstallment_workflow_idx" ON "FinanceInstallment"("workflow");

-- CreateIndex
CREATE INDEX "FinanceInstallment_phaseRef_idx" ON "FinanceInstallment"("phaseRef");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceInstallment_contractId_no_key" ON "FinanceInstallment"("contractId", "no");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceInvoiceLine_invoiceId_no_key" ON "FinanceInvoiceLine"("invoiceId", "no");

-- CreateIndex
CREATE INDEX "FinanceDocument_type_createdAt_idx" ON "FinanceDocument"("type", "createdAt");

-- CreateIndex
CREATE INDEX "FinanceDocument_projectId_idx" ON "FinanceDocument"("projectId");

-- CreateIndex
CREATE INDEX "FinanceDocumentLink_recordType_recordId_idx" ON "FinanceDocumentLink"("recordType", "recordId");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceDocumentLink_documentId_recordType_recordId_key" ON "FinanceDocumentLink"("documentId", "recordType", "recordId");

-- CreateIndex
CREATE INDEX "FinanceAudit_tableName_rowId_idx" ON "FinanceAudit"("tableName", "rowId");

-- CreateIndex
CREATE INDEX "FinanceAudit_projectId_at_idx" ON "FinanceAudit"("projectId", "at");

-- CreateIndex
CREATE INDEX "FinanceAudit_actorId_idx" ON "FinanceAudit"("actorId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_prodataNo_key" ON "Invoice"("prodataNo");

-- CreateIndex
CREATE INDEX "Invoice_installmentId_idx" ON "Invoice"("installmentId");

-- CreateIndex
CREATE INDEX "Invoice_partnerId_idx" ON "Invoice"("partnerId");

-- CreateIndex
CREATE INDEX "Payment_partnerId_idx" ON "Payment"("partnerId");

-- AddForeignKey
ALTER TABLE "FinanceContract" ADD CONSTRAINT "FinanceContract_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceContract" ADD CONSTRAINT "FinanceContract_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceContract" ADD CONSTRAINT "FinanceContract_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceContractAnnex" ADD CONSTRAINT "FinanceContractAnnex_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "FinanceContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceInstallment" ADD CONSTRAINT "FinanceInstallment_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "FinanceContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceInvoiceLine" ADD CONSTRAINT "FinanceInvoiceLine_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceDocumentLink" ADD CONSTRAINT "FinanceDocumentLink_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "FinanceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_installmentId_fkey" FOREIGN KEY ("installmentId") REFERENCES "FinanceInstallment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------- The audit is append-only ----------

CREATE OR REPLACE FUNCTION finance_audit_readonly() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'FinanceAudit rows are append-only';
END;
$$;

CREATE TRIGGER finance_audit_readonly
  BEFORE UPDATE ON "FinanceAudit"
  FOR EACH ROW EXECUTE FUNCTION finance_audit_readonly();

-- ---------- Live data (idempotent: only fills what is empty) ----------

-- Every live invoice belongs to a project; its client is the project's
-- partner. The live number stays in "number" (internal); "prodataNo" stays
-- empty, which Financa v2 shows as "mungon numri i Pro-Data".
UPDATE "Invoice" i
SET "partnerId" = p."partnerId"
FROM "Project" p
WHERE i."projectId" = p."id" AND i."partnerId" IS NULL;

-- A live payment is a receipt on its invoice, entered by hand.
UPDATE "Payment" pay
SET "partnerId" = i."partnerId"
FROM "Invoice" i
WHERE pay."invoiceId" = i."id" AND pay."partnerId" IS NULL;
