import { cn } from '@cpq-platform/ui/lib/cn'
import {
  createTimelineController,
  TimelineConnector as TimelineConnectorPrimitive,
  TimelineDescription as TimelineDescriptionPrimitive,
  TimelineItem as TimelineItemPrimitive,
  TimelineMarker as TimelineMarkerPrimitive,
  Timeline as TimelinePrimitive,
  type TimelineStatus,
  TimelineTime as TimelineTimePrimitive,
  TimelineTitle as TimelineTitlePrimitive,
} from '@ui-sdk/react/timeline'
import type { ComponentProps } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

/**
 * Dated events in order: a catalogue's editions, an exhibition's install days, a print
 * run's stages. One tab stop, arrow keys between events; `orientation="horizontal"` for
 * a row, `feed` for a list that grows. Name it with `aria-label`. Not in shadcn.
 */
const logVariant = [
  'data-[variant=log]:[--timeline-rail:8px] data-[variant=log]:[--timeline-dot:8px] data-[variant=log]:gap-3.5 data-[variant=log]:text-label',
  'data-[variant=log]:[&_[data-slot=timeline-item]]:grid-cols-[var(--timeline-rail)_minmax(0,1fr)_auto] data-[variant=log]:[&_[data-slot=timeline-item]]:gap-x-2.5 data-[variant=log]:[&_[data-slot=timeline-item]]:py-1!',
  'data-[variant=log]:[&_[data-slot=timeline-marker]]:mt-1.5 data-[variant=log]:[&_[data-slot=timeline-marker]]:self-start data-[variant=log]:[&_[data-slot=timeline-marker]]:empty:before:border-0',
  'data-[variant=log]:[&_[data-slot=timeline-marker]:not([data-complete],[data-current],[data-upcoming])]:text-muted-foreground data-[variant=log]:[&_[data-slot=timeline-marker][data-complete]]:text-brand data-[variant=log]:[&_[data-slot=timeline-marker][data-upcoming]]:text-input data-[variant=log]:[&_[data-slot=timeline-marker][data-upcoming]]:empty:before:bg-current',
  'data-[variant=log]:[&_[data-slot=timeline-title]]:min-h-0 data-[variant=log]:[&_[data-slot=timeline-title]]:block data-[variant=log]:[&_[data-slot=timeline-title]]:font-normal data-[variant=log]:[&_[data-slot=timeline-title]]:leading-body data-[variant=log]:[&_[data-slot=timeline-title]]:text-foreground',
  'data-[variant=log]:[&_[data-slot=timeline-time]]:col-3! data-[variant=log]:[&_[data-slot=timeline-time]]:row-1 data-[variant=log]:[&_[data-slot=timeline-time]]:leading-body',
  'data-[variant=log]:[&_[data-slot=timeline-connector]]:hidden',
].join(' ')

const stagesVariant =
  'data-[variant=stages]:[&_[data-slot=timeline-marker]]:[--icon-stroke:3] data-[variant=stages]:[&_[data-slot=timeline-marker]_svg]:size-3 data-[variant=stages]:[&_[data-slot=timeline-title]]:text-sm data-[variant=stages]:[&_[data-slot=timeline-time]]:[font-family:inherit] data-[variant=stages]:[&_[data-slot=timeline-time]]:text-[13px] data-[variant=stages]:data-[orientation=horizontal]:[&_[data-slot=timeline-item]]:justify-items-center data-[variant=stages]:data-[orientation=horizontal]:[&_[data-slot=timeline-item]]:pe-0 data-[variant=stages]:data-[orientation=horizontal]:[&_[data-slot=timeline-item]]:text-center data-[variant=stages]:data-[orientation=horizontal]:[&_[data-slot=timeline-marker]]:justify-self-center data-[variant=stages]:data-[orientation=vertical]:[--timeline-rail:20px] data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-item]]:grid-cols-[var(--timeline-rail)_minmax(0,1fr)_auto] data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-item]]:items-center data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-item]]:py-3 data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-item]+[data-slot=timeline-item]]:border-t data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-item]+[data-slot=timeline-item]]:border-border-muted data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-time]]:col-3 data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-time]]:row-1 data-[variant=stages]:data-[orientation=vertical]:[&_[data-slot=timeline-marker]_svg]:size-2.5'

