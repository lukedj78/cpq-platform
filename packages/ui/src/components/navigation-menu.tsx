'use client'

import { Icon } from '@cpq-platform/ui/components/icon'
import { popupGrow, popupSurface } from '@cpq-platform/ui/components/popup'
import { useSettled } from '@cpq-platform/ui/components/use-settled'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  NavigationMenuContent as NavigationMenuContentPrimitive,
  NavigationMenuIndicator as NavigationMenuIndicatorPrimitive,
  NavigationMenuItem as NavigationMenuItemPrimitive,
  NavigationMenuLinkIcon as NavigationMenuLinkIconPrimitive,
  NavigationMenuLink as NavigationMenuLinkPrimitive,
  NavigationMenuList as NavigationMenuListPrimitive,
  NavigationMenu as NavigationMenuPrimitive,
  NavigationMenuTrigger as NavigationMenuTriggerPrimitive,
  NavigationMenuViewport as NavigationMenuViewportPrimitive,
} from '@ui-sdk/react/navigation-menu'
import { type ComponentProps, type ReactNode, useSyncExternalStore } from 'react'

type Styled<T> = Omit<T, 'className'> & { className?: string }

function navigationMenuTriggerStyle({
  className,
}: { className?: string } = {}) {
  return cn(
    'c-navigation-menu-trigger group/nav-trigger inline-flex min-h-(--control-height) cursor-pointer items-center gap-1.5 border-0 px-4 py-2 whitespace-nowrap',
    'rounded-pill bg-transparent text-foreground [font-family:inherit] text-sm font-regular leading-label no-underline underline-offset-[0.3em]',
    'transition-[background-color,color] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
    'not-data-disabled:hover:underline data-open:not-data-current:bg-accent data-current:bg-selected data-current:text-selected-foreground',
    'data-disabled:cursor-not-allowed data-disabled:opacity-40',
    className,
  )
}

// A phone has no room beside a sidebar menu for its panel: there the panel opens below the trigger.
const NARROW = '(max-width: 639px)'
const subscribeNarrow = (onChange: () => void) => {
  const query = window.matchMedia(NARROW)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const useNarrow = () =>
  useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false)

function NavigationMenu<T extends string = string>({
  align = 'start',
  className,
  children,
  viewport = true,
  ...props
}: Omit<ComponentProps<typeof NavigationMenuPrimitive<T>>, 'className' | 'children'> & {
  className?: string
  children?: ReactNode
  viewport?: boolean
} & Pick<ComponentProps<typeof NavigationMenuViewportPrimitive>, 'align'>) {
  const narrow = useNarrow()
  const below = props.orientation === 'vertical' && narrow
  return (
    <NavigationMenuPrimitive
      className={cn('relative', className)}
      {...props}
    >
      {children}
      {viewport && <NavigationMenuViewport align={align} {...(below && { side: 'bottom' as const })} />}
    </NavigationMenuPrimitive>
  )
}

function NavigationMenuList({
  className,
  ...props
}: Styled<ComponentProps<typeof NavigationMenuListPrimitive>>) {
  return (
    <NavigationMenuListPrimitive
      className={cn('m-0 flex list-none flex-wrap items-center gap-2 p-0 data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch', className)}
      {...props}
    />
  )
}

function NavigationMenuItem({
  className,
  ...props
}: Styled<ComponentProps<typeof NavigationMenuItemPrimitive>>) {
  return (
    <NavigationMenuItemPrimitive
      className={cn(className)}
      {...props}
    />
  )
}

function NavigationMenuTrigger({
  className,
  children,
  ...props
}: Omit<
  ComponentProps<typeof NavigationMenuTriggerPrimitive>,
  'className' | 'children'
> & { className?: string; children?: ReactNode }) {
  return (
    <NavigationMenuTriggerPrimitive
      className={navigationMenuTriggerStyle({ className })}
      {...props}
    >
      {children}
      <Icon
        name="chevron-down"
        className={cn(
          // It turns on the motion style's move curve as the panel opens (460ms, Keyframery's).
          'size-3.5! flex-none text-muted-foreground transition-[rotate] duration-[calc(460ms*var(--motion-speed))] ease-glide motion-reduce:transition-none',
          'group-data-open/nav-trigger:rotate-180 group-data-current/nav-trigger:text-[color-mix(in_srgb,var(--selected-foreground)_62%,transparent)]',
        )}
      />
    </NavigationMenuTriggerPrimitive>
  )
}

