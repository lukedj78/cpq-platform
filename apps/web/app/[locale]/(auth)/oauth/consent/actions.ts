"use server";

import { headers } from "next/headers";
import { getAuth } from "@/lib/server/auth";

/**
 * Makes the organization the person picked on B15 the active one, before the consent is answered. On the server and
 * not through the browser's auth client: there the agent's signed request rides along, and Better Auth answers a
 * session change with "go back to the consent page", a reload that could overtake the redirect to the agent.
 */
export async function chooseOrganization(organizationId: string): Promise<boolean> {
  try {
    await getAuth().api.setActiveOrganization({ body: { organizationId }, headers: await headers() });
    return true;
  } catch {
    return false;
  }
}
