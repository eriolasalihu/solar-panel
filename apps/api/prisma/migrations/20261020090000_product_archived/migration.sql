-- Archived products: hidden from lists and pickers, history kept.

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "archivedAt" TIMESTAMP(3);

