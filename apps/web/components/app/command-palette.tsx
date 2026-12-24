"use client";

import type { SearchResults } from "@cpq-platform/services";
import {
  Command,
  CommandDialog,
  CommandDialogContent,
  CommandFooter,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
} from "@cpq-platform/ui/components/command";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@cpq-platform/ui/components/drawer";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@cpq-platform/ui/components/item";
import { Kbd } from "@cpq-platform/ui/components/kbd";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { searchAction } from "@/app/[locale]/(app)/app/search/actions";
import { useRouter } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { type HitKind, hitIcons, hitsOf } from "@/lib/search-hits";

/** A row of the palette: what it opens or does, and what kind of thing it is. */
type Row = { id: string; icon: IconName; label: string; kind: string; run: () => void };
/** A section of the app the person may open. */
export type Place = { label: string; icon: IconName; href: string };

/** How many of each kind the palette shows: the search page has them all. */
const shown: Record<HitKind, number> = { products: 4, quotes: 3, configurations: 2, customers: 3, rules: 3 };
const WAIT = 180;

/** What the words find, asked once the person stops typing. An answer to older words never replaces a newer one. */
function useFound(text: string, open: boolean) {
  const [found, setFound] = useState<{ text: string; results: SearchResults | null } | null>(null);
  useEffect(() => {
    if (!open || !text) return setFound(null);
    let late = false;
    const timer = setTimeout(async () => {
      const results = await searchAction(text).catch(() => null);
      if (!late) setFound({ text, results });
    }, WAIT);
    return () => {
      late = true;
      clearTimeout(timer);
    };
  }, [text, open]);
  return found;
}

/**
 * Board C23: ⌘K from any page. Typing finds products, quotes, configurations, customers and rules, and what can be done
 * with the first product; without words it lists the app's sections. On a phone it is a drawer.
 */