function Timeline({ variant = 'default', phoneStack = false, detail, className, ...props }: WithClassName<ComponentProps<typeof TimelinePrimitive>> & {
  /** `tight`: the descriptions on a 16px line, as People's history draws them (R2). */
  detail?: 'tight'
  /**
   * `dated`: the time in a column of its own before the marker, and no line, as People's histories and plans.
   * `stages`: an order's stages: in a row, centred columns; in a list, rows with the date at their end and a hairline
   * between them. Its check is heavier than the design's icons, as the Checkbox's, to read at 12px on the filled marker.
   * `log`: a short log in a card (G4's quote status): an 8px dot, the event in plain 13px type, its time in mono at
   * the end of the row, 4px above and below each and 14px between them, no line.
   */
  variant?: 'default' | 'dated' | 'stages' | 'log'
  /** Dated, on a phone: the time beside the marker and the text under it, instead of three columns. */
  phoneStack?: boolean
}) {
  return <TimelinePrimitive data-variant={variant} data-phone-stack={phoneStack ? '' : undefined} data-detail={detail} className={cn(
    'data-[detail=tight]:[&_[data-slot=timeline-description]]:leading-4',
    // The rail: the column the markers sit in, as tall as a title's first line box.
    'c-timeline [--timeline-rail:24px] [--timeline-dot:10px] [--timeline-gap:var(--space-24)] flex flex-col min-w-0 m-0 p-0 text-sm list-none data-busy:opacity-70',
    // dated: a smaller dot in the page's ink and the description in small text, as on People's boards.
    'data-[variant=dated]:[--timeline-dot:8px] data-[variant=dated]:[&_[data-slot=timeline-marker]:empty:not([data-complete],[data-current],[data-upcoming])]:text-foreground data-[variant=dated]:[&_[data-slot=timeline-description]]:text-caption',
    // A row of equal columns, never narrower than their one-line titles: it scrolls on a phone rather than squeezing
    // them. The padding keeps focus rings inside the scroller.
    'data-[orientation=horizontal]:grid data-[orientation=horizontal]:grid-flow-col data-[orientation=horizontal]:auto-cols-[minmax(max-content,1fr)] data-[orientation=horizontal]:overflow-x-auto data-[orientation=horizontal]:p-1 data-[orientation=horizontal]:[scrollbar-width:thin]',
    stagesVariant,
    logVariant,
    className,
  )} {...props} />
}

/** One event. `status` (complete, current, upcoming) for a process; `value` for the controller. */
function TimelineItem({ className, ...props }: WithClassName<ComponentProps<typeof TimelineItemPrimitive>>) {
  return <TimelineItemPrimitive className={cn(
        // After Keyframery's: the steps come in one after another, 8px up out of a 4px blur, 420ms on the glide curve.
        'transition-[opacity,translate,filter] duration-[calc(420ms*var(--motion-speed))] ease-glide [transition-delay:calc((min(sibling-index(),10)-1)*32ms*var(--motion-speed))] starting:translate-y-2 starting:opacity-0 starting:blur-[4px] motion-reduce:transition-none',
        'relative grid grid-cols-[var(--timeline-rail)_minmax(0,1fr)] auto-rows-auto gap-x-3 gap-y-0.5 content-start [padding-block-end:var(--timeline-gap)] [&:is([data-last],:last-child)]:[padding-block-end:0] rounded-[var(--radius-sm)] outline-none',
        // Everything but the marker and the line goes in the text column, one row each.
        '[&>:not([data-slot=timeline-marker],[data-slot=timeline-connector])]:col-2 [&>:not([data-slot=timeline-marker],[data-slot=timeline-connector])]:min-w-0',
        'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-(--ring) focus-visible:outline-offset-4 data-[orientation=horizontal]:focus-visible:outline-offset-2',
        'data-[orientation=horizontal]:grid-cols-[minmax(0,1fr)] data-[orientation=horizontal]:grid-rows-[var(--timeline-rail)] data-[orientation=horizontal]:gap-y-1 data-[orientation=horizontal]:[padding-block-end:0] data-[orientation=horizontal]:pe-3',
        'data-[orientation=horizontal]:[&>:not([data-slot=timeline-marker],[data-slot=timeline-connector])]:col-1',
        // dated: the time first, on the marker's line, then the marker, then the text; 16px between events.
        '[[data-variant=dated]>&]:grid-cols-[var(--timeline-date,5.5rem)_var(--timeline-rail)_minmax(0,1fr)] [[data-variant=dated]>&]:[padding-block-end:var(--space-16)]',
        '[[data-variant=dated]>&]:[&>:not([data-slot=timeline-marker],[data-slot=timeline-connector],[data-slot=timeline-time])]:col-3',
        '[[data-variant=dated]>&]:[&>[data-slot=timeline-marker]]:col-2 [[data-variant=dated]>&]:[&>[data-slot=timeline-time]]:col-1 [[data-variant=dated]>&]:[&>[data-slot=timeline-time]]:row-1 [[data-variant=dated]>&]:[&>[data-slot=timeline-time]]:self-start [[data-variant=dated]>&]:[&>[data-slot=timeline-time]]:leading-(--timeline-rail)',
        '[[data-variant=dated]>&]:[&>[data-slot=timeline-connector]]:hidden',
        // Stacked on a phone: the marker, then the time on its line; the title and the rest under the time.
        // It overrides the dated columns above, so its placements win (!).
        'max-md:[[data-phone-stack]>&]:grid-cols-[var(--timeline-rail)_minmax(0,1fr)]! max-md:[[data-phone-stack]>&]:[&>:not([data-slot=timeline-marker],[data-slot=timeline-connector])]:col-2! max-md:[[data-phone-stack]>&]:[&>[data-slot=timeline-marker]]:col-1!',
        'max-md:[[data-phone-stack]>&]:[&>[data-slot=timeline-time]]:row-1! max-md:[[data-phone-stack]>&]:[&>[data-slot=timeline-title]]:row-2!',
        className,
      )} {...props} />
}

