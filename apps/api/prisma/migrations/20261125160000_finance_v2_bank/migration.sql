-- Financa v2 phase 3: a client receipt remembers the bank line it came from.
ALTER TABLE "Payment" ADD COLUMN "bankLineId" INTEGER;

CREATE INDEX "Payment_bankLineId_idx" ON "Payment"("bankLineId");

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bankLineId_fkey" FOREIGN KEY ("bankLineId") REFERENCES "FinanceBankLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
