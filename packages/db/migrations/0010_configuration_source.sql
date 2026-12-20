-- Where a configuration came from (wireframe G1's origin column and "Dal widget" view): the team in the app, or the
-- configurator widget on the customer's site. Every existing configuration was made in the app.
ALTER TABLE "configurations" ADD COLUMN IF NOT EXISTS "source" text DEFAULT 'team' NOT NULL;
