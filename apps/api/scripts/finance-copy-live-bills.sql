-- Copy the live Financa's received bills (FinanceCost kind BILL) into
-- FinanceBill (spec 5, "Migration of the live data"). Idempotent: a row
-- already copied (legacyCostId) is skipped, so it can run again when the
-- flag goes on. Expenses (kind EXPENSE) are not moved.
-- The live row has one amount with TVSH and no split: net = gross, TVSH 0.
-- Its supplier is the Supplier whose name matches the free-text party
-- exactly (case and spaces ignored) when there is exactly one; otherwise
-- the bill keeps the text in legacyParty and shows "pa furnitor".
INSERT INTO "FinanceBill" (
  "supplierId", "supplierNo", "issuedOn", "netEur", "vatEur", "grossEur",
  "tag", "projectId", "description", "status", "legacyCostId", "legacyParty",
  "createdById", "createdAt", "updatedAt"
)
SELECT
  (SELECT s.id FROM "Supplier" s
    WHERE lower(trim(s.name)) = lower(trim(c.party))
      AND (SELECT count(*) FROM "Supplier" s2
            WHERE lower(trim(s2.name)) = lower(trim(c.party))) = 1),
  COALESCE(NULLIF(trim(c."documentNumber"), ''), 'LIVE-' || c.id),
  c.date, c."amountEur", 0, c."amountEur",
  CASE WHEN c."projectId" IS NULL THEN 'COMPANY' ELSE 'PROJECT' END::"FinanceBillTag",
  c."projectId",
  c.description,
  'NE_RREGULL'::"FinanceBillStatus",
  c.id,
  c.party,
  c."createdById", c."createdAt", now()
FROM "FinanceCost" c
WHERE c.kind = 'BILL'
  AND NOT EXISTS (SELECT 1 FROM "FinanceBill" b WHERE b."legacyCostId" = c.id)
-- Two live rows with the same supplier and number: the later ones get the
-- row id appended so the unique (supplier, number) holds.
ON CONFLICT ("supplierId", "supplierNo") DO NOTHING;

INSERT INTO "FinanceBill" (
  "supplierId", "supplierNo", "issuedOn", "netEur", "vatEur", "grossEur",
  "tag", "projectId", "description", "status", "legacyCostId", "legacyParty",
  "createdById", "createdAt", "updatedAt"
)
SELECT
  (SELECT s.id FROM "Supplier" s
    WHERE lower(trim(s.name)) = lower(trim(c.party))
      AND (SELECT count(*) FROM "Supplier" s2
            WHERE lower(trim(s2.name)) = lower(trim(c.party))) = 1),
  COALESCE(NULLIF(trim(c."documentNumber"), ''), 'LIVE') || '-' || c.id,
  c.date, c."amountEur", 0, c."amountEur",
  CASE WHEN c."projectId" IS NULL THEN 'COMPANY' ELSE 'PROJECT' END::"FinanceBillTag",
  c."projectId", c.description, 'NE_RREGULL'::"FinanceBillStatus",
  c.id, c.party, c."createdById", c."createdAt", now()
FROM "FinanceCost" c
WHERE c.kind = 'BILL'
  AND NOT EXISTS (SELECT 1 FROM "FinanceBill" b WHERE b."legacyCostId" = c.id);

-- The bill's paper, when the live row has one: a document pointing at the
-- same stored file (nothing is copied or moved), linked to the bill.
INSERT INTO "FinanceDocument" (
  "type", "storagePath", "fileName", "fileMime", "fileSize", "docDate",
  "projectId", "amountEur", "uploadedById", "createdAt"
)
SELECT 'BILL', c."storagePath", c."fileName", c."fileMime",
       COALESCE(c."fileSize", 0), c.date, c."projectId", c."amountEur",
       c."createdById", c."createdAt"
FROM "FinanceCost" c
JOIN "FinanceBill" b ON b."legacyCostId" = c.id
WHERE c.kind = 'BILL' AND c."storagePath" IS NOT NULL AND c."fileName" IS NOT NULL
  AND c."fileMime" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "FinanceDocument" d WHERE d."storagePath" = c."storagePath");

INSERT INTO "FinanceDocumentLink" ("documentId", "recordType", "recordId")
SELECT d.id, 'FinanceBill', b.id
FROM "FinanceCost" c
JOIN "FinanceBill" b ON b."legacyCostId" = c.id
JOIN "FinanceDocument" d ON d."storagePath" = c."storagePath"
WHERE c.kind = 'BILL'
ON CONFLICT DO NOTHING;