function NavigationMenuContent({
  className,
  ...props
}: Styled<ComponentProps<typeof NavigationMenuContentPrimitive>>) {
  return (
    <NavigationMenuContentPrimitive
      className={cn(
        'w-[min(600px,calc(100vw-2*var(--space-24)))] p-2',
        '[&>ul]:m-0 [&>ul]:grid [&>ul]:list-none [&>ul]:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] [&>ul]:gap-0.5 [&>ul]:p-0',
        // Inside the viewport the panels stack, and the one you leave and the one you open slide past each other.
        'in-[.c-navigation-menu-viewport]:absolute in-[.c-navigation-menu-viewport]:start-0 in-[.c-navigation-menu-viewport]:top-0 in-[.c-navigation-menu-viewport]:max-h-(--available-height,var(--panel-height)) in-[.c-navigation-menu-viewport]:overflow-y-auto',
        // Switching panels, the new one comes in from 32px on its side out of a 6px blur, 460ms on the glide curve
        // (Keyframery's); the one you leave goes the other way in 200ms.
        'transition-[opacity,translate,filter] duration-[calc(460ms*var(--motion-speed))] ease-glide motion-reduce:transition-none',
        // Its links come in one after another as it opens, rising 8px out of a 4px blur (420ms on the glide curve, 32ms
        // apart), as a menu's rows do.
        '[&_li]:transition-[opacity,translate,filter] [&_li]:duration-[calc(420ms*var(--motion-speed))] [&_li]:ease-glide [&_li]:[transition-delay:calc((min(sibling-index(),8)-1)*32ms*var(--motion-speed))] motion-reduce:[&_li]:transition-none',
        'data-starting-style:[&_li]:translate-y-2 data-starting-style:[&_li]:opacity-0 data-starting-style:[&_li]:blur-[4px] data-starting-style:[&_li]:transition-none',
        'data-starting-style:opacity-0 data-starting-style:blur-[6px] data-ending-style:opacity-0 data-ending-style:blur-[2px] data-ending-style:duration-[calc(200ms*var(--motion-speed))] data-ending-style:ease-out',
        'data-[motion=from-end]:data-starting-style:translate-x-8 data-[motion=to-end]:data-ending-style:translate-x-8 data-[motion=from-start]:data-starting-style:-translate-x-8 data-[motion=to-start]:data-ending-style:-translate-x-8',
        'rtl:data-[motion=from-end]:data-starting-style:-translate-x-8 rtl:data-[motion=to-end]:data-ending-style:-translate-x-8 rtl:data-[motion=from-start]:data-starting-style:translate-x-8 rtl:data-[motion=to-start]:data-ending-style:translate-x-8',
        className,
      )}
      {...props}
    />
  )
}

// A link in a panel. With appearance="trigger" it is drawn as a top-level entry instead.
const linkClass = [
  'group/nav-link flex flex-col gap-0.5 px-3 py-2.5 rounded-[var(--radius-sm)] text-foreground text-sm font-control leading-label no-underline',
  'transition-[background-color,color] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
  '[&_.muted]:font-regular hover:bg-accent focus-visible:-outline-offset-2',
  'data-current:bg-selected data-current:text-selected-foreground data-current:[&_.muted]:text-[color-mix(in_srgb,var(--selected-foreground)_62%,transparent)]',
  'data-has-icon:flex-row data-has-icon:items-center data-has-icon:gap-2',
].join(' ')

function NavigationMenuLink({
  className,
  appearance = 'link',
  ...props
}: Styled<ComponentProps<typeof NavigationMenuLinkPrimitive>> & {
  /** `trigger` draws the link as a top-level entry (a pill like the triggers); `link` is a row inside a panel. */
  appearance?: 'link' | 'trigger'
}) {
  return (
    <NavigationMenuLinkPrimitive
      // shadcn draws a top-level link with className={navigationMenuTriggerStyle()}: that look replaces the row's.
      className={
        appearance === 'trigger' || className?.includes('c-navigation-menu-trigger')
          ? navigationMenuTriggerStyle({ className })
          : cn(linkClass, className)
      }
      {...props}
    />
  )
}

function NavigationMenuLinkIcon({
  className,
  ...props
}: Styled<ComponentProps<typeof NavigationMenuLinkIconPrimitive>>) {
  return (
    <NavigationMenuLinkIconPrimitive
      className={cn('inline-flex size-4 flex-none text-(--icon) group-data-current/nav-link:text-current [&_svg]:size-full', className)}
      {...props}
    />
  )
}

