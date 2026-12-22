"use client";

import { Badge } from "@cpq-platform/ui/components/badge";
import { Separator } from "@cpq-platform/ui/components/separator";
import { useSidebar } from "@cpq-platform/ui/components/sidebar";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";
import { FramePage } from "@/components/app/app-frame";
import { type GraphView, GraphViews } from "./graph-views";

/** How the app's menu was before the first view closed it, and the way back to it once the last one is left. */
const menu: { was: boolean | null; back?: ReturnType<typeof setTimeout> } = { was: null };

/**
 * The first view takes the room of the app's menu; its button opens it again, and it then stays as the person left it
 * from one view to the next. Leaving the last view gives back the menu that was open.
 */
function useMenuRoom() {
  const { open, setOpen } = useSidebar();
  const now = useRef(open);
  useEffect(() => {
    now.current = open;
  }, [open]);
  useEffect(() => {
    clearTimeout(menu.back);
    if (menu.was === null) {
      menu.was = now.current;
      setOpen(false);
    }
    return () => {
      // The next view, if there is one, comes in the same turn and calls it off.
      menu.back = setTimeout(() => {
        setOpen(menu.was || now.current);
        menu.was = null;
      });
    };
  }, [setOpen]);
}

/**
 * The one frame of every view of a product's model (DESIGN.md «The frame of the model's views»): the trail, a bar with
 * the views always first and in the same place, then the draft, and at its end what this view can do; the view; a line
 * with how things stand. On a phone the bar keeps the views alone.
 */
export function ModelFrame({
  productId,
  code,
  view,
  compare,
  title,
  via,
  detail,
  number,
  state,
  tools,
  actions,
  foot,
  children,
}: {
  productId: string;
  code: string;
  view: GraphView;
  /** Whether there is a published version to compare the draft with. */
  compare: boolean;
  /** The view's name, at the end of the trail. */
  title: string;
  /** The page it was opened from, when it is not the product: a step more in the trail, and where a phone goes back. */
  via?: { label: string; href: string };
  /** Under the title on a phone; the draft when nothing else is said. */
  detail?: string;
  /** The draft's number across the workspace; none where versions are chosen in the bar. */
  number?: number;
  /** Instead of the draft's number alone. */
  state?: ReactNode;
  /** How the view shows things: a switch, a filter. */
  tools?: ReactNode;
  /** What the view does: the main one last. */
  actions?: ReactNode;
  foot: ReactNode;
  children: ReactNode;
}) {
  const ts = useTranslations("Studio");
  useMenuRoom();
  const product = `/app/products/${productId}`;
  const draft = number === undefined ? null : ts("draftBadge", { number });
  return (
    <>
      <FramePage
        crumb={[{ label: code, href: product }, ...(via ? [via] : []), title]}
        title={title}
        detail={detail ?? [code, draft?.toLowerCase()].filter(Boolean).join(" · ")}
        back={via?.href ?? (view === "map" ? product : `${product}/editor`)}
        wide
      />
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 flex-none items-center gap-2.5 overflow-x-auto border-b border-border px-4 max-md:px-2">
          <GraphViews productId={productId} view={view} compare={compare} />
          <span className="flex min-w-0 flex-1 items-center gap-2.5 max-md:hidden">
            {state ?? (draft ? <Badge variant="warning">{draft}</Badge> : null)}
            <span className="flex-1" />
            {tools}
            {tools && actions ? (
              <span className="flex h-5">
                <Separator orientation="vertical" />
              </span>
            ) : null}
            {actions}
          </span>
        </div>
        {children}
        <div className="flex h-8.5 flex-none items-center gap-4.5 border-t border-border px-4 font-mono text-caption text-muted-foreground max-md:hidden">
          {foot}
        </div>
      </main>
    </>
  );
}
