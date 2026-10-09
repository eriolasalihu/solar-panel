-- Undo ("Zhbëj"): the record of what each user action changed, and the
-- trigger that writes it (same SQL as prisma/undo-triggers.sql).

-- CreateTable
CREATE TABLE "ChangeSet" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'ACTION',
    "undoOfId" INTEGER,
    "undoneAt" TIMESTAMP(3),
    "undoneById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChangeSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChangeRow" (
    "id" BIGSERIAL NOT NULL,
    "changeSetId" INTEGER NOT NULL,
    "table" TEXT NOT NULL,
    "op" TEXT NOT NULL,
    "old" JSONB,
    "new" JSONB,

    CONSTRAINT "ChangeRow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChangeSet_userId_createdAt_idx" ON "ChangeSet"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ChangeRow_changeSetId_idx" ON "ChangeRow"("changeSetId");

-- CreateIndex
CREATE INDEX "ChangeRow_table_idx" ON "ChangeRow"("table");

-- AddForeignKey
ALTER TABLE "ChangeRow" ADD CONSTRAINT "ChangeRow_changeSetId_fkey" FOREIGN KEY ("changeSetId") REFERENCES "ChangeSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Undo ("Zhbëj"): a trigger on every table writes each row an action
-- inserted, updated or deleted into "ChangeRow", with the row before and
-- after, tagged with the action's id.
--
-- The API tags a transaction with SET LOCAL-like set_config('app.change_set',
-- '<id>', true) (src/undo/undo-context.ts). Writes without a tag (logins,
-- background jobs, seeds, migrations) are not recorded.
--
-- Safe to run again: everything is CREATE OR REPLACE / IF EXISTS. The API
-- calls undo_attach_triggers() at start-up, so tables added later get the
-- trigger too.

CREATE OR REPLACE FUNCTION undo_record_row() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  tag text := current_setting('app.change_set', true);
BEGIN
  IF tag IS NULL OR tag = '' THEN
    RETURN NULL;
  END IF;
  -- An update that changed nothing has nothing to undo.
  IF TG_OP = 'UPDATE' AND OLD IS NOT DISTINCT FROM NEW THEN
    RETURN NULL;
  END IF;
  INSERT INTO "ChangeRow" ("changeSetId", "table", "op", "old", "new")
  VALUES (
    tag::int,
    TG_TABLE_NAME,
    left(TG_OP, 1),
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END
  );
  RETURN NULL;
END;
$$;

-- The trigger is named "zz_…" on purpose: triggers of one table fire in name
-- order, so the foreign-key cascades ("RI_…") run first. A deleted parent is
-- then recorded after its cascaded children, and undo (which replays in
-- reverse) puts the parent back before the children that point to it.
CREATE OR REPLACE FUNCTION undo_attach_triggers() RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  t record;
  added integer := 0;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = current_schema()
      AND c.relkind = 'r'
      AND c.relname NOT IN ('ChangeSet', 'ChangeRow', '_prisma_migrations')
      AND NOT EXISTS (
        SELECT 1 FROM pg_trigger g
        WHERE g.tgrelid = c.oid AND g.tgname = 'zz_undo_record'
      )
  LOOP
    EXECUTE format(
      'CREATE TRIGGER zz_undo_record AFTER INSERT OR UPDATE OR DELETE ON %I '
      'FOR EACH ROW EXECUTE FUNCTION undo_record_row()',
      t.relname
    );
    added := added + 1;
  END LOOP;
  RETURN added;
END;
$$;

SELECT undo_attach_triggers();
