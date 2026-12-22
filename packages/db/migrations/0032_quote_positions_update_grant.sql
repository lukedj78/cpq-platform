-- 0031 granted UPDATE (quantity) on quote_positions without first revoking the table-wide UPDATE
-- that the default privileges of 0000 give app_rls. Only the quantity column may change.
REVOKE UPDATE ON quote_positions FROM app_rls;--> statement-breakpoint
GRANT UPDATE (quantity) ON quote_positions TO app_rls;
