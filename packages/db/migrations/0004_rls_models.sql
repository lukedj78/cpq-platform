-- Tenant isolation (ADR 0005) for the product model tables of Fetta A.
-- model_versions gets no UPDATE or DELETE: a published version is immutable for the application.
-- model_draft_commands gets no UPDATE: the log is appended to, and undo removes the last entry.

GRANT SELECT, INSERT, UPDATE, DELETE ON products TO app_rls;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE products FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON products;
CREATE POLICY tenant_isolation ON products
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

GRANT SELECT, INSERT, UPDATE, DELETE ON model_drafts TO app_rls;
ALTER TABLE model_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_drafts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON model_drafts;
CREATE POLICY tenant_isolation ON model_drafts
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

GRANT SELECT, INSERT, DELETE ON model_draft_commands TO app_rls;
REVOKE UPDATE, TRUNCATE ON model_draft_commands FROM app_rls;
ALTER TABLE model_draft_commands ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_draft_commands FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON model_draft_commands;
CREATE POLICY tenant_isolation ON model_draft_commands
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

GRANT SELECT, INSERT, UPDATE, DELETE ON model_test_cases TO app_rls;
ALTER TABLE model_test_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_test_cases FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON model_test_cases;
CREATE POLICY tenant_isolation ON model_test_cases
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

GRANT SELECT, INSERT ON model_versions TO app_rls;
-- 0000 grants UPDATE and DELETE on every new table by default: take them back here.
REVOKE UPDATE, DELETE, TRUNCATE ON model_versions FROM app_rls;
ALTER TABLE model_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_versions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON model_versions;
CREATE POLICY tenant_isolation ON model_versions
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
