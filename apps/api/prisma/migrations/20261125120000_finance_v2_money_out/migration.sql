-- Financa v2 · phases 2 and 3 (docs/financa/FINANCA-SPEC.md, section 5).
-- Additive only: new tables, and nullable columns on "Supplier". Nothing is
-- dropped or renamed. The live Financa keeps using FinanceCost.


-- CreateEnum
CREATE TYPE "FinanceSupplierType" AS ENUM ('PRODHUES_JASHTE', 'FURNITOR_VENDOR', 'NENKONTRAKTOR', 'TRANSPORT', 'DOGANE', 'SHERBIME', 'BANKE', 'INSTITUCION');

-- CreateEnum
CREATE TYPE "FinanceSupplierStatus" AS ENUM ('ACTIVE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "FinanceCategoryKind" AS ENUM ('PROJECT_COST', 'OVERHEAD');

-- CreateEnum
CREATE TYPE "FinanceBillTag" AS ENUM ('PROJECT', 'STOCK', 'COMPANY');

-- CreateEnum
CREATE TYPE "FinanceBillStatus" AS ENUM ('E_RE', 'NE_KONTROLL', 'NE_RREGULL', 'KONTESTUAR', 'PRANUAR_ME_DIFERENCE', 'PRITET_NOTE', 'MBYLLUR_ME_NOTE');

-- CreateEnum
CREATE TYPE "FinanceBillDecision" AS ENUM ('ACCEPT_DIFFERENCE', 'REQUEST_CREDIT_NOTE');

-- CreateEnum
CREATE TYPE "FinanceComparedWith" AS ENUM ('PROFORMA', 'CONTRACT', 'STOCK_RECEIPT', 'LAST_PRICE', 'NONE');

-- CreateEnum
CREATE TYPE "FinanceCheckResult" AS ENUM ('OK', 'OVER_TOLERANCE');

-- CreateEnum
CREATE TYPE "FinanceCreditDirection" AS ENUM ('TO_CLIENT', 'FROM_SUPPLIER');

-- CreateEnum
CREATE TYPE "FinanceBankCode" AS ENUM ('RBKO', 'NLB', 'PCB', 'PAYSERA', 'OTHER');

-- CreateEnum
CREATE TYPE "FinanceImportStatus" AS ENUM ('PROPOSED', 'CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FinanceBankLinkKind" AS ENUM ('RECEIPT', 'SUPPLIER_PAYMENT', 'LOAN', 'PLAIN');

-- CreateEnum
CREATE TYPE "FinanceBankLinkState" AS ENUM ('AUTO', 'CONFIRMED', 'UNLINKED');

-- CreateEnum
CREATE TYPE "FinanceTaxStatus" AS ENUM ('OPEN', 'DONE');

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "address" TEXT,
ADD COLUMN     "nui" TEXT,
ADD COLUMN     "prodataName" TEXT,
ADD COLUMN     "status" "FinanceSupplierStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "supplierType" "FinanceSupplierType",
ADD COLUMN     "vatNo" TEXT;

-- CreateTable
CREATE TABLE "FinanceSupplierBankAccount" (
    "id" SERIAL NOT NULL,
    "supplierId" INTEGER NOT NULL,
    "iban" TEXT NOT NULL,
    "bank" TEXT,
    "verifiedById" INTEGER,
    "verifiedAt" TIMESTAMP(3),
    "verifyNote" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceSupplierBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "FinanceCategoryKind" NOT NULL,
    "kalkuloKey" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceBill" (
    "id" SERIAL NOT NULL,
    "supplierId" INTEGER,
    "supplierNo" TEXT NOT NULL,
    "issuedOn" DATE NOT NULL,
    "receivedOn" DATE,
    "netEur" DECIMAL(12,2) NOT NULL,
    "vatEur" DECIMAL(12,2) NOT NULL,
    "grossEur" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "tag" "FinanceBillTag" NOT NULL,
    "projectId" INTEGER,
    "shipmentId" INTEGER,
    "categoryId" INTEGER,
    "description" TEXT,
    "status" "FinanceBillStatus" NOT NULL DEFAULT 'E_RE',
    "note" TEXT,
    "noteById" INTEGER,
    "noteAt" TIMESTAMP(3),
    "decision" "FinanceBillDecision",
    "decidedById" INTEGER,
    "decidedAt" TIMESTAMP(3),
    "ibanOnBill" TEXT,
    "extraction" JSONB,
    "legacyCostId" INTEGER,
    "legacyParty" TEXT,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceBill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceBillLine" (
    "id" SERIAL NOT NULL,
    "billId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "productId" INTEGER,
    "qty" DECIMAL(12,3) NOT NULL,
    "unit" TEXT,
    "unitPriceEur" DECIMAL(14,4) NOT NULL,
    "netEur" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceBillLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceBillCheck" (
    "id" SERIAL NOT NULL,
    "billId" INTEGER NOT NULL,
    "billLineId" INTEGER,
    "comparedWith" "FinanceComparedWith" NOT NULL,
    "ref" TEXT,
    "measure" TEXT,
    "expected" DECIMAL(14,4),
    "found" DECIMAL(14,4),
    "differenceEur" DECIMAL(12,2),
    "differenceBp" INTEGER,
    "result" "FinanceCheckResult" NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinanceBillCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceCreditNote" (
    "id" SERIAL NOT NULL,
    "direction" "FinanceCreditDirection" NOT NULL,
    "number" TEXT NOT NULL,
    "invoiceId" INTEGER,
    "billId" INTEGER,
    "partnerId" INTEGER,
    "supplierId" INTEGER,
    "issuedOn" DATE NOT NULL,
    "netEur" DECIMAL(12,2),
    "vatEur" DECIMAL(12,2),
    "grossEur" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "note" TEXT,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceCreditNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceSupplierPayment" (
    "id" SERIAL NOT NULL,
    "supplierId" INTEGER NOT NULL,
    "paidOn" DATE NOT NULL,
    "amountEur" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "source" "FinanceReceiptSource" NOT NULL DEFAULT 'MANUAL',
    "bankLineId" INTEGER,
    "isOpening" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceSupplierPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceBankAccount" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "bank" "FinanceBankCode" NOT NULL,
    "iban" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "openingBalanceEur" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "openingOn" DATE,
    "isOverdraftAccount" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceBankAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceBankImport" (
    "id" SERIAL NOT NULL,
    "bankAccountId" INTEGER NOT NULL,
    "documentId" INTEGER NOT NULL,
    "fromOn" DATE,
    "toOn" DATE,
    "linesTotal" INTEGER NOT NULL DEFAULT 0,
    "linesSkipped" INTEGER NOT NULL DEFAULT 0,
    "linesLinked" INTEGER NOT NULL DEFAULT 0,
    "linesUnlinked" INTEGER NOT NULL DEFAULT 0,
    "status" "FinanceImportStatus" NOT NULL DEFAULT 'PROPOSED',
    "proposal" JSONB,
    "uploadedById" INTEGER,
    "confirmedById" INTEGER,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceBankImport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceBankLine" (
    "id" SERIAL NOT NULL,
    "bankAccountId" INTEGER NOT NULL,
    "importId" INTEGER,
    "prodataId" TEXT NOT NULL,
    "valueOn" DATE NOT NULL,
    "txnType" TEXT,
    "accountCode" TEXT,
    "accountName" TEXT,
    "subject" TEXT,
    "employee" TEXT,
    "description" TEXT,
    "reference" TEXT,
    "inEur" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "outEur" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "location" TEXT,
    "linkKind" "FinanceBankLinkKind",
    "linkState" "FinanceBankLinkState" NOT NULL DEFAULT 'UNLINKED',
    "partnerId" INTEGER,
    "supplierId" INTEGER,
    "linkedById" INTEGER,
    "linkedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceBankLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceLinkRule" (
    "id" SERIAL NOT NULL,
    "accountCode" TEXT NOT NULL DEFAULT '',
    "subject" TEXT NOT NULL,
    "linkKind" "FinanceBankLinkKind" NOT NULL,
    "partnerId" INTEGER,
    "supplierId" INTEGER,
    "loanId" INTEGER,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceLinkRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceLoan" (
    "id" SERIAL NOT NULL,
    "bank" TEXT NOT NULL,
    "contractId" INTEGER,
    "principalEur" DECIMAL(12,2) NOT NULL,
    "rateBp" INTEGER NOT NULL,
    "months" INTEGER NOT NULL,
    "firstPaymentOn" DATE NOT NULL,
    "planVersion" INTEGER NOT NULL DEFAULT 1,
    "bankSubject" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceLoan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceLoanLine" (
    "id" SERIAL NOT NULL,
    "loanId" INTEGER NOT NULL,
    "planVersion" INTEGER NOT NULL,
    "no" INTEGER NOT NULL,
    "dueOn" DATE NOT NULL,
    "paymentEur" DECIMAL(12,2) NOT NULL,
    "interestEur" DECIMAL(12,2) NOT NULL,
    "principalEur" DECIMAL(12,2) NOT NULL,
    "balanceEur" DECIMAL(12,2) NOT NULL,
    "paidOn" DATE,
    "bankLineId" INTEGER,
    "paidById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceLoanLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceOverdraft" (
    "id" SERIAL NOT NULL,
    "bankAccountId" INTEGER NOT NULL,
    "limitEur" DECIMAL(12,2) NOT NULL,
    "rateBp" INTEGER NOT NULL,
    "endsOn" DATE,
    "contractId" INTEGER,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceOverdraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancePlannedPayment" (
    "id" SERIAL NOT NULL,
    "plannedOn" DATE NOT NULL,
    "monthOnly" BOOLEAN NOT NULL DEFAULT false,
    "amountEur" DECIMAL(12,2) NOT NULL,
    "whatFor" TEXT NOT NULL,
    "supplierId" INTEGER,
    "shipmentId" INTEGER,
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancePlannedPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceTaxDeadline" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "dueOn" DATE NOT NULL,
    "label" TEXT NOT NULL,
    "status" "FinanceTaxStatus" NOT NULL DEFAULT 'OPEN',
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceTaxDeadline_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinanceSupplierBankAccount_supplierId_idx" ON "FinanceSupplierBankAccount"("supplierId");

-- CreateIndex
CREATE INDEX "FinanceSupplierBankAccount_iban_idx" ON "FinanceSupplierBankAccount"("iban");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceCategory_name_key" ON "FinanceCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceBill_legacyCostId_key" ON "FinanceBill"("legacyCostId");

-- CreateIndex
CREATE INDEX "FinanceBill_status_idx" ON "FinanceBill"("status");

-- CreateIndex
CREATE INDEX "FinanceBill_tag_projectId_idx" ON "FinanceBill"("tag", "projectId");

-- CreateIndex
CREATE INDEX "FinanceBill_issuedOn_idx" ON "FinanceBill"("issuedOn");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceBill_supplierId_supplierNo_key" ON "FinanceBill"("supplierId", "supplierNo");

-- CreateIndex
CREATE INDEX "FinanceBillLine_billId_idx" ON "FinanceBillLine"("billId");

-- CreateIndex
CREATE INDEX "FinanceBillLine_productId_idx" ON "FinanceBillLine"("productId");

-- CreateIndex
CREATE INDEX "FinanceBillCheck_billId_idx" ON "FinanceBillCheck"("billId");

-- CreateIndex
CREATE INDEX "FinanceCreditNote_invoiceId_idx" ON "FinanceCreditNote"("invoiceId");

-- CreateIndex
CREATE INDEX "FinanceCreditNote_billId_idx" ON "FinanceCreditNote"("billId");

-- CreateIndex
CREATE INDEX "FinanceCreditNote_supplierId_idx" ON "FinanceCreditNote"("supplierId");

-- CreateIndex
CREATE INDEX "FinanceCreditNote_partnerId_idx" ON "FinanceCreditNote"("partnerId");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceSupplierPayment_bankLineId_key" ON "FinanceSupplierPayment"("bankLineId");

-- CreateIndex
CREATE INDEX "FinanceSupplierPayment_supplierId_paidOn_idx" ON "FinanceSupplierPayment"("supplierId", "paidOn");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceBankAccount_name_key" ON "FinanceBankAccount"("name");

-- CreateIndex
CREATE INDEX "FinanceBankImport_bankAccountId_createdAt_idx" ON "FinanceBankImport"("bankAccountId", "createdAt");

-- CreateIndex
CREATE INDEX "FinanceBankLine_bankAccountId_valueOn_idx" ON "FinanceBankLine"("bankAccountId", "valueOn");

-- CreateIndex
CREATE INDEX "FinanceBankLine_linkState_idx" ON "FinanceBankLine"("linkState");

-- CreateIndex
CREATE INDEX "FinanceBankLine_subject_idx" ON "FinanceBankLine"("subject");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceBankLine_bankAccountId_prodataId_key" ON "FinanceBankLine"("bankAccountId", "prodataId");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceLinkRule_accountCode_subject_key" ON "FinanceLinkRule"("accountCode", "subject");

-- CreateIndex
CREATE INDEX "FinanceLoanLine_dueOn_idx" ON "FinanceLoanLine"("dueOn");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceLoanLine_loanId_planVersion_no_key" ON "FinanceLoanLine"("loanId", "planVersion", "no");

-- CreateIndex
CREATE INDEX "FinancePlannedPayment_plannedOn_idx" ON "FinancePlannedPayment"("plannedOn");

-- CreateIndex
CREATE INDEX "FinanceTaxDeadline_dueOn_idx" ON "FinanceTaxDeadline"("dueOn");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceTaxDeadline_kind_dueOn_key" ON "FinanceTaxDeadline"("kind", "dueOn");

-- AddForeignKey
ALTER TABLE "FinanceSupplierBankAccount" ADD CONSTRAINT "FinanceSupplierBankAccount_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBill" ADD CONSTRAINT "FinanceBill_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBill" ADD CONSTRAINT "FinanceBill_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBill" ADD CONSTRAINT "FinanceBill_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBill" ADD CONSTRAINT "FinanceBill_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FinanceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBillLine" ADD CONSTRAINT "FinanceBillLine_billId_fkey" FOREIGN KEY ("billId") REFERENCES "FinanceBill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBillLine" ADD CONSTRAINT "FinanceBillLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBillCheck" ADD CONSTRAINT "FinanceBillCheck_billId_fkey" FOREIGN KEY ("billId") REFERENCES "FinanceBill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBillCheck" ADD CONSTRAINT "FinanceBillCheck_billLineId_fkey" FOREIGN KEY ("billLineId") REFERENCES "FinanceBillLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceCreditNote" ADD CONSTRAINT "FinanceCreditNote_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceCreditNote" ADD CONSTRAINT "FinanceCreditNote_billId_fkey" FOREIGN KEY ("billId") REFERENCES "FinanceBill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceCreditNote" ADD CONSTRAINT "FinanceCreditNote_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceCreditNote" ADD CONSTRAINT "FinanceCreditNote_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceSupplierPayment" ADD CONSTRAINT "FinanceSupplierPayment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceSupplierPayment" ADD CONSTRAINT "FinanceSupplierPayment_bankLineId_fkey" FOREIGN KEY ("bankLineId") REFERENCES "FinanceBankLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBankImport" ADD CONSTRAINT "FinanceBankImport_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinanceBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBankImport" ADD CONSTRAINT "FinanceBankImport_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "FinanceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBankLine" ADD CONSTRAINT "FinanceBankLine_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinanceBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceBankLine" ADD CONSTRAINT "FinanceBankLine_importId_fkey" FOREIGN KEY ("importId") REFERENCES "FinanceBankImport"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceLoan" ADD CONSTRAINT "FinanceLoan_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "FinanceContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceLoanLine" ADD CONSTRAINT "FinanceLoanLine_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "FinanceLoan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceLoanLine" ADD CONSTRAINT "FinanceLoanLine_bankLineId_fkey" FOREIGN KEY ("bankLineId") REFERENCES "FinanceBankLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceOverdraft" ADD CONSTRAINT "FinanceOverdraft_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "FinanceBankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceOverdraft" ADD CONSTRAINT "FinanceOverdraft_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "FinanceContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancePlannedPayment" ADD CONSTRAINT "FinancePlannedPayment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancePlannedPayment" ADD CONSTRAINT "FinancePlannedPayment_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- A bill tagged to a project names the project (spec 5, bills).
ALTER TABLE "FinanceBill" ADD CONSTRAINT "FinanceBill_project_tag_check"
  CHECK ("tag" <> 'PROJECT' OR "projectId" IS NOT NULL);
-- A credit note points at a client invoice or at a bill, by its direction.
ALTER TABLE "FinanceCreditNote" ADD CONSTRAINT "FinanceCreditNote_direction_check"
  CHECK (("direction" = 'TO_CLIENT' AND "billId" IS NULL)
      OR ("direction" = 'FROM_SUPPLIER' AND "invoiceId" IS NULL));
-- A bank line is money in or money out, never both, never negative.
ALTER TABLE "FinanceBankLine" ADD CONSTRAINT "FinanceBankLine_amount_check"
  CHECK ("inEur" >= 0 AND "outEur" >= 0 AND NOT ("inEur" > 0 AND "outEur" > 0));

-- Cost categories (spec 5): the project ones, then the live expense ones.
INSERT INTO "FinanceCategory" ("name", "kind", "position", "updatedAt") VALUES
  ('Panele', 'PROJECT_COST', 1, now()),
  ('Inverterë', 'PROJECT_COST', 2, now()),
  ('Konstruksion', 'PROJECT_COST', 3, now()),
  ('Material elektrik', 'PROJECT_COST', 4, now()),
  ('Montim', 'PROJECT_COST', 5, now()),
  ('Transport', 'PROJECT_COST', 6, now()),
  ('Doganë', 'PROJECT_COST', 7, now()),
  ('Projektim', 'PROJECT_COST', 8, now()),
  ('Material', 'PROJECT_COST', 9, now()),
  ('Nënkontraktor', 'PROJECT_COST', 10, now()),
  ('Qira', 'OVERHEAD', 20, now()),
  ('Shërbime komunale', 'OVERHEAD', 21, now()),
  ('Karburant', 'OVERHEAD', 22, now()),
  ('Zyra', 'OVERHEAD', 23, now()),
  ('Shërbime', 'OVERHEAD', 24, now()),
  ('Taksa', 'OVERHEAD', 25, now()),
  ('Tjetër', 'OVERHEAD', 26, now())
ON CONFLICT ("name") DO NOTHING;

-- The four bank accounts (spec 6.4). Opening balances are entered later
-- (decision D-12).
INSERT INTO "FinanceBankAccount" ("name", "bank", "position", "updatedAt") VALUES
  ('RBKO', 'RBKO', 1, now()),
  ('NLB', 'NLB', 2, now()),
  ('PCB', 'PCB', 3, now()),
  ('Paysera', 'PAYSERA', 4, now())
ON CONFLICT ("name") DO NOTHING;

-- Copy the live Financa's received bills (FinanceCost kind BILL) into
-- FinanceBill (spec 5, "Migration of the live data"). Idempotent: a row
-- already copied (legacyCostId) is skipped, so it can run again when the
-- flag goes on. Expenses (kind EXPENSE) are not moved.
-- The live row has one amount with TVSH and no split: net = gross, TVSH 0.
-- Its supplier is the Supplier whose name matches the free-text party
-- exactly (case and spaces ignored) when there is exactly one; otherwise
-- the bill keeps the text in legacyParty and shows "pa furnitor".
INSERT INTO "FinanceBill" (
  "supplierId", "supplierNo", "issuedOn", "netEur", "vatEur", "grossEur",
  "tag", "projectId", "description", "status", "legacyCostId", "legacyParty",
  "createdById", "createdAt", "updatedAt"
)
SELECT
  (SELECT s.id FROM "Supplier" s
    WHERE lower(trim(s.name)) = lower(trim(c.party))
      AND (SELECT count(*) FROM "Supplier" s2
            WHERE lower(trim(s2.name)) = lower(trim(c.party))) = 1),
  COALESCE(NULLIF(trim(c."documentNumber"), ''), 'LIVE-' || c.id),
  c.date, c."amountEur", 0, c."amountEur",
  CASE WHEN c."projectId" IS NULL THEN 'COMPANY' ELSE 'PROJECT' END::"FinanceBillTag",
  c."projectId",
  c.description,
  'NE_RREGULL'::"FinanceBillStatus",
  c.id,
  c.party,
  c."createdById", c."createdAt", now()
FROM "FinanceCost" c
WHERE c.kind = 'BILL'
  AND NOT EXISTS (SELECT 1 FROM "FinanceBill" b WHERE b."legacyCostId" = c.id)
-- Two live rows with the same supplier and number: the later ones get the
-- row id appended so the unique (supplier, number) holds.
ON CONFLICT ("supplierId", "supplierNo") DO NOTHING;

INSERT INTO "FinanceBill" (
  "supplierId", "supplierNo", "issuedOn", "netEur", "vatEur", "grossEur",
  "tag", "projectId", "description", "status", "legacyCostId", "legacyParty",
  "createdById", "createdAt", "updatedAt"
)
SELECT
  (SELECT s.id FROM "Supplier" s
    WHERE lower(trim(s.name)) = lower(trim(c.party))
      AND (SELECT count(*) FROM "Supplier" s2
            WHERE lower(trim(s2.name)) = lower(trim(c.party))) = 1),
  COALESCE(NULLIF(trim(c."documentNumber"), ''), 'LIVE') || '-' || c.id,
  c.date, c."amountEur", 0, c."amountEur",
  CASE WHEN c."projectId" IS NULL THEN 'COMPANY' ELSE 'PROJECT' END::"FinanceBillTag",
  c."projectId", c.description, 'NE_RREGULL'::"FinanceBillStatus",
  c.id, c.party, c."createdById", c."createdAt", now()
FROM "FinanceCost" c
WHERE c.kind = 'BILL'
  AND NOT EXISTS (SELECT 1 FROM "FinanceBill" b WHERE b."legacyCostId" = c.id);

-- The bill's paper, when the live row has one: a document pointing at the
-- same stored file (nothing is copied or moved), linked to the bill.
INSERT INTO "FinanceDocument" (
  "type", "storagePath", "fileName", "fileMime", "fileSize", "docDate",
  "projectId", "amountEur", "uploadedById", "createdAt"
)
SELECT 'BILL', c."storagePath", c."fileName", c."fileMime",
       COALESCE(c."fileSize", 0), c.date, c."projectId", c."amountEur",
       c."createdById", c."createdAt"
FROM "FinanceCost" c
JOIN "FinanceBill" b ON b."legacyCostId" = c.id
WHERE c.kind = 'BILL' AND c."storagePath" IS NOT NULL AND c."fileName" IS NOT NULL
  AND c."fileMime" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "FinanceDocument" d WHERE d."storagePath" = c."storagePath");

INSERT INTO "FinanceDocumentLink" ("documentId", "recordType", "recordId")
SELECT d.id, 'FinanceBill', b.id
FROM "FinanceCost" c
JOIN "FinanceBill" b ON b."legacyCostId" = c.id
JOIN "FinanceDocument" d ON d."storagePath" = c."storagePath"
WHERE c.kind = 'BILL'
ON CONFLICT DO NOTHING;
