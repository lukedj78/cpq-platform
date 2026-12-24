'use client'

import { type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { Icon } from '@cpq-platform/ui/components/icon'
import { drawerMotion } from '@cpq-platform/ui/components/popup'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  DrawerBackdrop as DrawerBackdropPrimitive,
  DrawerClose,
  DrawerContent as DrawerContentPrimitive,
  DrawerDescription as DrawerDescriptionPrimitive,
  DrawerHandle as DrawerHandlePrimitive,
  Drawer as DrawerPrimitive,
  DrawerTitle as DrawerTitlePrimitive,
  DrawerTrigger as DrawerTriggerPrimitive,
} from '@ui-sdk/react/drawer'
import { type ComponentProps, createContext, type ReactNode, use } from 'react'

// The `c-drawer…` names stay as hooks: blocks restyle the drawer by them.

type Styled<P> = Omit<P, 'className'> & { className?: string }

/** The trigger. With a `variant` it is drawn as a button (as DropdownMenuTrigger is): one agent entry, no Button inside. */
function DrawerTrigger({
  className,
  variant,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof DrawerTriggerPrimitive>> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <DrawerTriggerPrimitive className={cn(variant && buttonClass({ variant, size }), className)} {...props} />
}

type SwipeDirection = 'up' | 'down' | 'left' | 'right'
type DrawerSide = NonNullable<ComponentProps<typeof DrawerPrimitive>['side']>

// shadcn names the way a drawer swipes shut; ui-sdk (and the kit's `side`) the edge it comes from.
const SIDES = { down: 'bottom', up: 'top', left: 'left', right: 'right' } as const
// start and end (and their CSS names, inline-start and inline-end, since ui-sdk 0.1.0-beta.25) are left and right in a left-to-right page.
const DIRECTIONS: Record<DrawerSide, SwipeDirection> = { bottom: 'down', top: 'up', left: 'left', right: 'right', start: 'left', end: 'right', 'inline-start': 'left', 'inline-end': 'right' }

type DrawerProps = ComponentProps<typeof DrawerPrimitive> & {
  /** shadcn's name for where it comes from, by the way it swipes shut: `down` is from the bottom. Wins over `side`. */
  swipeDirection?: SwipeDirection
  /**
   * The grip a sheet from the top or bottom is pulled by. The kit draws it by default, as phones expect (shadcn
   * hides it unless asked); `false` takes it away.
   */
  showSwipeHandle?: boolean
}

type DrawerState = { swipeDirection: SwipeDirection; modal: DrawerProps['modal']; showSwipeHandle: boolean }
const DrawerContext = createContext<DrawerState>({ swipeDirection: 'down', modal: true, showSwipeHandle: true })

function Drawer({ side = 'bottom', swipeDirection, showSwipeHandle = true, ...props }: DrawerProps) {
  const edge = swipeDirection ? SIDES[swipeDirection] : side
  return (
    <DrawerContext value={{ swipeDirection: DIRECTIONS[edge], modal: props.modal, showSwipeHandle }}>
      <DrawerPrimitive side={edge} {...props} />
    </DrawerContext>
  )
}

/** ui-sdk's handle, a control a person drags the drawer by (shadcn's DrawerSwipeHandle), drawn as the kit's grip. */
function DrawerSwipeHandle({ className, ...props }: Styled<ComponentProps<typeof DrawerHandlePrimitive>>) {
  return (
    <DrawerHandlePrimitive
      aria-label="Resize"
      className={cn(
        'my-(--space-8) h-4 w-14 cursor-grab justify-self-center border-0 bg-transparent p-0 active:cursor-grabbing',
        "before:mx-auto before:block before:h-1 before:w-10 before:rounded-pill before:bg-border before:content-['']",
        className,
      )}
      {...props}
    />
  )
}

function DrawerOverlay({
  className,
  ...props
}: Styled<ComponentProps<typeof DrawerBackdropPrimitive>>) {
  return (
    <DrawerBackdropPrimitive
      className={cn(
        // The drawer sets its opacity as it slides (--drawer-dim): only the look is drawn here.
        'fixed inset-0 m-0 h-auto max-h-none w-auto max-w-none border-0 p-0 bg-overlay backdrop-blur-kit',
        className,
      )}
      {...props}
    />
  )
}

type DrawerContentProps = Omit<
  Styled<ComponentProps<typeof DrawerContentPrimitive>>,
  'children'
> & {
  children?: ReactNode
  /** The gap between its parts in px, in place of its 24px. */
  gap?: Gap
  /** `none`: flush, for a header, a scrolling body and a footer that pad themselves. */
  /**
   * `panel`: a short panel of figures and its actions (board G27's price detail). On a computer a 560px column with 16px
   * between its parts; on a phone flush, each part with its own 16px, and the actions under a rule.
   */
  padding?: 'default' | 'none' | 'panel'
  /** `card`: the card's fill instead of the popover's. */
  surface?: 'popover' | 'card'
  /** `overlay`: the grip lies over the first part (a picture at the top), 8px from the top, instead of taking a row. */
  grip?: 'default' | 'overlay'
  /** `full`: 94% of the screen whatever it holds, its header over a rule, for a list one searches (board C23 on a phone). */
  size?: 'default' | 'full'
}

function DrawerContent({ className, children, gap, padding = 'default', surface = 'popover', grip = 'default', size = 'default', ...props }: DrawerContentProps) {
  const { swipeDirection, modal, showSwipeHandle } = use(DrawerContext)
  return (
    <>
      {/* As shadcn's: a drawer that isn't modal leaves the page undimmed. */}
      {modal !== false && <DrawerOverlay />}
      <DrawerContentPrimitive
        data-swipe-direction={swipeDirection}
        data-padding={padding}
        data-swipe-axis={swipeDirection === 'up' || swipeDirection === 'down' ? 'y' : 'x'}
        className={cn(
          // From the bottom (the default): the screen's width, its side padding a share of it past 560px.
          'c-drawer grid max-h-[85dvh] w-full gap-6 overflow-y-auto px-[max(var(--space-24),(100%_-_560px)_/_2)] pt-2 pb-8',
          'rounded-t-(--radius-feature) border-0 border-t border-halo bg-popover text-body text-foreground shadow-popup',
          'data-[side=top]:rounded-tl-none data-[side=top]:rounded-tr-none data-[side=top]:rounded-b-(--radius-feature) data-[side=top]:border-t-0 data-[side=top]:border-b data-[side=top]:pt-8 data-[side=top]:pb-2',
          // Beside the page, a column the screen's height (a grid that tall would stretch its rows, and a button
          // with them): a plain inset, and the border and round corners on the edge that faces the page.
          'data-[side=left]:flex data-[side=left]:h-full data-[side=left]:max-h-none data-[side=left]:w-[min(400px,calc(100vw_-_var(--space-48)))] data-[side=left]:flex-col data-[side=left]:border-t-0 data-[side=left]:p-6',
          'data-[side=right]:flex data-[side=right]:h-full data-[side=right]:max-h-none data-[side=right]:w-[min(400px,calc(100vw_-_var(--space-48)))] data-[side=right]:flex-col data-[side=right]:border-t-0 data-[side=right]:p-6',
          'data-[side=left]:[&>.c-drawer-footer]:mt-auto data-[side=right]:[&>.c-drawer-footer]:mt-auto',
          'data-[side=right]:rounded-tr-none data-[side=right]:rounded-bl-(--radius-feature) data-[side=right]:border-l',
          'data-[side=left]:rounded-tl-none data-[side=left]:rounded-br-(--radius-feature) data-[side=left]:border-r',
          drawerMotion,
          padding === 'none' && 'gap-0 p-0 data-[side=top]:p-0 data-[side=left]:p-0 data-[side=right]:p-0',
          padding === 'panel' && 'gap-4 border-t-0 md:[&>.c-drawer-grip]:-mb-2 max-md:max-h-[88dvh] max-md:gap-0 max-md:p-0',
          surface === 'card' && 'bg-(--card)',
          grip === 'overlay' && 'relative [&>.c-drawer-grip]:absolute [&>.c-drawer-grip]:top-(--space-8) [&>.c-drawer-grip]:left-1/2 [&>.c-drawer-grip]:z-1 [&>.c-drawer-grip]:m-0 [&>.c-drawer-grip]:[translate:-50%_0]',
          size === 'full' && 'flex h-[94dvh] max-h-none flex-col max-md:max-h-none [&>.c-drawer-grip]:flex-none [&>.c-drawer-grip]:self-center [&>.c-drawer-header]:flex-none [&>.c-drawer-header]:border-b [&>.c-drawer-header]:border-border',
          gap !== undefined && gapClass[gap],
          className,
        )}
        {...props}
      >
        {/* The grip it's pulled by: at the bottom of a drawer from the top, and none beside the page, which is pulled
            sideways. */}
        {showSwipeHandle && (
          <div
            className="c-drawer-grip my-(--space-8) h-1 w-10 justify-self-center rounded-pill bg-border [.c-drawer[data-side=top]>&]:order-99 [.c-drawer[data-side=left]>&]:hidden [.c-drawer[data-side=right]>&]:hidden transition-[width,background-color] duration-[calc(380ms*var(--motion-speed))] ease-glide in-data-[padding=panel]:bg-border-strong max-md:in-data-[padding=panel]:w-9 in-data-dragging:w-16 in-data-dragging:bg-muted-foreground motion-reduce:transition-none"
            data-grip=""
            aria-hidden="true"
          />
        )}
        {children}
      </DrawerContentPrimitive>
    </>
  )
}

// As shadcn's: centred when it slides up or down, aligned to the start beside the page.
// In a `panel` drawer: centred on a computer; on a phone the title at the start and, with a `closeLabel`, a cross at the
// end (a phone has no Esc, and no wide backdrop to press).
function DrawerHeader({ className, closeLabel, children, ...props }: ComponentProps<'div'> & { closeLabel?: string }) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        'c-drawer-header grid gap-2 text-start [.c-drawer:is([data-side=top],[data-side=bottom])_&]:text-center',
        'in-data-[padding=panel]:pt-2 max-md:in-data-[padding=panel]:flex max-md:in-data-[padding=panel]:items-center max-md:in-data-[padding=panel]:justify-between max-md:in-data-[padding=panel]:ps-4 max-md:in-data-[padding=panel]:pe-3 max-md:in-data-[padding=panel]:pt-0.5 max-md:in-data-[padding=panel]:pb-2.5',
        className,
      )}
      {...props}
    >
      {children}
      {closeLabel ? (
        <DrawerClose aria-label={closeLabel} className={cn(buttonClass({ variant: 'ghost', size: 'touch' }), 'md:hidden')}>
          <Icon name="x" />
        </DrawerClose>
      ) : null}
    </div>
  )
}

