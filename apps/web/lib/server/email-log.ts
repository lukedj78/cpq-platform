import "server-only";
import type { Db } from "@cpq-platform/db";
import { onEmailSent } from "@cpq-platform/email";
import { emailLogService } from "@cpq-platform/services";
import { after } from "next/server";
import { errorFields, log } from "./log";

/** Board P12: every email that leaves is written down once the response has gone out. A log that fails stops nothing. */
export function logSentEmails(getDb: () => Db) {
  onEmailSent((email) => {
    const write = () =>
      emailLogService
        .record(getDb(), email)
        .catch((e) => log("error", "email not logged", { template: email.template, ...errorFields(e) }));
    try {
      after(write);
    } catch {
      // Already past the response, or outside a request (a cron's work): written at once.
      void write();
    }
  });
}
