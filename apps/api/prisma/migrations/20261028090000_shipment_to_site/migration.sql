-- Shipments straight to a project's site: they never enter the (customs)
-- depot, so they are never stock; the project's manager confirms arrival.

-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "projectId" INTEGER,
ADD COLUMN     "receivedById" INTEGER;

-- CreateIndex
CREATE INDEX "Shipment_projectId_idx" ON "Shipment"("projectId");

-- CreateIndex
CREATE INDEX "Shipment_receivedById_idx" ON "Shipment"("receivedById");

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

