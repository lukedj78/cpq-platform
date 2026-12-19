-- Tenant isolation (ADR 0005) for quotes (Fetta A step 8).
-- A quote is a snapshot: the application role may only read and insert it.
GRANT SELECT, INSERT ON quotes TO app_rls;
-- 0000 grants UPDATE and DELETE on every new table by default: take them back here.
REVOKE UPDATE, DELETE, TRUNCATE ON quotes FROM app_rls;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON quotes;
CREATE POLICY tenant_isolation ON quotes
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