/** The dot on the line, or a small icon inside a ring when it has children. Hidden from screen readers. */
function TimelineMarker({ className, ...props }: WithClassName<ComponentProps<typeof TimelineMarkerPrimitive>>) {
  return <TimelineMarkerPrimitive className={cn(
        // Its marker pops from 0.6, 420ms on the bounce curve, and again each time its status moves on (a new keyframe
        // name replays it). Its ring and colours change in 200ms; a check drawn inside sweeps in after 140ms, in 260ms.
        '[--kit-pop-from:0.6] animate-[kit-pop_calc(420ms*var(--motion-speed))_var(--ease-bounce)_backwards] data-current:animate-[kit-pop-now_calc(420ms*var(--motion-speed))_var(--ease-bounce)_backwards] data-complete:animate-[kit-pop-done_calc(420ms*var(--motion-speed))_var(--ease-bounce)_backwards] motion-reduce:animate-none!',
        'transition-[color,background-color,border-color] duration-[calc(200ms*var(--motion-speed))] ease-out before:transition-[box-shadow,background-color] before:duration-[calc(200ms*var(--motion-speed))] before:ease-out motion-reduce:transition-none! motion-reduce:before:transition-none!',
        'data-complete:[&_svg]:animate-[kit-reveal-across_calc(260ms*var(--motion-speed))_linear_calc(140ms*var(--motion-speed))_backwards] rtl:data-complete:[&_svg]:animate-[kit-reveal-across-rtl_calc(260ms*var(--motion-speed))_linear_calc(140ms*var(--motion-speed))_backwards] motion-reduce:[&_svg]:animate-none!',
        // The icon is sized through --icon-size, not size-…!, so a block's own `svg { width }` still wins over it.
        'relative grid place-items-center col-1 row-1 size-(--timeline-rail) text-muted-foreground [&_svg]:[--icon-size:14px] [&_svg]:size-3.5 data-[orientation=horizontal]:justify-self-start',
        // The dot, drawn inside the rail's box so a marker with an icon lines up with one without.
        "empty:before:content-[''] empty:before:size-(--timeline-dot) empty:before:border-2 empty:before:border-current empty:before:rounded-[50%] empty:before:bg-current",
        // With an icon: a ring the icon sits in.
        'not-empty:border not-empty:border-border not-empty:rounded-[50%] not-empty:bg-(--background) not-empty:text-(--icon)',
        // A portrait fills the marker on its own: no ring around it, in any state.
        'has-[>[data-slot=avatar]]:border-0!',
        'data-complete:text-checked data-complete:not-empty:border-checked data-complete:not-empty:bg-checked data-complete:not-empty:text-checked-foreground',
        'data-current:text-checked data-current:empty:before:[box-shadow:0_0_0_2px_var(--background),0_0_0_4px_currentColor] data-current:not-empty:border-2 data-current:not-empty:border-checked data-current:not-empty:text-foreground',
        'data-upcoming:text-border data-upcoming:empty:before:bg-transparent data-upcoming:not-empty:border-dashed data-upcoming:not-empty:text-muted-foreground',
        // An event an app marks as the one on show, like the edition a scrubber is on. Its colour gives way to a ringed status's.
        '[[data-selected]>&]:empty:text-foreground [[data-selected]>&]:not-data-complete:not-data-current:not-data-upcoming:text-foreground [[data-selected]>&]:empty:before:[box-shadow:0_0_0_2px_var(--background),0_0_0_4px_currentColor]',
        // Where some markers hold an icon, every marker is the same ring: an empty one keeps its dot inside, so siblings
        // never change size with their status.
        '[.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:border [.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:border-border [.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:rounded-[50%] [.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:bg-(--background)',
        '[.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:before:size-2 [.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:before:border-0 [.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:before:[box-shadow:none]',
        '[.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:data-current:border-2 [.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:data-current:border-checked',
        '[.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:data-upcoming:border-dashed [.c-timeline:has([data-slot=timeline-marker]:not(:empty))_&]:empty:data-upcoming:before:hidden',
        className,
      )} {...props} />
}

