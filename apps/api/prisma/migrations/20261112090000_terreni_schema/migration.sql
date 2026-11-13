-- Terreni · Projekte në tokë (ground-mounted parks): the contract schema.
--
-- Additive only: the old Terreni tables (FieldPlan, FieldPhase, FieldReport…)
-- are left as they are; their removal is a later, separate migration.
--
-- 1. Project.mountType (TOKE | KULM | FABRIKE | SHTEPI) and User.terreniRole.
-- 2. The blueprint template (TerreniTemplate, …Phase, …Step, …Check),
--    seeded from docs/terreni-toke/blueprint-toke.json.
-- 3. One project's copy: TerreniBlueprint (options, quantities, blocks),
--    TerreniPhase, TerreniStep, TerreniPhaseCheck, the Harta (TerreniTable,
--    TerreniTrenchSegment), field reports (client UUID id, idempotent on
--    reporter + clientId), lines, photos, problems, the append-only audit
--    and the project members.
-- 4. What Prisma cannot say (at the end): CHECK constraints, a reporter in
--    one project, an audit row never edited, the mount-type backfill.
--
-- Every new table has a primary key: the undo trigger (undo_attach_triggers,
-- run at API start) needs one.

-- CreateEnum
CREATE TYPE "MountType" AS ENUM ('TOKE', 'KULM', 'FABRIKE', 'SHTEPI');

-- CreateEnum
CREATE TYPE "TerreniRole" AS ENUM ('NONE', 'LEXUES', 'INXHINIER_ASISTENT', 'INXHINIER');

-- CreateEnum
CREATE TYPE "TerreniSection" AS ENUM ('PARA', 'TERREN');

-- CreateEnum
CREATE TYPE "TerreniStepKind" AS ENUM ('UNIT', 'CHECK');

-- CreateEnum
CREATE TYPE "TerreniProposalStatus" AS ENUM ('PROPOZIM', 'MIRATUAR', 'FSHIRE');

-- CreateEnum
CREATE TYPE "TerreniPhaseStatus" AS ENUM ('PLANIFIKUAR', 'NE_PUNE', 'KRYER', 'NUK_APLIKOHET');

