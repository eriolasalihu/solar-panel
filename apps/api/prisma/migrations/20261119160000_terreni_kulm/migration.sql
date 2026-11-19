-- Terreni: roof projects ("Projekte në kulm", template kulm-v1).
-- Additive only: new nullable / defaulted columns and three new tables.
-- Nothing of the ground module is dropped, renamed or rewritten.

-- CreateEnum
CREATE TYPE "TerreniPermitStatus" AS ENUM ('PLANIFIKUAR', 'NE_PROCES', 'KRYER');

-- AlterTable
ALTER TABLE "TerreniBlueprint" ADD COLUMN     "roofConfig" JSONB;

-- AlterTable
ALTER TABLE "TerreniReportLine" ADD COLUMN     "fieldLabel" TEXT,
ADD COLUMN     "stringLabels" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "vocLabels" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "TerreniTemplate" ADD COLUMN     "gate" JSONB,
ADD COLUMN     "parallelTrack" JSONB,
ADD COLUMN     "projectTypes" "MountType"[] DEFAULT ARRAY[]::"MountType"[],
ADD COLUMN     "quantityLabels" JSONB;

-- AlterTable
ALTER TABLE "TerreniTemplatePhase" ADD COLUMN     "dependsOnText" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "enablesText" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "guide" JSONB,
ADD COLUMN     "progressRule" TEXT,
ADD COLUMN     "questionNote" TEXT,
ADD COLUMN     "reportingUnitText" TEXT,
ADD COLUMN     "safetyNote" TEXT,
ADD COLUMN     "why" TEXT,
ADD COLUMN     "whyIsProposal" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "TerreniTemplateStep" ADD COLUMN     "conditionTag" TEXT,
ADD COLUMN     "howTo" JSONB,
ADD COLUMN     "howToLabel" TEXT,
ADD COLUMN     "isGuide" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isQuestion" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "questionNote" TEXT,
ADD COLUMN     "record" TEXT,
ADD COLUMN     "unitLabel" TEXT;

-- CreateTable
CREATE TABLE "TerreniRoofField" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,
    "panelsTarget" INTEGER NOT NULL DEFAULT 0,
    "uprofilaTarget" INTEGER NOT NULL DEFAULT 0,
    "uprofilaDone" INTEGER NOT NULL DEFAULT 0,
    "endClamps" BOOLEAN NOT NULL DEFAULT false,
    "midClamps" BOOLEAN NOT NULL DEFAULT false,
    "boltsInspected" BOOLEAN NOT NULL DEFAULT false,
    "roofInspected" BOOLEAN NOT NULL DEFAULT false,
    "clampBoltsTested" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniRoofField_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniString" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "fieldId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "inverter" INTEGER NOT NULL,
    "nr" INTEGER NOT NULL,
    "sort" INTEGER NOT NULL,
    "panelsTarget" INTEGER NOT NULL DEFAULT 0,
    "dcLaid" BOOLEAN NOT NULL DEFAULT false,
    "panelsMounted" INTEGER NOT NULL DEFAULT 0,
    "vocMeasured" BOOLEAN NOT NULL DEFAULT false,
    "connected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniString_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniPermitStep" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,
    "status" "TerreniPermitStatus" NOT NULL DEFAULT 'PLANIFIKUAR',
    "doneDate" DATE,
    "note" TEXT,
    "updatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniPermitStep_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TerreniRoofField_projectId_label_key" ON "TerreniRoofField"("projectId", "label");

-- CreateIndex
CREATE INDEX "TerreniString_fieldId_idx" ON "TerreniString"("fieldId");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniString_projectId_name_key" ON "TerreniString"("projectId", "name");

-- CreateIndex
CREATE INDEX "TerreniPermitStep_updatedById_idx" ON "TerreniPermitStep"("updatedById");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniPermitStep_projectId_code_key" ON "TerreniPermitStep"("projectId", "code");

-- AddForeignKey
ALTER TABLE "TerreniRoofField" ADD CONSTRAINT "TerreniRoofField_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniString" ADD CONSTRAINT "TerreniString_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniString" ADD CONSTRAINT "TerreniString_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "TerreniRoofField"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPermitStep" ADD CONSTRAINT "TerreniPermitStep_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPermitStep" ADD CONSTRAINT "TerreniPermitStep_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rules the database keeps itself (as for the ground tables).
ALTER TABLE "TerreniRoofField" ADD CONSTRAINT "TerreniRoofField_ranges_check"
  CHECK ("panelsTarget" >= 0 AND "uprofilaTarget" >= 0 AND "uprofilaDone" >= 0);
ALTER TABLE "TerreniString" ADD CONSTRAINT "TerreniString_ranges_check"
  CHECK ("panelsTarget" >= 0 AND "panelsMounted" >= 0 AND "inverter" >= 1 AND "nr" >= 1);
