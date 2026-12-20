-- Updating a product to a newer version of its industry pack (boards D45, D46). The update lands as
-- commands in the product's draft, like any other change: their channel says they came from the pack,
-- and the draft remembers the pack version it brings the product to, until it is published.
-- Additive only: no existing row changes.

ALTER TABLE model_draft_commands DROP CONSTRAINT IF EXISTS model_draft_commands_channel_ck;
ALTER TABLE model_draft_commands
  ADD CONSTRAINT model_draft_commands_channel_ck CHECK (channel in ('ui', 'eve', 'mcp', 'pack'));

-- "<pack>@<version>" while the draft carries a pack update; null otherwise. Publishing copies it to
-- products.source_pack and clears it.
ALTER TABLE model_drafts ADD COLUMN IF NOT EXISTS pack_update text;
