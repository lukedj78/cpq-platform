import { defineConfig } from "drizzle-kit";

// Generates CREATE TABLE SQL only. Roles, grants and RLS are hand-written in the same migrations
// folder (ADR 0005) and applied by the OWNER role, never by the application role.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dbCredentials: { url: process.env.OWNER_DATABASE_URL ?? "" },
});
