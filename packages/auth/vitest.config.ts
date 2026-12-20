import { defineConfig } from "vitest/config";

// Each test boots an in-process Postgres (PGlite) and applies every migration: slow on CI runners.
export default defineConfig({ test: { testTimeout: 60_000, hookTimeout: 60_000 } });
