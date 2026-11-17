-- One source of truth for the customs quantity (approved 17 Nov 2026).
--
-- Until now "Stoku doganor" was only a mark on stock movements (customs =
-- true) and the same pieces also counted in the normal stock
-- (Product.stockQuantity). Each product's customs quantity becomes one
-- opening shipment, and the same quantity leaves the normal stock with an
-- ADJUSTMENT movement, so no piece is counted twice when it is later
-- received in a depot. Nothing is deleted: the old movements stay as they
-- are. A product whose normal stock is already below its customs mark moves
-- only what is still there.

WITH held AS (
  SELECT m."productId",
         SUM(m."quantity")::int AS qty,
         MAX(m."occurredAt")    AS last_at
  FROM "StockMovement" m
  WHERE m."customs" AND m."type" = 'IN'
  GROUP BY m."productId"
),
opening AS (
  SELECT h."productId",
         LEAST(h.qty, GREATEST(p."stockQuantity", 0)) AS qty,
         h.last_at,
         p."supplierId",
         p."stockQuantity" AS stock,
         'DRG-' || to_char(h.last_at, 'YYYY') || '-' ||
           lpad((ROW_NUMBER() OVER (
             PARTITION BY to_char(h.last_at, 'YYYY')
             ORDER BY h.last_at, h."productId"
           ))::text, 3, '0') AS number
  FROM held h
  JOIN "Product" p ON p."id" = h."productId"
  WHERE LEAST(h.qty, GREATEST(p."stockQuantity", 0)) > 0
),
shipment AS (
  INSERT INTO "CustomsShipment"
    ("number", "productId", "quantity", "supplierId", "arrivedOn", "opening", "note", "updatedAt")
  SELECT o.number, o."productId", o.qty, o."supplierId", o.last_at, true,
         'Dërgesë hapëse: sasia doganore që aplikacioni e mbante para këtij moduli.',
         CURRENT_TIMESTAMP
  FROM opening o
  RETURNING "id", "productId", "number", "quantity"
),
history AS (
  INSERT INTO "CustomsHistory" ("record", "recordId", "action", "new")
  SELECT 'SHIPMENT', s."id", 'OPENING',
         jsonb_build_object('number', s."number", 'quantity', s."quantity")
  FROM shipment s
),
movement AS (
  INSERT INTO "StockMovement"
    ("productId", "type", "quantity", "balanceAfter", "occurredAt", "note", "customs")
  SELECT o."productId", 'ADJUSTMENT', -o.qty, o.stock - o.qty,
         (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Belgrade')::date,
         'Kaloi te Stoku doganor (dërgesa hapëse ' || o.number || ')', false
  FROM opening o
)
UPDATE "Product" p
SET "stockQuantity" = p."stockQuantity" - o.qty,
    "updatedAt" = CURRENT_TIMESTAMP
FROM opening o
WHERE p."id" = o."productId";
