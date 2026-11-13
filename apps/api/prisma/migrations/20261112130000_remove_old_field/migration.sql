-- Terreni · the old field module ("Puna në terren", 9 fixed phases) is
-- gone: its tables, enums and the issue link to a daily report are dropped
-- (decision 2, docs/terreni-toke/00-discovery.md §6: code and data).
--
-- Before this runs in production, take a Neon backup (npm run db:backup):
-- the rows are not kept anywhere else. Field-worker logins stay as they
-- are (User.kind FIELD_WORKER, phone + PIN): they are the Terreni
-- reporters. Their uploaded files under field/{reportId}/ are left on the
-- storage; nothing points at them any more.

-- Undo ("Zhbëj") and Koshi can't put back rows of tables that no longer
-- exist: forget every action that touched them (its rows go with it).
DELETE FROM "ChangeSet" WHERE "id" IN (
  SELECT DISTINCT "changeSetId" FROM "ChangeRow"
  WHERE "table" IN ('FieldAssignment', 'FieldCheck', 'FieldPhase', 'FieldPlan',
    'FieldReminder', 'FieldReport', 'FieldReportDraft', 'FieldReportFile',
    'FieldSubphase')
);

-- DropForeignKey
ALTER TABLE "FieldAssignment" DROP CONSTRAINT "FieldAssignment_projectId_fkey";

-- DropForeignKey
ALTER TABLE "FieldAssignment" DROP CONSTRAINT "FieldAssignment_userId_fkey";

-- DropForeignKey
ALTER TABLE "FieldCheck" DROP CONSTRAINT "FieldCheck_doneById_fkey";

-- DropForeignKey
ALTER TABLE "FieldCheck" DROP CONSTRAINT "FieldCheck_projectId_fkey";

-- DropForeignKey
ALTER TABLE "FieldPhase" DROP CONSTRAINT "FieldPhase_doneById_fkey";

-- DropForeignKey
ALTER TABLE "FieldPhase" DROP CONSTRAINT "FieldPhase_projectId_fkey";

-- DropForeignKey
ALTER TABLE "FieldPlan" DROP CONSTRAINT "FieldPlan_contractorId_fkey";

-- DropForeignKey
ALTER TABLE "FieldPlan" DROP CONSTRAINT "FieldPlan_projectId_fkey";

-- DropForeignKey
ALTER TABLE "FieldReminder" DROP CONSTRAINT "FieldReminder_projectId_fkey";

-- DropForeignKey
ALTER TABLE "FieldReport" DROP CONSTRAINT "FieldReport_projectId_fkey";

-- DropForeignKey
ALTER TABLE "FieldReport" DROP CONSTRAINT "FieldReport_reviewedById_fkey";

-- DropForeignKey
ALTER TABLE "FieldReport" DROP CONSTRAINT "FieldReport_submittedById_fkey";

-- DropForeignKey
ALTER TABLE "FieldReportDraft" DROP CONSTRAINT "FieldReportDraft_userId_fkey";

-- DropForeignKey
ALTER TABLE "FieldReportFile" DROP CONSTRAINT "FieldReportFile_reportId_fkey";

-- DropForeignKey
ALTER TABLE "FieldSubphase" DROP CONSTRAINT "FieldSubphase_doneById_fkey";

-- DropForeignKey
ALTER TABLE "FieldSubphase" DROP CONSTRAINT "FieldSubphase_projectId_fkey";

-- DropForeignKey
ALTER TABLE "ProjectIssue" DROP CONSTRAINT "ProjectIssue_fieldReportId_fkey";

-- DropIndex
DROP INDEX "ProjectIssue_fieldReportId_key";

-- AlterTable
ALTER TABLE "ProjectIssue" DROP COLUMN "fieldReportId";

-- DropTable
DROP TABLE "FieldAssignment";

-- DropTable
DROP TABLE "FieldCheck";

-- DropTable
DROP TABLE "FieldPhase";

-- DropTable
DROP TABLE "FieldPlan";

-- DropTable
DROP TABLE "FieldReminder";

-- DropTable
DROP TABLE "FieldReport";

-- DropTable
DROP TABLE "FieldReportDraft";

-- DropTable
DROP TABLE "FieldReportFile";

-- DropTable
DROP TABLE "FieldSubphase";

-- DropEnum
DROP TYPE "FieldFileKind";

-- DropEnum
DROP TYPE "FieldPhaseKey";

-- DropEnum
DROP TYPE "FieldPhaseStatus";

-- DropEnum
DROP TYPE "FieldReportStatus";

