"use client";

import type { DraftView } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Separator } from "@cpq-platform/ui/components/separator";
import { useSidebar } from "@cpq-platform/ui/components/sidebar";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";
import { FramePage } from "@/components/app/app-frame";
import { EngineVerdict, type Verdict } from "./engine-verdict";
import { type Building, BuildViews, builds, type GraphView, GraphViews, type Shape } from "./graph-views";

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

export type DraftMark = Pick<DraftView, "number" | "unchangedFrom">;

/** What the draft is called in a bar: a draft is one from its first change, until then it is the published version. */
export function useDraftMark(draft: DraftMark | undefined) {
  const ts = useTranslations("Studio");
  if (!draft) return null;
  return draft.unchangedFrom === null
    ? { text: ts("draftBadge", { number: draft.number }), variant: "warning" as const }
    : { text: ts("publishedBadge", { number: draft.unchangedFrom }), variant: "success" as const };
}

/**
 * The one frame of every view of a product's model (DESIGN.md «The frame of the model's views»): the trail, a bar with
 * the four stages always first and in the same place, then the ways to build where there are some, the draft, and at its end what this view can do; the view; a line
 * with how things stand. On a phone the bar keeps the stages alone, the ways to build under it.
 */
export function ModelFrame({
  productId,
  code,
  view,
  shape,
  onShape,
  title,
  via,
  detail,
  draft,
  state,
  tools,
  actions,
  verdict,
  foot,
  children,
}: {
  productId: string;
  code: string;
  view: GraphView;
  /** In the editor: its elements on the map or in a list, and how to go from one to the other. */
  shape?: Shape;
  onShape?: (shape: Shape) => void;
  /** The view's name, at the end of the trail. */
  title: string;
  /** The page it was opened from, when it is not the product: a step more in the trail, and where a phone goes back. */
  via?: { label: string; href: string };
  /** Under the title on a phone; the draft when nothing else is said. */
  detail?: string;
  /** The draft it shows; none where versions are chosen in the bar. */
  draft?: DraftMark;
  /** Instead of the draft's badge alone. */
  state?: ReactNode;
  /** How the view shows things: a switch, a filter. */
  tools?: ReactNode;
  /** What the view does: the main one last. */
  actions?: ReactNode;
  /** What the engine says of the draft: first in the line at the bottom, beside the ways to build on a phone. */
  verdict?: Verdict;
  foot: ReactNode;
  children: ReactNode;
}) {
  useMenuRoom();
  const product = `/app/products/${productId}`;
  const mark = useDraftMark(draft);
  const ways = builds(view) ? (
    <BuildViews productId={productId} view={view === "map" ? (shape ?? "map") : (view as Building)} onShape={onShape} />
  ) : null;
  return (
    <>
      <FramePage
        crumb={[{ label: code, href: product }, ...(via ? [via] : []), title]}
        title={title}
        detail={detail ?? [code, mark?.text.toLowerCase()].filter(Boolean).join(" · ")}
        back={via?.href ?? (view === "map" ? product : `${product}/editor`)}
        wide
      />
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-14 flex-none items-center gap-2.5 overflow-x-auto border-b border-border px-4 max-md:px-2">
          <GraphViews productId={productId} view={view} />
          <span className="flex min-w-0 flex-1 items-center gap-2.5 max-md:hidden">
            {ways}
            {state ?? (mark ? <Badge variant={mark.variant}>{mark.text}</Badge> : null)}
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
        {ways ? <div className="flex flex-none justify-center border-b border-border p-2 md:hidden">{ways}</div> : null}
        {verdict?.diagnostics.length ? (
          <div className="flex flex-none justify-center border-b border-border p-2 font-mono text-caption md:hidden">
            <EngineVerdict productId={productId} {...verdict} />
          </div>
        ) : null}
        {children}
        <div className="flex h-8.5 flex-none items-center gap-4.5 border-t border-border px-4 font-mono text-caption text-muted-foreground max-md:hidden">
          {verdict ? <EngineVerdict productId={productId} {...verdict} /> : null}
          {foot}
        </div>
      </main>
    </>
  );
}
