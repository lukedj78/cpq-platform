import "server-only";
import { readEnv } from "@cpq-platform/config";
import { createDb, type Db } from "@cpq-platform/db";
import { logSentEmails } from "./email-log";
import { sendNoticesAfterResponse } from "./notice-mails";
import { sendWebhooksAfterResponse } from "./webhooks";

let db: Db | undefined;

/** One pool per server process, opened on first use so `next build` never touches the database. */
export function getDb(): Db {
  if (!db) {
    db = createDb(readEnv().DATABASE_URL);
    sendWebhooksAfterResponse(getDb);
    sendNoticesAfterResponse(getDb);
    logSentEmails(getDb);
  }
  return db;
}
