"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@cpq-platform/ui/components/alert-dialog";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Checkbox, CheckboxGroup } from "@cpq-platform/ui/components/checkbox";
import { CodeBlock, CodeBlockContent } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cpq-platform/ui/components/empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { submitting } from "@/lib/form";
import { createApiKeyAction, revokeApiKeyAction } from "../actions";

/** The permissions a key can carry, as the services name them (API_SCOPES); `models:draft` works over MCP only. */
const SCOPES = [
  "configure",
  "quotes:read",
  "quotes:write",
  "requests:read",
  "integrations:write",
  "models:draft",
] as const;
type Scope = (typeof SCOPES)[number];
const scopeKey = (s: Scope) => s.replace(":", "_") as "quotes_read";
/** The permission that changes a product, in the warning colour as the board marks model:write. */
const WRITES_MODELS = "models:draft";

/** Where a developer reads how to call the API (the guide in the repository, next to OpenAPI). */
const DOCS_URL = "https://github.com/lukedj78/cpq-platform/blob/main/docs/integrations/api.md";

export interface ApiKeyRow {
  id: string;
  name: string;
  /** The key's first characters, as the page may show them: cpq_live_7Fa2… */
  start: string;
  scopes: string[];
  lastUsed: string;
  createdBy: string;
}

interface Created {
  key: string;
  name: string;
  scopes: string[];
  environment: "live" | "test";
}

