-- Transporti v1 (docs/transporti): the project tab, Besi's board, the
-- vehicles, the request and the trip with photos, signatures, prices and
-- claims, returns, trips straight from customs, the site profile and the
-- pallet packing of a product. Additive only.

-- CreateEnum
CREATE TYPE "TransportRequestStatus" AS ENUM ('KERKUAR', 'PLANIFIKUAR', 'ANULUAR');

-- CreateEnum
CREATE TYPE "TransportStatus" AS ENUM ('PLANIFIKUAR', 'NE_RRUGE', 'DOREZUAR', 'MBYLLUR', 'ANULUAR');

-- CreateEnum
CREATE TYPE "TransportKind" AS ENUM ('DOREZIM_NE_OBJEKT', 'DIREKT_NGA_DOGANA', 'HYRJE_NE_DEPO', 'MES_DEPOVE', 'KTHIM');

-- CreateEnum
CREATE TYPE "TransportUnloading" AS ENUM ('PIRUN', 'VINC', 'KAMION_ME_VINC', 'DORE');

-- CreateEnum
CREATE TYPE "TransportTruckAccess" AS ENUM ('TRAILER', 'KAMION', 'FURGON');

-- CreateEnum
CREATE TYPE "TransportReceipt" AS ENUM ('NE_RREGULL', 'ME_VEREJTJE');

-- CreateEnum
CREATE TYPE "TransportLineCondition" AS ENUM ('MIRE', 'DEMTUAR');

-- CreateEnum
CREATE TYPE "TransportPhotoKind" AS ENUM ('NGARKESA', 'RRIPAT', 'PALETA', 'PANELET', 'KTHIM');

-- CreateEnum
CREATE TYPE "TransportMissingOutcome" AS ENUM ('ARRITEN', 'HUMBEN');

-- CreateEnum
CREATE TYPE "TransportClaimStatus" AS ENUM ('HAPUR', 'MBYLLUR');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "handlingManualUrl" TEXT,
ADD COLUMN     "palletStackable" BOOLEAN,
ADD COLUMN     "palletWeightKg" INTEGER,
ADD COLUMN     "piecesPerPallet" INTEGER,
ADD COLUMN     "transportHandling" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN     "transportId" INTEGER;

-- CreateTable
CREATE TABLE "TransportVehicle" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "carrier" TEXT,
    "size" "TransportTruckAccess" NOT NULL,
    "maxKg" INTEGER NOT NULL,
    "palletPlaces" INTEGER NOT NULL,
    "hasCrane" BOOLEAN NOT NULL DEFAULT false,
    "priceCents" INTEGER,
    "ratePerKmCents" INTEGER,
    "carrierSupplierId" INTEGER,
    "note" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransportVehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportRoutePrice" (
    "id" SERIAL NOT NULL,
    "vehicleId" INTEGER NOT NULL,
    "projectId" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransportRoutePrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportSiteProfile" (
    "projectId" INTEGER NOT NULL,
    "truckAccess" "TransportTruckAccess" NOT NULL,
    "unloading" "TransportUnloading" NOT NULL,
    "liftingNote" TEXT,
    "palletPlace" TEXT NOT NULL,
    "receiverId" INTEGER NOT NULL,
    "backupReceiverId" INTEGER,
    "receivingHours" TEXT NOT NULL,
    "maxPalletsOnSite" INTEGER,
    "distanceKm" INTEGER,
    "note" TEXT,
    "updatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransportSiteProfile_pkey" PRIMARY KEY ("projectId")
);

