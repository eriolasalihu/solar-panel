-- 9 project stages become 5, each split into numbered steps ("5 fazat e
-- projektit"): the steps are the stage's checklist, with a code ("3.2").
--
--   REQUEST + VISIT                -> REQUEST       (1.1 Kërkesa, 1.2 Vizita në sit)
--   OFFER + CONTRACT               -> OFFER         (2.1 Oferta, 2.2 Kontrata)
--   MATERIAL                       -> MATERIAL      (3.1 – 3.4)
--   INSTALLATION                   -> INSTALLATION  (4.1 – 4.6)
--   GRID + HANDOVER + WARRANTY     -> HANDOVER      (5.1 – 5.4)
--
-- Every project gets the new steps. A step is done when the project was
-- already past the old stage it comes from, or was in that stage with its
-- whole default list ticked. The old default lines are replaced by the
-- steps; lines the team added stay, under the new stage. Outcomes (WON,
-- LOST) are kept as they are.

-- 1. The step code.
ALTER TABLE "ProjectChecklistItem" ADD COLUMN "code" TEXT;

-- 2. The old stages in order, and the new steps with the old stage each
--    comes from.
CREATE TEMP TABLE old_stage_rank (stage TEXT PRIMARY KEY, rank INT NOT NULL);
INSERT INTO old_stage_rank VALUES
  ('REQUEST', 1), ('VISIT', 2), ('OFFER', 3), ('CONTRACT', 4),
  ('MATERIAL', 5), ('INSTALLATION', 6), ('GRID', 7), ('HANDOVER', 8),
  ('WARRANTY', 9);

CREATE TEMP TABLE new_steps (
  code TEXT, stage TEXT, label TEXT, position INT, source TEXT
);
INSERT INTO new_steps VALUES
  ('1.1', 'REQUEST', 'Kërkesa', 0, 'REQUEST'),
  ('1.2', 'REQUEST', 'Vizita në sit', 1, 'VISIT'),
  ('2.1', 'OFFER', 'Oferta', 0, 'OFFER'),
  ('2.2', 'OFFER', 'Kontrata', 1, 'CONTRACT'),
  ('3.1', 'MATERIAL', 'Kontrolli me stokun', 0, 'MATERIAL'),
  ('3.2', 'MATERIAL', 'Porosia nga Kina', 1, 'MATERIAL'),
  ('3.3', 'MATERIAL', 'Dërgesa', 2, 'MATERIAL'),
  ('3.4', 'MATERIAL', 'Mbërritja në depo', 3, 'MATERIAL'),
  ('4.1', 'INSTALLATION', 'Përgatitja', 0, 'INSTALLATION'),
  ('4.2', 'INSTALLATION', 'Struktura', 1, 'INSTALLATION'),
  ('4.3', 'INSTALLATION', 'Panelet', 2, 'INSTALLATION'),
  ('4.4', 'INSTALLATION', 'Kabllimi', 3, 'INSTALLATION'),
  ('4.5', 'INSTALLATION', 'Inverteri', 4, 'INSTALLATION'),
  ('4.6', 'INSTALLATION', 'Testimi', 5, 'INSTALLATION'),
  ('5.1', 'HANDOVER', 'Kyçja me KEDS', 0, 'GRID'),
  ('5.2', 'HANDOVER', 'Testimi dhe pranimi', 1, 'HANDOVER'),
  ('5.3', 'HANDOVER', 'Dorëzimi', 2, 'HANDOVER'),
  ('5.4', 'HANDOVER', 'Garancia', 3, 'WARRANTY');

-- The old default lines (src/common/phases.ts before this change).
CREATE TEMP TABLE old_default_lines (stage TEXT, label TEXT);
INSERT INTO old_default_lines VALUES
  ('REQUEST', 'Të dhënat e klientit të plota'),
  ('REQUEST', 'Lloji i objektit dhe konsumi mujor'),
  ('REQUEST', 'Data e vizitës u caktua'),
  ('VISIT', 'Matjet e çatisë'),
  ('VISIT', 'Fotot e çatisë'),
  ('VISIT', 'Kontrolli i panelit elektrik'),
  ('VISIT', 'Raporti i vizitës'),
  ('OFFER', 'Kalkulimi i sistemit'),
  ('OFFER', 'Oferta u përgatit'),
  ('OFFER', 'Oferta u dërgua te klienti'),
  ('OFFER', 'Oferta u pranua'),
  ('CONTRACT', 'Kontrata u nënshkrua'),
  ('CONTRACT', 'Paradhënia u pagua'),
  ('CONTRACT', 'Skema elektrike'),
  ('CONTRACT', 'Aplikimi për kyçje u dorëzua në KEDS'),
  ('MATERIAL', 'Kërkesa për material u dërgua'),
  ('MATERIAL', 'Materiali u miratua'),
  ('MATERIAL', 'Materiali doli nga depoja'),
  ('INSTALLATION', 'Konstruksioni i montuar në çati'),
  ('INSTALLATION', 'Panelet e montuara'),
  ('INSTALLATION', 'Kabllimi DC dhe konektorët MC4'),
  ('INSTALLATION', 'Invertori i montuar'),
  ('INSTALLATION', 'Kuti mbrojtëse DC/AC e montuar'),
  ('INSTALLATION', 'Tokëzimi dhe mbrojtja nga rrufeja'),
  ('INSTALLATION', 'Foto të çdo vargu panelesh'),
  ('GRID', 'Aprovimi nga KEDS'),
  ('GRID', 'Kyçja në rrjet u krye'),
  ('GRID', 'Njehsori dydrejtimësh u vendos'),
  ('HANDOVER', 'Matjet dhe testimi'),
  ('HANDOVER', 'Procesverbali i dorëzimit'),
  ('HANDOVER', 'Trajnimi i klientit'),
  ('HANDOVER', 'Fotot e dorëzimit'),
  ('WARRANTY', 'Kontrolli i parë periodik');

-- 3. The new steps for every project (still under the old enum: the five
--    new stage names all exist in it).
INSERT INTO "ProjectChecklistItem"
  ("projectId", "stage", "code", "label", "position", "state", "doneAt", "createdAt", "updatedAt")
SELECT
  p."id",
  ns.stage::"ProjectStage",
  ns.code,
  ns.label,
  ns.position,
  (CASE WHEN d.done THEN 'DONE' ELSE 'TODO' END)::"ChecklistState",
  CASE WHEN d.done THEN COALESCE(p."stageChangedAt", p."updatedAt") END,
  now(),
  now()
FROM "Project" p
CROSS JOIN new_steps ns
JOIN old_stage_rank pr ON pr.stage = p."stage"::TEXT
JOIN old_stage_rank sr ON sr.stage = ns.source
CROSS JOIN LATERAL (
  SELECT
    pr.rank > sr.rank
    OR (
      pr.rank = sr.rank
      AND EXISTS (
        SELECT 1 FROM "ProjectChecklistItem" i
        JOIN old_default_lines o ON o.stage = i."stage"::TEXT AND o.label = i."label"
        WHERE i."projectId" = p."id" AND i."stage"::TEXT = ns.source AND i."code" IS NULL
      )
      AND NOT EXISTS (
        SELECT 1 FROM "ProjectChecklistItem" i
        JOIN old_default_lines o ON o.stage = i."stage"::TEXT AND o.label = i."label"
        WHERE i."projectId" = p."id" AND i."stage"::TEXT = ns.source
          AND i."code" IS NULL AND i."state" <> 'DONE'
      )
    ) AS done
) d;

-- 4. The old default lines go; the team's own lines stay, after the steps.
DELETE FROM "ProjectChecklistItem" i
USING old_default_lines o
WHERE i."code" IS NULL AND o.stage = i."stage"::TEXT AND o.label = i."label";

UPDATE "ProjectChecklistItem" SET "position" = "position" + 100 WHERE "code" IS NULL;

-- 5. The enum: 9 values become 5.
CREATE TYPE "ProjectStage_new" AS ENUM ('REQUEST', 'OFFER', 'MATERIAL', 'INSTALLATION', 'HANDOVER');

CREATE FUNCTION pg_temp.five_stages(old TEXT) RETURNS "ProjectStage_new"
LANGUAGE SQL IMMUTABLE AS $$
  SELECT (CASE old
    WHEN 'VISIT' THEN 'REQUEST'
    WHEN 'CONTRACT' THEN 'OFFER'
    WHEN 'GRID' THEN 'HANDOVER'
    WHEN 'WARRANTY' THEN 'HANDOVER'
    ELSE old
  END)::"ProjectStage_new"
$$;

ALTER TABLE "Project" ALTER COLUMN "stage" DROP DEFAULT;
ALTER TABLE "Project" ALTER COLUMN "stage" TYPE "ProjectStage_new" USING pg_temp.five_stages("stage"::TEXT);
ALTER TABLE "ProjectChecklistItem" ALTER COLUMN "stage" TYPE "ProjectStage_new" USING pg_temp.five_stages("stage"::TEXT);
ALTER TABLE "ProjectStageNote" ALTER COLUMN "stage" TYPE "ProjectStage_new" USING pg_temp.five_stages("stage"::TEXT);
ALTER TYPE "ProjectStage" RENAME TO "ProjectStage_old";
ALTER TYPE "ProjectStage_new" RENAME TO "ProjectStage";
DROP TYPE "ProjectStage_old";
ALTER TABLE "Project" ALTER COLUMN "stage" SET DEFAULT 'REQUEST';

-- 6. A history line on every project explains the new list.
INSERT INTO "ProjectActivity" ("projectId", "userId", "text", "createdAt")
SELECT p."id", NULL, 'Fazat e projektit u bënë 5, me hapa të numëruar (1.1 – 5.4)', now()
FROM "Project" p;
