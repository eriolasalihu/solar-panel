-- CreateEnum
CREATE TYPE "UserKind" AS ENUM ('STAFF', 'FIELD_WORKER');

-- CreateEnum
CREATE TYPE "FieldPhaseKey" AS ENUM ('OFFICE', 'SURVEY', 'SITE', 'PILES', 'STRUCTURE', 'TRENCHES', 'PANELS', 'INVERTERS', 'TESTING', 'HANDOVER');

-- CreateEnum
CREATE TYPE "FieldPhaseStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'DONE');

-- CreateEnum
CREATE TYPE "FieldReportStatus" AS ENUM ('SUBMITTED', 'APPROVED', 'RETURNED');

-- CreateEnum
CREATE TYPE "FieldFileKind" AS ENUM ('PHOTO', 'PROBLEM_PHOTO', 'FILE', 'VOICE');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "contractorId" INTEGER,
ADD COLUMN     "failedPinAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "kind" "UserKind" NOT NULL DEFAULT 'STAFF',
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "pinHash" TEXT;

-- CreateTable
CREATE TABLE "FieldAssignment" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "projectId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FieldAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldPlan" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "contractorId" INTEGER,
    "layout" JSONB NOT NULL DEFAULT '{"blocks":[]}',
    "siteLat" DECIMAL(9,6),
    "siteLng" DECIMAL(9,6),
    "panelLengthM" DECIMAL(6,2),
    "tiltDeg" DECIMAL(5,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FieldPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldPhase" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "phase" "FieldPhaseKey" NOT NULL,
    "status" "FieldPhaseStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "plannedStart" DATE,
    "plannedEnd" DATE,
    "startedAt" TIMESTAMP(3),
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "doneReason" TEXT,
    "total" DECIMAL(12,2),
    "totalManual" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FieldPhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldSubphase" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "phase" "FieldPhaseKey" NOT NULL,
    "code" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "note" TEXT,

    CONSTRAINT "FieldSubphase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldCheck" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "phase" "FieldPhaseKey" NOT NULL,
    "index" INTEGER NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "doneById" INTEGER,
    "note" TEXT,

    CONSTRAINT "FieldCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldReport" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "phase" "FieldPhaseKey" NOT NULL,
    "date" DATE NOT NULL,
    "zone" JSONB,
    "workDone" TEXT NOT NULL,
    "progressQty" DECIMAL(12,2),
    "values" JSONB NOT NULL DEFAULT '{}',
    "problems" TEXT,
    "needs" TEXT,
    "needLines" JSONB,
    "planTomorrow" TEXT,
    "status" "FieldReportStatus" NOT NULL DEFAULT 'SUBMITTED',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "reviewNote" TEXT,
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "stockRequestIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "submittedById" INTEGER NOT NULL,
    "history" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FieldReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldReportFile" (
    "id" SERIAL NOT NULL,
    "reportId" INTEGER NOT NULL,
    "kind" "FieldFileKind" NOT NULL,
    "fieldKey" TEXT,
    "name" TEXT,
    "storagePath" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "takenAt" TIMESTAMP(3),
    "lat" DECIMAL(9,6),
    "lng" DECIMAL(9,6),
    "durationSec" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FieldReportFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FieldReminder" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FieldReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FieldAssignment_projectId_idx" ON "FieldAssignment"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "FieldAssignment_userId_projectId_key" ON "FieldAssignment"("userId", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "FieldPlan_projectId_key" ON "FieldPlan"("projectId");

-- CreateIndex
CREATE INDEX "FieldPlan_contractorId_idx" ON "FieldPlan"("contractorId");

-- CreateIndex
CREATE INDEX "FieldPhase_status_idx" ON "FieldPhase"("status");

-- CreateIndex
CREATE INDEX "FieldPhase_doneById_idx" ON "FieldPhase"("doneById");

-- CreateIndex
CREATE UNIQUE INDEX "FieldPhase_projectId_phase_key" ON "FieldPhase"("projectId", "phase");

-- CreateIndex
CREATE INDEX "FieldSubphase_doneById_idx" ON "FieldSubphase"("doneById");

-- CreateIndex
CREATE UNIQUE INDEX "FieldSubphase_projectId_code_key" ON "FieldSubphase"("projectId", "code");

-- CreateIndex
CREATE INDEX "FieldCheck_doneById_idx" ON "FieldCheck"("doneById");

-- CreateIndex
CREATE UNIQUE INDEX "FieldCheck_projectId_phase_index_key" ON "FieldCheck"("projectId", "phase", "index");

-- CreateIndex
CREATE INDEX "FieldReport_projectId_phase_date_idx" ON "FieldReport"("projectId", "phase", "date");

-- CreateIndex
CREATE INDEX "FieldReport_projectId_date_idx" ON "FieldReport"("projectId", "date");

-- CreateIndex
CREATE INDEX "FieldReport_status_idx" ON "FieldReport"("status");

-- CreateIndex
CREATE INDEX "FieldReport_submittedById_date_idx" ON "FieldReport"("submittedById", "date");

-- CreateIndex
CREATE INDEX "FieldReport_reviewedById_idx" ON "FieldReport"("reviewedById");

-- CreateIndex
CREATE INDEX "FieldReportFile_reportId_idx" ON "FieldReportFile"("reportId");

-- CreateIndex
CREATE UNIQUE INDEX "FieldReminder_projectId_date_key" ON "FieldReminder"("projectId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "User_contractorId_idx" ON "User"("contractorId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldAssignment" ADD CONSTRAINT "FieldAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldAssignment" ADD CONSTRAINT "FieldAssignment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldPlan" ADD CONSTRAINT "FieldPlan_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldPlan" ADD CONSTRAINT "FieldPlan_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldPhase" ADD CONSTRAINT "FieldPhase_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldPhase" ADD CONSTRAINT "FieldPhase_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldSubphase" ADD CONSTRAINT "FieldSubphase_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldSubphase" ADD CONSTRAINT "FieldSubphase_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldCheck" ADD CONSTRAINT "FieldCheck_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldCheck" ADD CONSTRAINT "FieldCheck_doneById_fkey" FOREIGN KEY ("doneById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldReport" ADD CONSTRAINT "FieldReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldReport" ADD CONSTRAINT "FieldReport_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldReport" ADD CONSTRAINT "FieldReport_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldReportFile" ADD CONSTRAINT "FieldReportFile_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "FieldReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FieldReminder" ADD CONSTRAINT "FieldReminder_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