-- CreateEnum
CREATE TYPE "TerreniReportStatus" AS ENUM ('SENT', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TerreniProblemStatus" AS ENUM ('HAPUR', 'ZGJIDHUR');

-- CreateEnum
CREATE TYPE "TerreniMemberRole" AS ENUM ('RAPORTUES', 'MBIKEQYRES', 'INXHINIER');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "mountType" "MountType" NOT NULL DEFAULT 'KULM';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "terreniRole" "TerreniRole" NOT NULL DEFAULT 'NONE';

-- CreateTable
CREATE TABLE "TerreniTemplate" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "projectType" "MountType" NOT NULL,
    "name" TEXT NOT NULL,
    "source" TEXT,
    "createdFrom" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "quantityKeys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "options" JSONB NOT NULL DEFAULT '[]',
    "sections" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniTemplatePhase" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "section" "TerreniSection" NOT NULL,
    "nr" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "shortTitle" TEXT NOT NULL,
    "subtitle" TEXT,
    "documentNote" TEXT,
    "optionKey" TEXT,
    "responsibleDefault" TEXT,
    "responsibleIsProposal" BOOLEAN NOT NULL DEFAULT true,
    "unitCode" TEXT,
    "unitLabel" TEXT,
    "unitQuantityKey" TEXT,
    "isSequential" BOOLEAN NOT NULL DEFAULT false,
    "isGate" BOOLEAN NOT NULL DEFAULT false,
    "risks" JSONB NOT NULL DEFAULT '[]',
    "results" JSONB NOT NULL DEFAULT '[]',
    "dependsOn" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "enables" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "documentRemark" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniTemplatePhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniTemplateStep" (
    "id" SERIAL NOT NULL,
    "templatePhaseId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "nr" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "shortTitle" TEXT,
    "description" TEXT,
    "descriptionIsProposal" BOOLEAN NOT NULL DEFAULT true,
    "kind" "TerreniStepKind" NOT NULL,
    "unitCode" TEXT,
    "unitQuantityKey" TEXT,
    "isEngineerCheck" BOOLEAN NOT NULL DEFAULT false,
    "isEditableSlot" BOOLEAN NOT NULL DEFAULT false,
    "documentNote" TEXT,
    "optionKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniTemplateStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniTemplateCheck" (
    "id" SERIAL NOT NULL,
    "templatePhaseId" INTEGER NOT NULL,
    "sort" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "isProposal" BOOLEAN NOT NULL DEFAULT true,
    "status" "TerreniProposalStatus" NOT NULL DEFAULT 'PROPOZIM',
    "decidedById" INTEGER,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniTemplateCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniBlueprint" (
    "projectId" INTEGER NOT NULL,
    "templateId" INTEGER NOT NULL,
    "options" JSONB NOT NULL DEFAULT '{}',
    "quantities" JSONB NOT NULL DEFAULT '{}',
    "quantitiesNote" TEXT,
    "blocks" JSONB NOT NULL DEFAULT '[]',
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Belgrade',
    "workdays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5, 6]::INTEGER[],
    "fieldStart" DATE,
    "plannedEnd" DATE,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniBlueprint_pkey" PRIMARY KEY ("projectId")
);

-- CreateTable
CREATE TABLE "TerreniPhase" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "templatePhaseId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "status" "TerreniPhaseStatus" NOT NULL DEFAULT 'PLANIFIKUAR',
    "planStart" DATE,
    "planEnd" DATE,
    "actualStart" DATE,
    "actualEnd" DATE,
    "doneQty" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "responsibleUserId" INTEGER,
    "responsibleText" TEXT,
    "notes" TEXT,
    "doneById" INTEGER,
    "doneReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniPhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniStep" (
    "id" SERIAL NOT NULL,
    "projectPhaseId" INTEGER NOT NULL,
    "templateStepId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "titleOverride" TEXT,
    "doneQty" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniPhaseCheck" (
    "id" SERIAL NOT NULL,
    "projectPhaseId" INTEGER NOT NULL,
    "templateCheckId" INTEGER NOT NULL,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    "doneById" INTEGER,
    "doneAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniPhaseCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniTable" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "block" TEXT NOT NULL,
    "nr" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "structureStep" INTEGER NOT NULL DEFAULT 0,
    "panelsMounted" INTEGER NOT NULL DEFAULT 0,
    "clampsChecked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TerreniTable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniTrenchSegment" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "segIndex" INTEGER NOT NULL,
    "fromM" DECIMAL(10,2) NOT NULL,
    "toM" DECIMAL(10,2) NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT false,
    "layersDone" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TerreniTrenchSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniReport" (
    "id" UUID NOT NULL,
    "clientId" TEXT NOT NULL,
    "projectId" INTEGER NOT NULL,
    "projectPhaseId" INTEGER NOT NULL,
    "reporterId" INTEGER NOT NULL,
    "reportDate" DATE NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "TerreniReportStatus" NOT NULL DEFAULT 'SENT',
    "note" TEXT,
    "hasProblem" BOOLEAN NOT NULL DEFAULT false,
    "problemText" TEXT,
    "supersedesReportId" UUID,
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "device" JSONB,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniReportLine" (
    "id" SERIAL NOT NULL,
    "reportId" UUID NOT NULL,
    "projectStepId" INTEGER,
    "qtyDelta" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "checkDone" BOOLEAN NOT NULL DEFAULT false,
    "tableLabel" TEXT,
    "segmentIndex" INTEGER,
    "overrideReason" TEXT,

    CONSTRAINT "TerreniReportLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniReportPhoto" (
    "id" SERIAL NOT NULL,
    "reportId" UUID NOT NULL,
    "clientPhotoId" TEXT NOT NULL,
    "storagePath" TEXT,
    "mimeType" TEXT,
    "size" INTEGER,
    "width" INTEGER,
    "height" INTEGER,
    "takenAt" TIMESTAMP(3),
    "caption" TEXT,
    "uploadedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TerreniReportPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniProblem" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "projectPhaseId" INTEGER,
    "reportId" UUID,
    "text" TEXT NOT NULL,
    "status" "TerreniProblemStatus" NOT NULL DEFAULT 'HAPUR',
    "openedById" INTEGER,
    "resolvedById" INTEGER,
    "resolvedAt" TIMESTAMP(3),
    "resolution" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TerreniProblem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniAudit" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER,
    "tableName" TEXT NOT NULL,
    "rowId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" INTEGER,
    "before" JSONB,
    "after" JSONB,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TerreniAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TerreniMember" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "role" "TerreniMemberRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TerreniMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TerreniTemplate_code_key" ON "TerreniTemplate"("code");

-- CreateIndex
CREATE INDEX "TerreniTemplatePhase_templateId_sort_idx" ON "TerreniTemplatePhase"("templateId", "sort");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniTemplatePhase_templateId_code_key" ON "TerreniTemplatePhase"("templateId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniTemplateStep_templatePhaseId_code_key" ON "TerreniTemplateStep"("templatePhaseId", "code");

-- CreateIndex
CREATE INDEX "TerreniTemplateCheck_decidedById_idx" ON "TerreniTemplateCheck"("decidedById");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniTemplateCheck_templatePhaseId_sort_key" ON "TerreniTemplateCheck"("templatePhaseId", "sort");

-- CreateIndex
CREATE INDEX "TerreniBlueprint_templateId_idx" ON "TerreniBlueprint"("templateId");

-- CreateIndex
CREATE INDEX "TerreniBlueprint_createdById_idx" ON "TerreniBlueprint"("createdById");

-- CreateIndex
CREATE INDEX "TerreniPhase_templatePhaseId_idx" ON "TerreniPhase"("templatePhaseId");

-- CreateIndex
CREATE INDEX "TerreniPhase_status_idx" ON "TerreniPhase"("status");

-- CreateIndex
CREATE INDEX "TerreniPhase_responsibleUserId_idx" ON "TerreniPhase"("responsibleUserId");

-- CreateIndex
CREATE INDEX "TerreniPhase_doneById_idx" ON "TerreniPhase"("doneById");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniPhase_projectId_templatePhaseId_key" ON "TerreniPhase"("projectId", "templatePhaseId");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniPhase_projectId_code_key" ON "TerreniPhase"("projectId", "code");

-- CreateIndex
CREATE INDEX "TerreniStep_templateStepId_idx" ON "TerreniStep"("templateStepId");

-- CreateIndex
CREATE INDEX "TerreniStep_doneById_idx" ON "TerreniStep"("doneById");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniStep_projectPhaseId_templateStepId_key" ON "TerreniStep"("projectPhaseId", "templateStepId");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniStep_projectPhaseId_code_key" ON "TerreniStep"("projectPhaseId", "code");

-- CreateIndex
CREATE INDEX "TerreniPhaseCheck_templateCheckId_idx" ON "TerreniPhaseCheck"("templateCheckId");

-- CreateIndex
CREATE INDEX "TerreniPhaseCheck_doneById_idx" ON "TerreniPhaseCheck"("doneById");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniPhaseCheck_projectPhaseId_templateCheckId_key" ON "TerreniPhaseCheck"("projectPhaseId", "templateCheckId");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniTable_projectId_label_key" ON "TerreniTable"("projectId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniTable_projectId_block_nr_key" ON "TerreniTable"("projectId", "block", "nr");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniTrenchSegment_projectId_segIndex_key" ON "TerreniTrenchSegment"("projectId", "segIndex");

-- CreateIndex
CREATE INDEX "TerreniReport_projectId_status_reportDate_idx" ON "TerreniReport"("projectId", "status", "reportDate" DESC);

-- CreateIndex
CREATE INDEX "TerreniReport_projectPhaseId_idx" ON "TerreniReport"("projectPhaseId");

-- CreateIndex
CREATE INDEX "TerreniReport_status_idx" ON "TerreniReport"("status");

-- CreateIndex
CREATE INDEX "TerreniReport_reviewedById_idx" ON "TerreniReport"("reviewedById");

-- CreateIndex
CREATE INDEX "TerreniReport_supersedesReportId_idx" ON "TerreniReport"("supersedesReportId");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniReport_reporterId_clientId_key" ON "TerreniReport"("reporterId", "clientId");

-- CreateIndex
CREATE INDEX "TerreniReportLine_reportId_idx" ON "TerreniReportLine"("reportId");

-- CreateIndex
CREATE INDEX "TerreniReportLine_projectStepId_idx" ON "TerreniReportLine"("projectStepId");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniReportPhoto_storagePath_key" ON "TerreniReportPhoto"("storagePath");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniReportPhoto_reportId_clientPhotoId_key" ON "TerreniReportPhoto"("reportId", "clientPhotoId");

-- CreateIndex
CREATE INDEX "TerreniProblem_projectId_status_idx" ON "TerreniProblem"("projectId", "status");

-- CreateIndex
CREATE INDEX "TerreniProblem_projectPhaseId_idx" ON "TerreniProblem"("projectPhaseId");

-- CreateIndex
CREATE INDEX "TerreniProblem_reportId_idx" ON "TerreniProblem"("reportId");

-- CreateIndex
CREATE INDEX "TerreniProblem_openedById_idx" ON "TerreniProblem"("openedById");

-- CreateIndex
CREATE INDEX "TerreniProblem_resolvedById_idx" ON "TerreniProblem"("resolvedById");

-- CreateIndex
CREATE INDEX "TerreniAudit_projectId_at_idx" ON "TerreniAudit"("projectId", "at");

-- CreateIndex
CREATE INDEX "TerreniAudit_tableName_rowId_idx" ON "TerreniAudit"("tableName", "rowId");

-- CreateIndex
CREATE INDEX "TerreniAudit_actorId_idx" ON "TerreniAudit"("actorId");

-- CreateIndex
CREATE INDEX "TerreniMember_userId_idx" ON "TerreniMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TerreniMember_projectId_userId_key" ON "TerreniMember"("projectId", "userId");

-- CreateIndex
CREATE INDEX "Project_mountType_idx" ON "Project"("mountType");

-- AddForeignKey
ALTER TABLE "TerreniTemplatePhase" ADD CONSTRAINT "TerreniTemplatePhase_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "TerreniTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniTemplateStep" ADD CONSTRAINT "TerreniTemplateStep_templatePhaseId_fkey" FOREIGN KEY ("templatePhaseId") REFERENCES "TerreniTemplatePhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniTemplateCheck" ADD CONSTRAINT "TerreniTemplateCheck_templatePhaseId_fkey" FOREIGN KEY ("templatePhaseId") REFERENCES "TerreniTemplatePhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniTemplateCheck" ADD CONSTRAINT "TerreniTemplateCheck_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniBlueprint" ADD CONSTRAINT "TerreniBlueprint_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniBlueprint" ADD CONSTRAINT "TerreniBlueprint_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "TerreniTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniBlueprint" ADD CONSTRAINT "TerreniBlueprint_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhase" ADD CONSTRAINT "TerreniPhase_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhase" ADD CONSTRAINT "TerreniPhase_templatePhaseId_fkey" FOREIGN KEY ("templatePhaseId") REFERENCES "TerreniTemplatePhase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhase" ADD CONSTRAINT "TerreniPhase_responsibleUserId_fkey" FOREIGN KEY ("responsibleUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhase" ADD CONSTRAINT "TerreniPhase_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniStep" ADD CONSTRAINT "TerreniStep_projectPhaseId_fkey" FOREIGN KEY ("projectPhaseId") REFERENCES "TerreniPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniStep" ADD CONSTRAINT "TerreniStep_templateStepId_fkey" FOREIGN KEY ("templateStepId") REFERENCES "TerreniTemplateStep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniStep" ADD CONSTRAINT "TerreniStep_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseCheck" ADD CONSTRAINT "TerreniPhaseCheck_projectPhaseId_fkey" FOREIGN KEY ("projectPhaseId") REFERENCES "TerreniPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseCheck" ADD CONSTRAINT "TerreniPhaseCheck_templateCheckId_fkey" FOREIGN KEY ("templateCheckId") REFERENCES "TerreniTemplateCheck"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniPhaseCheck" ADD CONSTRAINT "TerreniPhaseCheck_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniTable" ADD CONSTRAINT "TerreniTable_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniTrenchSegment" ADD CONSTRAINT "TerreniTrenchSegment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReport" ADD CONSTRAINT "TerreniReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReport" ADD CONSTRAINT "TerreniReport_projectPhaseId_fkey" FOREIGN KEY ("projectPhaseId") REFERENCES "TerreniPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReport" ADD CONSTRAINT "TerreniReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReport" ADD CONSTRAINT "TerreniReport_supersedesReportId_fkey" FOREIGN KEY ("supersedesReportId") REFERENCES "TerreniReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReport" ADD CONSTRAINT "TerreniReport_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReportLine" ADD CONSTRAINT "TerreniReportLine_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "TerreniReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReportLine" ADD CONSTRAINT "TerreniReportLine_projectStepId_fkey" FOREIGN KEY ("projectStepId") REFERENCES "TerreniStep"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniReportPhoto" ADD CONSTRAINT "TerreniReportPhoto_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "TerreniReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniProblem" ADD CONSTRAINT "TerreniProblem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniProblem" ADD CONSTRAINT "TerreniProblem_projectPhaseId_fkey" FOREIGN KEY ("projectPhaseId") REFERENCES "TerreniPhase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniProblem" ADD CONSTRAINT "TerreniProblem_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "TerreniReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniProblem" ADD CONSTRAINT "TerreniProblem_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniProblem" ADD CONSTRAINT "TerreniProblem_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniMember" ADD CONSTRAINT "TerreniMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TerreniMember" ADD CONSTRAINT "TerreniMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- ============================================================================
-- Hand-written part: rules Prisma cannot express.
-- ============================================================================

-- ---------- Quantities and ranges ----------

-- Every value of a quantities object is a non-negative number
-- (the keys must be the template's quantityKeys: checked by the API).
CREATE OR REPLACE FUNCTION terreni_quantities_valid(q jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT q IS NOT NULL
    AND jsonb_typeof(q) = 'object'
    AND NOT EXISTS (
      SELECT 1 FROM jsonb_each(q) AS kv
      WHERE jsonb_typeof(kv.value) <> 'number' OR (kv.value::text)::numeric < 0
    );
$$;

ALTER TABLE "TerreniBlueprint"
  ADD CONSTRAINT "TerreniBlueprint_quantities_check" CHECK (terreni_quantities_valid("quantities")),
  ADD CONSTRAINT "TerreniBlueprint_options_check" CHECK (jsonb_typeof("options") = 'object'),
  ADD CONSTRAINT "TerreniBlueprint_blocks_check" CHECK (jsonb_typeof("blocks") = 'array'),
  -- ISO weekdays only (1 = Monday … 7 = Sunday), at least one.
  ADD CONSTRAINT "TerreniBlueprint_workdays_check"
    CHECK (cardinality("workdays") >= 1 AND "workdays" <@ ARRAY[1, 2, 3, 4, 5, 6, 7]),
  ADD CONSTRAINT "TerreniBlueprint_dates_check"
    CHECK ("fieldStart" IS NULL OR "plannedEnd" IS NULL OR "plannedEnd" >= "fieldStart");

ALTER TABLE "TerreniPhase"
  ADD CONSTRAINT "TerreniPhase_doneQty_check" CHECK ("doneQty" >= 0),
  ADD CONSTRAINT "TerreniPhase_plan_check"
    CHECK ("planStart" IS NULL OR "planEnd" IS NULL OR "planEnd" >= "planStart");

ALTER TABLE "TerreniStep"
  ADD CONSTRAINT "TerreniStep_doneQty_check" CHECK ("doneQty" >= 0);

-- A table's structure step: 0 (not started) … 6 (bolts tested = finished).
ALTER TABLE "TerreniTable"
  ADD CONSTRAINT "TerreniTable_structureStep_check" CHECK ("structureStep" BETWEEN 0 AND 6),
  ADD CONSTRAINT "TerreniTable_panelsMounted_check" CHECK ("panelsMounted" >= 0),
  ADD CONSTRAINT "TerreniTable_nr_check" CHECK ("nr" >= 1);

-- A trench segment: 0 … 7 layers (8.7.1 … 8.7.7), from < to.
ALTER TABLE "TerreniTrenchSegment"
  ADD CONSTRAINT "TerreniTrenchSegment_layersDone_check" CHECK ("layersDone" BETWEEN 0 AND 7),
  ADD CONSTRAINT "TerreniTrenchSegment_segIndex_check" CHECK ("segIndex" >= 0),
  ADD CONSTRAINT "TerreniTrenchSegment_metres_check" CHECK ("fromM" >= 0 AND "toM" > "fromM");

-- A line carries a quantity (> 0) or a tick, never nothing.
ALTER TABLE "TerreniReportLine"
  ADD CONSTRAINT "TerreniReportLine_qtyDelta_check" CHECK ("qtyDelta" >= 0),
  ADD CONSTRAINT "TerreniReportLine_content_check" CHECK ("qtyDelta" > 0 OR "checkDone"),
  ADD CONSTRAINT "TerreniReportLine_segmentIndex_check" CHECK ("segmentIndex" IS NULL OR "segmentIndex" >= 0);

-- A report never supersedes itself.
ALTER TABLE "TerreniReport"
  ADD CONSTRAINT "TerreniReport_supersedes_check" CHECK ("supersedesReportId" IS NULL OR "supersedesReportId" <> "id");

-- ---------- A reporter belongs to exactly one project ----------

-- (A partial unique index would do it, but Prisma's migration diff cannot
-- see partial indexes and would report drift; a trigger is invisible to it.)
CREATE OR REPLACE FUNCTION terreni_member_one_project() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."role" = 'RAPORTUES' AND EXISTS (
    SELECT 1 FROM "TerreniMember" m
    WHERE m."userId" = NEW."userId" AND m."role" = 'RAPORTUES' AND m."id" <> NEW."id"
  ) THEN
    RAISE EXCEPTION 'Raportuesi është tashmë anëtar i një projekti tjetër'
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER terreni_member_one_project
  BEFORE INSERT OR UPDATE ON "TerreniMember"
  FOR EACH ROW EXECUTE FUNCTION terreni_member_one_project();

-- ---------- The audit is append-only ----------

-- An audit row is never edited. (Deleting one is left to the undo system,
-- which is the only thing that ever removes rows an action inserted.)
CREATE OR REPLACE FUNCTION terreni_audit_readonly() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'TerreniAudit rows are append-only';
END;
$$;

CREATE TRIGGER terreni_audit_readonly
  BEFORE UPDATE ON "TerreniAudit"
  FOR EACH ROW EXECUTE FUNCTION terreni_audit_readonly();

-- ---------- Mount type backfill ----------

-- Projects with an old field plan were ground parks (the old Terreni was
-- the piles-and-tables process); houses and factories follow the site type;
-- everything else stays a roof. Editable afterwards from the Terreni module.
UPDATE "Project" p SET "mountType" = 'TOKE'
WHERE EXISTS (SELECT 1 FROM "FieldPlan" f WHERE f."projectId" = p."id");

UPDATE "Project" SET "mountType" = 'SHTEPI'
WHERE "mountType" = 'KULM' AND "siteType" = 'HOME';

UPDATE "Project" SET "mountType" = 'FABRIKE'
WHERE "mountType" = 'KULM' AND "siteType" = 'INDUSTRY';
