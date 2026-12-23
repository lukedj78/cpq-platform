"use server";

import { readEnv } from "@cpq-platform/config";
import { fill, messages, QuoteEmail, sendEmail, senderOf, toLocale } from "@cpq-platform/email";
import {
  configurationService,
  dataTableService,
  platformSettingsService,
  QUOTE_VALIDITY_DAYS,
  quoteService,
  ServiceError,
} from "@cpq-platform/services";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { formatMinor } from "@/lib/model/money";
import { freezeQuotePictures } from "@/lib/quote/quote-picture";
import { getAuth } from "@/lib/server/auth";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { errorFields, log } from "@/lib/server/log";
import { quotePdf } from "./[id]/quote-file";

/** The 3D pictures of the quote's positions, frozen with the quote for its PDF (F3.10.7); never in the way. */
async function freezePictures(ctx: Awaited<ReturnType<typeof requireServiceContext>>, quoteId: string) {
  try {
    const { positions } = await quoteService.editor(getDb(), ctx, quoteId);
    await freezeQuotePictures(ctx.organizationId, positions);
  } catch (e) {
    log("warn", "quote pictures not frozen", { quoteId, ...errorFields(e) });
  }
}

export type CreateQuoteResult =
  { ok: true; id: string; code: string } | { ok: false; code: ServiceError["code"]; message: string; status?: string };

/** Issues a quote from a saved configuration, priced today, in the name of the active organization. */
export async function createQuoteAction(configurationId: string): Promise<CreateQuoteResult> {
  try {
    const ctx = await requireServiceContext();
    const org = await getAuth().api.getFullOrganization({ headers: await headers() });
    const created = await quoteService.create(getDb(), ctx, {
      configurationId,
      date: new Date().toISOString().slice(0, 10),
      issuer: { name: org?.name ?? "" },
    });
    await freezePictures(ctx, created.id);
    revalidatePath("/[locale]/app/quotes", "layout");
    return { ok: true, ...created };
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, message: e.message, status: (e.details as { status?: string })?.status };
    throw e;
  }
}

export type SendQuoteInput = { quoteId: string; to: string; cc: string; message: string; locale: string };
export type QuoteActionResult = { ok: true } | { ok: false; code: ServiceError["code"] | "email"; message: string };

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/**
 * Board G15 «Invia»: the quote to the customer as M3, with its PDF attached, then marked sent. Sent first, recorded
 * after: a quote is never marked sent that did not leave. Outside production the email goes to the dev inbox.
 */
