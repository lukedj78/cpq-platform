import { PACK_CHECKS, type PackCheckGroup, type PackFinding } from "@cpq-platform/engine";
import { platformPackService, ServiceError } from "@cpq-platform/services";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { type PublishFacts, PublishPackButton, PublishPackDialog } from "../../../_components/publish-pack";
import { UploadPackButton } from "../../../_components/upload-pack";

type T = Awaited<ReturnType<typeof getTranslations<"PlatformPacks.report">>>;

const GROUPS: PackCheckGroup[] = ["format", "coherence", "engine", "application"];

/** Codes whose engine message carries the detail (which option, which rule): shown under the sentence. */
const ENGINE_DETAIL = new Set([
  "compile",
  "unknown_reference",
  "type_error",
  "formula_cycle",
  "empty_range",
  "duplicate_option",
  "unknown_module",
  "bad_module_toggle",
  "dead_option",
  "invalid_json",
  "schema",
  "draft_document",
  "quote",
  "engine_crash",
  "validator_crash",
]);

/** The finding in the operator's language; a code the console does not know keeps the engine's words. */
function sentence(f: PackFinding, t: T): { text: string; hint?: string } {
  const values = { file: f.file ?? "", path: f.path ?? "", ...f.params };
  const known = t.has(`code.${f.code}`);
  const text = known ? t(`code.${f.code}`, values) : f.message;
  if (t.has(`hint.${f.code}`)) return { text, hint: t(`hint.${f.code}`, values) };
  if (known && ENGINE_DETAIL.has(f.code)) return { text, hint: f.message };
  return { text };
}

function FindingRow({ f, t }: { f: PackFinding; t: T }) {
  const { text, hint } = sentence(f, t);
  const error = f.level === "error";
  return (
    <Item size="issue">
      <ItemMedia tone={error ? "danger" : "warning"}>
        <Icon name={error ? "circle-alert" : "triangle-alert"} aria-label={error ? t("error") : t("warning")} />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{text}</ItemTitle>
        {hint ? <ItemDescription size="caption">{hint}</ItemDescription> : null}
      </ItemContent>
      {f.file ? (
        <ItemActions>
          <code className="text-end font-mono text-caption text-muted-foreground">
            {f.file}
            {f.path ? (
              <>
                <br />
                {f.path}
              </>
            ) : null}
          </code>
        </ItemActions>
      ) : null}
    </Item>
  );
}

function GroupBadges({
  errors,
  warnings,
  passed,
  total,
  t,
}: Record<"errors" | "warnings" | "passed" | "total", number> & { t: T }) {
  if (!errors && !warnings)
    return (
      <Badge variant="success">
        <Icon name="check" />
        {t("allPassed", { passed, total })}
      </Badge>
    );
  return (
    <>
      {errors ? <Badge variant="destructive">{t("errors", { count: errors })}</Badge> : null}
      {warnings ? <Badge variant="warning">{t("warnings", { count: warnings })}</Badge> : null}
    </>
  );
}

