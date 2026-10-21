-- A daily field report's problems become a project issue (one per report).

-- AlterTable
ALTER TABLE "ProjectIssue" ADD COLUMN     "fieldReportId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "ProjectIssue_fieldReportId_key" ON "ProjectIssue"("fieldReportId");

-- AddForeignKey
ALTER TABLE "ProjectIssue" ADD CONSTRAINT "ProjectIssue_fieldReportId_fkey" FOREIGN KEY ("fieldReportId") REFERENCES "FieldReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

