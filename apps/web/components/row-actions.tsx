"use client";

import { Button } from "@cpq-platform/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Link } from "@/i18n/navigation";

export type RowAction = { href: string; label: string; icon: IconName };

/** A table row's ⋯: it always opens a menu of the row's actions, never navigates by itself. */
export function RowActions({ label, actions }: { label: string; actions: RowAction[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={label} />}>
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((a) => (
          <DropdownMenuItem key={a.href} render={<Link href={a.href} />}>
            <Icon name={a.icon} />
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