/** The line to the next event. Hidden from screen readers and after the last event. */
function TimelineConnector({ className, ...props }: WithClassName<ComponentProps<typeof TimelineConnectorPrimitive>>) {
  return <TimelineConnectorPrimitive className={cn(
    // Vertical: from under this marker to just above the next one.
    'absolute pointer-events-none [inset-block:calc(var(--timeline-rail)_+_4px)_4px] [inset-inline-start:calc(var(--timeline-rail)_/_2_-_1px)] [border-inline-start:2px_solid_var(--border-muted)]',
    'not-data-[orientation=horizontal]:data-current:[border-inline-start-style:dashed] not-data-[orientation=horizontal]:data-upcoming:[border-inline-start-style:dashed]',
    // After Keyframery's: a finished step's line fills from its start, 600ms on the out curve once the marker has
    // turned (200ms), and empties in 300ms. It sits over the 2px border, which stays as the track.
    "after:absolute after:content-[''] after:bg-checked after:scale-y-0 after:origin-top after:inset-y-0 after:start-[-2px] after:w-0.5 data-complete:after:scale-y-100",
    'after:transition-[scale] after:duration-[calc(300ms*var(--motion-speed))] after:ease-out data-complete:after:duration-[calc(600ms*var(--motion-speed))] data-complete:after:delay-[calc(200ms*var(--motion-speed))] motion-reduce:after:transition-none!',
    'data-[orientation=horizontal]:after:top-[-2px] data-[orientation=horizontal]:after:bottom-auto data-[orientation=horizontal]:after:start-0 data-[orientation=horizontal]:after:end-0 data-[orientation=horizontal]:after:h-0.5 data-[orientation=horizontal]:after:w-auto data-[orientation=horizontal]:after:scale-y-100 data-[orientation=horizontal]:after:scale-x-0 data-[orientation=horizontal]:after:origin-left rtl:data-[orientation=horizontal]:after:origin-right data-[orientation=horizontal]:data-complete:after:scale-x-100',
    'data-[orientation=horizontal]:[inset-block:calc(var(--timeline-rail)_/_2_-_1px)_auto] data-[orientation=horizontal]:[inset-inline:calc(var(--timeline-rail)_+_4px)_4px] data-[orientation=horizontal]:[border-inline-start:0] data-[orientation=horizontal]:[border-block-start:2px_solid_var(--border-muted)]',
    'data-[orientation=horizontal]:data-current:[border-block-start-style:dashed] data-[orientation=horizontal]:data-upcoming:[border-block-start-style:dashed]',
    '[[data-slot=timeline-item]:is([data-last],:last-child)>&]:hidden',
    // Where every marker is a dot, the line keeps the same 6px from the dot above and the dot below, instead of
    // starting under the rail's box and stopping short of the next one.
    '[.c-timeline:not(:has([data-slot=timeline-marker]:not(:empty)))_&]:not-data-[orientation=horizontal]:[inset-block:calc(var(--timeline-rail)_/_2_+_var(--timeline-dot)_/_2_+_6px)_calc(6px_-_(var(--timeline-rail)_-_var(--timeline-dot))_/_2)]',
    className,
  )} {...props} />
}

/** What happened: the event's name for screen readers and agents. */
function TimelineTitle({ className, ...props }: WithClassName<ComponentProps<typeof TimelineTitlePrimitive>>) {
  return <TimelineTitlePrimitive className={cn(
    // Beside the marker: one line sits centred on it, a longer title starts level with it.
    'row-1 flex items-center min-h-(--timeline-rail) m-0 text-foreground [font-size:inherit] font-label leading-label tracking-[var(--tracking-label)] [text-transform:var(--label-transform)] [overflow-wrap:anywhere] data-upcoming:text-muted-foreground',
    'data-[orientation=horizontal]:row-auto data-[orientation=horizontal]:min-h-0 data-[orientation=horizontal]:whitespace-nowrap',
    className,
  )} {...props} />
}

/** When: a `<time>`; give it `dateTime` so the date reads by machine as well. */
function TimelineTime({ className, ...props }: WithClassName<ComponentProps<typeof TimelineTimePrimitive>>) {
  return <TimelineTimePrimitive className={cn('text-muted-foreground whitespace-nowrap font-[family-name:var(--font-mono)] text-caption leading-label tabular-nums', className)} {...props} />
}

function TimelineDescription({ className, ...props }: WithClassName<ComponentProps<typeof TimelineDescriptionPrimitive>>) {
  return <TimelineDescriptionPrimitive className={cn('m-0 text-muted-foreground leading-body', className)} {...props} />
}

export type { TimelineStatus }
export {
  createTimelineController,
  Timeline,
  TimelineConnector,
  TimelineDescription,
  TimelineItem,
  TimelineMarker,
  TimelineTime,
  TimelineTitle,
}
