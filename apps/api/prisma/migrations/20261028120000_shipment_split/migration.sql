-- A shipment received partly into the depot, partly sent on to project sites:
-- each site's part is its own shipment, pointing back at the one it came from.

-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "splitFromId" INTEGER;

-- CreateIndex
CREATE INDEX "Shipment_splitFromId_idx" ON "Shipment"("splitFromId");

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_splitFromId_fkey" FOREIGN KEY ("splitFromId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

