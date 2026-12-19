import { describe, expect, it } from "vitest";
import { readEnv, trustedOrigins } from "../src/index.ts";

const branch = "app-git-feature.vercel.app";
const deployment = "app-abc123.vercel.app";

describe("APP_URL", () => {
  it("on a preview is the branch alias, and the deployment address is trusted too", () => {
    const env = readEnv({ VERCEL_ENV: "preview", VERCEL_BRANCH_URL: branch, VERCEL_URL: deployment });
    expect(env.APP_URL).toBe(`https://${branch}`);
    expect(trustedOrigins(env)).toEqual([`https://${branch}`, `https://${deployment}`]);
  });

  it("in production is the configured one, and no Vercel address is trusted", () => {
    const env = readEnv({
      VERCEL_ENV: "production",
      APP_URL: "https://app.example.com",
      VERCEL_BRANCH_URL: branch,
      VERCEL_URL: deployment,
    });
    expect(env.APP_URL).toBe("https://app.example.com");
    expect(trustedOrigins(env)).toEqual(["https://app.example.com"]);
  });

  it("locally falls back to localhost", () => {
    expect(readEnv({}).APP_URL).toBe("http://localhost:3000");
  });
});
