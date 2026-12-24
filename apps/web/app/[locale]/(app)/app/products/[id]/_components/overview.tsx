import type { PackUpdateSummary, ProductActivity, ProductOverview } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@cpq-platform/ui/components/item";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { ago } from "@/lib/time";
import { OpenTab } from "./open-tab";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/**
 * Wireframe D2: the product at a glance, its open draft, its published version, the model in numbers, tests.
 * Wireframe D45: with a newer version of its pack and no open draft, the pack takes the draft's place.
 */
export async function Overview({
  overview: o,
  update,
}: {
  overview: ProductOverview;
  update: PackUpdateSummary | null;
}) {
  const [t, locale, format] = await Promise.all([getTranslations("Overview"), getLocale(), getFormatter()]);
  const now = new Date();
  const first = (name: string | null) => (name === null ? t("formerMember") : name.split(" ")[0] || name);
  // The published version waits unchanged for the first change: until then there is no draft to speak of.
  const started = o.draft.changes > 0 || o.draft.status !== "editing" || o.draft.base === null;
  const who = (name: string | null, channel: string) => (channel === "eve" ? "eve" : first(name));
  const line = (a: ProductActivity) =>
    a.kind === "publish"
      ? t("published", { who: first(a.by), version: a.version })
      : t("changed", {
          who: who(a.by, a.channel),
          action: a.command.split(".")[1] ?? "update",
          kind: a.command.split(".")[0] ?? "product",
          subject: a.subject,
          named: String(a.subject !== ""),
          // A code people say (R-07), not the one the editor makes out of the name.
          code:
            (a.command.startsWith("rule.") || a.command.startsWith("constraint.")) && /^[a-z]+[-_]?\d+$/i.test(a.target)
              ? `${productCode(a.target)} `
              : "",
        });
  return (
    <div className="flex flex-col gap-6 max-md:gap-3.5">
      <div className="grid gap-4 max-md:gap-3.5 md:grid-cols-3">
        {update && update.blocked === null ? (
          <Card size="board">
            <CardHeader>
              <CardTitle>{t("pack")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <DescriptionList>
                <DescriptionItem term={t("packFrom")} mono={false}>
                  {t("packVersion", { pack: update.packName, version: update.from })}
                </DescriptionItem>
                <DescriptionItem
                  term={
                    <>
                      <span className="max-md:hidden">{t("packChanges")}</span>
                      <span className="md:hidden">{t("packChangesShort")}</span>
                    </>
                  }
                >
                  {update.changes}
                </DescriptionItem>
                <DescriptionItem
                  term={
                    <>
                      <span className="max-md:hidden">{t("packConflicts")}</span>
                      <span className="md:hidden">{t("packConflictsShort")}</span>
                    </>
                  }
                >
                  {update.conflicts}
                </DescriptionItem>
              </DescriptionList>
              <span className="flex gap-2 max-md:hidden">
                <Link href={`/app/products/${o.id}/update`} className={buttonClass()}>
                  <Icon name="arrow-up" />
                  {t("packOpen")}
                </Link>
              </span>
            </CardContent>
          </Card>
        ) : (
          <Card size="board">
            <CardHeader>
              <CardTitle>{t(started ? "draft" : "noDraft")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <span className="flex flex-wrap gap-2 max-md:hidden">
                {started ? <Badge variant="warning">{t("draftNumber", { number: o.draft.number })}</Badge> : null}
                <Badge variant="neutral">
                  {o.draft.base ? t(started ? "basedOn" : "sameAs", { number: o.draft.base }) : t("neverPublished")}
                </Badge>
                {o.draft.warnings ? (
                  <Badge variant="warning">
                    <Icon name="triangle-alert" />
                    {t("warnings", { count: o.draft.warnings })}
                  </Badge>
                ) : null}
              </span>
              <DescriptionList>
                {started ? (
                  <>
                    {/* Before the first publication there is nothing to count the changes from, as in the editor. */}
                    {o.draft.base ? <DescriptionItem term={t("changes")}>{o.draft.changes}</DescriptionItem> : null}
                    <DescriptionItem term={t("lastChange")} mono={false} className="max-md:hidden">
                      {o.draft.last
                        ? `${who(o.draft.last.by, o.draft.last.channel)} · ${ago(o.draft.last.at, locale, now.getTime())}`
                        : "—"}
                    </DescriptionItem>
                  </>
                ) : (
                  <DescriptionItem term={t("changes")} mono={false}>
                    {t("startsWith")}
                  </DescriptionItem>
                )}
                <DescriptionItem term={t("validation")} mono={false}>
                  <span className="max-md:hidden">
                    {t("verdict", { errors: o.draft.errors, warnings: o.draft.warnings })}
                  </span>
                  <span className="md:hidden">
                    {o.draft.errors
                      ? t("errors", { count: o.draft.errors })
                      : t("warnings", { count: o.draft.warnings })}
                  </span>
                </DescriptionItem>
              </DescriptionList>
              <span className="flex gap-2">
                <Link
                  href={`/app/products/${o.id}/editor`}
                  className={buttonClass({ className: "max-md:min-h-11 max-md:flex-1" })}
                >
                  <Icon name="workflow" />
                  <span className="max-md:hidden">{t("openEditor")}</span>
                  <span className="md:hidden">{t("openElements")}</span>
                </Link>
                {started ? (
                  <OpenTab tab="versions" variant="outline" className="max-md:hidden">
                    {t("seeChanges")}
                  </OpenTab>
                ) : null}
              </span>
            </CardContent>
          </Card>
        )}
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("version")}</CardTitle>
          </CardHeader>
          <CardContent gap="board" className="flex flex-col">
            {o.published ? (
              <>
                <span className="flex items-center gap-2 max-md:hidden">
                  <Badge variant="success">v{o.published.number}</Badge>
                  <code className="font-mono text-caption text-muted-foreground">{o.published.sha}</code>
                </span>
                <DescriptionList>
                  <DescriptionItem term={t("versionNumber")} className="md:hidden">
                    v{o.published.number} · {o.published.sha}
                  </DescriptionItem>
                  <DescriptionItem term={t("publishedAt")}>
                    <span className="max-md:hidden">
                      {format.dateTime(o.published.at, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                    <span className="md:hidden">{format.dateTime(o.published.at, { dateStyle: "medium" })}</span>
                  </DescriptionItem>
                  <DescriptionItem term={t("approvedBy")} mono={false} className="max-md:hidden">
                    {o.published.approvedBy ?? t("formerMember")}
                  </DescriptionItem>
                  <DescriptionItem
                    term={
                      <>
                        <span className="max-md:hidden">{t("configurations")}</span>
                        <span className="md:hidden">{t("configurationsShort")}</span>
                      </>
                    }
                  >
                    {o.published.configurations}
                  </DescriptionItem>
                  <DescriptionItem term={t("widget")} mono={false} className="max-md:hidden">
                    {t("no")}
                  </DescriptionItem>
                </DescriptionList>
              </>
            ) : (
              <p className="m-0 text-label text-muted-foreground">{t("notPublished")}</p>
            )}
          </CardContent>
        </Card>
        <Card size="board" className="max-md:hidden">
          <CardHeader>
            <CardTitle>{t("numbers")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DescriptionList variant="figures">
              <DescriptionItem term={t("modules")}>{o.numbers.modules}</DescriptionItem>
              <DescriptionItem term={t("attributes")}>{o.numbers.attributes}</DescriptionItem>
              <DescriptionItem term={t("rules")}>{o.numbers.rules}</DescriptionItem>
              <DescriptionItem term={t("constraints")}>{o.numbers.constraints}</DescriptionItem>
              <DescriptionItem term={t("formulas")}>{o.numbers.formulas}</DescriptionItem>
              <DescriptionItem term={t("prices")}>{o.numbers.prices}</DescriptionItem>
            </DescriptionList>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-4 max-md:hidden md:grid-cols-[2fr_1fr]">
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("activity")}</CardTitle>
          </CardHeader>
          <CardContent>
            {o.activity.length || update?.publishedAt ? (
              <ItemGroup gap={14}>
                {update?.publishedAt ? (
                  <Item variant="feed">
                    <ItemMedia>
                      <Avatar size="row" tone="accent">
                        <AvatarFallback>P</AvatarFallback>
                      </Avatar>
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t("packReleased", { pack: update.packName, version: update.to })}</ItemTitle>
                      <ItemDescription size="caption">
                        {`${format.dateTime(update.publishedAt, { day: "numeric", month: "short" })} · ${t("packChangesCount", { count: update.changes })}`}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                ) : null}
                {o.activity.map((a) => (
                  <Item
                    key={`${a.kind}-${a.at.getTime()}-${a.kind === "change" ? `${a.command}-${a.subject}` : a.version}`}
                    variant="feed"
                  >
                    <ItemMedia>
                      <Avatar size="row" tone={a.kind === "change" && a.channel === "eve" ? "accent" : "muted"}>
                        <AvatarFallback>
                          {a.kind === "change" && a.channel === "eve" ? "e" : a.by === null ? "?" : initials(a.by)}
                        </AvatarFallback>
                      </Avatar>
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{line(a)}</ItemTitle>
                      <ItemDescription size="caption">
                        {a.kind === "change"
                          ? `${ago(a.at, locale, now.getTime())} · ${t("draftNumber", { number: a.draft })}`
                          : `${format.dateTime(a.at, { day: "numeric", month: "short" })} · ${t("versionLabel", { number: a.version })}`}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                ))}
              </ItemGroup>
            ) : (
              <p className="m-0 text-label text-muted-foreground">{t("noActivity")}</p>
            )}
          </CardContent>
        </Card>
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("tests")}</CardTitle>
          </CardHeader>
          <CardContent gap="board" className="flex flex-col">
            <DescriptionList>
              <DescriptionItem term={t("testCases")}>{o.tests.total}</DescriptionItem>
              <DescriptionItem term={t("passed")}>
                {o.tests.passed}/{o.tests.total}
              </DescriptionItem>
              <DescriptionItem term={t("failed")}>{o.tests.total - o.tests.passed}</DescriptionItem>
            </DescriptionList>
            <OpenTab tab="tests" variant="outline" className="w-full">
              <Icon name="test-tube" />
              {t("openTests")}
            </OpenTab>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
