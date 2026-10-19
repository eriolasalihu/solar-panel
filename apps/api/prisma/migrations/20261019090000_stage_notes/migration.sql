-- Notes per project stage ("what happened in this stage").

-- CreateTable
CREATE TABLE "ProjectStageNote" (
    "id" SERIAL NOT NULL,
    "projectId" INTEGER NOT NULL,
    "stage" "ProjectStage" NOT NULL,
    "text" TEXT NOT NULL,
    "authorId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectStageNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProjectStageNote_projectId_stage_createdAt_idx" ON "ProjectStageNote"("projectId", "stage", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectStageNote_authorId_idx" ON "ProjectStageNote"("authorId");

-- AddForeignKey
ALTER TABLE "ProjectStageNote" ADD CONSTRAINT "ProjectStageNote_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectStageNote" ADD CONSTRAINT "ProjectStageNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