/** Board C5: the organization's keys, what each may do, when it was last used, and who made it. */
export function ApiKeysView({ keys }: { keys: ApiKeyRow[] }) {
  const t = useTranslations("ApiKeys");
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [revoking, setRevoking] = useState<ApiKeyRow | null>(null);

  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <Icon name="plus" />
      {t("new")}
    </Button>
  );
  const menu = (k: ApiKeyRow) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={t("moreActions", { name: k.name })} />}
      >
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem destructive onClick={() => setRevoking(k)}>
          <Icon name="ban" />
          {t("revoke")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex flex-1 flex-col gap-5 max-md:gap-3.5">
      <PageHeader
        className="max-md:hidden"
        as="h2"
        size="section"
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" render={<a href={DOCS_URL} target="_blank" rel="noreferrer" />}>
              <Icon name="book-open" />
              {t("docs")}
            </Button>
            {keys.length ? newButton : null}
          </>
        }
      />
      {keys.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="key" />
            </EmptyMedia>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{newButton}</EmptyContent>
        </Empty>
      ) : (
        <>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("key")}</TableHead>
                  <TableHead>{t("scopes")}</TableHead>
                  <TableHead>{t("lastUsed")}</TableHead>
                  <TableHead>{t("createdBy")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((k) => (
                  <TableRow key={k.id}>
                    <TableCell weight="label">{k.name}</TableCell>
                    <TableCell mono>{k.start}</TableCell>
                    <TableCell>
                      <span className="flex flex-wrap gap-1">
                        {k.scopes.map((s) => (
                          <Badge key={s} variant={s === WRITES_MODELS ? "warning" : "neutral"}>
                            {s}
                          </Badge>
                        ))}
                      </span>
                    </TableCell>
                    <TableCell>{k.lastUsed}</TableCell>
                    <TableCell>{k.createdBy}</TableCell>
                    <TableCell>{menu(k)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {keys.map((k) => (
              <li key={k.id}>
                <Item variant="card" size="entry" className="w-full">
                  <ItemContent>
                    <ItemTitle>{k.name}</ItemTitle>
                    <ItemDescription size="detail">
                      <code className="font-mono">{k.start}</code> · {k.lastUsed}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>{menu(k)}</ItemActions>
                </Item>
              </li>
            ))}
          </ul>
        </>
      )}
      <Alert variant="neutral" appearance="soft">
        <Icon name="info" />
        <AlertTitle>
          <span className="max-md:hidden">{t("environmentsTitle")}</span>
          <span className="md:hidden">{t("environmentsTitleShort")}</span>
        </AlertTitle>
        <AlertDescription>
          <span className="max-md:hidden">{t("environments")}</span>
          <span className="md:hidden">{t("environmentsShort")}</span>
        </AlertDescription>
      </Alert>
      {/* The phone's bottom bar (C5 phone), as on C6; with no key yet, the button is in the empty state. */}
      {keys.length ? (
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <Button size="bar" onClick={() => setCreating(true)}>
            <Icon name="plus" />
            {t("new")}
          </Button>
        </div>
      ) : null}

      <NewKeyDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(c) => {
          setCreating(false);
          setCreated(c);
          router.refresh();
        }}
      />
      <ResponsiveDialog
        open={created !== null}
        onOpenChange={(open) => (open ? null : setCreated(null))}
        media={<Icon name="key" />}
        title={created ? t("createdTitle", { name: created.name }) : ""}
        size="form"
        footer={<Button onClick={() => setCreated(null)}>{t("copiedKey")}</Button>}
      >
        {created ? <KeyBody created={created} /> : null}
      </ResponsiveDialog>
      <AlertDialog open={revoking !== null} onOpenChange={(open) => (open ? null : setRevoking(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("revokeTitle", { name: revoking?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("revokeDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                if (revoking) await revokeApiKeyAction(revoking.id);
                setRevoking(null);
                router.refresh();
              }}
            >
              {t("revoke")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function KeyBody({ created }: { created: Created }) {
  const t = useTranslations("ApiKeys");
  const [copied, setCopied] = useState(false);
  return (
    <FieldGroup>
      <Alert variant="warning" appearance="soft-tone">
        <Icon name="triangle-alert" />
        <AlertTitle>{t("copyNowTitle")}</AlertTitle>
        <AlertDescription>{t("copyNowDescription")}</AlertDescription>
      </Alert>
      <CodeBlock variant="muted" size="sm">
        <CodeBlockContent wrap>{created.key}</CodeBlockContent>
      </CodeBlock>
      <Button
        variant="outline"
        className="self-start"
        onClick={async () => {
          await navigator.clipboard.writeText(created.key);
          setCopied(true);
        }}
      >
        <Icon name={copied ? "check" : "copy"} />
        {copied ? t("copied") : t("copy")}
      </Button>
      <DescriptionList>
        <DescriptionItem term={t("environment")}>{t(`environmentNames.${created.environment}`)}</DescriptionItem>
        <DescriptionItem term={t("scopes")}>{created.scopes.join(" · ")}</DescriptionItem>
      </DescriptionList>
    </FieldGroup>
  );
}

function NewKeyDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (c: Created) => void;
}) {
  const t = useTranslations("ApiKeys");
  const [environment, setEnvironment] = useState<"live" | "test">("live");
  const [scopes, setScopes] = useState<Scope[]>(["configure"]);
  const [error, setError] = useState<"name" | "off" | "other" | null>(null);
  const [pending, startPending] = useTransition();

  function submit(formData: FormData) {
    const name = String(formData.get("name") ?? "");
    setError(null);
    startPending(async () => {
      const r = await createApiKeyAction({ name, environment, scopes });
      if (r.ok) return onCreated(r.data);
      setError(r.code === "invalid" ? "name" : r.code === "forbidden" ? "off" : "other");
    });
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      media={<Icon name="key" />}
      title={t("new")}
      size="form"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" form="api-key-form" disabled={pending || scopes.length === 0}>
            <Icon name="plus" />
            {t("create")}
          </Button>
        </>
      }
    >
      <form id="api-key-form" onSubmit={submitting(submit)}>
        <FieldGroup>
          <Field data-invalid={error === "name" ? true : undefined}>
            <FieldLabel htmlFor="api-key-name">{t("name")}</FieldLabel>
            <Input
              id="api-key-name"
              name="name"
              required
              maxLength={80}
              autoComplete="off"
              placeholder={t("namePlaceholder")}
              aria-invalid={error === "name" || undefined}
            />
            {error === "name" ? <FieldError>{t("nameError")}</FieldError> : null}
          </Field>
          <Field>
            <FieldLabel>{t("environment")}</FieldLabel>
            <SegmentedControl
              aria-label={t("environment")}
              value={environment}
              onValueChange={(v) => setEnvironment(v as "live" | "test")}
              className="self-start"
            >
              <SegmentedControlItem value="live">{t("environmentNames.live")}</SegmentedControlItem>
              <SegmentedControlItem value="test">{t("environmentNames.test")}</SegmentedControlItem>
            </SegmentedControl>
            <FieldDescription size="hint">{t(`environmentHelp.${environment}`)}</FieldDescription>
          </Field>
          <FieldSet>
            <FieldLegend variant="label">{t("scopes")}</FieldLegend>
            <CheckboxGroup value={scopes} onValueChange={(v) => setScopes(v as Scope[])}>
              {SCOPES.map((s) => (
                <Field key={s} orientation="horizontal">
                  <Checkbox id={`scope-${s}`} value={s} />
                  <FieldContent>
                    <FieldLabel htmlFor={`scope-${s}`}>
                      <code className="text-mono-label">{s}</code>
                    </FieldLabel>
                    <FieldDescription>{t(`scopeHelp.${scopeKey(s)}`)}</FieldDescription>
                  </FieldContent>
                </Field>
              ))}
            </CheckboxGroup>
          </FieldSet>
          {error === "off" ? <FieldError>{t("offError")}</FieldError> : null}
          {error === "other" ? <FieldError>{t("createError")}</FieldError> : null}
        </FieldGroup>
      </form>
    </ResponsiveDialog>
  );
}
