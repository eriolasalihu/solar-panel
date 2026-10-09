-- The engineer's notebook ("Shënime" in Inxhinieri): everyday notes, private
-- to whoever wrote them, optionally about one project, with photos.

-- CreateTable
CREATE TABLE "EngineerNote" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL DEFAULT '',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "projectId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EngineerNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EngineerNote_userId_pinned_updatedAt_idx" ON "EngineerNote"("userId", "pinned", "updatedAt");

-- CreateIndex
CREATE INDEX "EngineerNote_projectId_idx" ON "EngineerNote"("projectId");

-- AddForeignKey
ALTER TABLE "EngineerNote" ADD CONSTRAINT "EngineerNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EngineerNote" ADD CONSTRAINT "EngineerNote_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "EngineerNotePhoto" (
    "id" SERIAL NOT NULL,
    "noteId" INTEGER NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EngineerNotePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EngineerNotePhoto_noteId_idx" ON "EngineerNotePhoto"("noteId");

-- AddForeignKey
ALTER TABLE "EngineerNotePhoto" ADD CONSTRAINT "EngineerNotePhoto_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "EngineerNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