export function CommandPalette({
  open,
  onOpenChange,
  places,
  edits,
  sells,
  onShortcuts,
  askEve,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  places: Place[];
  /** Whether the person may change a model, and make a quote. */
  edits: boolean;
  sells: boolean;
  onShortcuts: () => void;
  /** Hands the words to eve's panel; null where the person has no eve. */
  askEve: ((text: string) => void) | null;
}) {
  const t = useTranslations("Palette");
  const kinds = useTranslations("Search.kind");
  const s = useTranslations("Search");
  const locale = useLocale();
  const router = useRouter();
  const phone = useIsMobile();
  const [query, setQuery] = useState("");
  const text = query.trim();
  const found = useFound(text, open);

  const close = (then: () => void) => () => {
    onOpenChange(false);
    setQuery("");
    then();
  };
  const go = (href: string) => close(() => router.push(href));

  const rows: Row[] = [];
  for (const p of places)
    if (!text || p.label.toLocaleLowerCase(locale).includes(text.toLocaleLowerCase(locale)))
      rows.push({ id: p.href, icon: p.icon, label: p.label, kind: t("page"), run: go(p.href) });
  if (!text && !phone)
    rows.push({ id: "keys", icon: "keyboard", label: t("shortcuts"), kind: t("action"), run: close(onShortcuts) });

  const results = text ? found?.results : null;
  if (results) {
    const hits = hitsOf(results, {
      version: (number) => s("version", { number }),
      draft: (number) => s("draft", { number }),
      widget: s("widget"),
      locale,
    });
    const first = results.products[0];
    const seen: Partial<Record<HitKind, number>> = {};
    let acted = false;
    let left = 0;
    const act = () => {
      if (acted || !first) return;
      acted = true;
      const code = productCode(first.key);
      // The map and eve need a computer's width.
      if (edits && !phone)
        rows.push({
          id: "edit",
          icon: "workflow",
          label: t("openEditor", { code }),
          kind: t("action"),
          run: go(`/app/products/${first.id}/editor`),
        });
      if (sells && first.published)
        rows.push({
          id: "configure",
          icon: "sliders-horizontal",
          label: t("configure", { code }),
          kind: t("action"),
          run: go(`/app/configure/${first.id}`),
        });
    };
    for (const h of hits) {
      if (h.kind !== "products") act();
      const n = seen[h.kind] ?? 0;
      // A product's code finds everything made with it: the palette keeps to the product, the search page has the rest.
      if (!h.own || n >= shown[h.kind]) {
        left++;
        continue;
      }
      seen[h.kind] = n + 1;
      const quote = h.kind === "quotes" && !phone ? results.quotes.find((q) => q.id === h.id) : undefined;
      const label = quote ? `${h.title} · ${quote.title}` : h.title;
      rows.push({ id: h.id, icon: hitIcons[h.kind], label, kind: kinds(h.kind), run: go(h.href) });
    }
    act();
    if (left)
      rows.push({
        id: "all",
        icon: "search",
        label: t("seeAll", { count: hits.length }),
        kind: t("page"),
        run: go(`/app/search?q=${encodeURIComponent(text)}`),
      });
  }
  // Nothing is said to be missing until the answer to these words is in.
  const answered = found?.text === text;
  const nothing = text !== "" && rows.length === 0 && answered;
  const words = nothing ? (found?.results ? t("empty", { query: text }) : t("failed")) : null;
  if (text && askEve && !phone && (rows.length || nothing))
    rows.push({
      id: "eve",
      icon: "sparkles",
      label: t("askEve", { query: text }),
      kind: t("eve"),
      run: close(() => askEve(text)),
    });

  const change = (next: boolean) => {
    if (!next) setQuery("");
    onOpenChange(next);
  };

  if (phone)
    return (
      <Drawer open={open} onOpenChange={change}>
        <DrawerContent padding="panel" size="full">
          <DrawerHeader closeLabel={t("close")}>
            <DrawerTitle size="panel">{t("phoneTitle")}</DrawerTitle>
            <DrawerDescription className="sr-only">{t("description")}</DrawerDescription>
          </DrawerHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-3.5">
            <InputGroup className="min-h-11 w-full">
              <InputGroupInput
                type="search"
                aria-label={t("phoneTitle")}
                placeholder={t("placeholder")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <InputGroupAddon>
                <Icon name="search" />
              </InputGroupAddon>
            </InputGroup>
            {words ? <p className="text-center text-muted-foreground">{words}</p> : null}
            <ItemGroup gap={14}>
              {rows.map((r) => (
                <Item key={r.id} variant="card" size="hit" render={<button type="button" onClick={r.run} />}>
                  <ItemContent>
                    <ItemTitle>{r.label}</ItemTitle>
                    <ItemDescription>{r.kind}</ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </div>
        </DrawerContent>
      </Drawer>
    );

  return (
    <CommandDialog open={open} onOpenChange={change}>
      <CommandDialogContent title={t("title")} description={t("description")} size="tall">
        <Command filter={false} query={query} onQueryChange={(next) => setQuery(next)}>
          <CommandInput
            placeholder={t("placeholder")}
            end={<Kbd>esc</Kbd>}
            // The board's Esc shuts the palette at once: the field alone would only empty itself.
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              change(false);
            }}
          />
          <CommandList>
            {rows.map((r) => (
              <CommandItem key={r.id} value={r.id} label={r.label} onSelect={r.run}>
                <CommandItemIcon>
                  <Icon name={r.icon} />
                </CommandItemIcon>
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="flex-none text-caption text-muted-foreground">{r.kind}</span>
              </CommandItem>
            ))}
          </CommandList>
          {words ? (
            <p role="status" className="p-6 text-center text-muted-foreground">
              {words}
            </p>
          ) : null}
          <CommandFooter>
            <span>
              <Kbd>↑↓</Kbd> {t("choose")}
            </span>
            <span>
              <Kbd>↵</Kbd> {t("open")}
            </span>
            <span>
              <Kbd>⌘K</Kbd> {t("dismiss")}
            </span>
          </CommandFooter>
        </Command>
      </CommandDialogContent>
    </CommandDialog>
  );
}
