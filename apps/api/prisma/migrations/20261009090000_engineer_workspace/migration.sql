-- Engineer workspace ("Inxhinieri") and the stage re-order of the Projects
-- workspace: KEDS in two steps (the application with the contract, the grid
-- connection after the installation).

-- RenameEnumValue (written by hand: prisma migrate diff can only drop and
-- recreate the enum). Keeps every Project / ProjectChecklistItem row.
ALTER TYPE "ProjectStage" RENAME VALUE 'DOCUMENTS' TO 'GRID';

-- CreateEnum
CREATE TYPE "RoofType" AS ENUM ('PITCHED_TILE', 'PITCHED_METAL', 'FLAT', 'GROUND');

-- AlterEnum
ALTER TYPE "ProjectEventKind" ADD VALUE 'OFFER';

-- AlterEnum
ALTER TYPE "ProjectFileKind" ADD VALUE 'VOICE';

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "areaM2" DECIMAL(5,2),
ADD COLUMN     "maxDcVolts" INTEGER,
ADD COLUMN     "vocVolts" DECIMAL(6,2);

-- AlterTable
ALTER TABLE "ProjectChecklistItem" ADD COLUMN     "progress" DECIMAL(10,2),
ADD COLUMN     "target" DECIMAL(10,2),
ADD COLUMN     "unit" TEXT;

-- AlterTable
ALTER TABLE "ProjectReport" ADD COLUMN     "engineerPhase" TEXT,
ADD COLUMN     "voiceSeconds" INTEGER;

-- CreateTable
CREATE TABLE "EngineerSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "data" JSONB NOT NULL,
    "updatedById" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EngineerSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SolarCalculation" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER,
    "clientName" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "roofType" "RoofType" NOT NULL,
    "input" JSONB NOT NULL,
    "result" JSONB NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SolarCalculation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EngineerSettings_updatedById_idx" ON "EngineerSettings"("updatedById");

-- CreateIndex
CREATE INDEX "SolarCalculation_projectId_createdAt_idx" ON "SolarCalculation"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "SolarCalculation_createdById_idx" ON "SolarCalculation"("createdById");

-- AddForeignKey
ALTER TABLE "EngineerSettings" ADD CONSTRAINT "EngineerSettings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolarCalculation" ADD CONSTRAINT "SolarCalculation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SolarCalculation" ADD CONSTRAINT "SolarCalculation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Existing projects: move the KEDS application and the electrical scheme to
-- the contract stage, and give GRID its new default lines (no-op when there
-- are no projects). Lines already present are left as they are.
UPDATE "ProjectChecklistItem" SET "stage" = 'CONTRACT', "position" = 2
WHERE "stage" = 'GRID' AND "label" = 'Skema elektrike';
UPDATE "ProjectChecklistItem" SET "stage" = 'CONTRACT', "position" = 3
WHERE "stage" = 'GRID' AND "label" = 'Aplikimi për kyçje u dorëzua në KEDS';
UPDATE "ProjectChecklistItem" SET "position" = 0
WHERE "stage" = 'GRID' AND "label" = 'Aprovimi nga KEDS';
INSERT INTO "ProjectChecklistItem" ("projectId", "stage", "label", "position", "updatedAt")
SELECT p."id", 'GRID', l."label", l."position", CURRENT_TIMESTAMP
FROM "Project" p
CROSS JOIN (VALUES ('Kyçja në rrjet u krye', 1), ('Njehsori dydrejtimësh u vendos', 2)) AS l("label", "position")
WHERE NOT EXISTS (
  SELECT 1 FROM "ProjectChecklistItem" ci
  WHERE ci."projectId" = p."id" AND ci."stage" = 'GRID' AND ci."label" = l."label"
);
