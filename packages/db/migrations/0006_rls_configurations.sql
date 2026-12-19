-- Tenant isolation (ADR 0005) for saved configurations (Fetta A step 6).
GRANT SELECT, INSERT, UPDATE, DELETE ON configurations TO app_rls;
ALTER TABLE configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE configurations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON configurations;
CREATE POLICY tenant_isolation ON configurations
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
