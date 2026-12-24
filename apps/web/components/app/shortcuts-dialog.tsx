"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemGroup, ItemTitle } from "@cpq-platform/ui/components/item";
import { Kbd } from "@cpq-platform/ui/components/kbd";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";

/** Every key the app answers to: `useShortcut` where each acts, the map's own for moving the view. */
const groups = [
  {
    key: "general",
    keys: [
      ["search", "⌘ K"],
      ["eve", "⌘ J"],
      ["shortcuts", "?"],
    ],
  },
  {
    key: "editor",
    keys: [
      ["newNode", "N"],
      ["undo", "⌘ Z"],
      ["redo", "⌘ ⇧ Z"],
      ["validate", "⌘ Enter"],
      ["pan", null],
    ],
  },
  {
    key: "configurator",
    keys: [
      ["step", "→ / ←"],
      ["save", "⌘ S"],
    ],
  },
] as const;

/** Board C31: the keyboard's keys, opened with «?» or from the palette. */
export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("Shortcuts");
  const phone = useIsMobile();
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t(phone ? "phoneTitle" : "title")}
      size="keys"
      media={<Icon name="keyboard" />}
      closeLabel={t("close")}
      footer={phone ? undefined : <Button onClick={() => onOpenChange(false)}>{t("close")}</Button>}
    >
      <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`keys-${g.key}`}>
            <h3 id={`keys-${g.key}`} className="mb-1.5 font-mono text-mono-label text-muted-foreground uppercase">
              {t(g.key)}
            </h3>
            <ItemGroup>
              {g.keys.map(([key, keys]) => (
                <Item key={key} size="result">
                  <ItemContent>
                    <ItemTitle size="line">{t(key)}</ItemTitle>
                  </ItemContent>
                  <Kbd>{keys ?? t("panKeys")}</Kbd>
                </Item>
              ))}
            </ItemGroup>
          </section>
        ))}
      </div>
    </ResponsiveDialog>
  );
}
