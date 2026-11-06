-- "Stoku doganor": a stock movement can be marked as customs stock.
ALTER TABLE "StockMovement" ADD COLUMN "customs" BOOLEAN NOT NULL DEFAULT false;
