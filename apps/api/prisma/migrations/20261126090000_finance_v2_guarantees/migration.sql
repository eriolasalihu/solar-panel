-- Financa v2: bank guarantees on a contract (spec 8.7, D-8). Additive only.
CREATE TABLE "FinanceGuarantee" (
    "id" SERIAL NOT NULL,
    "contractId" INTEGER NOT NULL,
    "bankName" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amountEur" DECIMAL(12,2) NOT NULL,
    "issuedOn" DATE,
    "expiresOn" DATE,
    "note" TEXT,
    "createdById" INTEGER,
    "updatedById" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceGuarantee_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FinanceGuarantee_contractId_idx" ON "FinanceGuarantee"("contractId");

CREATE INDEX "FinanceGuarantee_expiresOn_idx" ON "FinanceGuarantee"("expiresOn");

ALTER TABLE "FinanceGuarantee" ADD CONSTRAINT "FinanceGuarantee_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "FinanceContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
