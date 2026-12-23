-- A price list nobody has published can be deleted (board D31, Luca's choice of 2026-12-23): 0030 let the app role
-- delete none. One with a version stays: quotes name the version they were priced with. The policy says so, and the
-- foreign keys of versions, customers and lists that start from it refuse it too. No existing row changes.
GRANT DELETE ON price_lists TO app_rls;--> statement-breakpoint
DROP POLICY IF EXISTS drafts_only_delete ON price_lists;--> statement-breakpoint
CREATE POLICY drafts_only_delete ON price_lists AS RESTRICTIVE FOR DELETE
  USING (NOT EXISTS (
    SELECT 1 FROM price_list_versions v
    WHERE v.organization_id = price_lists.organization_id AND v.price_list_id = price_lists.id
  ));
