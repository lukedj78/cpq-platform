'use client'

import { type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { Icon } from '@cpq-platform/ui/components/icon'
import { Input } from '@cpq-platform/ui/components/input'
import { Separator } from '@cpq-platform/ui/components/separator'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@cpq-platform/ui/components/sheet'
import { SIDEBAR_COOKIE, type SidebarOptions, type SidebarState, sidebar } from '@cpq-platform/ui/components/sidebar-primitive'
import { Skeleton } from '@cpq-platform/ui/components/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@cpq-platform/ui/components/tooltip'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
// A composable app sidebar, after shadcn's: three variants (sidebar, floating,
// inset), three ways to collapse (offcanvas, icon, none), a rail that folds it,
// tooltips when only icons show, and a sheet on small screens. Behavior lives
// in sidebar-primitive.ts; colors, type and radii come from the theme tokens.
import {
  CollapsiblePanel,
  Collapsible as CollapsibleRoot,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible'
import { type PrimitiveHandle, usePart, usePrimitive } from '@ui-sdk/react/primitive'
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  isValidElement,
  type ReactNode,
  type TransitionEvent,
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

type SidebarSide = 'left' | 'right'
type SidebarVariant = 'sidebar' | 'floating' | 'inset'
type SidebarCollapsible = 'offcanvas' | 'icon' | 'none'

const MOBILE_QUERY = '(max-width: 767px)'

// --- Classes ---------------------------------------------------------------------
// Each `c-sidebar…` name stays as a hook: blocks and the site restyle the sidebar by them. A rule that depends on
// the sidebar's state is written with the same selector it had in CSS (`[.c-sidebar[data-collapsible=icon]_&]`), so
// it outweighs the part's own rule as it did. After Keyframery's sidebar, the width moves in 420ms on the out curve
// and folds in 340ms (--sidebar-move, set on the panel), and everything inside that moves with it keeps its pace.

// The app shell. Inset, the sidebar sits on a faint tint of the text color and the page is a card in the canvas
// color, so they part in every design. The tint and the card's fill outweighed the site shell's `background: none`
// (site/app.css), so they keep `!`. A sidebar that slides off canvas never makes the page scroll sideways.
const wrapperClass =
  'c-sidebar-wrapper group/sidebar-wrapper [--sidebar-width-icon:52px] [--sidebar-width-mobile:18rem] flex w-full min-h-[var(--sidebar-height,100svh)] overflow-x-clip bg-(--background) text-foreground md:has-[>.c-sidebar[data-variant=inset]]:bg-accent!'

// The gap the sidebar takes in the layout; its width animates. A header above it (shadcn's sidebar-16) sets
// --sidebar-top: the sidebar starts under it. The server can't know the screen, so it renders the desktop sidebar;
// on a phone the sheet replaces it once the page runs: hidden until then, so it never flashes.
const panelClass = [
  'c-sidebar [--sidebar-inner:var(--sidebar-width)] [--sidebar-pad:0px] sticky top-[var(--sidebar-top,0px)] flex-none h-[calc(var(--sidebar-height,100svh)_-_var(--sidebar-top,0px))] w-[calc(var(--sidebar-inner)_+_2*var(--sidebar-pad))]',
  'data-[side=right]:order-2 data-[variant=floating]:[--sidebar-pad:var(--space-8)] data-[variant=inset]:[--sidebar-pad:var(--space-8)] data-[collapsible=icon]:[--sidebar-inner:var(--sidebar-width-icon)] data-[collapsible=offcanvas]:w-0',
  '[--sidebar-move:calc(420ms*var(--motion-speed))] data-[state=collapsed]:[--sidebar-move:calc(340ms*var(--motion-speed))] transition-[width] duration-(--sidebar-move) ease-out motion-reduce:transition-none',
  'max-md:[.c-sidebar-wrapper:not([data-mobile])_&]:hidden',
].join(' ')

// The panel itself. It stays its full width when it slides off canvas; off canvas it slides out, then leaves the
// tab order and the accessibility tree. In the mobile sheet it fills the sheet.
const innerClass = [
  'c-sidebar-inner absolute inset-y-(--sidebar-pad) start-(--sidebar-pad) z-1 flex flex-col box-border w-(--sidebar-inner) bg-(--card) text-foreground',
  '[transition:width_var(--sidebar-move)_var(--ease-out),transform_var(--sidebar-move)_var(--ease-out),visibility_0s_linear] motion-reduce:transition-none!',
  '[.c-sidebar[data-side=right]_&]:start-auto [.c-sidebar[data-side=right]_&]:end-(--sidebar-pad)',
  '[.c-sidebar[data-variant=sidebar][data-side=left]_&]:border-e [.c-sidebar[data-variant=sidebar][data-side=left]_&]:border-e-border-muted [.c-sidebar[data-variant=sidebar][data-side=right]_&]:border-s [.c-sidebar[data-variant=sidebar][data-side=right]_&]:border-s-border-muted',
  '[.c-sidebar[data-variant=floating]_&]:border [.c-sidebar[data-variant=floating]_&]:border-halo [.c-sidebar[data-variant=floating]_&]:rounded-surface [.c-sidebar[data-variant=floating]_&]:[box-shadow:var(--shadow-glow)] [.c-sidebar[data-variant=inset]_&]:bg-transparent',
  '[.c-sidebar[data-collapsible=offcanvas]_&]:[transform:translateX(calc(-100%_-_2*var(--sidebar-pad)))] [.c-sidebar[data-collapsible=offcanvas]_&]:invisible [.c-sidebar[data-collapsible=offcanvas]_&]:[transition:width_var(--sidebar-move)_var(--ease-out),transform_var(--sidebar-move)_var(--ease-out),visibility_0s_linear_var(--sidebar-move)]',
  '[.c-sidebar[data-collapsible=offcanvas][data-side=right]_&]:[transform:translateX(calc(100%_+_2*var(--sidebar-pad)))]',
  'data-mobile:static data-mobile:w-full data-mobile:h-full data-mobile:bg-transparent',
  '[.c-sidebar[data-surface=background]>&]:bg-(--background)',
].join(' ')

// The sheet outweighed the Sheet's own padding, gap, fill and width (at every width, so its phone padding too).
const sheetClass =
  'gap-0 p-0 max-[480px]:p-0 bg-(--card) data-[side=left]:w-(--sidebar-width-mobile) data-[side=right]:w-(--sidebar-width-mobile)'

// After Keyframery's trigger: a press goes to 0.9 in 100ms (the button springs it back in 260ms on the bounce curve).
// Its panel icon points at the side the sidebar is on, like shadcn's rotate-180.
const triggerClass =
  'not-data-disabled:not-data-pending:active:scale-[0.9] not-data-disabled:not-data-pending:active:[--press-time:calc(100ms*var(--motion-speed))] data-[side=right]:[&>svg]:[transform:scaleX(-1)]'

// The rail: a thin strip on the edge that folds the sidebar with a click. Collapsed, it waits at the page edge to
// bring the sidebar back. Its line comes in 150ms.
const railClass = [
  'absolute inset-y-0 -end-2 z-2 w-4 p-0 border-0 bg-transparent cursor-pointer outline-none visible',
  "after:absolute after:inset-y-0 after:start-[calc(50%_-_1px)] after:w-0.5 after:bg-transparent after:content-[''] hover:after:bg-border",
  'after:transition-[background-color] after:duration-[calc(150ms*var(--motion-speed))] after:ease-out motion-reduce:after:transition-none',
  '[.c-sidebar[data-side=right]_&]:start-[-8px] [.c-sidebar[data-side=right]_&]:end-auto [.c-sidebar[data-collapsible=offcanvas]_&]:end-[calc(-16px_-_2*var(--sidebar-pad))]',
  '[.c-sidebar[data-collapsible=offcanvas][data-side=right]_&]:start-[calc(-16px_-_2*var(--sidebar-pad))] [.c-sidebar[data-collapsible=offcanvas][data-side=right]_&]:end-auto',
].join(' ')

// The main area beside it. Inset turns it into a card, lifted off the tint like shadcn's shadow-sm, in each
// design's own shadow; clip, not hidden, keeps an opaque header sticky without squaring the corners off.
const insetClass = [
  'c-sidebar-inset relative flex flex-1 flex-col min-w-0 bg-(--background)',
  'md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset])>&]:m-(--space-8) md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset])>&]:border md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset])>&]:border-halo md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset])>&]:rounded-surface',
  'md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset])>&]:bg-(--background)! md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset])>&]:overflow-clip',
  // Only from 768px up: on a phone the sidebar is a sheet, but the server's page still holds the computer's one until
  // it is hydrated, and the panel would be framed and then jump.
  // On a computer the inset panel is the window's height, as on the boards: a long page scrolls inside it.
  'md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset])>&]:h-[calc(var(--sidebar-height,100svh)-var(--space-8)*2)]',
  'md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset][data-side=left]:not([data-collapsible=offcanvas]))>&]:ms-0 md:[.c-sidebar-wrapper:has(>.c-sidebar[data-variant=inset][data-side=right]:not([data-collapsible=offcanvas]))>&]:me-0',
].join(' ')

// The boards' sidebar: 14px round its content (8px of inset plus 6px), 10px between its parts.
const headerClass = 'flex flex-col gap-2.5 px-1.5 pt-1.5'
const footerClass = 'flex flex-col gap-2.5 px-1.5 pb-1.5'
// After Keyframery's: the selection is one shape that glides to the chosen item (260ms on the glide curve), a ::before
// anchored to it. The key item is the innermost chosen one: a parent whose sub-item is chosen keeps its own fill, and
// a chosen sub-item folded out of sight hides the shape. Where anchors aren't supported, items keep their own fill.
// While the sidebar folds (data-moving on the panel) the shape doesn't glide: it stays on its item as that moves.
const contentClass = [
  'relative isolate flex flex-1 flex-col gap-2.5 px-1.5 py-2.5 min-h-0 overflow-x-hidden overflow-y-auto [.c-sidebar[data-collapsible=icon]_&]:overflow-hidden',
  '[anchor-scope:--kit-sidebar-item] [&_:is(.c-sidebar-menu-button[data-active]:not(.c-sidebar-menu-item:has(.c-sidebar-menu-sub-button[data-active])_*),.c-sidebar-menu-sub-button[data-active])]:[anchor-name:--kit-sidebar-item] supports-[anchor-name:--kit-sidebar-item]:[&_:is(.c-sidebar-menu-button[data-active]:not(.c-sidebar-menu-item:has(.c-sidebar-menu-sub-button[data-active])_*),.c-sidebar-menu-sub-button[data-active])]:bg-transparent',
  "before:content-[''] before:pointer-events-none before:absolute before:-z-1 before:rounded-lg before:bg-(--sidebar-active) before:opacity-0",
  'before:[position-anchor:--kit-sidebar-item] before:top-[anchor(top)] before:right-[anchor(right)] before:bottom-[anchor(bottom)] before:left-[anchor(left)]',
  'before:[transition:top_calc(260ms*var(--motion-speed))_var(--ease-glide),right_calc(260ms*var(--motion-speed))_var(--ease-glide),bottom_calc(260ms*var(--motion-speed))_var(--ease-glide),left_calc(260ms*var(--motion-speed))_var(--ease-glide),opacity_calc(160ms*var(--motion-speed))_var(--ease-out)] motion-reduce:before:transition-none!',
  '[.c-sidebar[data-moving]_&]:before:transition-none!',
  'supports-[anchor-name:--kit-sidebar-item]:has-[:is(.c-sidebar-menu-button,.c-sidebar-menu-sub-button)[data-active]]:before:opacity-100 [&:has([hidden]_.c-sidebar-menu-sub-button[data-active])]:before:opacity-0!',
].join(' ')
const groupClass = 'c-sidebar-group relative flex min-w-0 flex-col gap-0.5 p-0'
const separatorClass = 'w-auto! flex-none mx-(--space-8)'
// The Input's leading goes after the size, which would drop it.
const inputClassName = 'min-h-8 text-sm leading-label'

// After Keyframery's: folding to icons, the label slides up and away in 140ms, fading out of a 3px blur 4px to the
// side; it comes back in 300ms. It no longer catches the pointer while it's gone.
const groupLabelClass = [
  'flex flex-none items-center px-2.5 pt-0.5 pb-1 leading-body overflow-hidden whitespace-nowrap text-muted-foreground text-caption font-label tracking-(--tracking-label) [text-transform:var(--label-transform)]',
  '[transition:margin_var(--sidebar-move,0s)_var(--ease-out),opacity_calc(300ms*var(--motion-speed))_var(--ease-out),filter_calc(300ms*var(--motion-speed))_var(--ease-out),translate_calc(300ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none!',
  '[.c-sidebar[data-collapsible=icon]_&]:-mt-8 [.c-sidebar[data-collapsible=icon]_&]:opacity-0 [.c-sidebar[data-collapsible=icon]_&]:blur-[3px] [.c-sidebar[data-collapsible=icon]_&]:-translate-x-1 [.c-sidebar[data-collapsible=icon]_&]:pointer-events-none',
  '[.c-sidebar[data-collapsible=icon]_&]:[transition-duration:var(--sidebar-move),calc(140ms*var(--motion-speed)),calc(140ms*var(--motion-speed)),calc(140ms*var(--motion-speed))]',
].join(' ')

// The small square buttons on a group's or an item's end. Colours and the show-on-hover fade in 150ms.
const actionBase = [
  'absolute grid size-6 place-items-center p-0 border-0 rounded-[var(--radius-sm)] bg-transparent text-muted-foreground cursor-pointer outline-none',
  '[&_svg]:size-4 [&_svg]:[--icon-size:16px] hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring) focus-visible:-outline-offset-2',
  'transition-[color,background-color,opacity] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
  '[.c-sidebar[data-collapsible=icon]_&]:hidden',
].join(' ')
const groupActionClass = `${actionBase} top-[calc(var(--space-8)_+_4px)] end-[calc(var(--space-8)_+_4px)]`
const menuActionClass = `c-sidebar-menu-action ${actionBase} top-1 end-1 data-show-on-hover:opacity-0 [.c-sidebar-menu-item:is(:hover,:focus-within)>&[data-show-on-hover]]:opacity-100 data-show-on-hover:data-open:opacity-100`

const menuClass = 'm-0 flex min-w-0 list-none flex-col gap-0.5 p-0'
const menuItemClass = 'c-sidebar-menu-item group/menu-item relative'
// An inline indent: its padding stays on the left, as it always was.
const menuSubClass =
  'c-sidebar-menu-sub my-0 me-0 ms-[15px] flex min-w-0 list-none flex-col gap-0.5 pt-0.5 pr-0 pb-0.5 pl-2.5 border-s border-border-muted [.c-sidebar[data-collapsible=icon]_&]:hidden'

// An item and a sub-item: the label is the span that isn't decorative or an avatar; it truncates.
// After Keyframery's: colours in 150ms; a press goes to 0.97 in 100ms and springs back in 260ms on the bounce curve.
const itemBase = [
  'flex items-center gap-2.5 box-border w-full px-2.5 overflow-hidden border-0 rounded-lg bg-transparent text-ink-soft',
  '[font-family:inherit] [font-style:inherit] text-sm font-regular leading-label text-start no-underline cursor-pointer outline-none',
  // The label takes the room and truncates; an avatar or a badge beside it (the footer's «In arrivo») keeps its own width.
  '[&>svg]:flex-none [&>svg]:size-4.5 [&>svg]:[--icon-size:18px] [&>svg]:text-current [&>span:not([aria-hidden=true],.c-avatar,.c-badge)]:flex-1 [&>span:not([aria-hidden=true],.c-avatar,.c-badge)]:min-w-0 [&>span:not([aria-hidden=true],.c-avatar,.c-badge)]:truncate',
  'not-data-active:not-aria-disabled:hover:bg-accent focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring) focus-visible:-outline-offset-2',
  'data-active:bg-(--sidebar-active) data-active:text-foreground data-active:font-label',
  // aria-disabled: a section that isn't there yet keeps its tooltip but reads as off: faded, no hover fill.
  'aria-disabled:cursor-not-allowed aria-disabled:opacity-50 disabled:opacity-50 disabled:pointer-events-none',
  '[--sidebar-press:calc(260ms*var(--motion-speed))] active:[--sidebar-press:calc(100ms*var(--motion-speed))] active:scale-[0.97]',
].join(' ')

// The width and padding fold with the sidebar, at its pace. Icon only, it's a square that shows the icon (a large
// item's logo or avatar, up to 32px, centered); the label steps out of sight and stays the item's name, and a trailing
// chevron goes, as it would push the icon off center. After Keyframery's, the label comes back 140ms after the
// sidebar starts to open, sliding 4px in out of a 3px blur in 320ms on the glide curve.
const menuButtonClass = [
  `c-sidebar-menu-button peer/menu-button ${itemBase} min-h-8.5 py-1.5`,
  '[transition:width_var(--sidebar-move,0s)_var(--ease-out),padding_var(--sidebar-move,0s)_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),background-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_var(--sidebar-press)_var(--ease-bounce)] motion-reduce:transition-none!',
  // card: the boards' eve card at the sidebar's foot, 44px, the label's type in the ink, a little lifted.
  'data-[size=card]:min-h-11 data-[size=card]:px-3 data-[size=card]:text-label data-[size=card]:font-label data-[size=card]:text-foreground data-[size=card]:shadow-xs',
  'data-[size=sm]:min-h-7 data-[size=sm]:text-caption data-[size=lg]:min-h-12 data-[size=lg]:px-2 data-[size=lg]:text-foreground data-[size=lg]:[&>svg]:size-4 data-[size=lg]:[&>svg]:[--icon-size:16px]',
  'data-[size=entry]:grid data-[size=entry]:gap-0.5 data-[size=entry]:h-auto data-[size=entry]:min-h-0 data-[size=entry]:py-2.5 data-[size=entry]:px-3 data-[size=entry]:whitespace-normal',
  '[.c-sidebar-menu-item:has(>.c-sidebar-menu-action,>.c-sidebar-menu-badge)>&]:pe-9',
  '[.c-sidebar[data-collapsible=icon]_&.c-sidebar-menu-button]:justify-center [.c-sidebar[data-collapsible=icon]_&.c-sidebar-menu-button]:w-9 [.c-sidebar[data-collapsible=icon]_&.c-sidebar-menu-button]:min-h-9 [.c-sidebar[data-collapsible=icon]_&.c-sidebar-menu-button]:p-2.5',
  '[.c-sidebar[data-collapsible=icon]_&.c-sidebar-menu-button[data-size=lg]]:p-0.5 [.c-sidebar[data-collapsible=icon]_&>svg:not(:first-child)]:hidden',
  '[&>span:not([aria-hidden=true],.c-avatar)]:[transition:opacity_calc(320ms*var(--motion-speed))_var(--ease-glide)_calc(140ms*var(--motion-speed)),filter_calc(320ms*var(--motion-speed))_var(--ease-glide)_calc(140ms*var(--motion-speed)),translate_calc(320ms*var(--motion-speed))_var(--ease-glide)_calc(140ms*var(--motion-speed))] motion-reduce:[&>span:not([aria-hidden=true],.c-avatar)]:transition-none!',
  '[.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:absolute [.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:flex-none [.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:size-px [.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:overflow-hidden [.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:[clip-path:inset(50%)] [.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:whitespace-nowrap',
  '[.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:opacity-0 [.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:blur-[3px] [.c-sidebar[data-collapsible=icon]_&>span:not([aria-hidden=true],.c-avatar)]:-translate-x-1',
].join(' ')

const menuSubButtonClass = [
  `c-sidebar-menu-sub-button ${itemBase} min-h-7 py-1`,
  '[transition:color_calc(150ms*var(--motion-speed))_var(--ease-out),background-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_var(--sidebar-press)_var(--ease-bounce)] motion-reduce:transition-none!',
  'data-[size=sm]:text-caption',
].join(' ')

// After Keyframery's: icon only, the count shrinks to half and fades in 120ms; it comes back in 260ms on the bounce
// curve. It's hidden (not shown) meanwhile, so it leaves the accessibility tree as before.
const menuBadgeClass = [
  // The boards' count: mono 11px in a white chip with the line's edge.
  'c-sidebar-menu-badge absolute top-[7px] end-2.5 flex items-center justify-center min-w-5 h-5 px-1.5 py-0 box-border rounded-md border border-border bg-background text-muted-foreground font-mono text-mono-label font-label tabular-nums pointer-events-none',
  '[transition:opacity_calc(260ms*var(--motion-speed))_var(--ease-bounce),scale_calc(260ms*var(--motion-speed))_var(--ease-bounce),visibility_0s_linear] motion-reduce:transition-none!',
  '[.c-sidebar[data-collapsible=icon]_&]:invisible [.c-sidebar[data-collapsible=icon]_&]:opacity-0 [.c-sidebar[data-collapsible=icon]_&]:scale-50',
  '[.c-sidebar[data-collapsible=icon]_&]:[transition:opacity_calc(120ms*var(--motion-speed))_var(--ease-bounce),scale_calc(120ms*var(--motion-speed))_var(--ease-bounce),visibility_0s_linear_calc(120ms*var(--motion-speed))]',
].join(' ')

const menuSkeletonClass = 'flex h-8 items-center gap-(--space-8) py-0 px-(--space-8)'

// Opening, the chevron turns in 260ms on the glide curve.
const chevronClass =
  'ms-auto transition-[rotate] duration-[calc(260ms*var(--motion-speed))] ease-glide motion-reduce:transition-none [[data-open]>&]:rotate-90'

// --- Mobile ----------------------------------------------------------------

function subscribeMobile(listener: () => void) {
  const query = window.matchMedia(MOBILE_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** Whether the viewport is below the mobile breakpoint, where the sidebar becomes a sheet. */
function useIsMobile() {
  return useSyncExternalStore(
    subscribeMobile,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  )
}

// --- Provider and hook -------------------------------------------------------

type SidebarHandle = PrimitiveHandle<typeof sidebar>
type SidebarContextValue = { handle: SidebarHandle; isMobile: boolean }
const SidebarContext = createContext<SidebarContextValue | null>(null)

type PanelContextValue = { side: SidebarSide; collapsible: SidebarCollapsible }
const PanelContext = createContext<PanelContextValue>({ side: 'left', collapsible: 'offcanvas' })

function useSidebarContext() {
  const context = use(SidebarContext)
  if (!context) throw new Error('Sidebar parts must be inside a SidebarProvider.')
  return context
}

/** The sidebar's state and the calls that change it, from anywhere inside SidebarProvider. */
function useSidebar() {
  const { handle, isMobile } = useSidebarContext()
  const read = () => {
    const state = handle.instance.get() as SidebarState
    return `${state.open}|${state.openMobile}|${state.width}`
  }
  const snapshot = useSyncExternalStore(handle.instance.subscribe, read, read)
  const [open, openMobile, width] = snapshot.split('|')
  // The same functions at every render, so an effect that depends on one does not run again when the state changes.
  const calls = useMemo(
    () => ({
      setOpen: (next: boolean) => handle.api.setOpen(next),
      setOpenMobile: (next: boolean) => handle.api.setOpenMobile(next),
      setWidth: (next: number) => handle.api.setWidth(next),
      toggleSidebar: () => handle.api.toggle(),
    }),
    [handle],
  )
  return {
    state: open === 'true' ? ('expanded' as const) : ('collapsed' as const),
    open: open === 'true',
    openMobile: openMobile === 'true',
    width: Number(width),
    isMobile,
    ...calls,
  }
}

type SidebarProviderProps = Omit<SidebarOptions, 'mobile'> &
  Omit<ComponentProps<'div'>, 'defaultValue' | 'onChange'> & {
    /** The cookie that remembers whether it's open, for the server to read. False turns it off. */
    cookie?: string | false
    /**
     * `none`: no fill of its own, the page's background shows (an inset sidebar keeps its tint). `console`: the
     * platform console's frame (wireframes P): the dark canvas round the page; give the Sidebar the `dark` class.
     */
    surface?: 'none' | 'console'
    /** Where the sidebar lives when it isn't the page's frame (see `layouts`). */
    layout?: SidebarLayout
    /**
     * `banner`: a 40px banner sits above the frame (48px on a phone, DESIGN.md banner-impersonation), so the frame
     * takes the rest of the window's height.
     */
    under?: 'banner'
  }

/**
 * `embedded`: a sidebar laid inside another surface (a card): it flows in place at its content's height, with no
 * fill or edge of its own. `menu`: embedded as a popover's menu, its groups parted by a hairline. `dialog`: in a
 * dialog; on a phone the list sits above the page in a short box, leaving room at its end for the close button.
 */
type SidebarLayout = 'embedded' | 'menu' | 'dialog'

const embedded =
  'block min-h-0 [&_.c-sidebar]:static! [&_.c-sidebar]:w-auto! [&_.c-sidebar]:h-auto! [&_.c-sidebar-inner]:static! [&_.c-sidebar-inner]:w-auto! [&_.c-sidebar-inner]:bg-transparent! [&_.c-sidebar[data-variant]>.c-sidebar-inner]:border-0!'

const layouts: Record<SidebarLayout, string> = {
  embedded,
  menu: cn(embedded, '[&_.c-sidebar-group+.c-sidebar-group]:border-t [&_.c-sidebar-group+.c-sidebar-group]:border-t-border-muted'),
  dialog:
    'max-md:flex-col max-md:[&_.c-sidebar]:w-full max-md:[&_.c-sidebar]:h-[11rem] max-md:[&_.c-sidebar]:border-b max-md:[&_.c-sidebar]:border-border-muted max-md:[&_.c-sidebar-inner]:w-full max-md:[&_.c-sidebar-inner]:pe-11 max-md:[&_.c-sidebar-inner]:box-border',
}

/** shadcn sets the width with style={{ '--sidebar-width': '350px' }}; read it as the starting width. */
function widthFromStyle(style: unknown) {
  const value = (style as Record<string, unknown> | undefined)?.['--sidebar-width']
  if (typeof value === 'number') return value
  const match = typeof value === 'string' ? value.trim().match(/^(\d+(?:\.\d+)?)(px|rem)$/) : null
  return match ? Number(match[1]) * (match[2] === 'rem' ? 16 : 1) : undefined
}

/** The surface as a data attribute, which the console's tokens in globals.css read (DESIGN.md sidebar-console). */
const surfaceData = (surface: string | undefined): Record<string, string | undefined> => ({ 'data-sidebar-surface': surface })

function SidebarProvider({
  open,
  defaultOpen,
  onOpenChange,
  openMobile,
  onOpenMobileChange,
  width,
  defaultWidth,
  onWidthChange,
  minWidth,
  maxWidth,
  shortcut,
  cookie = SIDEBAR_COOKIE,
  surface,
  layout,
  under,
  className,
  children,
  ...props
}: SidebarProviderProps) {
  const isMobile = useIsMobile()
  const handle = usePrimitive(sidebar, {
    open,
    defaultOpen,
    onOpenChange: (next, details) => {
      if (cookie) {
        document.cookie = `${cookie}=${next}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`
      }
      onOpenChange?.(next, details)
    },
    openMobile,
    onOpenMobileChange,
    width,
    defaultWidth: defaultWidth ?? widthFromStyle(props.style),
    onWidthChange,
    minWidth,
    maxWidth,
    shortcut,
    mobile: isMobile,
  })
  const value = useMemo(() => ({ handle, isMobile }), [handle, isMobile])
  const root = usePart(
    handle,
    'root',
    {},
    { ...props, ...surfaceData(surface), className: cn(wrapperClass, surface === 'none' && 'bg-transparent', surface === 'console' && 'bg-(--dark-canvas)! md:has-[>.c-sidebar[data-variant=inset]]:bg-(--dark-canvas)! [&_[data-slot=sidebar-content]]:pt-3.5 [&_[data-slot=sidebar-footer]]:pb-2.5 [&>[data-slot=sidebar-inset]]:border-0!', under === 'banner' && '[--sidebar-height:calc(100svh-40px)] max-md:[--sidebar-height:calc(100svh-48px)]', layout && layouts[layout], className), children },
    'div',
  )
  return <SidebarContext value={value}>{root}</SidebarContext>
}

// --- The panel ---------------------------------------------------------------

type SidebarProps = ComponentProps<'div'> & {
  side?: SidebarSide
  variant?: SidebarVariant
  collapsible?: SidebarCollapsible
  /** `background`: the panel in the page's background, not the card's fill (a sidebar beside a page of cards). */
  surface?: 'background'
}

function Sidebar({
  side = 'left',
  variant = 'sidebar',
  collapsible = 'offcanvas',
  surface,
  className,
  children,
  'aria-label': label = 'Sidebar',
  ...rest
}: SidebarProps) {
  const props = { ...rest, 'data-surface': surface }
  const { handle, isMobile } = useSidebarContext()
  const panel = useMemo(() => ({ side, collapsible }), [side, collapsible])
  // The trigger lives outside the sidebar; it learns the side from the shared state. Only a
  // sidebar the trigger can fold reports it: a second one that never folds (shadcn's sidebar-15) doesn't.
  useLayoutEffect(() => {
    if (collapsible !== 'none') handle.api.setSide(side)
  }, [handle, side, collapsible])

  if (collapsible === 'none') {
    return (
      <PanelContext value={panel}>
        <div
          {...props}
          className={cn(panelClass, className)}
          data-slot="sidebar"
          data-side={side}
          data-variant={variant}
          data-state="expanded"
          data-collapsible=""
          data-static=""
        >
          <nav className={innerClass} aria-label={label} data-sidebar="sidebar" data-slot="sidebar-inner">
            {children}
          </nav>
        </div>
      </PanelContext>
    )
  }

  return (
    <PanelContext value={panel}>
      {isMobile ? (
        <MobileSidebar side={side} label={label}>
          {children}
        </MobileSidebar>
      ) : (
        <DesktopSidebar
          {...props}
          side={side}
          variant={variant}
          collapsible={collapsible}
          label={label}
          className={className}
        >
          {children}
        </DesktopSidebar>
      )}
    </PanelContext>
  )
}

function DesktopSidebar({
  side,
  variant,
  collapsible,
  label,
  className,
  children,
  ...props
}: ComponentProps<'div'> & {
  side: SidebarSide
  variant: SidebarVariant
  collapsible: SidebarCollapsible
  label: string
}) {
  const { handle } = useSidebarContext()
  const { open } = useSidebar()
  // While it folds or unfolds, the panel says so (data-moving), so the selection shape follows its item
  // frame by frame instead of gliding: a glide restarted on every frame of the fold stretched it over the
  // items around the chosen one, as if they were all chosen. It's set in the same render as the fold and
  // goes when the width's transition ends; if none starts (reduced motion), it goes at once.
  const [moving, setMoving] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  const [running, setRunning] = useState(false)
  if (wasOpen !== open) {
    setWasOpen(open)
    setMoving(true)
    setRunning(false)
  }
  useEffect(() => {
    if (!moving || running) return
    const timer = window.setTimeout(() => setMoving(false), 100)
    return () => window.clearTimeout(timer)
  }, [moving, running])
  // React leaves propertyName off transitionrun and transitioncancel, so it's read from the native event.
  const ownWidth = (event: TransitionEvent<HTMLDivElement>) =>
    event.target === event.currentTarget && event.nativeEvent.propertyName === 'width'
  return usePart(
    handle,
    'panel',
    {},
    {
      ...props,
      className: cn(panelClass, className),
      'data-side': side,
      'data-variant': variant,
      'data-collapsible': open ? '' : collapsible,
      'data-moving': moving ? '' : undefined,
      onTransitionRun: (event: TransitionEvent<HTMLDivElement>) => {
        props.onTransitionRun?.(event)
        if (ownWidth(event)) setRunning(true)
      },
      onTransitionEnd: (event: TransitionEvent<HTMLDivElement>) => {
        props.onTransitionEnd?.(event)
        if (ownWidth(event)) setMoving(false)
      },
      onTransitionCancel: (event: TransitionEvent<HTMLDivElement>) => {
        props.onTransitionCancel?.(event)
        // A fold turned around midway restarts the transition: wait for the new one.
        if (ownWidth(event)) setRunning(false)
      },
      children: (
        <nav className={innerClass} aria-label={label} data-sidebar="sidebar" data-slot="sidebar-inner">
          {children}
        </nav>
      ),
    } as ComponentProps<'div'>,
    'div',
  )
}

function MobileSidebar({
  side,
  label,
  children,
}: {
  side: SidebarSide
  label: string
  children?: ReactNode
}) {
  const { handle } = useSidebarContext()
  const { openMobile } = useSidebar()
  return (
    <Sheet
      side={side}
      open={openMobile}
      onOpenChange={(next) => handle.api.setOpenMobile(next)}
    >
      <SheetContent className={sheetClass} showCloseButton={false}>
        <SheetTitle className="sr-only">{label}</SheetTitle>
        <SheetDescription className="sr-only">Displays the sidebar.</SheetDescription>
        <nav className={innerClass} aria-label={label} data-sidebar="sidebar" data-slot="sidebar-inner" data-mobile="">
          {children}
        </nav>
      </SheetContent>
    </Sheet>
  )
}

// --- Trigger, rail and inset --------------------------------------------------

function PanelIcon() {
  return <Icon name="panel-left" />
}

function SidebarTrigger({
  className,
  children,
  variant = 'ghost',
  size = 'icon-sm',
  'aria-label': label = 'Toggle sidebar',
  ...props
}: ComponentProps<'button'> & {
  /** As shadcn's, a Button's: `ghost` by default. */
  variant?: ButtonVariant
  /** As shadcn's, a Button's: `icon-sm` by default. */
  size?: ButtonSize
}) {
  const { handle } = useSidebarContext()
  return usePart(
    handle,
    'trigger',
    {},
    {
      ...props,
            'aria-label': label,
      className: cn(buttonClass({ variant, size }), triggerClass, className),
      children: children ?? <PanelIcon />,
    },
    'button',
  )
}

/** A strip on the sidebar's edge that folds or unfolds it with a click. */
function SidebarRail({
  className,
  'aria-label': label = 'Toggle sidebar from the edge',
  title = label,
  ...props
}: ComponentProps<'button'>) {
  const { handle, isMobile } = useSidebarContext()
  const rail = usePart(
    handle,
    'rail',
    {},
    {
      ...props,
            'aria-label': label,
      title,
      className: cn(railClass, className),
    },
    'button',
  )
  return isMobile ? null : rail
}

/** `surface="none"`: no fill of its own, the page's background shows (an inset sidebar's page keeps its card). */
function SidebarInset({ surface, className, ...props }: ComponentProps<'main'> & { surface?: 'none' }) {
  return <main className={cn(insetClass, surface === 'none' && 'bg-transparent', className)} data-sidebar="inset" data-slot="sidebar-inset" {...props} />
}

// --- Layout pieces ------------------------------------------------------------

/** One of the sidebar's plain parts, drawn by the part's own function below. */
function piece(name: string, pieceClass: string, { className, ...props }: ComponentProps<'div'>) {
  return <div className={cn(pieceClass, className)} data-sidebar={name} data-slot={`sidebar-${name}`} {...props} />
}

/** `variant="bar"`: a bar as tall as the page's header (56px), its content centred, ruled under it. */
function SidebarHeader({ variant, ...props }: ComponentProps<'div'> & { variant?: 'bar' }) {
  return piece('header', cn(headerClass, variant === 'bar' && 'justify-center box-border min-h-14 py-1 border-b border-border-muted'), props)
}
function SidebarFooter(props: ComponentProps<'div'>) {
  return piece('footer', footerClass, props)
}
function SidebarContent(props: ComponentProps<'div'>) {
  return piece('content', contentClass, props)
}
function SidebarGroup(props: ComponentProps<'div'>) {
  return piece('group', groupClass, props)
}
function SidebarGroupContent(props: ComponentProps<'div'>) {
  return piece('group-content', '', props)
}

// As shadcn's: the kit's Separator, as wide as the sidebar less its margins.
function SidebarSeparator({ className, ...props }: ComponentProps<typeof Separator>) {
  // ui-sdk's Separator names its own slot; the render keeps shadcn's, sidebar-separator.
  return (
    <Separator
      className={cn(separatorClass, className)}
      data-sidebar="separator"
      render={(part) => <div {...part} data-slot="sidebar-separator" />}
      {...props}
    />
  )
}

function SidebarInput({ className, ...props }: ComponentProps<typeof Input>) {
  return <Input className={cn(inputClassName, className)} data-sidebar="input" data-slot="sidebar-input" {...props} />
}

/** `render` swaps the element, as in shadcn: `render={<CollapsibleTrigger />}` for a group that folds. */
function SidebarGroupLabel({ className, render, ...props }: ComponentProps<'div'> & { render?: RenderProp }) {
  return renderAs('div', render, {
    'data-sidebar': 'group-label',
    'data-slot': 'sidebar-group-label',
    className: cn(groupLabelClass, className),
    ...props,
  })
}

function SidebarGroupAction({ className, render, ...props }: ComponentProps<'button'> & { render?: RenderProp }) {
  return renderAs('button', render, {
    type: render ? undefined : 'button',
    'data-sidebar': 'group-action',
    'data-slot': 'sidebar-group-action',
    className: cn(groupActionClass, className),
    ...props,
  })
}

// --- Menus ---------------------------------------------------------------------

function SidebarMenu({ className, ...props }: ComponentProps<'ul'>) {
  return <ul className={cn(menuClass, className)} data-sidebar="menu" data-slot="sidebar-menu" {...props} />
}

function SidebarMenuItem({ className, ...props }: ComponentProps<'li'>) {
  return <li className={cn(menuItemClass, className)} data-sidebar="menu-item" data-slot="sidebar-menu-item" {...props} />
}

/** Whether the sidebar shows only icons right now, when labels move to tooltips. */
function useIconOnly() {
  const { isMobile } = useSidebarContext()
  const { open } = useSidebar()
  const { collapsible } = use(PanelContext)
  return !open && !isMobile && collapsible === 'icon'
}

/** On a phone, choosing a page closes the sheet, the way a menu closes on a choice. */
function useCloseOnChoose<E>(onClick?: (event: E) => void) {
  const { handle, isMobile } = useSidebarContext()
  return (event: E) => {
    onClick?.(event)
    if (isMobile) handle.api.setOpenMobile(false)
  }
}

/** `entry`: a list's entry of stacked lines (a message: who and when, its subject, a teaser), wrapping. */
type MenuButtonSize = 'default' | 'sm' | 'lg' | 'entry' | 'card'
type MenuButtonVariant = 'default' | 'outline'

// As shadcn's outline: the page's background inside a hairline ring, a little lifted from the sidebar.
const menuButtonOutlineClass = 'data-[variant=outline]:bg-(--background) data-[variant=outline]:ring-1 data-[variant=outline]:ring-border-muted data-[variant=outline]:shadow-xs'

type SidebarMenuButtonProps = Omit<ComponentProps<'button'>, 'type'> & {
  /** A link to the page; without it the item is a button. */
  href?: string
  /** The current page: drawn as selected and announced with aria-current. */
  isActive?: boolean
  /**
   * The label shown beside the icon when only icons show: words, or (as shadcn's) the TooltipContent's props,
   * `{ children: 'Inbox', hidden: … }`.
   */
  tooltip?: ReactNode | ComponentProps<typeof TooltipContent>
  size?: MenuButtonSize
  variant?: MenuButtonVariant
  /** Renders your own element, like a router's Link: `render={<Link href="/docs" />}`. */
  render?: RenderProp
}

/**
 * A sidebar item's look for another component's trigger, like a DropdownMenuTrigger
 * that opens a submenu (shadcn's sidebar-06): spread it on the trigger.
 */
function sidebarMenuButtonProps({
  size = 'default',
  variant = 'default',
  isActive,
  className,
}: { size?: MenuButtonSize; variant?: MenuButtonVariant; isActive?: boolean; className?: string } = {}) {
  return {
    className: cn(menuButtonClass, menuButtonOutlineClass, className),
    'data-sidebar': 'menu-button',
    'data-slot': 'sidebar-menu-button',
    'data-size': size,
    'data-variant': variant,
    'data-active': isActive ? '' : undefined,
  }
}

/** A tooltip given as words, or as the TooltipContent's props (shadcn's object form). */
function tooltipContentProps(tooltip: SidebarMenuButtonProps['tooltip']): ComponentProps<typeof TooltipContent> {
  const isProps = typeof tooltip === 'object' && tooltip !== null && !isValidElement(tooltip) && !Array.isArray(tooltip) && !(Symbol.iterator in tooltip)
  return isProps ? (tooltip as ComponentProps<typeof TooltipContent>) : { children: tooltip as ReactNode }
}

function SidebarMenuButton({
  href,
  render,
  isActive,
  tooltip,
  size = 'default',
  variant = 'default',
  className,
  children,
  onClick,
  ...props
}: SidebarMenuButtonProps) {
  const iconOnly = useIconOnly()
  const { side } = use(PanelContext)
  const choose = useCloseOnChoose(onClick)
  const shared = {
    ...props,
    onClick: choose,
    className: cn(menuButtonClass, menuButtonOutlineClass, className),
    'data-sidebar': 'menu-button',
    'data-slot': 'sidebar-menu-button',
    'data-size': size,
    'data-variant': variant,
    'data-active': isActive ? '' : undefined,
    'aria-current': isActive ? ('page' as const) : undefined,
  }
  const element = render ?? (href ? <a href={href} /> : <button type="button" />)

  if (!tooltip) {
    if (render) return renderAs('a', render, { ...shared, children })
    return href ? (
      <a href={href} {...(shared as unknown as ComponentProps<'a'>)}>
        {children}
      </a>
    ) : (
      <button type="button" {...shared}>
        {children}
      </button>
    )
  }
  return (
    // Not `disabled`: since ui-sdk 0.1.0-beta.25 a disabled tooltip joins the agent bridge with no actions, and the button
    // behind it can't be pressed by name. Cancelling the open (ui-sdk's own way, as for text that fits) keeps it pressable.
    <Tooltip
      onOpenChange={(open, details) => {
        if (open && !iconOnly) details.cancel()
      }}
    >
      <TooltipTrigger render={element} {...shared}>
        {children}
      </TooltipTrigger>
      <TooltipContent side={side === 'right' ? 'left' : 'right'} {...tooltipContentProps(tooltip)} />
    </Tooltip>
  )
}

function SidebarMenuAction({
  className,
  showOnHover,
  render,
  ...props
}: ComponentProps<'button'> & { showOnHover?: boolean; render?: RenderProp }) {
  return renderAs('button', render, {
    type: render ? undefined : 'button',
    'data-sidebar': 'menu-action',
    'data-slot': 'sidebar-menu-action',
    'data-show-on-hover': showOnHover ? '' : undefined,
    className: cn(menuActionClass, className),
    ...props,
  })
}

/**
 * A count or a mark beside a menu item. A plain span can't carry `aria-label` (ARIA prohibits naming a generic
 * element), so a label given here is read as hidden text in place of what the badge shows: "3 waiting" for "3",
 * "Researcher wrote: a message to read" for a dot.
 */
function SidebarMenuBadge({ className, children, 'aria-label': label, ...props }: ComponentProps<'span'>) {
  return (
    <span className={cn(menuBadgeClass, className)} data-sidebar="menu-badge" data-slot="sidebar-menu-badge" {...props}>
      {label ? (
        <>
          <span aria-hidden="true" className="contents">
            {children}
          </span>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        children
      )}
    </span>
  )
}

function SidebarMenuSkeleton({ className, showIcon, ...props }: ComponentProps<'div'> & { showIcon?: boolean }) {
  // A stable, varied width per instance, so a list of them doesn't look ruled.
  const [width] = useState(() => `${50 + Math.floor(Math.random() * 40)}%`)
  return (
    <div className={cn(menuSkeletonClass, className)} data-sidebar="menu-skeleton" data-slot="sidebar-menu-skeleton" {...props}>
      {showIcon && <Skeleton className="size-4 flex-none" />}
      <Skeleton shape="line" className="max-w-(--skeleton-width) flex-1" style={{ '--skeleton-width': width } as CSSProperties} />
    </div>
  )
}

function SidebarMenuSub({ className, ...props }: ComponentProps<'ul'>) {
  return <ul className={cn(menuSubClass, className)} data-sidebar="menu-sub" data-slot="sidebar-menu-sub" {...props} />
}

function SidebarMenuSubItem({ className, ...props }: ComponentProps<'li'>) {
  return <li className={cn('group/menu-sub-item relative', className)} data-sidebar="menu-sub-item" data-slot="sidebar-menu-sub-item" {...props} />
}

function SidebarMenuSubButton({
  href,
  render,
  isActive,
  size = 'md',
  className,
  onClick,
  ...props
}: Omit<ComponentProps<'button'>, 'type'> & {
  href?: string
  isActive?: boolean
  size?: 'sm' | 'md'
  /** Renders your own element, like a router's Link. */
  render?: RenderProp
}) {
  const choose = useCloseOnChoose(onClick)
  const shared = {
    onClick: choose,
    className: cn(menuSubButtonClass, className),
    'data-sidebar': 'menu-sub-button',
    'data-slot': 'sidebar-menu-sub-button',
    'data-size': size,
    'data-active': isActive ? '' : undefined,
    'aria-current': isActive ? ('page' as const) : undefined,
  }
  if (render) return renderAs('a', render, { ...props, ...shared })
  return href ? (
    <a href={href} {...(props as unknown as ComponentProps<'a'>)} {...(shared as unknown as ComponentProps<'a'>)} />
  ) : (
    <button type="button" {...props} {...shared} />
  )
}

function ChevronIcon() {
  return <Icon name="chevron-right" className={chevronClass} />
}

/**
 * A menu item that opens a submenu, like shadcn's Collapsible + SidebarMenuSub.
 * When only icons show, pressing it widens the sidebar and opens the submenu.
 */
// After Keyframery's: a submenu opens to its real height (380ms on the out curve, closes in 260ms) and its items rise
// in one after another, 8px out of a 4px blur, 40ms after it starts and 32ms apart; closing, they fade in 150ms.
const submenuPanelClass = [
  'overflow-hidden h-(--collapsible-panel-height)',
  // The items rise inside the clipped list, so the 8px they start below don't count in the height the panel measures
  // (it would end short, then jump).
  '[&>.c-sidebar-menu-sub]:overflow-clip',
  'transition-[height] duration-[calc(380ms*var(--motion-speed))] ease-out data-starting-style:h-0 data-ending-style:h-0 data-ending-style:duration-[calc(260ms*var(--motion-speed))]',
  '[&_.c-sidebar-menu-sub>*]:transition-[opacity,translate,filter] [&_.c-sidebar-menu-sub>*]:duration-[calc(420ms*var(--motion-speed))] [&_.c-sidebar-menu-sub>*]:ease-glide',
  '[&_.c-sidebar-menu-sub>*]:[transition-delay:calc(((min(sibling-index(),10)-1)*32ms+40ms)*var(--motion-speed))]',
  'data-starting-style:[&_.c-sidebar-menu-sub>*]:translate-y-2 data-starting-style:[&_.c-sidebar-menu-sub>*]:opacity-0 data-starting-style:[&_.c-sidebar-menu-sub>*]:blur-[4px] data-starting-style:[&_.c-sidebar-menu-sub>*]:transition-none',
  'data-ending-style:[&_.c-sidebar-menu-sub>*]:opacity-0 data-ending-style:[&_.c-sidebar-menu-sub>*]:blur-[4px] data-ending-style:[&_.c-sidebar-menu-sub>*]:duration-[calc(150ms*var(--motion-speed))] data-ending-style:[&_.c-sidebar-menu-sub>*]:ease-out data-ending-style:[&_.c-sidebar-menu-sub>*]:[transition-delay:0ms]',
  'motion-reduce:transition-none! motion-reduce:[&_.c-sidebar-menu-sub>*]:transition-none!',
].join(' ')

function SidebarMenuCollapsible({
  icon,
  label,
  isActive,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  icon?: ReactNode
  label: string
  isActive?: boolean
  /** Pass it to control the submenu. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
}) {
  const { handle } = useSidebarContext()
  const iconOnly = useIconOnly()
  const { side } = use(PanelContext)
  const [openState, setOpenState] = useState(defaultOpen)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => {
    setOpenState(next)
    onOpenChange?.(next)
  }

  return (
    <SidebarMenuItem>
      <CollapsibleRoot
        open={open}
        onOpenChange={(next) => {
          if (iconOnly) {
            handle.api.setOpen(true)
            setOpen(true)
            return
          }
          setOpen(next)
        }}
        className="c-sidebar-collapsible"
      >
        {/* The tooltip is there only on the rail, where the label is hidden: a disabled one still joins the agent
            bridge under the same name as the submenu, and an agent couldn't tell the two apart. */}
        {iconOnly ? (
          <Tooltip>
            <CollapsibleTrigger
              className={menuButtonClass}
              data-sidebar="menu-button" data-slot="sidebar-menu-button"
              data-size="default"
              data-active={isActive ? '' : undefined}
              render={(triggerProps) => <TooltipTrigger {...triggerProps} />}
            >
              {icon}
              <span>{label}</span>
              <ChevronIcon />
            </CollapsibleTrigger>
            <TooltipContent side={side === 'right' ? 'left' : 'right'}>{label}</TooltipContent>
          </Tooltip>
        ) : (
          <CollapsibleTrigger
            className={menuButtonClass}
            data-sidebar="menu-button" data-slot="sidebar-menu-button"
            data-size="default"
            data-active={isActive ? '' : undefined}
          >
            {icon}
            <span>{label}</span>
            <ChevronIcon />
          </CollapsibleTrigger>
        )}
        <CollapsiblePanel className={submenuPanelClass} hiddenUntilFound>
          <SidebarMenuSub>{children}</SidebarMenuSub>
        </CollapsiblePanel>
      </CollapsibleRoot>
    </SidebarMenuItem>
  )
}

export type { SidebarCollapsible, SidebarLayout, SidebarProps, SidebarProviderProps, SidebarSide, SidebarVariant }
export {
  groupLabelClass as sidebarGroupLabelClass,
  SIDEBAR_COOKIE,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuCollapsible,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  sidebarMenuButtonProps,
  useIsMobile,
  useSidebar,
}