export async function sendQuoteAction(input: SendQuoteInput): Promise<QuoteActionResult> {
  try {
    const to = input.to.trim();
    const cc = input.cc
      .split(/[,;\s]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (!EMAIL.test(to) || cc.some((x) => !EMAIL.test(x))) return { ok: false, code: "invalid", message: "address" };
    const ctx = await requireServiceContext();
    const db = getDb();
    const requestHeaders = await headers();
    const [quote, org, session, mail] = await Promise.all([
      quoteService.get(db, ctx, input.quoteId),
      getAuth().api.getFullOrganization({ headers: requestHeaders }),
      getAuth().api.getSession({ headers: requestHeaders }),
      platformSettingsService.emailForAuth(db),
    ]);
    if (quote.status !== "draft" && quote.status !== "expired")
      return { ok: false, code: "conflict", message: quote.status };
    const locale = toLocale(input.locale);
    const env = readEnv();
    const organization = org?.name ?? quote.issuer.name;
    const validUntil = new Date(Date.now() + QUOTE_VALIDITY_DAYS * 86_400_000);
    const result = await sendEmail(
      env,
      {
        to,
        cc,
        subject: fill(messages[locale].quote.subject, { code: quote.code, productName: quote.productName }),
        tag: "quote",
        // M3: «Sara Russo · Aurora Tende e Pergole», from the platform's sending address.
        from: senderOf(env, {
          senderName: [session?.user.name, organization].filter(Boolean).join(" · "),
          senderAddress: mail.senderAddress,
        }),
        // The customer answers the seller, not the platform.
        replyTo: session?.user.email,
        attachments: [{ filename: `${quote.code}.pdf`, content: await quotePdf(quote, locale) }],
      },
      (originalTo) =>
        QuoteEmail({
          organization,
          // The linked customer's name; the quote's title («Capannone Rossi») only when none is linked.
          customer: quote.customer?.name ?? quote.title,
          code: quote.code,
          productName: quote.productName,
          positions: Math.max(quote.positions.length, 1),
          net: formatMinor(quote.totals.net, quote.breakdown.currency, locale),
          validUntil: new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(validUntil),
          version: quote.versionNumber,
          sha: quote.documentSha256.slice(0, 7),
          message: input.message,
          locale,
          originalTo,
        }),
    );
    if (!result.ok) return { ok: false, code: "email", message: result.error };
    await quoteService.record(db, ctx, quote.id, "sent");
    revalidatePath("/[locale]/app", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code, message: e.message };
    throw e;
  }
}

/** G4's Stato: the customer's answer, recorded by the seller until the online quote (G19, R2) records it itself. */
export async function recordQuoteOutcomeAction(
  quoteId: string,
  kind: "accepted" | "declined",
): Promise<QuoteActionResult> {
  try {
    const ctx = await requireServiceContext();
    await quoteService.record(getDb(), ctx, quoteId, kind);
    revalidatePath("/[locale]/app", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code, message: e.message };
    throw e;
  }
}

export type PositionResult = { ok: true } | { ok: false; code: ServiceError["code"]; status?: string };

async function position(fn: () => Promise<unknown>): Promise<PositionResult> {
  try {
    await fn();
    revalidatePath("/[locale]/app/quotes", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof ServiceError)
      return { ok: false, code: e.code, status: (e.details as { status?: string })?.status };
    throw e;
  }
}

/**
 * G13's «Aggiungi posizione» and «Da codice»: a saved configuration, by id or by the code people read (CFG-2412-7KQ),
 * frozen as the quote's next position.
 */
export async function addPositionAction(
  quoteId: string,
  p: { configurationId?: string; code?: string; quantity: number },
): Promise<PositionResult> {
  const ctx = await requireServiceContext();
  const db = getDb();
  let configurationId = p.configurationId;
  if (!configurationId && p.code) {
    const wanted = p.code.trim().toUpperCase();
    configurationId = (await configurationService.list(db, ctx)).find((c) => c.code.toUpperCase() === wanted)?.id;
    if (!configurationId) return { ok: false, code: "not_found" };
  }
  if (!configurationId) return { ok: false, code: "invalid" };
  const id = configurationId;
  return position(async () => {
    await quoteService.addPosition(db, ctx, quoteId, { configurationId: id, quantity: p.quantity });
    await freezePictures(ctx, quoteId);
  });
}

/** G13's quantity of a position. */
export async function setPositionQuantityAction(positionId: string, quantity: number): Promise<PositionResult> {
  const ctx = await requireServiceContext();
  return position(() => quoteService.setQuantity(getDb(), ctx, positionId, quantity));
}

/** G13's «Rimuovi». */
export async function removePositionAction(positionId: string): Promise<PositionResult> {
  const ctx = await requireServiceContext();
  return position(() => quoteService.removePosition(getDb(), ctx, positionId));
}

/** G13's «Voce extra», a free line: its amount as people write it (180 or 180,00), kept in minor units. */
export async function addExtraAction(
  quoteId: string,
  p: { label: string; detail?: string; amount: string; quantity: number },
): Promise<PositionResult> {
  const ctx = await requireServiceContext();
  const m = /^(-)?(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(p.amount.trim().replace(/[\s.](?=\d{3}(\D|$))/g, ""));
  if (!m) return { ok: false, code: "invalid", status: "amount" };
  const minor = `${m[1] ?? ""}${BigInt(`${m[2]}${(m[3] ?? "").padEnd(2, "0")}`).toString()}`;
  return position(() =>
    quoteService.addExtra(getDb(), ctx, quoteId, {
      label: p.label,
      detail: p.detail ?? null,
      amount: minor,
      quantity: p.quantity,
    }),
  );
}

/** G13's «Voce extra» «Da tabella dati» (F5.2.5): a row of a data table, its amount frozen today. */
export async function addTableExtraAction(
  quoteId: string,
  p: { tableId: string; key: (string | number)[]; quantity: number; locale: string },
): Promise<PositionResult> {
  const ctx = await requireServiceContext();
  const db = getDb();
  const t = await getTranslations({ locale: p.locale, namespace: "QuoteEditor" });
  const table = (await dataTableService.extraChoices(db, ctx)).find((x) => x.id === p.tableId);
  return position(() =>
    quoteService.addExtraFromTable(db, ctx, quoteId, {
      tableId: p.tableId,
      key: p.key,
      quantity: p.quantity,
      detail: table ? t("fromTableDetail", { name: table.name }) : null,
    }),
  );
}

/** G13's «Rimuovi» on an extra item. */
export async function removeExtraAction(extraId: string): Promise<PositionResult> {
  const ctx = await requireServiceContext();
  return position(() => quoteService.removeExtra(getDb(), ctx, extraId));
}

export type ReviseResult =
  | { ok: true; id: string }
  | { ok: false; code: ServiceError["code"]; status?: string; position?: number; version?: number };

/**
 * G16's «Nuova revisione» (ADR 0022): a draft with the same number, its positions copied as they were or run again on
 * the products' latest versions, priced today.
 */
export async function reviseQuoteAction(
  quoteId: string,
  p: { recalculate: boolean; note?: string },
): Promise<ReviseResult> {
  const ctx = await requireServiceContext();
  try {
    const r = await quoteService.revise(getDb(), ctx, quoteId, {
      recalculate: p.recalculate,
      note: p.note,
      date: new Date().toISOString().slice(0, 10),
    });
    // The new revision's positions get their pictures for the PDF too (F3.10.7).
    await freezePictures(ctx, r.id);
    revalidatePath("/[locale]/app/quotes", "layout");
    return { ok: true, id: r.id };
  } catch (e) {
    if (e instanceof ServiceError) {
      const d = (e.details ?? {}) as { status?: string; position?: number; version?: number };
      return { ok: false, code: e.code, status: d.status, position: d.position, version: d.version };
    }
    throw e;
  }
}
