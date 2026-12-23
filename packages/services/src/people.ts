import { schema } from "@cpq-platform/db";
import { sql } from "drizzle-orm";

/** What a person is called: who has not given a name yet is their address, never a blank. */
export const personLabel = sql<string>`coalesce(nullif(trim(${schema.user.name}), ''), ${schema.user.email})`;