/** Wireframe P28: one version's report, check group by check group, each finding with its file and path. */
export default async function PackReportPage({
  params,
}: PageProps<"/[locale]/platform/packs/[id]/versions/[version]">) {
  const { id, version: raw } = await params;
  const version = Number(raw);
  if (!Number.isInteger(version) || version < 1) notFound();
  const ctx = await getPlatformContext();
  const db = getDb();
  const [t, top, format, locale] = await Promise.all([
    getTranslations("PlatformPacks.report"),
    getTranslations("PlatformPacks"),
    getFormatter(),
    getLocale(),
  ]);
  const found = await platformPackService.report(db, ctx, id, version).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  const packs = await platformPackService.list(db, ctx);
  const refs = packs.map((p) => ({
    id: p.id,
    name: p.name,
    version: p.latest.version,
    draft: p.latest.status === "draft",
  }));
  const { report } = found;
  const errors = report.findings.filter((f) => f.level === "error").length;
  const warnings = report.findings.filter((f) => f.level === "warning").length;
  const passed = report.checks.filter((c) => c.status === "passed").length;
  const groups = GROUPS.map((g) => {
    const checks = PACK_CHECKS.filter(([group]) => group === g).length;
    const findings = report.findings.filter((f) => f.group === g);
    return {
      id: g,
      total: checks,
      passed: report.checks.filter((c) => c.group === g && c.status === "passed").length,
      errors: findings.filter((f) => f.level === "error").length,
      warnings: findings.filter((f) => f.level === "warning").length,
      findings: findings.sort((a, b) => Number(a.level === "warning") - Number(b.level === "warning")),
    };
  });
  const walks = report.walks.reduce((n, w) => n + w.walks, 0);
  const deadEnds = report.walks.reduce((n, w) => n + w.deadEnds, 0);
  const perProduct = report.walks[0]?.walks ?? 0;
  const draft = found.status === "draft";
  const fix = (size?: "bar") => <UploadPackButton packs={refs} size={size} variant="outline" label={t("fix")} />;
  const facts: PublishFacts = {
    packId: id,
    name: found.name,
    version,
    products: report.products.map((p) => p.label),
    checks: report.checks.length,
    passed,
    warnings: report.findings.filter((f) => f.level === "warning").map((f) => sentence(f, t).text),
  };
  const publish = (size?: "bar") => <PublishPackButton version={version} size={size} />;
  const badge = !report.ok ? (
    <Badge variant="destructive">{t("badge.failed", { version })}</Badge>
  ) : warnings ? (
    <Badge variant="success">{t("badge.passedWarnings", { version, count: warnings })}</Badge>
  ) : (
    <Badge variant="success">{t("badge.passed", { version })}</Badge>
  );
  // "oggi 10:42" the same day, the date otherwise.
  const sameDay = found.validatedAt.toDateString() === new Date().toDateString();
  const when = sameDay
    ? t("today", { time: format.dateTime(found.validatedAt, { hour: "2-digit", minute: "2-digit" }) })
    : format.dateTime(found.validatedAt, { dateStyle: "medium", timeStyle: "short" });

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <ConsolePage
        section={top("crumb")}
        crumb={[found.name, t("crumb")]}
        title={t("crumb")}
        detail={top("console")}
        back="/platform/packs"
      />
      <PageHeader
        className="max-md:hidden"
        eyebrow={t("eyebrow", { name: found.name, version, engine: found.engineVersion, when })}
        title={t("title")}
        status={badge}
        actions={
          <a
            href={`/${locale}/platform/packs/${id}/versions/${version}/report.json`}
            download
            className={buttonClass({ variant: "outline" })}
          >
            <Icon name="download" />
            {t("download")}
          </a>
        }
      />
      {!draft ? (
        <Alert variant={found.status === "published" ? "success" : "default"}>
          <AlertTitle>{found.status === "published" ? t("publishedTitle") : t("withdrawnTitle")}</AlertTitle>
          <AlertDescription>{found.status === "published" ? t("publishedText") : t("withdrawnText")}</AlertDescription>
        </Alert>
      ) : report.ok ? (
        <Alert variant="success" appearance="soft-tone" className="max-md:hidden">
          <Icon name="check" />
          <AlertTitle>{t("passedTitle", { name: found.name, version })}</AlertTitle>
          <AlertDescription>
            {warnings ? t("passedTextWarnings", { count: warnings }) : t("passedText")}
          </AlertDescription>
          <AlertAction>{publish()}</AlertAction>
        </Alert>
      ) : (
        <Alert variant="destructive" appearance="soft-tone" className="max-md:hidden">
          <Icon name="circle-alert" />
          <AlertTitle>{t("failedTitle", { count: errors })}</AlertTitle>
          <AlertDescription>{t("failedText")}</AlertDescription>
          <AlertAction>{fix()}</AlertAction>
        </Alert>
      )}
      {draft ? (
        <Alert variant={report.ok ? "success" : "destructive"} appearance="soft-tone" className="md:hidden">
          <Icon name={report.ok ? "check" : "circle-alert"} />
          <AlertTitle>{report.ok ? t("phonePassed", { warnings }) : t("phoneFailed", { errors, warnings })}</AlertTitle>
          <AlertDescription>{report.ok ? t("phonePassedText") : t("phoneFailedText")}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid grid-cols-4 gap-4 max-md:hidden">
        {(
          [
            ["errors", errors, errors ? t("stats.errorsDetail") : ""],
            ["warnings", warnings, warnings && report.ok ? t("stats.warningsDetail") : ""],
            ["checks", t("stats.checksValue", { passed, total: report.checks.length }), ""],
            [
              "walks",
              format.number(walks, { useGrouping: "always" }),
              t("stats.walksDetail", { perProduct, deadEnds }),
            ],
          ] as const
        ).map(([key, value, detail]) => (
          <Card key={key} padding="figure">
            <Stat size="card">
              <StatLabel>{t(`stats.${key}`)}</StatLabel>
              <StatValue>{value}</StatValue>
              {detail ? <StatDescription>{detail}</StatDescription> : null}
            </Stat>
          </Card>
        ))}
      </div>
      <ul className="flex flex-col gap-3.5 md:hidden">
        {groups.map((g) => (
          <li key={g.id}>
            <Card padding="row">
              <span className="flex items-center gap-2.5">
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-label">{t(`groups.${g.id}.title`)}</span>
                  <small className="truncate text-caption text-muted-foreground">
                    {t("passedOfShort", { passed: g.passed, total: g.total })}
                  </small>
                </span>
                {g.errors ? (
                  <Badge variant="destructive">{t("errors", { count: g.errors })}</Badge>
                ) : g.warnings ? (
                  <Badge variant="warning">{t("warnings", { count: g.warnings })}</Badge>
                ) : (
                  <Badge variant="success">
                    <Icon name="check" />
                    {t("ok")}
                  </Badge>
                )}
              </span>
            </Card>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 items-start gap-4 max-md:grid-cols-1 max-md:gap-3.5">
        {groups.map((g) => (
          <Card key={g.id} size="report" className={g.findings.length && !report.ok ? undefined : "max-md:hidden"}>
            <CardHeader>
              <CardTitle>{t(`groups.${g.id}.title`)}</CardTitle>
              <CardAction className="max-md:hidden">
                <span className="flex gap-1.5">
                  <GroupBadges errors={g.errors} warnings={g.warnings} passed={g.passed} total={g.total} t={t} />
                </span>
              </CardAction>
              <CardDescription className="max-md:hidden">
                {t(`groups.${g.id}.text`)} {t("passedOf", { passed: g.passed, total: g.total })}
              </CardDescription>
            </CardHeader>
            {g.findings.length ? (
              <ItemGroup gap={6}>
                {g.findings.map((f) => (
                  <FindingRow key={`${f.check}-${f.code}-${f.file ?? ""}-${f.path ?? ""}`} f={f} t={t} />
                ))}
              </ItemGroup>
            ) : null}
          </Card>
        ))}
      </div>
      {draft ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          {report.ok ? publish("bar") : fix("bar")}
        </div>
      ) : null}
      {draft && report.ok ? <PublishPackDialog facts={facts} /> : null}
    </main>
  );
}
