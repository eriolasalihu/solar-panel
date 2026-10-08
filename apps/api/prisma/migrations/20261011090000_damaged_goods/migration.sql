-- CreateEnum
CREATE TYPE "DamageLocation" AS ENUM ('ARRIVAL', 'WAREHOUSE', 'TRANSPORT', 'SITE');

-- CreateEnum
CREATE TYPE "DamageStatus" AS ENUM ('REPORTED', 'REPAIRED', 'RETURNED', 'WRITTEN_OFF');

-- AlterEnum
ALTER TYPE "StockMovementType" ADD VALUE 'DAMAGED';

-- CreateTable
CREATE TABLE "DamageReport" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "location" "DamageLocation" NOT NULL,
    "description" TEXT NOT NULL,
    "projectId" INTEGER,
    "shipmentId" INTEGER,
    "status" "DamageStatus" NOT NULL DEFAULT 'REPORTED',
    "decisionNote" TEXT,
    "reportedById" INTEGER NOT NULL,
    "decidedById" INTEGER,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DamageReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DamagePhoto" (
    "id" SERIAL NOT NULL,
    "reportId" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DamagePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DamageReport_productId_status_idx" ON "DamageReport"("productId", "status");

-- CreateIndex
CREATE INDEX "DamageReport_status_createdAt_idx" ON "DamageReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "DamageReport_projectId_idx" ON "DamageReport"("projectId");

-- CreateIndex
CREATE INDEX "DamageReport_shipmentId_idx" ON "DamageReport"("shipmentId");

-- CreateIndex
CREATE INDEX "DamageReport_reportedById_idx" ON "DamageReport"("reportedById");

-- CreateIndex
CREATE INDEX "DamageReport_decidedById_idx" ON "DamageReport"("decidedById");

-- CreateIndex
CREATE INDEX "DamagePhoto_reportId_idx" ON "DamagePhoto"("reportId");

-- AddForeignKey
ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DamagePhoto" ADD CONSTRAINT "DamagePhoto_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "DamageReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

