import type { VersionChange } from "@cpq-platform/engine";
import { configurationService, modelService, type VersionImpact } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { exprText } from "@/lib/model/expr-text";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { CompareVersions, type DiffLine, type VersionOption } from "./_components/compare-versions";
import { GraphPage } from "./_components/graph-page";

type Value = Record<string, unknown>;
const isRecord = (v: unknown): v is Value => typeof v === "object" && v !== null && !Array.isArray(v);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// The order the groups are read in: the product, its modules' attributes, then the logic, the prices, the drawing.
const GROUP_ORDER = ["product", "module", "attributes", "formula", "constraint", "rule", "priceList", "visual"];

/** Wireframe D26: what changed between two published versions, and what that does to the saved configurations. */
export default async function CompareVersionsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/app/products/[id]/versions/compare">) {
  const { id } = await params;
  const query = await searchParams;
  const [ctx, locale, t] = await Promise.all([getServiceContext(), getLocale(), getTranslations("Compare")]);
  const db = getDb();
  // Board D40: the same comparison on the map, with the draft among the versions.
  if (one(query.view) === "graph")
    return <GraphPage id={id} from={one(query.from)} to={one(query.to)} changesOnly={one(query.only) === "changes"} />;
  const [overview, versions] = await Promise.all([
    modelService.getOverview(db, ctx, id),
    modelService.listVersions(db, ctx, id),
  ]);
  const code = productCode(overview.key);
  const options: VersionOption[] = [...versions]
    .sort((a, b) => a.number - b.number)
    .map((v) => ({
      id: v.id,
      number: v.number,
      label: t("option", { number: v.number, sha: v.documentSha256.slice(0, 7) }),
    }));
  const to = versions.find((v) => v.id === one(query.to)) ?? versions[0];
  if (!to)
    return (
      <CompareVersions
        productId={id}
        code={code}
        label={overview.name}
        options={[]}
        from={null}
        to={null}
        lines={[]}
        impact={null}
      />
    );
  const fromId = one(query.from);
  const compared = await modelService.compareVersions(db, ctx, to.id, fromId && fromId !== to.id ? fromId : undefined);
  const impact: VersionImpact | null = compared.from
    ? await configurationService.impactOf(db, ctx, {
        fromVersionId: compared.from.id,
        toVersionId: compared.to.id,
        date: new Date().toISOString().slice(0, 10),
      })
    : null;

  // A value is grouped from the thousands (6.000 → 7.000); a number in an expression reads as written (> 4500).
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 6, useGrouping: "always" });
  const after = await modelService.getVersion(db, ctx, to.id);
  const before = compared.from ? await modelService.getVersion(db, ctx, compared.from.id) : null;
  const moduleLabel = new Map<string, string>();
  for (const doc of [before?.document, after.document])
    for (const m of doc?.model.modules ?? []) moduleLabel.set(m.id, m.label ?? m.id);
  const currencyOf = new Map<string, string>();
  for (const doc of [before?.document, after.document])
    for (const l of doc?.priceLists ?? []) currencyOf.set(l.id, l.currency);

  const show = (v: unknown, money?: boolean): string => {
    if (typeof v === "number") return number.format(v);
    if (money && (typeof v === "string" || typeof v === "number"))
      return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, useGrouping: "always" }).format(
        `${BigInt(v) / 100n}.${(BigInt(v) % 100n).toString().padStart(2, "0")}` as unknown as number,
      );
    if (typeof v === "string") return v;
    if (typeof v === "boolean") return String(v);
    if (v === null || v === undefined) return "—";
    if (isRecord(v) && typeof v.k === "string") return exprText(v as never, locale);
    return JSON.stringify(v).slice(0, 40);
  };
  const actionText = (a: Value): string => {
    const attr = String(a.attr);
    const values = Array.isArray(a.values) ? a.values : [];
    if (a.do === "require")
      return values.length === 1 && values[0] === true ? attr : `${attr} ∈ {${values.join(", ")}}`;
    if (a.do === "exclude")
      return values.length === 1 && values[0] === true ? `¬${attr}` : `${attr} ∉ {${values.join(", ")}}`;
    if (a.do === "setDefault") return `${attr} := ${show(a.value)}`;
    return `${String(a.do)} ${attr}`;
  };
  /** The element as one line: a rule with its condition and actions, a constraint with its expression. */
  const describe = (c: VersionChange, v: unknown): string => {
    if (!isRecord(v)) return c.id;
    if (c.kind === "rule" && isRecord(v.when) && Array.isArray(v.actions))
      return `${c.id} ${show(v.when)} ⇒ ${(v.actions as Value[]).map(actionText).join(", ")}`;
    if (c.kind === "constraint" && isRecord(v.expr)) return `${c.id} ${show(v.expr)}`;
    if (c.kind === "formula" && isRecord(v.expr)) return `${c.id} = ${show(v.expr)}`;
    return c.id;
  };
  const groupOf = (c: VersionChange): { key: string; heading: string } => {
    if (c.kind === "module")
      return { key: `module:${c.id}`, heading: t("group.module", { label: moduleLabel.get(c.id) ?? c.id }) };
    if (c.kind === "attribute") {
      const m = (isRecord(c.after) ? c.after.module : undefined) ?? (isRecord(c.before) ? c.before.module : undefined);
      if (typeof m === "string")
        return { key: `module:${m}`, heading: t("group.module", { label: moduleLabel.get(m) ?? m }) };
      return { key: "attributes", heading: t("group.attributes") };
    }
    if (c.kind === "priceRule") return { key: "priceList", heading: t("group.priceList") };
    return { key: c.kind, heading: t(`group.${c.kind}`) };
  };
  /** One line per change: the fields that changed for a modified element, the element itself otherwise. */
  const linesOf = (c: VersionChange): { variant: DiffLine["variant"]; text: string; phone: string }[] => {
    if (c.change === "added") return [{ variant: "added", text: `+ ${describe(c, c.after)}`, phone: `+ ${c.id}` }];
    if (c.change === "removed") return [{ variant: "removed", text: `− ${describe(c, c.before)}`, phone: `− ${c.id}` }];
    const a = isRecord(c.before) ? c.before : {};
    const b = isRecord(c.after) ? c.after : {};
    if (c.kind === "priceRule" && c.fields?.length === 1 && c.fields[0] === "amount") {
      const cur = c.priceList ? currencyOf.get(c.priceList) : undefined;
      const symbol = cur
        ? (new Intl.NumberFormat(locale, { style: "currency", currency: cur })
            .formatToParts(0)
            .find((p) => p.type === "currency")?.value ?? cur)
        : "";
      const text = `${show(a.amount, true)} → ${show(b.amount, true)}${symbol ? ` ${symbol}` : ""}`;
      return [{ variant: "changed", text: `~ ${c.id}: ${text}`, phone: `~ ${c.id} ${text}` }];
    }
    const scalar = (x: unknown) => typeof x === "number" || typeof x === "string" || typeof x === "boolean";
    const fields = (c.fields ?? []).filter((f) => scalar(a[f]) && scalar(b[f]));
    if (fields.length === (c.fields ?? []).length && fields.length > 0)
      return fields.map((f) => ({
        variant: "changed" as const,
        text: `~ ${c.id}.${f}: ${show(a[f])} → ${show(b[f])}`,
        phone: `~ ${c.id}.${f} ${show(a[f])} → ${show(b[f])}`,
      }));
    return [{ variant: "changed", text: `~ ${describe(c, c.after)}`, phone: `~ ${c.id}` }];
  };

  const groups = new Map<string, { heading: string; rank: number; lines: DiffLine[] }>();
  if (compared.diff.label)
    groups.set("product", {
      heading: t("group.product"),
      rank: 0,
      lines: [
        { variant: "changed", text: `~ ${t("renamed", compared.diff.label)}`, phone: `~ ${compared.diff.label.after}` },
      ],
    });
  // In a group: what changed, then what came in, then what went.
  const CHANGE_ORDER = { modified: 0, added: 1, removed: 2 } as const;
  const changes = [...compared.diff.changes].sort((a, b) => CHANGE_ORDER[a.change] - CHANGE_ORDER[b.change]);
  for (const c of changes) {
    const g = groupOf(c);
    const kind = g.key.startsWith("module:") ? "module" : g.key;
    const entry = groups.get(g.key) ?? { heading: g.heading, rank: GROUP_ORDER.indexOf(kind), lines: [] };
    entry.lines.push(...linesOf(c));
    groups.set(g.key, entry);
  }
  const lines: DiffLine[] = [...groups.values()]
    .sort((x, y) => x.rank - y.rank)
    .flatMap((g) => [
      { variant: "heading" as const, text: g.heading, phone: null },
      ...g.lines.map((l) => ({ ...l, text: `  ${l.text}` })),
    ]);

  return (
    <CompareVersions
      productId={id}
      code={code}
      label={overview.name}
      options={options}
      from={compared.from?.id ?? null}
      to={compared.to.id}
      lines={lines}
      impact={impact}
    />
  );
}
