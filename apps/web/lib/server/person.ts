import { checkBotId } from "botid/server";
import { personCheckLevel, personCheckOn } from "@/lib/site/person-check";
import { errorFields, log } from "./log";

/**
 * F6.8.15: true when Vercel BotID says a program, not a person's browser, is sending this request. A check that can't
 * answer lets the request through: losing a customer's request is worse than one more to read, and the limits hold.
 */
export async function isProgram(): Promise<boolean> {
  if (!personCheckOn) return false;
  try {
    const { isBot } = await checkBotId({ advancedOptions: personCheckLevel });
    if (isBot) log("warn", "public form refused: not a person");
    return isBot === true;
  } catch (e) {
    log("error", "person check failed, request let through", errorFields(e));
    return false;
  }
}

/**
 * Who sends a public request, as its limits count them: the address Vercel saw, and for IPv6 its /64, since one
 * connection owns all of that. Null when there is none.
 */
export function senderAddress(headers: Headers): string | null {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return null;
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length);
  const groups = [...start, ...Array<string>(zeros).fill("0"), ...end].slice(0, 4);
  return `${groups.map((g) => g.toLowerCase().replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