-- CreateTable
CREATE TABLE "TransportRequest" (
    "id" SERIAL NOT NULL,
    "number" TEXT NOT NULL,
    "kind" "TransportKind" NOT NULL DEFAULT 'DOREZIM_NE_OBJEKT',
    "projectId" INTEGER NOT NULL,
    "fromWarehouseId" INTEGER,
    "fromSupplierId" INTEGER,
    "toWarehouseId" INTEGER,
    "customsReleaseId" INTEGER,
    "phaseId" INTEGER,
    "emptyPallets" INTEGER,
    "neededBy" DATE,
    "unloading" "TransportUnloading" NOT NULL,
    "receiverId" INTEGER NOT NULL,
    "note" TEXT,
    "status" "TransportRequestStatus" NOT NULL DEFAULT 'KERKUAR',
    "requestedById" INTEGER NOT NULL,
    "transportId" INTEGER,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelReason" TEXT,
    "clientKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TransportRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportRequestLine" (
    "id" SERIAL NOT NULL,
    "requestId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "pallets" INTEGER,
    "quantity" INTEGER NOT NULL,
    "condition" "TransportLineCondition",
    "loadedQuantity" INTEGER,
    "receivedQuantity" INTEGER,
    "damagedQuantity" INTEGER,
    "damageReportId" INTEGER,
    "missingOutcome" "TransportMissingOutcome",
    "missingNote" TEXT,
    "missingSettledAt" TIMESTAMP(3),

    CONSTRAINT "TransportRequestLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transport" (
    "id" SERIAL NOT NULL,
    "number" TEXT NOT NULL,
    "deliveryNote" TEXT NOT NULL,
    "kind" "TransportKind" NOT NULL DEFAULT 'DOREZIM_NE_OBJEKT',
    "status" "TransportStatus" NOT NULL DEFAULT 'PLANIFIKUAR',
    "projectId" INTEGER,
    "fromWarehouseId" INTEGER,
    "toWarehouseId" INTEGER,
    "customsReleaseId" INTEGER,
    "day" DATE NOT NULL,
    "loadAt" TEXT,
    "windowFrom" TEXT NOT NULL,
    "windowTo" TEXT NOT NULL,
    "craneFrom" TEXT,
    "craneTo" TEXT,
    "fromSupplierId" INTEGER,
    "vehicleId" INTEGER,
    "vehicle" TEXT NOT NULL,
    "carrier" TEXT,
    "carrierSupplierId" INTEGER,
    "distanceKm" INTEGER,
    "priceCents" INTEGER,
    "extraCents" INTEGER,
    "extraReason" TEXT,
    "closedAt" TIMESTAMP(3),
    "closedById" INTEGER,
    "driverName" TEXT,
    "plate" TEXT,
    "note" TEXT,
    "plannedById" INTEGER NOT NULL,
    "plannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readyAt" TIMESTAMP(3),
    "readyById" INTEGER,
    "readyNote" TEXT,
    "heldAt" TIMESTAMP(3),
    "heldReason" TEXT,
    "bouncedAt" TIMESTAMP(3),
    "bounceReason" TEXT,
    "lateNotifiedAt" TIMESTAMP(3),
    "loadedAt" TIMESTAMP(3),
    "loadedById" INTEGER,
    "driverSignature" TEXT,
    "driverSignatureImage" TEXT,
    "receivedAt" TIMESTAMP(3),
    "receivedById" INTEGER,
    "receipt" "TransportReceipt",
    "receiptNote" TEXT,
    "receiverSignature" TEXT,
    "receiverSignatureImage" TEXT,
    "issueId" INTEGER,
    "claimStatus" "TransportClaimStatus",
    "claimOpenedAt" TIMESTAMP(3),
    "claimClosedAt" TIMESTAMP(3),
    "claimResolution" TEXT,
    "billId" INTEGER,
    "billMatchedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportDepotLine" (
    "id" SERIAL NOT NULL,
    "transportId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "loadedQuantity" INTEGER,
    "receivedQuantity" INTEGER,

    CONSTRAINT "TransportDepotLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportPhoto" (
    "id" SERIAL NOT NULL,
    "transportId" INTEGER,
    "requestId" INTEGER,
    "kind" "TransportPhotoKind" NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransportPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportCounter" (
    "key" TEXT NOT NULL,
    "last" INTEGER NOT NULL,

    CONSTRAINT "TransportCounter_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "TransportVehicle_carrierSupplierId_idx" ON "TransportVehicle"("carrierSupplierId");

-- CreateIndex
CREATE INDEX "TransportRoutePrice_projectId_idx" ON "TransportRoutePrice"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "TransportRoutePrice_vehicleId_projectId_key" ON "TransportRoutePrice"("vehicleId", "projectId");

-- CreateIndex
CREATE INDEX "TransportSiteProfile_receiverId_idx" ON "TransportSiteProfile"("receiverId");

-- CreateIndex
CREATE INDEX "TransportSiteProfile_backupReceiverId_idx" ON "TransportSiteProfile"("backupReceiverId");

-- CreateIndex
CREATE INDEX "TransportSiteProfile_updatedById_idx" ON "TransportSiteProfile"("updatedById");

-- CreateIndex
CREATE UNIQUE INDEX "TransportRequest_number_key" ON "TransportRequest"("number");

-- CreateIndex
CREATE UNIQUE INDEX "TransportRequest_clientKey_key" ON "TransportRequest"("clientKey");

-- CreateIndex
CREATE INDEX "TransportRequest_projectId_status_idx" ON "TransportRequest"("projectId", "status");

-- CreateIndex
CREATE INDEX "TransportRequest_status_idx" ON "TransportRequest"("status");

-- CreateIndex
CREATE INDEX "TransportRequest_transportId_idx" ON "TransportRequest"("transportId");

-- CreateIndex
CREATE INDEX "TransportRequest_fromWarehouseId_idx" ON "TransportRequest"("fromWarehouseId");

-- CreateIndex
CREATE INDEX "TransportRequest_toWarehouseId_idx" ON "TransportRequest"("toWarehouseId");

-- CreateIndex
CREATE INDEX "TransportRequest_customsReleaseId_idx" ON "TransportRequest"("customsReleaseId");

-- CreateIndex
CREATE INDEX "TransportRequest_phaseId_idx" ON "TransportRequest"("phaseId");

-- CreateIndex
CREATE INDEX "TransportRequest_receiverId_idx" ON "TransportRequest"("receiverId");

-- CreateIndex
CREATE INDEX "TransportRequest_requestedById_idx" ON "TransportRequest"("requestedById");

-- CreateIndex
CREATE INDEX "TransportRequest_cancelledById_idx" ON "TransportRequest"("cancelledById");

-- CreateIndex
CREATE UNIQUE INDEX "TransportRequestLine_damageReportId_key" ON "TransportRequestLine"("damageReportId");

-- CreateIndex
CREATE INDEX "TransportRequestLine_requestId_idx" ON "TransportRequestLine"("requestId");

-- CreateIndex
CREATE INDEX "TransportRequestLine_productId_idx" ON "TransportRequestLine"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "Transport_number_key" ON "Transport"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Transport_deliveryNote_key" ON "Transport"("deliveryNote");

-- CreateIndex
CREATE UNIQUE INDEX "Transport_issueId_key" ON "Transport"("issueId");

-- CreateIndex
CREATE INDEX "Transport_status_day_idx" ON "Transport"("status", "day");

-- CreateIndex
CREATE INDEX "Transport_projectId_idx" ON "Transport"("projectId");

-- CreateIndex
CREATE INDEX "Transport_fromWarehouseId_idx" ON "Transport"("fromWarehouseId");

-- CreateIndex
CREATE INDEX "Transport_toWarehouseId_idx" ON "Transport"("toWarehouseId");

-- CreateIndex
CREATE INDEX "Transport_customsReleaseId_idx" ON "Transport"("customsReleaseId");

-- CreateIndex
CREATE INDEX "Transport_vehicleId_idx" ON "Transport"("vehicleId");

-- CreateIndex
CREATE INDEX "Transport_carrierSupplierId_idx" ON "Transport"("carrierSupplierId");

-- CreateIndex
CREATE INDEX "Transport_fromSupplierId_idx" ON "Transport"("fromSupplierId");

-- CreateIndex
CREATE INDEX "Transport_billId_idx" ON "Transport"("billId");

-- CreateIndex
CREATE INDEX "Transport_closedById_idx" ON "Transport"("closedById");

-- CreateIndex
CREATE INDEX "Transport_plannedById_idx" ON "Transport"("plannedById");

-- CreateIndex
CREATE INDEX "Transport_readyById_idx" ON "Transport"("readyById");

-- CreateIndex
CREATE INDEX "Transport_loadedById_idx" ON "Transport"("loadedById");

-- CreateIndex
CREATE INDEX "Transport_receivedById_idx" ON "Transport"("receivedById");

-- CreateIndex
CREATE INDEX "Transport_cancelledById_idx" ON "Transport"("cancelledById");

-- CreateIndex
CREATE INDEX "TransportDepotLine_transportId_idx" ON "TransportDepotLine"("transportId");

-- CreateIndex
CREATE INDEX "TransportDepotLine_productId_idx" ON "TransportDepotLine"("productId");

-- CreateIndex
CREATE INDEX "TransportPhoto_transportId_idx" ON "TransportPhoto"("transportId");

-- CreateIndex
CREATE INDEX "TransportPhoto_requestId_idx" ON "TransportPhoto"("requestId");

-- CreateIndex
CREATE INDEX "TransportPhoto_createdById_idx" ON "TransportPhoto"("createdById");

-- CreateIndex
CREATE INDEX "StockMovement_transportId_idx" ON "StockMovement"("transportId");

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_transportId_fkey" FOREIGN KEY ("transportId") REFERENCES "Transport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportVehicle" ADD CONSTRAINT "TransportVehicle_carrierSupplierId_fkey" FOREIGN KEY ("carrierSupplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRoutePrice" ADD CONSTRAINT "TransportRoutePrice_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "TransportVehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRoutePrice" ADD CONSTRAINT "TransportRoutePrice_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportSiteProfile" ADD CONSTRAINT "TransportSiteProfile_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportSiteProfile" ADD CONSTRAINT "TransportSiteProfile_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportSiteProfile" ADD CONSTRAINT "TransportSiteProfile_backupReceiverId_fkey" FOREIGN KEY ("backupReceiverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportSiteProfile" ADD CONSTRAINT "TransportSiteProfile_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_fromWarehouseId_fkey" FOREIGN KEY ("fromWarehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_fromSupplierId_fkey" FOREIGN KEY ("fromSupplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_toWarehouseId_fkey" FOREIGN KEY ("toWarehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_customsReleaseId_fkey" FOREIGN KEY ("customsReleaseId") REFERENCES "CustomsRelease"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_phaseId_fkey" FOREIGN KEY ("phaseId") REFERENCES "TerreniPhase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_transportId_fkey" FOREIGN KEY ("transportId") REFERENCES "Transport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequestLine" ADD CONSTRAINT "TransportRequestLine_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TransportRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequestLine" ADD CONSTRAINT "TransportRequestLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequestLine" ADD CONSTRAINT "TransportRequestLine_damageReportId_fkey" FOREIGN KEY ("damageReportId") REFERENCES "DamageReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_fromWarehouseId_fkey" FOREIGN KEY ("fromWarehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_toWarehouseId_fkey" FOREIGN KEY ("toWarehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_customsReleaseId_fkey" FOREIGN KEY ("customsReleaseId") REFERENCES "CustomsRelease"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_fromSupplierId_fkey" FOREIGN KEY ("fromSupplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "TransportVehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_carrierSupplierId_fkey" FOREIGN KEY ("carrierSupplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_plannedById_fkey" FOREIGN KEY ("plannedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_readyById_fkey" FOREIGN KEY ("readyById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_loadedById_fkey" FOREIGN KEY ("loadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_issueId_fkey" FOREIGN KEY ("issueId") REFERENCES "ProjectIssue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_billId_fkey" FOREIGN KEY ("billId") REFERENCES "FinanceBill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transport" ADD CONSTRAINT "Transport_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportDepotLine" ADD CONSTRAINT "TransportDepotLine_transportId_fkey" FOREIGN KEY ("transportId") REFERENCES "Transport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportDepotLine" ADD CONSTRAINT "TransportDepotLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportPhoto" ADD CONSTRAINT "TransportPhoto_transportId_fkey" FOREIGN KEY ("transportId") REFERENCES "Transport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportPhoto" ADD CONSTRAINT "TransportPhoto_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TransportRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportPhoto" ADD CONSTRAINT "TransportPhoto_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

