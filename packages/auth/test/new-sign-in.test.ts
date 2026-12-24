// Board M16: a sign-in from a browser the person never used is told once; the browser that did it is known from then on.
import { schema } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { beforeAll, expect, it, vi } from "vitest";
import { type AuthNews, createAuth } from "../src/server.ts";
import { signedIn } from "./signed-in.ts";

let on: Awaited<ReturnType<typeof signedIn>>;
const news = { newSignIn: vi.fn(), ownerJoined: vi.fn() } satisfies AuthNews;
beforeAll(async () => {
  on = await signedIn();
});

/** Signs in with an email code, from a browser with these cookies; gives back the cookies it now has. */
async function enter(email: string, cookie = "") {
  const auth = createAuth(on.db, on.env, undefined, undefined, news);
  const printed = vi.spyOn(console, "info").mockImplementation(() => {});
  await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
  const otp = /: (\d{6})$/.exec(String(printed.mock.calls.at(-1)?.[0]))?.[1] ?? "";
  printed.mockRestore();
  const answer = await auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/email-otp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0",
        "x-vercel-ip-city": "Forl%C3%AC",
        "x-vercel-ip-country": "IT",
        cookie,
      },
      body: JSON.stringify({ email, otp }),
    }),
  );
  expect(answer.status).toBe(200);
  return answer.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}

it("says nothing the first time someone signs in: the account was born there", async () => {
  await enter("new@example.test");
  expect(news.newSignIn).not.toHaveBeenCalled();
});

it("tells of an unknown browser once, with how, from what and from where", async () => {
  await on.db
    .update(schema.user)
    .set({ createdAt: new Date("2026-01-01") })
    .where(eq(schema.user.email, "a@example.test"));
  const cookies = await enter("a@example.test");
  expect(news.newSignIn).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      email: "a@example.test",
      organization: null,
      how: "code",
      userAgent: expect.stringContaining("Windows"),
      place: { city: "Forlì", country: "IT" },
    }),
  );
  await enter("a@example.test", cookies);
  expect(news.newSignIn).toHaveBeenCalledTimes(1);
});

it("does not take a cookie nobody signed", async () => {
  const [person] = await on.db.select().from(schema.user).where(eq(schema.user.email, "a@example.test"));
  news.newSignIn.mockClear();
  await enter("a@example.test", `better-auth.known_people=${person?.id}.forged`);
  expect(news.newSignIn).toHaveBeenCalledTimes(1);
});
