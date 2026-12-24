import { Badge } from "@cpq-platform/ui/components/badge";
import { BrandScope } from "@cpq-platform/ui/components/brand-scope";
import { Bubble, BubbleContent } from "@cpq-platform/ui/components/bubble";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { CodeBlock, CodeBlockContent } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Message, MessageAvatar, MessageContent } from "@cpq-platform/ui/components/message";
import { SiteEyebrow } from "@cpq-platform/ui/components/site-section";
import { cn } from "@cpq-platform/ui/lib/cn";
import { useFormatter, useTranslations } from "next-intl";
import { awningExample, windowExample } from "@/lib/site/example";

export type SampleKind = "configurator" | "eve" | "editor" | "widget" | "api";
export type SampleIndustry = "awnings" | "windows";

const heights = { hero: "h-80", channel: "h-55", part: "h-65 md:h-80", industry: "h-75" };

/**
 * A piece of the product on a public page: the product's own parts with the numbers the engine gives
 * (`lib/site/example.ts`, proved by its test). A picture, not a control: nothing in it can be used or is read out.
 */
export function Sample({
  kind,
  height,
  industry = "awnings",
}: {
  kind: SampleKind;
  height: keyof typeof heights;
  /** Whose product the configurator and the widget show. */
  industry?: SampleIndustry;
}) {
  const Content = contents[kind];
  return (
    <div className={cn("grid", heights[height], kind === "configurator" && "max-md:h-75")}>
      <Card size="sample" inert aria-hidden data-testid={`sample-${kind}`}>
        <Content industry={industry} />
      </Card>
    </div>
  );
}

function SampleField({ label, value }: { label: string; value: string }) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Input mono defaultValue={value} />
    </Field>
  );
}

/** What the configurator and the widget show of each industry's product. */
const shown = {
  awnings: {
    ...awningExample,
    size: { key: "depth", value: awningExample.selections.profondita },
    choices: ["free", "recess"],
    options: ["anthracite", "white", "led"],
  },
  windows: {
    ...windowExample,
    size: { key: "height", value: windowExample.selections.altezza },
    choices: ["twoSashes", "twoSashesMax"],
    options: ["pvc", "aluminium", "screen"],
  },
} as const;

function Configurator({ industry }: { industry: SampleIndustry }) {
  const example = shown[industry];
  const t = useTranslations("Site.mock");
  const format = useFormatter();
  const price = (amount: number) => format.number(amount / 100, { minimumFractionDigits: 2, useGrouping: "always" });
  return (
    <div className="flex h-full gap-3.5">
      <div className="flex flex-1 flex-col gap-2.5 max-md:hidden">
        <SampleField label={t("width")} value={String(example.selections.larghezza)} />
        <SampleField label={t(example.size.key)} value={String(example.size.value)} />
        <div className="flex gap-2">
          <Badge variant="success">{t(example.choices[0])}</Badge>
          <Badge variant="neutral">{t(example.choices[1])}</Badge>
        </div>
      </div>
      <Card padding="item" gap="sm" phone="bare" className="w-[42%] max-md:w-full">
        <SiteEyebrow>{t("summary")}</SiteEyebrow>
        <DescriptionList gap={8}>
          {example.lines.map((line) => (
            <DescriptionItem key={line.key} term={t(line.key)}>
              {price(line.amount)}
            </DescriptionItem>
          ))}
          <DescriptionItem term={t("total")}>{price(example.net)}</DescriptionItem>
        </DescriptionList>
        <Badge variant="success" className="self-start">
          {t("sample")}
        </Badge>
      </Card>
    </div>
  );
}

function Eve() {
  const t = useTranslations("Site.mock");
  return (
    <div className="flex flex-col">
      <Message align="end">
        <MessageContent>
          <Bubble variant="muted" align="end" className="max-w-11/12">
            <BubbleContent>{t("ask")}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
      <Message>
        <MessageAvatar variant="ai">
          <Icon name="sparkles" />
        </MessageAvatar>
        <MessageContent>
          <Bubble variant="ghost">
            <BubbleContent>{t("answer")}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
      <Card variant="ai" padding="drawing">
        <p className="text-label leading-normal">
          {t("proposal")} <span className="font-mono text-muted-foreground">· {t("draft")}</span>
        </p>
      </Card>
    </div>
  );
}

function Editor() {
  const t = useTranslations("Site.mock");
  const nodes = [
    { kind: "attribute", name: "width", place: "start-5 top-5" },
    { kind: "constraint", name: "recessWidth", place: "start-55 top-15 max-md:start-auto max-md:end-1" },
    { kind: "attribute", name: "installation", place: "start-5 top-27.5" },
  ] as const;
  return (
    <div className="relative h-full rounded-lg bg-canvas bg-dot-grid">
      {nodes.map((node) => (
        <div key={node.name} className={cn("absolute max-w-35 max-md:max-w-24", node.place)}>
          <Card padding="note" gap="none">
            <SiteEyebrow>{t(node.kind)}</SiteEyebrow>
            <span className="text-caption font-medium">{t(node.name)}</span>
          </Card>
        </div>
      ))}
    </div>
  );
}

function Widget({ industry }: { industry: SampleIndustry }) {
  const example = shown[industry];
  const t = useTranslations("Site.mock");
  return (
    <div className="flex flex-col gap-2.5">
      <span className="font-serif text-subheading leading-normal font-bold">{t("brand")}</span>
      <SampleField label={t("widthMm")} value={String(example.selections.larghezza)} />
      <div className="flex gap-2">
        <Badge variant="neutral">{t(example.options[0])}</Badge>
        <Badge variant="neutral">{t(example.options[1])}</Badge>
        <Badge variant="success">{t(example.options[2])}</Badge>
      </div>
      <BrandScope brand={{ primary: "#2F6B4F" }} className="flex flex-col">
        <Button>{t("send")}</Button>
      </BrandScope>
    </div>
  );
}

function Api() {
  return (
    <CodeBlock variant="inverted" size="sample">
      <CodeBlockContent wrap>{awningExample.request}</CodeBlockContent>
    </CodeBlock>
  );
}

const contents = { configurator: Configurator, eve: Eve, editor: Editor, widget: Widget, api: Api };