function NavigationMenuViewport({
  className,
  sideOffset = 8,
  align = 'start',
  alignOffset = 0,
  ...props
}: Styled<ComponentProps<typeof NavigationMenuViewportPrimitive>>) {
  return (
    <NavigationMenuViewportPrimitive
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      className={cn(
        'c-navigation-menu-viewport m-0 h-(--viewport-height) w-(--viewport-width) overflow-hidden p-0 [--panel-height:var(--available-height)]',
        popupSurface,
        // It grows like a menu, and follows the panel's size and the trigger's place in 440ms on the glide curve.
        popupGrow,
        '[transition:opacity_calc(380ms*var(--motion-speed))_var(--ease-glide),scale_calc(380ms*var(--motion-speed))_var(--ease-glide),translate_calc(380ms*var(--motion-speed))_var(--ease-glide),filter_calc(380ms*var(--motion-speed))_var(--ease-glide),width_calc(440ms*var(--motion-speed))_var(--ease-glide),height_calc(440ms*var(--motion-speed))_var(--ease-glide),left_calc(440ms*var(--motion-speed))_var(--ease-glide),top_calc(440ms*var(--motion-speed))_var(--ease-glide)]',
        className,
      )}
      {...props}
    />
  )
}

// The bar: after Keyframery's, it stretches like the tabs' indicator: the edge in the direction of travel leads
// (260ms), the other follows (380ms, 80ms late), on the out curve.
const indicatorBar = [
  'absolute bottom-[calc(var(--active-item-bottom)-var(--space-8))] h-0.5 rounded-pill bg-(--brand) opacity-0 data-visible:opacity-100',
  '[--tab-la:var(--active-item-left)] [--tab-lb:var(--active-item-left)] [--tab-ra:calc(var(--active-item-left)+var(--active-item-width))] [--tab-rb:calc(var(--active-item-left)+var(--active-item-width))]',
  'left-[min(var(--tab-la),var(--tab-lb))] w-[calc(max(var(--tab-ra),var(--tab-rb))-min(var(--tab-la),var(--tab-lb)))]',
  'data-settled:[transition:--tab-la_calc(260ms*var(--motion-speed))_var(--ease-out),--tab-ra_calc(260ms*var(--motion-speed))_var(--ease-out),--tab-lb_calc(380ms*var(--motion-speed))_var(--ease-out)_calc(80ms*var(--motion-speed)),--tab-rb_calc(380ms*var(--motion-speed))_var(--ease-out)_calc(80ms*var(--motion-speed)),opacity_calc(150ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
].join(' ')

// The arrow, as shadcn's: a notch under the open trigger's middle, in the panel's colours, pointing at it. It glides
// with the trigger in 260ms on the glide curve.
const indicatorArrow = [
  'absolute z-1 top-[calc(var(--active-item-top)+var(--active-item-height))] left-[calc(var(--active-item-left)+var(--active-item-width)/2)] -translate-x-1/2',
  'flex h-2 w-4 items-end justify-center overflow-hidden opacity-0 data-visible:opacity-100',
  'data-settled:[transition:left_calc(260ms*var(--motion-speed))_var(--ease-glide),opacity_calc(150ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
].join(' ')

function NavigationMenuIndicator({
  className,
  variant = 'arrow',
  children,
  ...props
}: Styled<ComponentProps<typeof NavigationMenuIndicatorPrimitive>> & {
  /** `arrow` (as shadcn's) points at the open trigger from its panel; `bar` underlines the active item. */
  variant?: 'arrow' | 'bar'
}) {
  // The indicator takes its first place without moving: its glide starts once the page has settled.
  const settled = useSettled()
  return (
    <NavigationMenuIndicatorPrimitive
      className={cn(variant === 'bar' ? indicatorBar : indicatorArrow, className)}
      data-settled={settled ? '' : undefined}
      data-variant={variant}
      {...props}
    >
      {children ??
        (variant === 'arrow' && (
          <div className="relative top-[46%] size-2 rotate-45 rounded-tl-[2px] border border-halo bg-popover" />
        ))}
    </NavigationMenuIndicatorPrimitive>
  )
}

/** shadcn's name for the panel's moving frame: ui-sdk's viewport. */
const NavigationMenuPositioner = NavigationMenuViewport

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuLinkIcon,
  NavigationMenuList,
  NavigationMenuPositioner,
  NavigationMenuTrigger,
  NavigationMenuViewport,
  navigationMenuTriggerStyle,
}
