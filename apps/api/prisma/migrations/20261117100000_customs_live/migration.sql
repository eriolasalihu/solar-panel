-- Stoku doganor, live (docs/STOKU-DOGANOR-LIVE.md): shipments, reservations,
-- releases with their steps and files, product settings, drafts and an
-- append-only history. Additive only: nothing existing is changed or dropped.
-- Every new table has a primary key, so the undo trigger attaches itself.

-- CreateEnum
CREATE TYPE "CustomsDestination" AS ENUM ('SITE', 'MAIN_DEPOT', 'SECOND_DEPOT');

-- CreateEnum
CREATE TYPE "CustomsReleaseStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CustomsFileKind" AS ENUM ('INVOICE', 'PACKING_LIST', 'CMR', 'ORIGIN_CERTIFICATE', 'PAYMENT_PROOF', 'RECEIPT_PHOTO');

-- CreateEnum
CREATE TYPE "CustomsRecord" AS ENUM ('SHIPMENT', 'RESERVATION', 'RELEASE', 'SETTINGS');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "customsFinance" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CustomsShipment" (
    "id" SERIAL NOT NULL,
    "number" TEXT NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "supplierId" INTEGER,
    "containerNumber" TEXT,
    "arrivedOn" DATE NOT NULL,
    "storageCostPerDay" DECIMAL(12,2),
    "note" TEXT,
    "opening" BOOLEAN NOT NULL DEFAULT false,
    "clientKey" TEXT,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomsShipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsReservation" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "projectId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "neededOn" DATE,
    "removedAt" TIMESTAMP(3),
    "clientKey" TEXT,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomsReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsRelease" (
    "id" SERIAL NOT NULL,
    "number" TEXT NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "destination" "CustomsDestination" NOT NULL,
    "projectId" INTEGER,
    "receiverId" INTEGER,
    "neededOn" DATE,
    "requestedById" INTEGER NOT NULL,
    "reservationId" INTEGER,
    "status" "CustomsReleaseStatus" NOT NULL DEFAULT 'ACTIVE',
    "currentStep" INTEGER NOT NULL DEFAULT 2,
    "waitingSince" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rejectReason" TEXT,
    "closedAt" TIMESTAMP(3),
    "customsPaid" DECIMAL(12,2),
    "carrier" TEXT,
    "truckPlate" TEXT,
    "driverPhone" TEXT,
    "pickupOn" DATE,
    "transportCost" DECIMAL(12,2),
    "receivedQuantity" INTEGER,
    "receiptNote" TEXT,
    "remindedAt" TIMESTAMP(3),
    "clientKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomsRelease_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsReleaseAllocation" (
    "id" SERIAL NOT NULL,
    "releaseId" INTEGER NOT NULL,
    "shipmentId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "dudNumber" TEXT,

    CONSTRAINT "CustomsReleaseAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsReleaseStep" (
    "id" SERIAL NOT NULL,
    "releaseId" INTEGER NOT NULL,
    "step" INTEGER NOT NULL,
    "doneById" INTEGER,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "insteadOf" TEXT,

    CONSTRAINT "CustomsReleaseStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsFile" (
    "id" SERIAL NOT NULL,
    "kind" "CustomsFileKind" NOT NULL,
    "shipmentId" INTEGER,
    "releaseId" INTEGER,
    "name" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "uploadedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomsFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsProductSettings" (
    "productId" INTEGER NOT NULL,
    "customsValue" DECIMAL(12,2),
    "dutyRate" DECIMAL(6,4),
    "vatRate" DECIMAL(6,4),
    "updatedById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomsProductSettings_pkey" PRIMARY KEY ("productId")
);

-- CreateTable
CREATE TABLE "CustomsDraft" (
    "userId" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomsDraft_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "CustomsHistory" (
    "id" SERIAL NOT NULL,
    "record" "CustomsRecord" NOT NULL,
    "recordId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "step" INTEGER,
    "userId" INTEGER,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "old" JSONB,
    "new" JSONB,
    "reason" TEXT,

    CONSTRAINT "CustomsHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CustomsShipment_number_key" ON "CustomsShipment"("number");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsShipment_clientKey_key" ON "CustomsShipment"("clientKey");

-- CreateIndex
CREATE INDEX "CustomsShipment_productId_arrivedOn_idx" ON "CustomsShipment"("productId", "arrivedOn");

-- CreateIndex
CREATE INDEX "CustomsShipment_supplierId_idx" ON "CustomsShipment"("supplierId");

-- CreateIndex
CREATE INDEX "CustomsShipment_createdById_idx" ON "CustomsShipment"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsReservation_clientKey_key" ON "CustomsReservation"("clientKey");

-- CreateIndex
CREATE INDEX "CustomsReservation_productId_idx" ON "CustomsReservation"("productId");

-- CreateIndex
CREATE INDEX "CustomsReservation_projectId_idx" ON "CustomsReservation"("projectId");

-- CreateIndex
CREATE INDEX "CustomsReservation_createdById_idx" ON "CustomsReservation"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsRelease_number_key" ON "CustomsRelease"("number");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsRelease_clientKey_key" ON "CustomsRelease"("clientKey");

-- CreateIndex
CREATE INDEX "CustomsRelease_productId_status_idx" ON "CustomsRelease"("productId", "status");

-- CreateIndex
CREATE INDEX "CustomsRelease_status_currentStep_idx" ON "CustomsRelease"("status", "currentStep");

-- CreateIndex
CREATE INDEX "CustomsRelease_projectId_idx" ON "CustomsRelease"("projectId");

-- CreateIndex
CREATE INDEX "CustomsRelease_receiverId_idx" ON "CustomsRelease"("receiverId");

-- CreateIndex
CREATE INDEX "CustomsRelease_requestedById_idx" ON "CustomsRelease"("requestedById");

-- CreateIndex
CREATE INDEX "CustomsRelease_reservationId_idx" ON "CustomsRelease"("reservationId");

-- CreateIndex
CREATE INDEX "CustomsReleaseAllocation_shipmentId_idx" ON "CustomsReleaseAllocation"("shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsReleaseAllocation_releaseId_shipmentId_key" ON "CustomsReleaseAllocation"("releaseId", "shipmentId");

-- CreateIndex
CREATE INDEX "CustomsReleaseStep_doneById_idx" ON "CustomsReleaseStep"("doneById");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsReleaseStep_releaseId_step_key" ON "CustomsReleaseStep"("releaseId", "step");

-- CreateIndex
CREATE INDEX "CustomsFile_shipmentId_idx" ON "CustomsFile"("shipmentId");

-- CreateIndex
CREATE INDEX "CustomsFile_releaseId_idx" ON "CustomsFile"("releaseId");

-- CreateIndex
CREATE INDEX "CustomsFile_uploadedById_idx" ON "CustomsFile"("uploadedById");

-- CreateIndex
CREATE INDEX "CustomsHistory_record_recordId_at_idx" ON "CustomsHistory"("record", "recordId", "at");

-- CreateIndex
CREATE INDEX "CustomsHistory_userId_idx" ON "CustomsHistory"("userId");

-- AddForeignKey
ALTER TABLE "CustomsShipment" ADD CONSTRAINT "CustomsShipment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsShipment" ADD CONSTRAINT "CustomsShipment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsShipment" ADD CONSTRAINT "CustomsShipment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsReservation" ADD CONSTRAINT "CustomsReservation_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsReservation" ADD CONSTRAINT "CustomsReservation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsReservation" ADD CONSTRAINT "CustomsReservation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsRelease" ADD CONSTRAINT "CustomsRelease_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsRelease" ADD CONSTRAINT "CustomsRelease_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsRelease" ADD CONSTRAINT "CustomsRelease_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsRelease" ADD CONSTRAINT "CustomsRelease_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsRelease" ADD CONSTRAINT "CustomsRelease_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "CustomsReservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsReleaseAllocation" ADD CONSTRAINT "CustomsReleaseAllocation_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "CustomsRelease"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsReleaseAllocation" ADD CONSTRAINT "CustomsReleaseAllocation_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "CustomsShipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsReleaseStep" ADD CONSTRAINT "CustomsReleaseStep_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "CustomsRelease"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsReleaseStep" ADD CONSTRAINT "CustomsReleaseStep_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsFile" ADD CONSTRAINT "CustomsFile_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "CustomsShipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsFile" ADD CONSTRAINT "CustomsFile_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "CustomsRelease"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsFile" ADD CONSTRAINT "CustomsFile_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsProductSettings" ADD CONSTRAINT "CustomsProductSettings_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsProductSettings" ADD CONSTRAINT "CustomsProductSettings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsDraft" ADD CONSTRAINT "CustomsDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsHistory" ADD CONSTRAINT "CustomsHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ---------- The history is append-only ----------

-- A history row is never deleted, and never edited. The one exception is
-- "userId" going to NULL when that login is deleted (ON DELETE SET NULL).
CREATE OR REPLACE FUNCTION customs_history_readonly() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW."userId" IS NULL
     AND (to_jsonb(NEW) - 'userId') = (to_jsonb(OLD) - 'userId') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'CustomsHistory rows are append-only';
END;
$$;

CREATE TRIGGER customs_history_readonly
  BEFORE UPDATE OR DELETE ON "CustomsHistory"
  FOR EACH ROW EXECUTE FUNCTION customs_history_readonly();
