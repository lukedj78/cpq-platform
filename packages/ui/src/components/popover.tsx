import { type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { popoverMotion, popupSurface } from '@cpq-platform/ui/components/popup'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  Popover,
  PopoverArrow as PopoverArrowPrimitive,
  PopoverClose,
  PopoverContent as PopoverContentPrimitive,
  PopoverDescription as PopoverDescriptionPrimitive,
  PopoverTitle as PopoverTitlePrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
} from '@ui-sdk/react/popover'
import type { ComponentProps } from 'react'

// The `c-popover…` names stay as hooks: some blocks' stylesheets key on .c-popover.

type Styled<P> = Omit<P, 'className'> & { className?: string }

/** The trigger. With a `variant` it is drawn as a button (as DropdownMenuTrigger is): one agent entry, no Button inside. */
function PopoverTrigger({
  className,
  variant,
  size = 'default',
  ...props
}: Styled<ComponentProps<typeof PopoverTriggerPrimitive>> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <PopoverTriggerPrimitive className={cn(variant && buttonClass({ variant, size }), className)} {...props} />
}

function PopoverContent({
  className,
  side = 'bottom',
  sideOffset = 4,
  align = 'center',
  alignOffset = 0,
  fields = 'inline',
  size = 'default',
  gap,
  padding = 'default',
  ...props
}: Styled<ComponentProps<typeof PopoverContentPrimitive>> & {
  /** `panel`: 380px wide, 16px round it: a few words with a choice under them (board H6). */
  size?: 'default' | 'panel'
  /** The gap between its parts in px, in place of its 16px. */
  gap?: Gap
  /** `none`: flush, for a list or a menu that pads itself; `list`: 8px above and below, 24px at the sides, for rows that bring their own height; `panel`: 14px above and below, 16px at the sides (the bell's notices, board C21). */
  padding?: 'default' | 'none' | 'list' | 'panel'
  /** How a Field inside is laid out: `inline` puts the label beside its control, `stacked` the label above it, closer. */
  fields?: 'inline' | 'stacked'
}) {
  return (
    <PopoverContentPrimitive
      className={cn(
        'c-popover m-0 grid max-h-(--available-height) w-[min(320px,calc(100vw-2*var(--space-16)))] gap-4 overflow-visible p-6',
        popupSurface,
        popoverMotion,
        // A field inside sits on one row, its label beside its control; a note or an error runs under both.
        '[&_[data-slot=field]]:grid [&_[data-slot=field]]:items-center',
        fields === 'inline'
          ? '[&_[data-slot=field]]:grid-cols-[1fr_1.4fr] [&_[data-slot=field]]:gap-(--space-16)'
          : '[&_[data-slot=field]]:grid-cols-[minmax(0,1fr)] [&_[data-slot=field]]:gap-(--space-8)',
        '[&_:is([data-slot=field-description],[data-slot=field-error])]:col-span-full',
        size === 'panel' && 'w-[min(380px,calc(100vw-2*var(--space-16)))] p-4',
        padding === 'none' && 'p-0',
        padding === 'list' && 'px-6 py-2',
        padding === 'panel' && 'px-4 py-3.5',
        gap !== undefined && gapClass[gap],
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

function PopoverArrow({
  className,
  ...props
}: Styled<ComponentProps<typeof PopoverArrowPrimitive>>) {
  return (
    <PopoverArrowPrimitive
      className={cn(
        'size-3 rotate-45 border border-halo bg-popover',
        'data-[side=bottom]:-top-[7px] data-[side=bottom]:border-r-0 data-[side=bottom]:border-b-0',
        'data-[side=top]:-bottom-[7px] data-[side=top]:border-t-0 data-[side=top]:border-l-0',
        'data-[side=left]:-right-[7px] data-[side=left]:border-b-0 data-[side=left]:border-l-0',
        'data-[side=right]:-left-[7px] data-[side=right]:border-t-0 data-[side=right]:border-r-0',
        className,
      )}
      {...props}
    />
  )
}

/** `ruled`: a hairline under it, 8px below its words. */
function PopoverHeader({ className, ruled = false, ...props }: ComponentProps<'div'> & { ruled?: boolean }) {
  return <div data-slot="popover-header" className={cn('mb-2 grid gap-2', ruled && 'pb-(--space-8) border-b border-border-muted', className)} {...props} />
}

/** `size="body"`: the popover's own heading at the body size, beside an action (the bell's notices, board C21). */
function PopoverTitle({
  className,
  size = 'caption',
  ...props
}: Styled<ComponentProps<typeof PopoverTitlePrimitive>> & { size?: 'caption' | 'body' }) {
  return (
    <PopoverTitlePrimitive
      className={cn(size === 'body' ? 'm-0 text-body font-label' : 'caption', className)}
      {...props}
    />
  )
}

function PopoverDescription({
  className,
  ...props
}: Styled<ComponentProps<typeof PopoverDescriptionPrimitive>>) {
  return (
    <PopoverDescriptionPrimitive
      className={cn('text-sm leading-body text-muted-foreground', className)}
      {...props}
    />
  )
}

export {
  Popover,
  PopoverArrow,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
