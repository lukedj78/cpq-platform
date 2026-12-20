"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { Icon } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { Label } from "@cpq-platform/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@cpq-platform/ui/components/radio-group";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import { initials } from "@/lib/initials";
import { setPackAccessAction } from "../actions";
import { PACK_ACCESS_FORM } from "./pack-access-form";

type Audience = "all" | "selected";
export interface AccessTenant {
  id: string;
  name: string;
  chosen: boolean;
  versions: number[];
}

const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));

/**
 * Board P31: who can use a pack. Every tenant by default; limited, only the chosen ones see it for a
 * new product and get its new versions. What a tenant already made never changes.
 */
export function PackAccess({
  packId,
  audience: saved,
  tenants,
}: {
  packId: string;
  audience: Audience;
  tenants: AccessTenant[];
}) {
  const t = useTranslations("PlatformPacks.access");
  const router = useRouter();
  const initial = useMemo(() => new Set(tenants.filter((x) => x.chosen).map((x) => x.id)), [tenants]);
  const [audience, setAudience] = useState<Audience>(saved);
  const [chosen, setChosen] = useState<Set<string>>(initial);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const dirty = audience !== saved || (audience === "selected" && !same(chosen, initial));
  const shown = tenants.filter((x) => x.name.toLowerCase().includes(query.trim().toLowerCase()));
  const using = tenants.filter((x) => x.versions.length > 0);
  const usage = (x: AccessTenant) =>
    x.versions.length ? t("uses", { list: x.versions.map((v) => `v${v}`).join(", ") }) : t("unused");

  const reset = () => {
    setAudience(saved);
    setChosen(initial);
    setFailed(false);
  };
  const save = () => {
    // Nothing changed, or nobody left to see it: saving would do nothing, or hide the pack from every tenant.
    if (!dirty || (audience === "selected" && chosen.size === 0)) return;
    start(async () => {
      setFailed(false);
      const r = await setPackAccessAction(packId, audience, audience === "selected" ? [...chosen] : []);
      if (!r.ok) return setFailed(true);
      router.refresh();
    });
  };
  const toggle = (id: string, on: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <div data-pack-access className="grid grid-cols-2 items-start gap-5 max-md:grid-cols-1">
      <div className="flex flex-col gap-5">
        <form
          id={PACK_ACCESS_FORM}
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Card size="list">
            <CardHeader>
              <CardTitle>{t("title")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col" gap="md">
              <RadioGroup<Audience>
                cards
                value={audience}
                onValueChange={(v) => v && setAudience(v)}
                aria-label={t("title")}
              >
                {(["all", "selected"] as const).map((a) => (
                  <Label key={a} variant="card">
                    <RadioGroupItem value={a} />
                    <span className="grid">
                      <span>{t(`audience.${a}`)}</span>
                      <small className="font-regular text-caption text-muted-foreground">
                        {t(`audienceText.${a}`)}
                      </small>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
              {audience === "selected" ? (
                <>
                  <InputGroup>
                    <InputGroupInput
                      type="search"
                      aria-label={t("search")}
                      placeholder={t("search")}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    <InputGroupAddon>
                      <Icon name="search" />
                    </InputGroupAddon>
                  </InputGroup>
                  <div className="flex flex-col">
                    {shown.map((x) => (
                      <Label key={x.id} variant="line">
                        <Checkbox checked={chosen.has(x.id)} onCheckedChange={(on) => toggle(x.id, on === true)} />
                        <Avatar size="brand" tone="person" aria-hidden="true">
                          <AvatarFallback>{initials(x.name)}</AvatarFallback>
                        </Avatar>
                        <span className="grid">
                          <span>{x.name}</span>
                          <small className="font-regular text-caption text-muted-foreground">{usage(x)}</small>
                        </span>
                      </Label>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t("everyone", { count: tenants.length })}</p>
              )}
            </CardContent>
            <CardFooter className="justify-end max-md:hidden" gap="sm">
              <Button variant="outline" disabled={pending} onClick={reset}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={pending}>
                {t("save")}
              </Button>
            </CardFooter>
          </Card>
        </form>
        {failed ? (
          <Alert variant="destructive" appearance="soft">
            <Icon name="circle-alert" />
            <AlertDescription>{t("failed")}</AlertDescription>
          </Alert>
        ) : null}
      </div>
      <div className="flex flex-col gap-5 max-md:hidden">
        <Card size="list">
          <CardHeader>
            <CardTitle>{t("using")}</CardTitle>
          </CardHeader>
          <CardContent>
            {using.length ? (
              <ItemGroup gap={0}>
                {using.map((x) => (
                  <Item key={x.id} size="version">
                    <ItemMedia>
                      <Avatar size="brand" tone="person" aria-hidden="true">
                        <AvatarFallback>{initials(x.name)}</AvatarFallback>
                      </Avatar>
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{x.name}</ItemTitle>
                      <ItemDescription size="caption">{usage(x)}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge variant="success">v{x.versions.at(-1)}</Badge>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            ) : (
              <p className="text-sm text-muted-foreground">{t("nobody")}</p>
            )}
          </CardContent>
        </Card>
        <Alert appearance="accent">
          <Icon name="info" />
          <AlertTitle>{t("keepTitle")}</AlertTitle>
          <AlertDescription>{t("keepText")}</AlertDescription>
        </Alert>
      </div>
    </div>
  );
}
