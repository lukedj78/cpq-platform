-- Redo on the draft (roadmap F1.8.4, board D: ⌘ ⇧ Z). Additive only.
-- redo: the commands undo took off, newest last, each with who wrote it and from which channel; a new change
-- empties it, as in any editor.
ALTER TABLE "model_drafts" ADD COLUMN IF NOT EXISTS "redo" jsonb DEFAULT '[]'::jsonb NOT NULL;
