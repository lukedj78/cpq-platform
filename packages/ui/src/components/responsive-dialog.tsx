"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogMedia,
  DialogTitle,
} from "@cpq-platform/ui/components/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@cpq-platform/ui/components/drawer";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import type * as React from "react";

/**
 * Project rule: a dialog becomes a drawer on mobile. Alert dialogs stay alert dialogs everywhere.
 * Controlled only: the caller owns `open`.
 */
function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size,
  media,
  closeLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  /** The dialog's size on a computer (DialogContent `size`); on a phone it is a drawer whatever it is. */
  size?: "default" | "form" | "form-narrow" | "wide" | "form-pair" | "keys";
  /** A form dialog's picture beside its title on a computer (DialogMedia, an icon); a drawer leaves it out. */
  media?: React.ReactNode;
  /**
   * On a phone, the drawer of the boards' short forms (C27): the title at the start with a cross named by this, flush
   * parts, the footer's one button full width under a rule. Without it the drawer is the plain one, its title centred.
   */
  closeLabel?: string;
  children: React.ReactNode;
}) {
  const isMobile = useIsMobile();
  if (isMobile && closeLabel)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent padding="panel">
          <DrawerHeader closeLabel={closeLabel}>
            <DrawerTitle size="panel">{title}</DrawerTitle>
          </DrawerHeader>
          <div className="flex flex-col gap-3.5 px-4 pb-3">
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
            {children}
          </div>
          {footer ? <DrawerFooter>{footer}</DrawerFooter> : null}
        </DrawerContent>
      </Drawer>
    );
  if (isMobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description ? <DrawerDescription>{description}</DrawerDescription> : null}
          </DrawerHeader>
          <div className="px-4">{children}</div>
          {footer ? <DrawerFooter>{footer}</DrawerFooter> : null}
        </DrawerContent>
      </Drawer>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size={size}>
        <DialogHeader>
          {media ? <DialogMedia>{media}</DialogMedia> : null}
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {children}
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

export { ResponsiveDialog };
