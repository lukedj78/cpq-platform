import { type PackChange, packUpdateCommands, replay } from "@cpq-platform/engine";
import { modelService, packUpdateService } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { PackUpdate, type PackUpdateRow } from "./_components/pack-update";

type Value = Record<string, unknown>;

const isRecord = (v: unknown): v is Value => typeof v === "object" && v !== null && !Array.isArray(v);

/** An element's name as people read it: its label, a rule's message, else its id. */
function nameOf(value: unknown, id: string): string {
  if (!isRecord(value)) return id;
  for (const k of ["label", "message", "name"]) if (typeof value[k] === "string" && value[k]) return value[k] as string;
  return id;
}

/**
 * Wireframe D46: the pack's changes from the version the product came from to the newest one, set against the
 * tenant's own. The modeler picks a side on each conflict and which of the other changes to take; the choice
 * becomes a new draft.
 */
export default async function PackUpdatePage({ params }: PageProps<"/[locale]/app/products/[id]/update">) {
  const { id } = await params;
  const [ctx, locale, t] = await Promise.all([getServiceContext(), getLocale(), getTranslations("PackUpdate")]);
  const db = getDb();
  const [preview, overview, draft] = await Promise.all([
    packUpdateService.preview(db, ctx, id),
    modelService.getOverview(db, ctx, id),
    modelService.getDraft(db, ctx, id),
  ]);
  if (!preview) redirect({ href: `/app/products/${id}`, locale });
  const p = preview as NonNullable<typeof preview>;
  const number = new Intl.NumberFormat(locale);
  const show = (v: unknown): string =>
    typeof v === "number"
      ? number.format(v)
      : typeof v === "string"
        ? v
        : v === undefined || v === null
          ? "—"
          : JSON.stringify(v).slice(0, 40);
  /** The fields that differ between two values of an element. */
  const fieldsOf = (a: unknown, b: unknown): string[] =>
    isRecord(a) && isRecord(b)
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
          (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
        )
      : [];
  /** What changed between two values of an element: the values alone when it is the one field the title names. */
  const diff = (a: unknown, b: unknown, named: string | null): string => {
    if (!isRecord(a) || !isRecord(b)) return `${show(a)} → ${show(b)}`;
    if (named) return `${show(a[named])} → ${show(b[named])}`;
    return fieldsOf(a, b)
      .slice(0, 2)
      .map((k) => `${k} ${show(a[k])} → ${show(b[k])}`)
      .join(" · ");
  };
  const lists = new Map<string, string>(
    draft.document.priceLists.map((l) => [l.id, nameOf(l, t("kind.priceList")) || t("kind.priceList")]),
  );
  for (const c of p.update.changes)
    if (c.kind === "priceList") lists.set(c.id, nameOf(c.after ?? c.current ?? c.before, t("kind.priceList")));
  /** The one field both sides changed, when there is one: the title names it (Larghezza · max). */
  const named = (c: PackChange): string | null => {
    if (c.pack !== "modified") return null;
    const pack = fieldsOf(c.before, c.after);
    const mine = c.conflict && c.mine === "modified" ? fieldsOf(c.before, c.current) : pack;
    return pack.length === 1 && mine.length === 1 && pack[0] === mine[0] ? (pack[0] ?? null) : null;
  };
  const title = (c: PackChange) => {
    const name = nameOf(c.after ?? c.current ?? c.before, c.id);
    const field = named(c);
    const head = c.priceList
      ? `${lists.get(c.priceList) ?? t("kind.priceList")} · ${name}`
      : `${t(`kind.${c.kind}`)} ${name}`;
    return field ? `${head} · ${field}` : head;
  };
  const packLine = (c: PackChange) => (c.pack === "modified" ? diff(c.before, c.after, named(c)) : t(`pack.${c.pack}`));
  const mineLine = (c: PackChange) =>
    c.mine === "modified"
      ? diff(c.before, c.current, named(c))
      : t(`mine.${c.mine === "unchanged" ? "modified" : c.mine}`);
  // Changes first, then what the pack adds, then what it removes (stable within each).
  const rank = { modified: 0, added: 1, removed: 2 } as const;
  const changes = [...p.update.changes].sort((a, b) => rank[a.pack] - rank[b.pack]);
  /** Whether the pack's side of this change alone applies cleanly to the product as it is. */
  const applies = (c: PackChange): boolean => {
    const only = Object.fromEntries(p.update.changes.map((x) => [x.key, x.key === c.key ? "pack" : "mine"] as const));
    return replay(draft.document, packUpdateCommands(draft.document, p.update, only)).ok;
  };
  const rows: PackUpdateRow[] = changes.map((c) => ({
    key: c.key,
    change: c.pack,
    conflict: c.conflict,
    title: title(c),
    pack: packLine(c),
    mine: c.conflict ? mineLine(c) : null,
    valid: c.conflict ? null : applies(c),
  }));
  return (
    <PackUpdate
      productId={id}
      code={productCode(overview.key)}
      pack={p.packName}
      from={p.from}
      to={p.to}
      base={overview.published?.number ?? null}
      draftNumber={p.draftNumber}
      keptMine={p.update.keptMine}
      blocked={p.blocked}
      openDraft={p.openDraft}
      rows={rows}
    />
  );
}
