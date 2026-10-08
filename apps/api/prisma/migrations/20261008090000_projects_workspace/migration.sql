-- CreateEnum
CREATE TYPE "ProjectStage" AS ENUM ('REQUEST', 'VISIT', 'OFFER', 'CONTRACT', 'DOCUMENTS', 'MATERIAL', 'INSTALLATION', 'HANDOVER', 'WARRANTY');

-- CreateEnum
CREATE TYPE "SiteType" AS ENUM ('HOME', 'BUSINESS', 'INDUSTRY', 'AGRICULTURE', 'EDUCATION', 'PUBLIC', 'OTHER');

-- CreateEnum
CREATE TYPE "GridConnection" AS ENUM ('ON_GRID', 'HYBRID', 'OFF_GRID');

-- CreateEnum
CREATE TYPE "ChecklistState" AS ENUM ('TODO', 'PARTIAL', 'DONE');

-- CreateEnum
CREATE TYPE "ProjectEventKind" AS ENUM ('VISIT', 'INSTALL', 'DELIVERY', 'CALL', 'MEETING', 'DOCUMENTS', 'OTHER');

-- CreateEnum
CREATE TYPE "ProjectEventStatus" AS ENUM ('PLANNED', 'DONE', 'PROBLEM');

-- CreateEnum
CREATE TYPE "ProjectFileKind" AS ENUM ('DOCUMENT', 'PHOTO');

-- CreateEnum
CREATE TYPE "IssueStatus" AS ENUM ('OPEN', 'RESOLVED');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "batteryKwh" DECIMAL(8,2),
ADD COLUMN     "code" TEXT,
ADD COLUMN     "connection" "GridConnection" NOT NULL DEFAULT 'ON_GRID',
ADD COLUMN     "contactName" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "installer" TEXT,
ADD COLUMN     "inverter" TEXT,
ADD COLUMN     "monthlyConsumptionKwh" INTEGER,
ADD COLUMN     "nextStep" TEXT,
ADD COLUMN     "panels" TEXT,
ADD COLUMN     "roofDescription" TEXT,
ADD COLUMN     "siteDescription" TEXT,
ADD COLUMN     "siteType" "SiteType" NOT NULL DEFAULT 'HOME',
ADD COLUMN     "stage" "ProjectStage" NOT NULL DEFAULT 'REQUEST',
ADD COLUMN     "stageChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "stageDueAt" DATE;

-- Existing deals (if any): a code from their creation year and id, and the
-- stage that matches their current phase. New projects get the next number
-- of the year in code (ProjectsService).
UPDATE "Project"
SET "code" = 'PRJ-' || EXTRACT(YEAR FROM "createdAt")::int || '-' || lpad("id"::text, 3, '0')
WHERE "code" IS NULL;

UPDATE "Project"
SET "stage" = (CASE "phase"
    WHEN 'SURVEY_DESIGN' THEN 'VISIT'
    WHEN 'QUOTE_CONTRACT' THEN 'OFFER'
    WHEN 'PERMITS_GRID' THEN 'DOCUMENTS'
    WHEN 'STOCK' THEN 'MATERIAL'
    WHEN 'INSTALLATION' THEN 'INSTALLATION'
    WHEN 'COMMISSIONING' THEN 'HANDOVER'
    WHEN 'AFTER_SALES' THEN 'WARRANTY'
    ELSE 'REQUEST'
  END)::"ProjectStage";

ALTER TABLE "Project" ALTER COLUMN "code" SET NOT NULL;

-- CreateTable
CREATE TABLE "ProjectChecklistItem" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "stage" "ProjectStage" NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "state" "ChecklistState" NOT NULL DEFAULT 'TODO',
    "note" TEXT,
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectChecklistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectEvent" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "time" TEXT,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "kind" "ProjectEventKind" NOT NULL DEFAULT 'OTHER',
    "status" "ProjectEventStatus" NOT NULL DEFAULT 'PLANNED',
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectReport" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "authorId" INTEGER,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectFile" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "reportId" INTEGER,
    "kind" "ProjectFileKind" NOT NULL,
    "category" TEXT,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "uploadedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectIssue" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "status" "IssueStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" TEXT,
    "createdById" INTEGER,
    "resolvedById" INTEGER,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectIssue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectActivity" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "userId" INTEGER,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectChecklistItem_projectId_stage_position_idx" ON "ProjectChecklistItem"("projectId", "stage", "position");

-- CreateIndex
CREATE INDEX "ProjectChecklistItem_doneById_idx" ON "ProjectChecklistItem"("doneById");

-- CreateIndex
CREATE INDEX "ProjectEvent_projectId_date_idx" ON "ProjectEvent"("projectId", "date");

-- CreateIndex
CREATE INDEX "ProjectEvent_date_idx" ON "ProjectEvent"("date");

-- CreateIndex
CREATE INDEX "ProjectEvent_createdById_idx" ON "ProjectEvent"("createdById");

-- CreateIndex
CREATE INDEX "ProjectReport_projectId_createdAt_idx" ON "ProjectReport"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectReport_authorId_idx" ON "ProjectReport"("authorId");

-- CreateIndex
CREATE INDEX "ProjectFile_projectId_kind_createdAt_idx" ON "ProjectFile"("projectId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectFile_reportId_idx" ON "ProjectFile"("reportId");

-- CreateIndex
CREATE INDEX "ProjectFile_uploadedById_idx" ON "ProjectFile"("uploadedById");

-- CreateIndex
CREATE INDEX "ProjectIssue_projectId_status_idx" ON "ProjectIssue"("projectId", "status");

-- CreateIndex
CREATE INDEX "ProjectIssue_status_idx" ON "ProjectIssue"("status");

-- CreateIndex
CREATE INDEX "ProjectIssue_createdById_idx" ON "ProjectIssue"("createdById");

-- CreateIndex
CREATE INDEX "ProjectIssue_resolvedById_idx" ON "ProjectIssue"("resolvedById");

-- CreateIndex
CREATE INDEX "ProjectActivity_projectId_createdAt_idx" ON "ProjectActivity"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectActivity_userId_idx" ON "ProjectActivity"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Project_code_key" ON "Project"("code");

-- CreateIndex
CREATE INDEX "Project_stage_idx" ON "Project"("stage");

-- AddForeignKey
ALTER TABLE "ProjectChecklistItem" ADD CONSTRAINT "ProjectChecklistItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectChecklistItem" ADD CONSTRAINT "ProjectChecklistItem_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectEvent" ADD CONSTRAINT "ProjectEvent_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectEvent" ADD CONSTRAINT "ProjectEvent_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectReport" ADD CONSTRAINT "ProjectReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectReport" ADD CONSTRAINT "ProjectReport_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectFile" ADD CONSTRAINT "ProjectFile_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectFile" ADD CONSTRAINT "ProjectFile_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "ProjectReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectFile" ADD CONSTRAINT "ProjectFile_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectIssue" ADD CONSTRAINT "ProjectIssue_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectIssue" ADD CONSTRAINT "ProjectIssue_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectIssue" ADD CONSTRAINT "ProjectIssue_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectActivity" ADD CONSTRAINT "ProjectActivity_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectActivity" ADD CONSTRAINT "ProjectActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

