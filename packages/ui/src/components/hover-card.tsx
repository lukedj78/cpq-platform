import { hoverCardContentMotion, popupGrow, popupSurface } from '@cpq-platform/ui/components/popup'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  HoverCard,
  HoverCardArrow as HoverCardArrowPrimitive,
  HoverCardContent as HoverCardContentPrimitive,
  HoverCardTrigger as HoverCardTriggerPrimitive,
} from '@ui-sdk/react/hover-card'
import type { ComponentProps } from 'react'

type Styled<P> = Omit<P, 'className'> & { className?: string }

function HoverCardTrigger({
  className,
  variant,
  ...props
}: Styled<ComponentProps<typeof HoverCardTriggerPrimitive>> & {
  /** Bare by default, as shadcn's. `link`: words in the link's colour, underlined, for a name in running text. */
  variant?: 'link'
}) {
  return (
    <HoverCardTriggerPrimitive
      data-variant={variant}
      className={cn(
        variant === 'link' && 'text-(--link) underline decoration-1 decoration-[color-mix(in_srgb,var(--link)_45%,transparent)] underline-offset-[0.2em]',
        variant === 'link' && 'transition-[text-decoration-color] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        variant === 'link' && 'hover:decoration-current data-open:decoration-current',
        className,
      )}
      {...props}
    />
  )
}

function HoverCardContent({
  className,
  side = 'bottom',
  sideOffset = 4,
  align = 'center',
  alignOffset = 4,
  ...props
}: Styled<ComponentProps<typeof HoverCardContentPrimitive>>) {
  return (
    <HoverCardContentPrimitive
      className={cn(
        'm-0 grid w-[min(320px,calc(100vw-2*var(--space-16)))] gap-2 overflow-visible p-6 leading-body',
        // Keyframery's hover card grows like a menu; its content then comes in, picture first.
        popupSurface,
        popupGrow,
        hoverCardContentMotion,
        className,
      )}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      {...props}
    />
  )
}

function HoverCardArrow({
  className,
  ...props
}: Styled<ComponentProps<typeof HoverCardArrowPrimitive>>) {
  return (
    <HoverCardArrowPrimitive
      className={cn(
        'size-3 rotate-45 border border-halo bg-popover',
        'data-[side=bottom]:-top-[7px] data-[side=bottom]:border-r-0 data-[side=bottom]:border-b-0',
        'data-[side=top]:-bottom-[7px] data-[side=top]:border-t-0 data-[side=top]:border-l-0',
        className,
      )}
      {...props}
    />
  )
}

export { HoverCard, HoverCardArrow, HoverCardContent, HoverCardTrigger }
