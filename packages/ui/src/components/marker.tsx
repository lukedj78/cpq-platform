import { enterMarkerContent, enterMarkerIcon } from '@cpq-platform/ui/components/enter'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

type MarkerVariant = 'default' | 'separator' | 'border' | 'danger' | 'brand'

/** The note's classes, as shadcn's `markerStyles({ variant })`, for an element the Marker can't wrap. */
const markerStyles = cva(
  [
    'flex min-h-4 w-full items-center gap-2 text-start text-sm text-muted-foreground',
    // --icon-size too: the Icon reads it, so a kit Icon takes the size.
    '[&_svg]:size-4 [&_svg]:[--icon-size:16px] [&_a]:text-inherit [&_a]:underline [&_a]:underline-offset-[3px] [&_a]:hover:text-foreground',
  ],
  {
    variants: {
      variant: {
        default: '',
        separator: [
          'before:h-px before:min-w-0 before:flex-1 before:bg-border-muted',
          'after:h-px after:min-w-0 after:flex-1 after:bg-border-muted',
        ],
        border: 'border-b border-border-muted pb-2',
        danger: 'text-destructive',
        brand: 'text-brand',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

/** shadcn's `markerVariants`: the classes, merged so a later class wins (takes `class` or `className`, as a cva does). */
function markerVariants({ class: extra, className, ...options }: VariantProps<typeof markerStyles> & { class?: string; className?: string } = {}) {
  return cn(markerStyles(options), extra, className)
}

/**
 * A note between messages: a status, a system event, or a labeled divider
 * (`variant="separator"`), or an error (`danger`) or a result (`brand`). Put a `c-shimmer` span in its content while work runs.
 */
function Marker({
  variant = 'default',
  render,
  className,
  ...props
}: ComponentProps<'div'> & { variant?: MarkerVariant; render?: RenderProp }) {
  return renderAs('div', render, {
    'data-slot': 'marker',
    'data-variant': variant,
    className: cn(markerStyles({ variant }), className),
    ...props,
  })
}

/** A small icon before the note; hidden from screen readers. */
function MarkerIcon({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="marker-icon" aria-hidden="true" className={cn('flex size-4 shrink-0', enterMarkerIcon, className)} {...props} />
}

/** The note's text. */
/** `shimmer`: text at work, a band of light sweeping across it (the c-shimmer utility), still under reduced motion. */
function MarkerContent({ shimmer, className, ...props }: ComponentProps<'span'> & { shimmer?: boolean }) {
  return <span data-slot="marker-content" className={cn('min-w-0 wrap-anywhere [[data-variant=separator]>&]:flex-none [[data-variant=separator]>&]:text-center', enterMarkerContent, shimmer && 'c-shimmer motion-reduce:animate-none', className)} {...props} />
}

export type { MarkerVariant }
export { Marker, MarkerContent, MarkerIcon, markerVariants }
