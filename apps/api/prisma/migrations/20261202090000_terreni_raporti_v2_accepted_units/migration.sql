-- Raporti nga terreni v2, step 3 (docs/terreni-raporti/SPEC.md §5.2).
-- Additive only: the units an engineer accepted when he corrected a line
-- ("Mirato me korrigjim"). Read only when "qtyAccepted" is set.

ALTER TABLE "TerreniReportLine"
  ADD COLUMN "acceptedUnitLabels" TEXT[] DEFAULT ARRAY[]::TEXT[];
