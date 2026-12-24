import { type PackChange, packUpdateCommands, replay } from "@cpq-platform/engine";
import { modelService, packUpdateService } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { fieldWords, optionsChange } from "@/lib/model/field-words";
import { calledOf } from "@/lib/model/names";
import { modelWords } from "@/lib/model/words";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { PackUpdate, type PackUpdateRow } from "./_components/pack-update";

type Value = Record<string, unknown>;

const isRecord = (v: unknown): v is Value => typeof v === "object" && v !== null && !Array.isArray(v);

/** How many of the changed fields of an element are told; the others are counted. */
const SHOWN = 3;

/** What an element is called: its name, or its code in words. */
const nameOf = (value: unknown, id: string): string =>
  calledOf({ id, label: isRecord(value) && typeof value.label === "string" ? value.label : undefined });

/**
 * Wireframe D46: the pack's changes from the version the product came from to the newest one, set against the
 * tenant's own. The modeler picks a side on each conflict and which of the other changes to take; the choice
 * becomes a new draft.
 */
export default async function PackUpdatePage({ params }: PageProps<"/[locale]/app/products/[id]/update">) {
  const { id } = await params;
  const [ctx, locale, t, tc, tm] = await Promise.all([
    getServiceContext(),
    getLocale(),
    getTranslations("PackUpdate"),
    getTranslations("Compare"),
    getTranslations("Map"),
  ]);
  const db = getDb();
  const [preview, overview, draft] = await found(
    Promise.all([
      packUpdateService.preview(db, ctx, id),
      modelService.getOverview(db, ctx, id),
      modelService.getDraft(db, ctx, id),
    ]),
  );
  if (!preview) redirect({ href: `/app/products/${id}`, locale });
  const p = preview as NonNullable<typeof preview>;
  // Both sides in the modeler's words: an option or an attribute only the pack has takes its name from there.
  const model = draft.document.model;
  const side = (of: "before" | "after") => {
    const get = (kind: PackChange["kind"]) =>
      p.update.changes.flatMap((c) => (c.kind === kind && c[of] ? [c[of]] : []));
    const over = <E extends { id: string }>(own: E[], theirs: unknown[]) => [
      ...new Map([...own, ...(theirs as E[])].map((x) => [x.id, x])).values(),
    ];
    return modelWords(
      {
        ...model,
        modules: over(model.modules, get("module")),
        attributes: over(model.attributes, get("attribute")),
        formulas: over(model.formulas, get("formula")),
      },
      tm,
      locale,
    );
  };
  const fields = fieldWords(side("after"), side("before"), tc, tm, locale);
  /** The fields that differ between two values of an element. */
  const fieldsOf = (a: unknown, b: unknown): string[] =>
    isRecord(a) && isRecord(b)
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
          (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
        )
      : [];
  /** What changed in one field: from what to what, or which options came and went. */
  const told = (c: PackChange, before: unknown, after: unknown, field: string): string => {
    const [a, b] = [(before as Value)[field], (after as Value)[field]];
    if (field === "options") return optionsChange((a ?? []) as { id: string }[], (b ?? []) as { id: string }[], tc);
    const pair = fields.pair({ id: c.id, kind: c.kind, change: "modified", before, after }, field);
    // A name the element did not have: what it was called until now.
    if (field === "label" && !a) pair[0] = nameOf({ ...(before as Value), message: undefined }, c.id);
    return pair[0] === pair[1] ? tc("changed") : pair.join(" → ");
  };
  /** What changed between two values of an element: the values alone when it is the one field the title names. */
  const diff = (c: PackChange, before: unknown, after: unknown): string => {
    if (c.kind === "visual" || c.kind === "drawing") return t("drawing");
    const field = named(c);
    if (field) return told(c, before, after, field);
    const changed = fieldsOf(before, after);
    const known = changed.filter((k) => fields.known(k));
    const shown = known.slice(0, SHOWN).map((k) => `${fields.name(c.kind, k)}: ${told(c, before, after, k)}`);
    const rest = changed.length - shown.length;
    return [...shown, ...(rest ? [t("moreFields", { count: rest })] : [])].join(" · ");
  };
  const lists = new Map<string, string>(
    draft.document.priceLists.map((l) => [l.id, nameOf(l, t("kind.priceList")) || t("kind.priceList")]),
  );
  for (const c of p.update.changes)
    if (c.kind === "priceList") lists.set(c.id, nameOf(c.after ?? c.current ?? c.before, t("kind.priceList")));
  /** The one field both sides changed, when there is one: the title names it (Larghezza · massimo). */
  const named = (c: PackChange): string | null => {
    if (c.pack !== "modified" || c.kind === "visual" || c.kind === "drawing") return null;
    const pack = fieldsOf(c.before, c.after);
    const mine = c.conflict && c.mine === "modified" ? fieldsOf(c.before, c.current) : pack;
    const field = pack.length === 1 && mine.length === 1 && pack[0] === mine[0] ? pack[0] : undefined;
    return field && fields.known(field) ? field : null;
  };
  const title = (c: PackChange) => {
    const name = c.kind === "visual" || c.kind === "drawing" ? "" : nameOf(c.after ?? c.current ?? c.before, c.id);
    const field = named(c);
    const head = c.priceList
      ? `${lists.get(c.priceList) ?? t("kind.priceList")} · ${name}`
      : `${t(`kind.${c.kind}`)} ${name}`.trim();
    return field ? `${head} · ${fields.name(c.kind, field).toLowerCase()}` : head;
  };
  const packLine = (c: PackChange) => (c.pack === "modified" ? diff(c, c.before, c.after) : t(`pack.${c.pack}`));
  const mineLine = (c: PackChange) =>
    c.mine === "modified" ? diff(c, c.before, c.current) : t(`mine.${c.mine === "unchanged" ? "modified" : c.mine}`);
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
    // The draft that is this update already has it.
    valid: c.conflict || p.blocked === "update_draft" ? null : applies(c),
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
