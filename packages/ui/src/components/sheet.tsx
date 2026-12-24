'use client'

import { Button, type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { CloseIcon } from '@cpq-platform/ui/components/dialog'
import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { drawerMotion } from '@cpq-platform/ui/components/popup'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/react/drawer'
import { type ComponentProps, createContext, type ReactNode, use, useLayoutEffect, useState, useSyncExternalStore } from 'react'

// The `c-sheet…` names stay as hooks: blocks restyle the sheet by them.

type Styled<P> = Omit<P, 'className'> & { className?: string }

type SheetProps = ComponentProps<typeof Drawer> & {
  /**
   * The side it comes from on a phone (under 768px): `bottom` turns a panel beside the page into a sheet from the
   * bottom, with its grip, as phones expect. Without it the sheet keeps `side` everywhere.
   */
  phoneSide?: 'top' | 'bottom'
}

const PHONE = '(max-width: 767.98px)'
const subscribePhone = (change: () => void) => {
  const query = window.matchMedia(PHONE)
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}

/** Whether the screen is a phone's width. The server, which can't know, says no. */
function usePhone(enabled: boolean) {
  return useSyncExternalStore(
    enabled ? subscribePhone : () => () => {},
    () => enabled && window.matchMedia(PHONE).matches,
    () => false,
  )
}

type SheetSide = NonNullable<ComponentProps<typeof Drawer>['side']>

// shadcn puts `side` on SheetContent; the drawer under the sheet takes it on its root. The content hands it up.
const ContentSide = createContext<(side: SheetSide | undefined) => void>(() => {})

/** The sheet, a Drawer that comes from `side` (here or on SheetContent, as shadcn's) and can be dragged shut. */
function Sheet({ side = 'right', phoneSide, ...props }: SheetProps) {
  const phone = usePhone(phoneSide !== undefined)
  const [contentSide, setContentSide] = useState<SheetSide>()
  return (
    <ContentSide value={setContentSide}>
      <Drawer side={phone && phoneSide ? phoneSide : (contentSide ?? side)} {...props} />
    </ContentSide>
  )
}

/** The trigger. With a `variant` it is drawn as a button (as DropdownMenuTrigger is): one agent entry, no Button inside. */
function SheetTrigger({
  className,
  variant,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof DrawerTrigger>> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <DrawerTrigger className={cn(variant && buttonClass({ variant, size }), className)} {...props} />
}
const SheetClose = DrawerClose

function SheetOverlay({
  className,
  ...props
}: Styled<ComponentProps<typeof DrawerBackdrop>>) {
  return (
    <DrawerBackdrop
      className={cn(
        // The drawer sets its opacity as it slides (--drawer-dim): only the look is drawn here.
        'fixed inset-0 m-0 h-auto max-h-none w-auto max-w-none border-0 p-0 bg-overlay backdrop-blur-kit',
        className,
      )}
      {...props}
    />
  )
}

type SheetContentProps = Omit<Styled<ComponentProps<typeof DrawerContent>>, 'children'> & {
  children?: ReactNode
  /** The side it comes from, as shadcn writes it; the same as `side` on Sheet, and it wins over it. */
  side?: SheetSide
  showCloseButton?: boolean
  closeLabel?: string
  /** Dims the page behind. Off for a sheet that sits beside a page still in use (`modal={false}`). */
  showOverlay?: boolean
  /**
   * A sheet that holds a whole page (a record over its list on a phone): no padding of its own, its sections bring
   * theirs and run edge to edge; from the bottom it rises to 40px under the top, its footer docked under the body.
   */
  fill?: boolean
  /** The gap between its parts in px, in place of its 24px. */
  gap?: Gap
  /** `compact`: 20px above and below and 16px at the sides at every width; `menu`: 56px above (the close button's row), 16px under, 12px at the sides. */
  padding?: 'default' | 'compact' | 'menu' | 'none'
  /**
   * `true`: no edge, corners, shadow or grip, on the card's fill (a site's menu over the whole screen); `phone`: no edge
   * or corners on a phone only, beside the page.
   */
  flat?: boolean | 'phone'
  /** `large`: a 44px close button with a 22px icon in the ink, 8px from the top and 28px from the end (8px on a phone). */
  close?: 'default' | 'large'
  /**
   * `record`: one record beside its list (board C29): a 460px panel with square edges and no edge of its own, the
   * header a 71px bar ruled under it with the close button in it, the body (SheetBody) padded 24px (20px above), its
   * facts 16px apart. From the bottom on a phone, the same bar under the grip, the sheet 51px short of the top.
   *
   * `assistant`: eve beside a configurator (board G9): the record's bar and body at the default 440px, a composer
   * under the body.
   */
  layout?: 'default' | 'record' | 'assistant'
}

function SheetContent({
  className,
  children,
  showCloseButton = true,
  closeLabel = 'Close',
  showOverlay = true,
  fill = false,
  gap,
  padding = 'default',
  flat = false,
  close = 'default',
  layout = 'default',
  side,
  ...props
}: SheetContentProps) {
  const setSide = use(ContentSide)
  // Before paint, so the sheet opens from the right side the first time.
  useLayoutEffect(() => {
    setSide(side)
    return () => setSide(undefined)
  }, [side, setSide])
  return (
    <>
      {showOverlay && <SheetOverlay />}
      <DrawerContent
        className={cn(
          // Opened on itself (initialFocus="content"), the panel draws no ring of its own.
          'c-sheet relative flex flex-col gap-6 focus-visible:outline-none border-0 border-halo bg-popover p-8 text-body text-foreground shadow-popup max-[480px]:p-6 [--c-sheet-radius:var(--radius-surface)]',
          'data-[side=left]:h-full data-[side=left]:w-[min(440px,calc(100vw_-_var(--space-48)))] data-[side=right]:h-full data-[side=right]:w-[min(440px,calc(100vw_-_var(--space-48)))]',
          'data-[side=top]:max-h-[85dvh] data-[side=top]:w-full data-[side=bottom]:max-h-[85dvh] data-[side=bottom]:w-full',
          // Only the edge that faces the page is drawn and rounded.
          'data-[side=right]:rounded-l-(--c-sheet-radius) data-[side=right]:border-l data-[side=left]:rounded-r-(--c-sheet-radius) data-[side=left]:border-r',
          'data-[side=top]:rounded-b-(--c-sheet-radius) data-[side=top]:border-b data-[side=bottom]:rounded-t-(--c-sheet-radius) data-[side=bottom]:border-t',
          // Room beside the title for the close button (32px and a gap).
          'has-[>.c-sheet-x]:[&>.c-sheet-header]:pe-10',
          fill && [
            'gap-0 p-0 max-[480px]:p-0 data-[side=bottom]:max-h-[calc(100dvh-40px)] data-[side=top]:max-h-[calc(100dvh-40px)]',
            '[&>.c-sheet-body]:m-0 [&>.c-sheet-body]:gap-0 [&>.c-sheet-body]:p-0 [&>.c-sheet-body]:pt-8',
            '[&>.c-sheet-footer]:p-4 [&>.c-sheet-footer]:shadow-popup',
          ],
          padding === 'compact' && 'py-5 px-(--space-16) max-[480px]:py-5 max-[480px]:px-(--space-16)',
          padding === 'menu' && 'pt-(--space-56) pb-(--space-16) px-3 max-[480px]:pt-(--space-56) max-[480px]:pb-(--space-16) max-[480px]:px-3',
          padding === 'none' && 'gap-0 p-0 max-[480px]:p-0',
          flat === true && [
            'rounded-none border-0 bg-(--card) shadow-none [&>.c-sheet-grip]:invisible',
            'data-[side=top]:rounded-none data-[side=top]:border-b-0 data-[side=bottom]:rounded-none data-[side=bottom]:border-t-0',
            'data-[side=left]:rounded-none data-[side=left]:border-r-0 data-[side=right]:rounded-none data-[side=right]:border-l-0',
          ],
          flat === 'phone' && 'data-[side=right]:max-sm:border-l-0 data-[side=right]:max-sm:rounded-none data-[side=left]:max-sm:border-r-0 data-[side=left]:max-sm:rounded-none',
          close === 'large' &&
            '[&>.c-sheet-x]:end-[28px] [&>.c-sheet-x]:top-(--space-8) [&>.c-sheet-x]:size-11 [&>.c-sheet-x]:text-foreground [&>.c-sheet-x_svg]:size-[22px] max-md:[&>.c-sheet-x]:end-(--space-8)',
          layout === 'record' && [
            'data-[side=right]:w-[min(460px,calc(100vw_-_var(--space-48)))]',
            // Its facts 16px apart beside the list, 14px on a phone.
            'data-[side=right]:[&>.c-sheet-body_[data-slot=description-list]]:gap-4',
          ],
          layout === 'assistant' && '[&>form]:p-6 data-[side=bottom]:[&>form]:p-4',
          layout !== 'default' && [
            'gap-0 p-0 max-[480px]:p-0 data-[side=right]:rounded-none data-[side=right]:border-l-0 data-[side=bottom]:h-[calc(100dvh_-_51px)] data-[side=bottom]:max-h-none',
            '[&>.c-sheet-header]:flex [&>.c-sheet-header]:min-h-[71px] [&>.c-sheet-header]:items-center [&>.c-sheet-header]:border-b [&>.c-sheet-header]:border-border [&>.c-sheet-header]:px-6',
            'data-[side=bottom]:[&>.c-sheet-header]:min-h-[77px] data-[side=bottom]:[&>.c-sheet-header]:pt-3 data-[side=bottom]:[&>.c-sheet-header]:px-4',
            '[&>.c-sheet-body]:m-0 [&>.c-sheet-body]:gap-4 [&>.c-sheet-body]:p-6 [&>.c-sheet-body]:pt-5 data-[side=bottom]:[&>.c-sheet-body]:gap-3.5 data-[side=bottom]:[&>.c-sheet-body]:p-4 data-[side=bottom]:[&>.c-sheet-body]:pt-3.5',
            '[&>.c-sheet-x]:top-[19px] [&>.c-sheet-x]:end-[25px] [&>.c-sheet-x]:text-foreground [&>.c-sheet-x_svg]:size-5',
            'data-[side=bottom]:[&>.c-sheet-x]:top-[28px] data-[side=bottom]:[&>.c-sheet-x]:end-[18px] data-[side=bottom]:[&>.c-sheet-x_svg]:size-[22px]',
            // From the bottom: no edge of its own over the dimmed page, the grip 36px wide, 8px down, in the stronger border.
            'data-[side=bottom]:border-t-0 data-[side=bottom]:[&>.c-sheet-grip]:top-2! data-[side=bottom]:[&>.c-sheet-grip]:w-9 data-[side=bottom]:[&>.c-sheet-grip]:bg-border-strong',
          ],
          gap !== undefined && gapClass[gap],
          drawerMotion,
          className,
        )}
        // A sheet that holds a page opens on its top, not on its first control.
        initialFocus={fill ? 'content' : undefined}
        {...props}
      >
        {/* Shown only from the top or bottom, where the sheet is dragged up or down, as on the Drawer. */}
        <div
          className={cn(
            'c-sheet-grip absolute start-1/2 hidden h-1 w-10 -translate-x-1/2 rounded-pill bg-border rtl:translate-x-1/2',
            // After Keyframery's: it stretches while the sheet is dragged (380ms on the glide curve).
            'transition-[width,background-color] duration-[calc(380ms*var(--motion-speed))] ease-glide in-data-dragging:w-16 in-data-dragging:bg-muted-foreground motion-reduce:transition-none',
            '[.c-sheet[data-side=bottom]>&]:top-2.5 [.c-sheet[data-side=bottom]>&]:block [.c-sheet[data-side=top]>&]:bottom-2.5 [.c-sheet[data-side=top]>&]:block',
          )}
          data-grip=""
          aria-hidden="true"
        />
        {children}
        {showCloseButton && (
          <DrawerClose
            aria-label={closeLabel}
            className="c-sheet-x"
            render={<Button variant="ghost" size="icon" className="absolute top-(--space-24) end-(--space-24) size-8 min-h-8 text-muted-foreground not-data-disabled:hover:bg-accent not-data-disabled:hover:text-foreground" />}
          >
            <CloseIcon />
          </DrawerClose>
        )}
      </DrawerContent>
    </>
  )
}

function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="sheet-header" className={cn('c-sheet-header grid gap-2', className)} {...props} />
}

function SheetBody({ className, gap, ...props }: ComponentProps<'div'> & { gap?: Gap }) {
  return <div className={cn('c-sheet-body -m-1.5 grid min-h-0 flex-1 content-start gap-6 overflow-y-auto p-1.5', gap !== undefined && gapClass[gap], className)} {...props} />
}

/** `tight`: 12px above it, not 24. */
function SheetFooter({ className, gap, tight = false, ...props }: ComponentProps<'div'> & { gap?: Gap; tight?: boolean }) {
  return <div data-slot="sheet-footer" className={cn('c-sheet-footer mt-auto flex flex-col gap-2 pt-6', tight && 'pt-3', gap !== undefined && gapClass[gap], className)} {...props} />
}

/** `sm`: the heading-sm role at the subheading's size (18px in most designs), as DrawerTitle's. */
/** `record`: a record sheet's title (board C29), the sm title's weight at 17px. */
function SheetTitle({ className, size = 'default', ...props }: Styled<ComponentProps<typeof DrawerTitle>> & { size?: 'default' | 'sm' | 'record' }) {
  return (
    <DrawerTitle
      className={cn(
        size === 'sm' || size === 'record'
          ? 'text-(length:--text-subheading) font-(--font-weight-heading-sm) leading-(--leading-heading-sm) tracking-(--tracking-heading-sm)'
          : 'subheading',
        size === 'record' && 'text-(length:--text-crumb)',
        className,
      )}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: Styled<ComponentProps<typeof DrawerDescription>>) {
  return (
    <DrawerDescription
      className={cn('text-sm leading-body text-muted-foreground', className)}
      {...props}
    />
  )
}

export type { SheetContentProps, SheetProps }
export {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetTitle,
  SheetTrigger,
}
