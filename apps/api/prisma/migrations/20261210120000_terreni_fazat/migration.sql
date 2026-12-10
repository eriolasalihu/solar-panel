
-- CreateEnum
CREATE TYPE "TerreniNeedKind" AS ENUM ('MATERIAL', 'DOKUMENT', 'EKIP', 'VENDIM', 'PAGESE', 'FAZE');

-- CreateEnum
CREATE TYPE "TerreniNeedState" AS ENUM ('MUNGON', 'NE_PROCES', 'GATI');

-- AlterTable
ALTER TABLE "TerreniPhase" ADD COLUMN     "assignedAt" TIMESTAMP(3),
ADD COLUMN     "assignedById" INTEGER,
ADD COLUMN     "helperUserId" INTEGER,
ADD COLUMN     "seenAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TerreniPhaseNeed" (
    "id" SERIAL NOT NULL,
    "projectPhaseId" INTEGER NOT NULL,
    "kind" "TerreniNeedKind" NOT NULL,
    "text" TEXT NOT NULL,
    "providerUserId" INTEGER,
    "dueDate" DATE,
    "expectedDate" DATE,
    "state" "TerreniNeedState" NOT NULL DEFAULT 'MUNGON',
    "sourcePhaseCode" TEXT,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "doneById" INTEGER,
    "doneAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniPhaseNeed_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TerreniPhaseNeed_projectPhaseId_idx" ON "TerreniPhaseNeed"("projectPhaseId");

-- CreateIndex
CREATE INDEX "TerreniPhaseNeed_providerUserId_idx" ON "TerreniPhaseNeed"("providerUserId");

-- CreateIndex
CREATE INDEX "TerreniPhaseNeed_doneById_idx" ON "TerreniPhaseNeed"("doneById");

-- CreateIndex
CREATE INDEX "TerreniPhaseNeed_createdById_idx" ON "TerreniPhaseNeed"("createdById");

-- CreateIndex
CREATE INDEX "TerreniPhase_helperUserId_idx" ON "TerreniPhase"("helperUserId");

-- CreateIndex
CREATE INDEX "TerreniPhase_assignedById_idx" ON "TerreniPhase"("assignedById");

-- AddForeignKey
ALTER TABLE "TerreniPhase" ADD CONSTRAINT "TerreniPhase_helperUserId_fkey" FOREIGN KEY ("helperUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhase" ADD CONSTRAINT "TerreniPhase_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseNeed" ADD CONSTRAINT "TerreniPhaseNeed_projectPhaseId_fkey" FOREIGN KEY ("projectPhaseId") REFERENCES "TerreniPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseNeed" ADD CONSTRAINT "TerreniPhaseNeed_providerUserId_fkey" FOREIGN KEY ("providerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseNeed" ADD CONSTRAINT "TerreniPhaseNeed_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseNeed" ADD CONSTRAINT "TerreniPhaseNeed_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- CreateEnum
CREATE TYPE "TerreniChangeKind" AS ENUM ('AFAT', 'PERSON');

-- CreateEnum
CREATE TYPE "TerreniChangeStatus" AS ENUM ('HAPUR', 'MIRATUAR', 'REFUZUAR');

-- AlterTable
ALTER TABLE "TerreniBlueprint" ADD COLUMN     "planSentAt" TIMESTAMP(3),
ADD COLUMN     "planStart" DATE;

-- AlterTable
ALTER TABLE "TerreniPhase" ADD COLUMN     "datesConfirmed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "TerreniPhaseNeed" ADD COLUMN     "providerRole" TEXT;

-- CreateTable
CREATE TABLE "TerreniPhaseChangeRequest" (
    "id" SERIAL NOT NULL,
    "projectPhaseId" INTEGER NOT NULL,
    "kind" "TerreniChangeKind" NOT NULL,
    "requestedById" INTEGER,
    "oldEnd" DATE,
    "newEnd" DATE,
    "newUserId" INTEGER,
    "reason" TEXT NOT NULL,
    "impact" JSONB NOT NULL DEFAULT '[]',
    "status" "TerreniChangeStatus" NOT NULL DEFAULT 'HAPUR',
    "decidedById" INTEGER,
    "decidedAt" TIMESTAMP(3),
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniPhaseChangeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TerreniPhaseChangeRequest_projectPhaseId_status_idx" ON "TerreniPhaseChangeRequest"("projectPhaseId", "status");

-- CreateIndex
CREATE INDEX "TerreniPhaseChangeRequest_requestedById_idx" ON "TerreniPhaseChangeRequest"("requestedById");

-- CreateIndex
CREATE INDEX "TerreniPhaseChangeRequest_newUserId_idx" ON "TerreniPhaseChangeRequest"("newUserId");

-- CreateIndex
CREATE INDEX "TerreniPhaseChangeRequest_decidedById_idx" ON "TerreniPhaseChangeRequest"("decidedById");

-- AddForeignKey
ALTER TABLE "TerreniPhaseChangeRequest" ADD CONSTRAINT "TerreniPhaseChangeRequest_projectPhaseId_fkey" FOREIGN KEY ("projectPhaseId") REFERENCES "TerreniPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseChangeRequest" ADD CONSTRAINT "TerreniPhaseChangeRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseChangeRequest" ADD CONSTRAINT "TerreniPhaseChangeRequest_newUserId_fkey" FOREIGN KEY ("newUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseChangeRequest" ADD CONSTRAINT "TerreniPhaseChangeRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Fazat: own phases, names, order and need sources
-- AlterTable
ALTER TABLE "TerreniPhase" ADD COLUMN     "custom" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sort" INTEGER,
ADD COLUMN     "titleOverride" TEXT;
-- AlterTable
ALTER TABLE "TerreniPhaseNeed" ADD COLUMN     "sourceId" INTEGER,
ADD COLUMN     "sourceType" TEXT;
-- AlterTable
ALTER TABLE "TerreniTemplatePhase" ADD COLUMN     "projectId" INTEGER;
-- CreateIndex
CREATE INDEX "TerreniTemplatePhase_projectId_idx" ON "TerreniTemplatePhase"("projectId");
