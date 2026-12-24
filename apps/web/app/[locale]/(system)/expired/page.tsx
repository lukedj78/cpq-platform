import { connection } from "next/server";
import { ExpiredPage } from "@/components/system/expired-page";

/** Board Z7. */
export default async function Page() {
  await connection(); // drawn for each visit: it reads the platform's settings
  return <ExpiredPage />;
}
