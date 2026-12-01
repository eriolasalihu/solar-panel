-- Financa v2: the audit is append-only for real.
--
-- 1. No row of "FinanceAudit" can be changed or deleted (the first
--    migration blocked only UPDATE).
-- 2. "Zhbëj" (undo) never records the audit: undoing a step that wrote an
--    audit row would otherwise delete it. The undo of the finance rows
--    themselves stays as it is; the audit keeps what happened.

DROP TRIGGER IF EXISTS finance_audit_readonly ON "FinanceAudit";
CREATE TRIGGER finance_audit_readonly
  BEFORE UPDATE OR DELETE ON "FinanceAudit"
  FOR EACH ROW EXECUTE FUNCTION finance_audit_readonly();

DROP TRIGGER IF EXISTS zz_undo_record ON "FinanceAudit";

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
      AND c.relname NOT IN ('ChangeSet', 'ChangeRow', '_prisma_migrations', 'FinanceAudit')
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
