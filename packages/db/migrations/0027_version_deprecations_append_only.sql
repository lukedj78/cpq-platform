-- A deprecation is never undone (board D28): the application role may only read and add rows. 0026 granted SELECT and
-- INSERT, but 0000's default privileges had already given app_rls UPDATE and DELETE on every new table.
REVOKE UPDATE, DELETE, TRUNCATE ON model_version_deprecations FROM app_rls;
