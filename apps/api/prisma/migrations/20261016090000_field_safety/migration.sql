-- Field report drafts on the server, and the trash ("Koshi") restore marks.

-- AlterTable
ALTER TABLE "ChangeSet" ADD COLUMN     "restoredAt" TIMESTAMP(3),
ADD COLUMN     "restoredById" INTEGER;

-- CreateTable
CREATE TABLE "FieldReportDraft" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "projectId" INTEGER,
    "reportId" INTEGER,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FieldReportDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FieldReportDraft_userId_key_key" ON "FieldReportDraft"("userId", "key");

-- AddForeignKey
ALTER TABLE "FieldReportDraft" ADD CONSTRAINT "FieldReportDraft_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

