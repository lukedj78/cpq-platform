import { quoteService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { buttonVariants } from "@cpq-platform/ui/components/button-variants";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Separator } from "@cpq-platform/ui/components/separator";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { quoteData } from "@/lib/quote/quote-data";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { quoteLabels } from "./quote-labels";

/** Wireframe G4: the quote as it will print, with the PDF to download. */
export default async function QuotePage({ params }: PageProps<"/[locale]/app/quotes/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const locale = await getLocale();
  const t = await getTranslations("Quotes");
  const quote = await quoteService.get(getDb(), ctx, id);
  const labels = await quoteLabels(locale, quote.versionNumber, quote.documentSha256.slice(0, 12));
  const d = quoteData(quote, locale, labels);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="font-mono text-sm text-muted-foreground">{d.code}</p>
          <h1 className="text-2xl font-medium">{d.title}</h1>
          <p className="text-sm text-muted-foreground">
            {d.issuer} · {d.product} · {labels.version} {d.version} ·{" "}
            <Link href={`/app/configurations/${quote.configurationId}`} className="underline-offset-4 hover:underline">
              {d.configurationCode}
            </Link>
          </p>
        </div>
        <a href={`/${locale}/app/quotes/${id}/pdf`} download={`${d.code}.pdf`} className={buttonVariants()}>
          {t("download")}
        </a>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>{labels.choices}</CardTitle>
          <CardDescription>
            {labels.priceDate} {d.priceDate}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="flex flex-col gap-2 text-sm">
            {d.values.map((v) => (
              <div key={v.label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{v.label}</dt>
                <dd>{v.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{labels.price}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2 text-sm">
            {d.lines.map((l, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a frozen snapshot, never reordered
              <div key={i} className="flex justify-between gap-4">
                <span>{l.label}</span>
                <span className="font-mono tabular-nums">{l.amount}</span>
              </div>
            ))}
            <Separator />
            <div className="flex justify-between gap-4">
              <span>{labels.net}</span>
              <span className="font-mono tabular-nums">{d.net}</span>
            </div>
            <div className="flex justify-between gap-4 text-muted-foreground">
              <span>{labels.vat}</span>
              <span className="font-mono tabular-nums">{d.vat}</span>
            </div>
            <div className="flex justify-between gap-4 font-medium">
              <span>{labels.gross}</span>
              <span className="font-mono tabular-nums">{d.gross}</span>
            </div>
          </div>
        </CardContent>
      </Card>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant={quote.reproducible ? "secondary" : "destructive"}>
          {quote.reproducible ? t("reproducible") : t("notReproducible")}
        </Badge>
        <span>{t("reproducibleHelp", { hash: d.versionHash })}</span>
      </p>
    </main>
  );
}
