-- Who gave a task (the owners give tasks to the team).

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "createdById" INTEGER;

-- CreateIndex
CREATE INDEX "Task_createdById_idx" ON "Task"("createdById");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

