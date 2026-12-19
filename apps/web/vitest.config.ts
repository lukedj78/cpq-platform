import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Next compiles JSX itself; the tests need the automatic runtime and the "@/" alias of tsconfig.
export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  test: { exclude: ["e2e/**", "node_modules/**", ".next/**"] },
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
});
