import { Badge, type BadgeVariant } from '@cpq-platform/ui/components/badge'
import { Icon } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps } from 'react'

/**
 * `compact`: a figure's tile inside a card, its name at the caption size 4px over the full-size figure. `xs`: a small
 * tile among a card's details (B6's transfer), its name at the caption size right over a figure at the subheading size.
 * `card`: the boards' figure card (P16's counts), its name at the label size, 4px over a monospaced figure, 2px over the note.
 */
type StatSize = 'xs' | 'sm' | 'compact' | 'card' | 'default' | 'lg'

/**
 * A key figure: its name, the figure, a change and a note. The change sits beside the name, the figure under them,
 * the note last; a Stat reads its own width, so it fits a dashboard column as well as a card. It is read, not set: an
 * agent reads it from the page as a person does, so it has no actions.
 */
/**
 * `tile`: the figure on a soft tile of its own, a few side by side under a table (C2's revenue, cost and margin).
 * `outline`: the figure in a hairline frame of its own, 16px in, two side by side in a dialog (board F5's effect).
 */
type StatAppearance = 'plain' | 'tile' | 'outline'

function Stat({ size = 'default', appearance = 'plain', className, ...props }: ComponentProps<'div'> & { size?: StatSize; appearance?: StatAppearance }) {
  return (
    <div
      data-slot="stat"
      data-size={size}
      data-appearance={appearance}
      className={cn(
        'group/stat grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-(--space-8) gap-y-3',
        'data-[size=sm]:gap-y-1.5 data-[size=card]:gap-y-0 data-[size=compact]:gap-y-1 data-[size=xs]:gap-y-0 data-[size=lg]:gap-y-4',
        'data-[appearance=tile]:rounded-lg data-[appearance=tile]:bg-accent data-[appearance=tile]:px-3.5 data-[appearance=tile]:py-2.5',
        'data-[appearance=outline]:rounded-lg data-[appearance=outline]:border data-[appearance=outline]:border-border data-[appearance=outline]:p-4',
        className,
      )}
      {...props}
    />
  )
}

/** The figure's name, like "Payslips sent". */
function StatLabel({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="stat-label" className={cn('col-start-1 row-start-1 min-w-0 text-sm text-balance text-muted-foreground group-data-[size=compact]/stat:text-caption group-data-[size=xs]/stat:text-caption group-data-[size=card]/stat:text-label group-data-[size=card]/stat:leading-normal', className)} {...props} />
}

/**
 * The figure, written as it reads ("€ 48,210", "184"); digits keep one width so a column of figures lines up. At the
 * default size it reads --stat-value-size, so a page can set smaller figures in a narrow container.
 */
function StatValue({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="stat-value"
      className={cn(
        'col-span-full font-(family-name:--font-display) text-(length:--stat-value-size,var(--text-heading)) leading-none font-(--font-weight-heading) tracking-[-0.03em] tabular-nums whitespace-nowrap',
        'group-data-[size=sm]/stat:text-(length:--text-heading-sm) group-data-[size=compact]/stat:max-md:text-(length:--text-heading-sm) group-data-[size=xs]/stat:text-subheading group-data-[size=xs]/stat:leading-5 group-data-[size=xs]/stat:tracking-normal group-data-[size=lg]/stat:text-(length:--text-heading-lg)',
        'group-data-[size=card]/stat:mt-1 group-data-[size=card]/stat:mb-0.5 group-data-[size=card]/stat:font-mono group-data-[size=card]/stat:text-figure-lg group-data-[size=card]/stat:leading-normal group-data-[size=card]/stat:font-medium group-data-[size=card]/stat:tracking-[-0.02em]',
        className,
      )}
      {...props}
    />
  )
}

type StatTrend = 'up' | 'down' | 'flat'
type StatTone = 'neutral' | 'positive' | 'negative'

const toneVariant: Record<StatTone, BadgeVariant> = { neutral: 'outline', positive: 'success', negative: 'destructive' }
const trendIcon = { up: 'trending-up', down: 'trending-down', flat: 'minus' } as const

type StatDeltaProps = Omit<ComponentProps<'span'>, 'children'> & {
  /** Which way the figure moved: draws the arrow. */
  trend?: StatTrend
  /**
   * Whether the move is good or bad news, which the direction doesn't say (costs going up are bad): `positive` is
   * green, `negative` red, `neutral` (the default) the badge's quiet outline.
   */
  tone?: StatTone
  /** The change as it reads, with its sign: "+12%", "−€ 1,240", "3 due". The sign says the direction in words. */
  children: ComponentProps<'span'>['children']
}

/** The change beside the name: a Badge with an arrow, in the tone of the news. */
function StatDelta({ trend, tone = 'neutral', className, children, ...props }: StatDeltaProps) {
  return (
    <Badge
      data-trend={trend}
      variant={toneVariant[tone]}
      className={cn('col-start-2 row-start-1 justify-self-end', className)}
      {...props}
    >
      {trend && <Icon name={trendIcon[trend]} />}
      {children}
    </Badge>
  )
}

/** A line under the figure: what it counts, against what. */
function StatDescription({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="stat-description" className={cn('col-span-full m-0 text-sm text-muted-foreground group-data-[size=card]/stat:text-caption group-data-[size=card]/stat:leading-normal', className)} {...props} />
}

/**
 * Several Stats side by side, as many to a row as fit (each at least `--stat-min`, 11rem by default), then wrapping.
 * Give it a name (`aria-label`) when the figures belong together.
 */
function StatGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="stat-group"
      role={props['aria-label'] || props['aria-labelledby'] ? 'group' : undefined}
      className={cn('grid grid-cols-[repeat(auto-fit,minmax(min(100%,var(--stat-min,11rem)),1fr))] gap-(--space-16)', className)}
      {...props}
    />
  )
}

export type { StatDeltaProps, StatSize, StatTone, StatTrend }
export { Stat, StatDelta, StatDescription, StatGroup, StatLabel, StatValue }
