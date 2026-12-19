-- Tenant isolation (ADR 0005): every table with organization_id gets this block, in the migration
-- that creates or changes it. FORCE makes it apply to the table owner too.
GRANT SELECT, INSERT, UPDATE, DELETE ON workspaces TO app_rls;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON workspaces;
CREATE POLICY tenant_isolation ON workspaces
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

-- Auth tables are keyed by user and organization and read by Better Auth before a tenant is known.
-- They stay outside RLS and are reached only through packages/auth (check_rls.py --allow lists them).
GRANT SELECT, INSERT, UPDATE, DELETE ON "user", session, account, verification, passkey, organization, member, invitation TO app_rls;
