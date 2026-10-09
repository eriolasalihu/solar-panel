-- The calendar ("Takimet"): entries added in the calendar itself. Everything
-- else it shows is read from its own table (meetings, events, tasks…).

-- CreateEnum
CREATE TYPE "CalendarCategory" AS ENUM ('MEETING', 'SITE', 'DEADLINE', 'MONEY', 'DELIVERY', 'OTHER');

-- CreateTable
CREATE TABLE "CalendarEntry" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "time" TEXT,
    "endTime" TEXT,
    "category" "CalendarCategory" NOT NULL DEFAULT 'MEETING',
    "note" TEXT,
    "projectId" INTEGER,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalendarEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CalendarEntry_date_idx" ON "CalendarEntry"("date");

-- CreateIndex
CREATE INDEX "CalendarEntry_projectId_idx" ON "CalendarEntry"("projectId");

-- CreateIndex
CREATE INDEX "CalendarEntry_createdById_idx" ON "CalendarEntry"("createdById");

-- AddForeignKey
ALTER TABLE "CalendarEntry" ADD CONSTRAINT "CalendarEntry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEntry" ADD CONSTRAINT "CalendarEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