function DrawerBody({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('c-drawer-body flex flex-wrap items-center justify-center gap-6 py-4', className)} {...props} />
}

function DrawerFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="drawer-footer" className={cn('c-drawer-footer grid gap-2 max-md:in-data-[padding=panel]:border-t max-md:in-data-[padding=panel]:border-border max-md:in-data-[padding=panel]:px-4 max-md:in-data-[padding=panel]:pt-3 max-md:in-data-[padding=panel]:pb-7', className)} {...props} />
}

/** `sm`: the heading-sm role at the subheading's size (18px in most designs), for a panel's title beside its actions. `panel`: 17px, medium, the title of a `panel` drawer. */
function DrawerTitle({
  className,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof DrawerTitlePrimitive>> & { size?: 'default' | 'sm' | 'panel' }) {
  return (
    <DrawerTitlePrimitive
      className={cn(
        size === 'panel'
          ? 'text-crumb font-medium leading-normal'
          : size === 'sm'
          ? 'text-(length:--text-subheading) font-(--font-weight-heading-sm) leading-(--leading-heading-sm) tracking-(--tracking-heading-sm)'
          : 'subheading',
        className,
      )}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: Styled<ComponentProps<typeof DrawerDescriptionPrimitive>>) {
  return (
    <DrawerDescriptionPrimitive
      className={cn('text-sm leading-body text-muted-foreground', className)}
      {...props}
    />
  )
}

export type { DrawerContentProps, DrawerProps }
export {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerSwipeHandle,
  DrawerTitle,
  DrawerTrigger,
}
