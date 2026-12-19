'use client'

import { type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { Icon } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  CalendarDay as CalendarDayPrimitive,
  CalendarGrid,
  CalendarHeading,
  CalendarMonthSelect,
  CalendarNext,
  CalendarPrevious,
  Calendar as CalendarPrimitive,
  CalendarWeekday as CalendarWeekdayPrimitive,
  CalendarWeekdays,
  CalendarWeeks,
  CalendarYearSelect,
} from '@ui-sdk/react/calendar'
import { type ComponentProps, createContext, useContext, useRef, useState } from 'react'

type Styled<P> = P extends unknown
  ? Omit<P, 'className'> & { className?: string }
  : never

// The parts are styled from above, through their c-calendar-* hooks: a calendar built from ui-sdk's own parts
// inside <Calendar> gets the same look, and so does the date picker's, which renders CalendarMonths in its popup.
const headerParts = [
  '[&_.c-calendar-heading]:m-0 [&_.c-calendar-heading]:text-body [&_.c-calendar-heading]:font-label [&_.c-calendar-heading]:leading-label [&_.c-calendar-heading]:[text-transform:var(--label-transform)] [&_.c-calendar-heading]:tracking-[calc(var(--tracking-label)-0.01em)] [&_.c-calendar-heading]:text-center',
  '[&_.c-calendar-step]:inline-grid [&_.c-calendar-step]:flex-none [&_.c-calendar-step]:place-items-center [&_.c-calendar-step]:size-8 [&_.c-calendar-step]:p-0 [&_.c-calendar-step]:border [&_.c-calendar-step]:border-border [&_.c-calendar-step]:rounded-pill [&_.c-calendar-step]:bg-transparent [&_.c-calendar-step]:text-foreground [&_.c-calendar-step]:cursor-pointer',
  '[&_.c-calendar-step_svg]:size-4 [&_.c-calendar-step_svg]:[--icon-size:16px]',
  '[&_.c-calendar-step]:not-data-disabled:hover:border-muted-foreground [&_.c-calendar-step]:not-data-disabled:hover:bg-accent [&_.c-calendar-step]:data-disabled:opacity-40 [&_.c-calendar-step]:data-disabled:cursor-not-allowed',
  // After Keyframery's: a press that gives a little (0.92) and springs back, 200ms on the bounce curve.
  '[&_.c-calendar-step]:[transition:background-color_calc(160ms*var(--motion-speed))_var(--ease-out),border-color_calc(160ms*var(--motion-speed))_var(--ease-out),scale_calc(200ms*var(--motion-speed))_var(--ease-bounce)]',
  '[&_.c-calendar-step]:not-data-disabled:active:scale-[0.92] motion-reduce:[&_.c-calendar-step]:transition-none!',
].join(' ')

const gridParts = [
  // The table draws no ::before or ::after: Chrome counts each in its border-spacing, even out of flow.
  '[&_.c-calendar-grid]:border-separate [&_.c-calendar-grid]:[border-spacing:0_2px] [&_.c-calendar-grid]:text-sm [&_.c-calendar-grid]:tabular-nums',
  // Untracked: three capitals in a 36px column touch their neighbours in a design that tracks labels.
  '[&_.c-calendar-weekday]:w-9 [&_.c-calendar-weekday]:p-0 [&_.c-calendar-weekday]:pb-(--space-8) [&_.c-calendar-weekday]:text-muted-foreground [&_.c-calendar-weekday]:text-caption [&_.c-calendar-weekday]:font-label [&_.c-calendar-weekday]:[text-transform:var(--label-transform)] [&_.c-calendar-weekday]:tracking-[0] [&_.c-calendar-weekday]:text-center',
  // The day is a table cell, whose box the table stretches or squeezes. Its circle is drawn apart (::before), at a
  // fixed size and centred, never wider than its cell; the band of a range is drawn under it (::after), and the
  // cell makes no stacking context, so the circles gliding over the grid sit between the two.
  '[&_.c-calendar-day]:[--calendar-day-fill:transparent] [&_.c-calendar-day]:[--calendar-day-ring:transparent] [&_.c-calendar-day]:[--calendar-day-band:none]',
  '[&_.c-calendar-day]:relative [&_.c-calendar-day]:w-9 [&_.c-calendar-day]:h-9 [&_.c-calendar-day]:p-0 [&_.c-calendar-day]:border-0 [&_.c-calendar-day]:rounded-none [&_.c-calendar-day]:text-foreground [&_.c-calendar-day]:text-sm [&_.c-calendar-day]:text-center [&_.c-calendar-day]:align-middle [&_.c-calendar-day]:cursor-pointer [&_.c-calendar-day]:outline-none [&_.c-calendar-day]:empty:cursor-default',
  "[&_.c-calendar-day]:before:content-[''] [&_.c-calendar-day]:before:absolute [&_.c-calendar-day]:before:-z-1 [&_.c-calendar-day]:before:top-1/2 [&_.c-calendar-day]:before:left-1/2 [&_.c-calendar-day]:before:box-border [&_.c-calendar-day]:before:w-[min(var(--calendar-day-size,36px),100%)] [&_.c-calendar-day]:before:aspect-square [&_.c-calendar-day]:before:[translate:-50%_-50%]",
  '[&_.c-calendar-day]:before:border [&_.c-calendar-day]:before:border-(color:--calendar-day-ring) [&_.c-calendar-day]:before:rounded-[var(--calendar-day-radius,var(--radius-day))] [&_.c-calendar-day]:before:bg-(--calendar-day-fill)',
  "[&_.c-calendar-day]:after:content-[''] [&_.c-calendar-day]:after:pointer-events-none [&_.c-calendar-day]:after:absolute [&_.c-calendar-day]:after:inset-0 [&_.c-calendar-day]:after:-z-2 [&_.c-calendar-day]:after:[background:var(--calendar-day-band)_center/100%_var(--calendar-day-size,36px)_no-repeat]",
  '[&_.c-calendar-day]:focus-visible:before:outline-2 [&_.c-calendar-day]:focus-visible:before:outline-offset-1 [&_.c-calendar-day]:focus-visible:before:outline-(--ring)',
  '[&_.c-calendar-day]:not-data-selected:not-data-disabled:not-empty:hover:[--calendar-day-fill:var(--accent)]',
  // Each colour is written for the days it belongs to, as the old cascade resolved them: a range's middle, then a
  // chosen day, an unavailable one, one of the months around, today.
  '[&_.c-calendar-day]:data-today:not-data-selected:not-data-preview:[--calendar-day-ring:var(--calendar-today-ring,var(--border))] [&_.c-calendar-day]:data-today:not-data-outside:not-data-unavailable:not-data-selected:text-(--brand) [&_.c-calendar-day]:data-today:data-range-middle:text-(--brand)',
  '[&_.c-calendar-day]:data-outside:not-data-unavailable:not-data-selected:text-muted-foreground',
  '[&_.c-calendar-day]:data-unavailable:not-data-selected:text-(--subtle-foreground) [&_.c-calendar-day]:data-unavailable:line-through [&_.c-calendar-day]:data-unavailable:cursor-not-allowed',
  '[&_.c-calendar-day]:data-disabled:not-data-unavailable:opacity-40 [&_.c-calendar-day]:data-disabled:not-data-unavailable:cursor-not-allowed',
  '[&_.c-calendar-day]:data-preview:not-data-selected:[--calendar-day-ring:var(--checked)] [&_.c-calendar-day]:data-preview:not-data-selected:before:border-dashed',
  // Same weight as every other day: the circle marks the choice, and a bolder figure reads as a bigger one.
  '[&_.c-calendar-day]:data-selected:not-data-range-middle:[--calendar-day-ring:var(--checked)] [&_.c-calendar-day]:data-selected:not-data-range-middle:[--calendar-day-fill:var(--checked)] [&_.c-calendar-day]:data-selected:not-data-range-middle:text-checked-foreground',
  '[&_.c-calendar-day]:data-today:data-selected:underline [&_.c-calendar-day]:data-today:data-selected:underline-offset-[0.2em]',
  // A range is a band across the cells, a tint of the chosen day as tall as the circles; its ends are circles on
  // the band's ends. It rounds off where a week or the month starts or ends.
  '[&_.c-calendar-day]:data-range-middle:[--calendar-day-band:linear-gradient(var(--calendar-range-bg,color-mix(in_srgb,var(--checked)_16%,transparent)),var(--calendar-range-bg,color-mix(in_srgb,var(--checked)_16%,transparent)))]',
  '[&_.c-calendar-day:not(:dir(rtl))[data-range-start]:not([data-range-end]):not(:last-child)]:[--calendar-day-band:linear-gradient(to_right,transparent_50%,var(--calendar-range-bg,color-mix(in_srgb,var(--checked)_16%,transparent))_50%)]',
  '[&_.c-calendar-day:not(:dir(rtl))[data-range-end]:not([data-range-start]):not(:first-child)]:[--calendar-day-band:linear-gradient(to_left,transparent_50%,var(--calendar-range-bg,color-mix(in_srgb,var(--checked)_16%,transparent))_50%)]',
  '[&_.c-calendar-day:dir(rtl)[data-range-start]:not([data-range-end]):not(:last-child)]:[--calendar-day-band:linear-gradient(to_left,transparent_50%,var(--calendar-range-bg,color-mix(in_srgb,var(--checked)_16%,transparent))_50%)]',
  '[&_.c-calendar-day:dir(rtl)[data-range-end]:not([data-range-start]):not(:first-child)]:[--calendar-day-band:linear-gradient(to_right,transparent_50%,var(--calendar-range-bg,color-mix(in_srgb,var(--checked)_16%,transparent))_50%)]',
  '[&_.c-calendar-day[data-range-middle]:is(:first-child,:empty+*)]:after:rounded-ss-[var(--calendar-day-radius,var(--radius-day))] [&_.c-calendar-day[data-range-middle]:is(:first-child,:empty+*)]:after:rounded-es-[var(--calendar-day-radius,var(--radius-day))]',
  '[&_.c-calendar-day[data-range-middle]:is(:last-child,:has(+:empty))]:after:rounded-se-[var(--calendar-day-radius,var(--radius-day))] [&_.c-calendar-day[data-range-middle]:is(:last-child,:has(+:empty))]:after:rounded-ee-[var(--calendar-day-radius,var(--radius-day))]',
  // After Keyframery's: colours in 200ms, and a press (0.9) on the bounce curve.
  '[&_.c-calendar-day]:[transition:color_calc(200ms*var(--motion-speed))_var(--ease-out),scale_calc(200ms*var(--motion-speed))_var(--ease-bounce)] [&_.c-calendar-day]:before:[transition:background-color_calc(200ms*var(--motion-speed))_var(--ease-out),border-color_calc(200ms*var(--motion-speed))_var(--ease-out)]',
  '[&_.c-calendar-day]:not-data-disabled:not-data-unavailable:not-empty:active:scale-[0.9] motion-reduce:[&_.c-calendar-day]:transition-none! motion-reduce:[&_.c-calendar-day]:before:transition-none!',
  // After Keyframery's, the chosen day's circle is one shape that glides to it (300ms on the glide curve), anchored
  // to its cell and drawn by the grid's parent (the months' row, or the calendar itself), which isolates them so
  // they sit between a range's band and the days' figures; a range's end has a second one. The first time it shows
  // it fades in (220ms) a beat late (180ms), once it has reached its day; it leaves at once. Days of the months
  // around keep their own circle (one date can show in two grids); so does every day where anchors aren't
  // supported, or several days can be chosen one by one.
  '[:is(&,&_*):has(>.c-calendar-grid)]:isolate',
  '[&_.c-calendar-grid:not([aria-multiselectable])_.c-calendar-day[data-selected]:not([data-outside])]:[anchor-name:--calendar-day-a] [&_.c-calendar-day]:data-range-start:not-data-outside:[anchor-name:--calendar-day-a] [&_.c-calendar-day]:data-range-end:not-data-outside:[anchor-name:--calendar-day-b] [&_.c-calendar-day]:data-range-start:data-range-end:not-data-outside:[anchor-name:--calendar-day-a,--calendar-day-b]',
  'supports-[anchor-name:--calendar-day-a]:[&_.c-calendar-grid:not([aria-multiselectable])_.c-calendar-day[data-selected]:not([data-outside])]:[--calendar-day-fill:transparent]! supports-[anchor-name:--calendar-day-a]:[&_.c-calendar-grid:not([aria-multiselectable])_.c-calendar-day[data-selected]:not([data-outside])]:[--calendar-day-ring:transparent]!',
  'supports-[anchor-name:--calendar-day-a]:[&_.c-calendar-day:is([data-range-start],[data-range-end]):not([data-outside])]:[--calendar-day-fill:transparent]! supports-[anchor-name:--calendar-day-a]:[&_.c-calendar-day:is([data-range-start],[data-range-end]):not([data-outside])]:[--calendar-day-ring:transparent]!',
  // The grid's parent is the circles' containing block for good: a popup's opening cascade gives its parents a
  // filter for a moment, and when that ends the containing block would change and the circle glide to its own place.
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:relative',
  "supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:content-[''] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:pointer-events-none supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:absolute supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:-z-1 supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:m-auto supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:opacity-0 supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:[position-anchor:--calendar-day-a]",
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:top-[anchor(top)] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:right-[anchor(right)] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:bottom-[anchor(bottom)] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:left-[anchor(left)]',
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:w-[min(anchor-size(width),var(--calendar-day-size,36px))] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:h-[min(anchor-size(width),var(--calendar-day-size,36px))] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:rounded-[var(--calendar-day-radius,var(--radius-day))] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:bg-checked',
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:before:[transition:top_calc(300ms*var(--motion-speed))_var(--ease-glide),right_calc(300ms*var(--motion-speed))_var(--ease-glide),bottom_calc(300ms*var(--motion-speed))_var(--ease-glide),left_calc(300ms*var(--motion-speed))_var(--ease-glide)] supports-[anchor-name:--calendar-day-a]:motion-reduce:[:is(&,&_*):has(>.c-calendar-grid)]:before:transition-none!',
  "supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:content-[''] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:pointer-events-none supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:absolute supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:-z-1 supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:m-auto supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:opacity-0 supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:[position-anchor:--calendar-day-b]",
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:top-[anchor(top)] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:right-[anchor(right)] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:bottom-[anchor(bottom)] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:left-[anchor(left)]',
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:w-[min(anchor-size(width),var(--calendar-day-size,36px))] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:h-[min(anchor-size(width),var(--calendar-day-size,36px))] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:rounded-[var(--calendar-day-radius,var(--radius-day))] supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:bg-checked',
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid)]:after:[transition:top_calc(300ms*var(--motion-speed))_var(--ease-glide),right_calc(300ms*var(--motion-speed))_var(--ease-glide),bottom_calc(300ms*var(--motion-speed))_var(--ease-glide),left_calc(300ms*var(--motion-speed))_var(--ease-glide)] supports-[anchor-name:--calendar-day-a]:motion-reduce:[:is(&,&_*):has(>.c-calendar-grid)]:after:transition-none!',
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid):is(:has(.c-calendar-grid:not([aria-multiselectable])_.c-calendar-day[data-selected]:not([data-outside])),:has(.c-calendar-day[data-range-start]:not([data-outside])))]:before:opacity-100 supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid):has(.c-calendar-day[data-range-end]:not([data-outside]))]:after:opacity-100',
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid):is(:has(.c-calendar-grid:not([aria-multiselectable])_.c-calendar-day[data-selected]:not([data-outside])),:has(.c-calendar-day[data-range-start]:not([data-outside])))]:before:[transition:top_calc(300ms*var(--motion-speed))_var(--ease-glide),right_calc(300ms*var(--motion-speed))_var(--ease-glide),bottom_calc(300ms*var(--motion-speed))_var(--ease-glide),left_calc(300ms*var(--motion-speed))_var(--ease-glide),opacity_calc(220ms*var(--motion-speed))_var(--ease-out)_calc(180ms*var(--motion-speed))]',
  'supports-[anchor-name:--calendar-day-a]:[:is(&,&_*):has(>.c-calendar-grid):has(.c-calendar-day[data-range-end]:not([data-outside]))]:after:[transition:top_calc(300ms*var(--motion-speed))_var(--ease-glide),right_calc(300ms*var(--motion-speed))_var(--ease-glide),bottom_calc(300ms*var(--motion-speed))_var(--ease-glide),left_calc(300ms*var(--motion-speed))_var(--ease-glide),opacity_calc(220ms*var(--motion-speed))_var(--ease-out)_calc(180ms*var(--motion-speed))]',
  'supports-[anchor-name:--calendar-day-a]:motion-reduce:[:is(&,&_*):has(>.c-calendar-grid):is(:has(.c-calendar-grid:not([aria-multiselectable])_.c-calendar-day[data-selected]:not([data-outside])),:has(.c-calendar-day[data-range-start]:not([data-outside])))]:before:transition-none! supports-[anchor-name:--calendar-day-a]:motion-reduce:[:is(&,&_*):has(>.c-calendar-grid):has(.c-calendar-day[data-range-end]:not([data-outside]))]:after:transition-none!',
].join(' ')

// Which way the months last turned, and how many times: the weeks are keyed by the count, so a new month's days
// mount afresh and come in from the side they turned to.
type Turn = { count: number; direction: 'none' | 'next' | 'previous' }
const TurnContext = createContext<Turn>({ count: 0, direction: 'none' })

// Counts the turns of a calendar's months. `firstShown` reads the month on screen before the first turn, from its
// days. A quiet turn, or `settle`, shows the new days at once: a picker's popup opening on its date's month.
function useMonthTurn(firstShown: () => string | undefined) {
  const [turn, setTurn] = useState<Turn>({ count: 0, direction: 'none' })
  const shown = useRef<string | undefined>(undefined)
  const turnTo = (month: string, quiet = false) => {
    const before = shown.current ?? firstShown()
    shown.current = month
    if (before === month) return
    const direction = quiet || !before ? 'none' : month < before ? 'previous' : 'next'
    setTurn((current) => ({ count: current.count + 1, direction }))
  }
  const settle = () => setTurn((current) => (current.direction === 'none' ? current : { ...current, direction: 'none' }))
  return { turn, turnTo, settle }
}

const firstMonthIn = (element: HTMLElement | null | undefined) =>
  element?.querySelector<HTMLElement>('[data-slot=calendar-day]:not([data-outside])')?.dataset.value?.slice(0, 7)

// After Keyframery's: a new month's days slide in 28px from the side the months turned to (the page's end for Next),
// out of a 6px blur, 460ms on the glide curve. The first month shown just appears.
const weeksIn = [
  'transition-[opacity,translate,filter] duration-[calc(460ms*var(--motion-speed))] ease-glide motion-reduce:transition-none',
  'in-data-[direction=next]:starting:opacity-0 in-data-[direction=next]:starting:blur-[6px] in-data-[direction=next]:starting:[translate:28px_0] rtl:in-data-[direction=next]:starting:[translate:-28px_0]',
  'in-data-[direction=previous]:starting:opacity-0 in-data-[direction=previous]:starting:blur-[6px] in-data-[direction=previous]:starting:[translate:-28px_0] rtl:in-data-[direction=previous]:starting:[translate:28px_0]',
].join(' ')

/**
 * What a `<Calendar>` tells the parts it draws, as shadcn's props: `captionLayout` ("dropdown": the month and the
 * year in two selects instead of the heading), `buttonVariant` (the arrows as the kit's Button of that variant,
 * instead of the calendar's own round steps) and whether the weekday headers are cut to two letters (when no
 * `weekdayFormat` is given). A date picker's calendar reads the defaults.
 */
type CalendarLook = { captionLayout: 'label' | 'dropdown'; buttonVariant?: ButtonVariant; shortWeekdays: boolean }
const CalendarLookContext = createContext<CalendarLook>({ captionLayout: 'label', shortWeekdays: true })

// The month or the year, as shadcn's: the native select lies invisible over its label and a chevron, so it opens
// the system's list on a press and reads its value aloud, while the label shows the design's type.
function CalendarDropdown({ kind }: { kind: 'month' | 'year' }) {
  const Select = kind === 'month' ? CalendarMonthSelect : CalendarYearSelect
  return (
    <Select
      aria-label={kind === 'month' ? 'Month' : 'Year'}
      className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      render={(props, state) => (
        <span data-slot="calendar-dropdown" className="relative inline-flex rounded-[var(--radius-sm)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring)">
          <select {...props} />
          <span
            aria-hidden="true"
            className="c-calendar-heading pointer-events-none flex items-center gap-1 [&_svg]:size-3.5 [&_svg]:[--icon-size:14px] [&_svg]:text-muted-foreground"
          >
            {state.options.find((option) => option.value === state.value)?.label ?? state.value}
            <Icon name="chevron-down" />
          </span>
        </span>
      )}
    />
  )
}

function CalendarHeader({ className }: { className?: string }) {
  const { captionLayout, buttonVariant } = useContext(CalendarLookContext)
  // buttonVariant dresses the arrows as the kit's Button; without it they are the calendar's own round steps.
  const step = buttonVariant ? cn(buttonClass({ variant: buttonVariant, size: 'icon-sm' }), 'size-8 min-h-8') : 'c-calendar-step'
  return (
    <div className={cn('c-calendar-header flex items-center justify-between gap-(--space-16)', headerParts, className)}>
      <CalendarPrevious className={step}>
        <Icon name="chevron-left" />
      </CalendarPrevious>
      {captionLayout === 'dropdown' ? (
        <span className="flex items-center justify-center gap-1.5">
          {/* The heading stays for screen readers, so a change of month is still announced. */}
          <CalendarHeading className="sr-only" />
          <CalendarDropdown kind="month" />
          <CalendarDropdown kind="year" />
        </span>
      ) : (
        <CalendarHeading className="c-calendar-heading" />
      )}
      <CalendarNext className={step}>
        <Icon name="chevron-right" />
      </CalendarNext>
    </div>
  )
}

/** A weekday's header, cut to two letters as shadcn's (Mo, Tu) unless the calendar sets `weekdayFormat`. */
function CalendarWeekday({ className, children, ...props }: Styled<ComponentProps<typeof CalendarWeekdayPrimitive>>) {
  const { shortWeekdays } = useContext(CalendarLookContext)
  return (
    <CalendarWeekdayPrimitive className={cn('c-calendar-weekday', className)} {...props}>
      {children ?? (shortWeekdays ? (state) => state.label.slice(0, 2) : undefined)}
    </CalendarWeekdayPrimitive>
  )
}

/**
 * A day of the grid, as shadcn's `CalendarDay`: the calendar draws it (its circle, a range's band, today's ring), and
 * its children may be a function of its state, to add a price or a mark under the date.
 */
function CalendarDay({ className, ...props }: Styled<ComponentProps<typeof CalendarDayPrimitive>>) {
  return <CalendarDayPrimitive className={cn('c-calendar-day', className)} {...props} />
}

function CalendarMonthGrid({
  offset = 0,
  className,
}: {
  offset?: number
  className?: string
}) {
  const turn = useContext(TurnContext)
  return (
    <CalendarGrid offset={offset} className={cn('c-calendar-grid', className)}>
      <CalendarWeekdays>
        {(index) => <CalendarWeekday index={index} />}
      </CalendarWeekdays>
      <CalendarWeeks key={turn.count} className={weeksIn}>
        {(cell) => (
          <CalendarDay value={cell.date} />
        )}
      </CalendarWeeks>
    </CalendarGrid>
  )
}

function CalendarMonths({ months = 1 }: { months?: number }) {
  return (
    <>
      <CalendarHeader />
      {/* A five-week month beside a six-week one keeps its own row height, not stretched to the other's. */}
      <div className={cn('flex flex-wrap items-start gap-(--space-32)', gridParts)}>
        {Array.from({ length: months }, (_, offset) => (
          <CalendarMonthGrid key={`month-${offset}`} offset={offset} />
        ))}
      </div>
    </>
  )
}

// `surface`: `none` drops the frame, its fill and its padding (a calendar laid straight on a page or in a panel);
// `flush` drops the frame and the side padding only (a sidebar's, which fills its width).
const surfaces = [
  'data-[surface=none]:p-0 data-[surface=none]:border-0 data-[surface=none]:bg-transparent',
  'data-[surface=flush]:px-0 data-[surface=flush]:border-0 data-[surface=flush]:bg-transparent',
].join(' ')

// `size`: `sm` 32px days and a one-line month in a tighter header, seven columns in a 16rem sidebar; `lg` 40px days
// 4px apart, under quiet caption weekdays, for a page whose whole subject is picking a day.
const sizes = [
  'data-[size=sm]:[&_.c-calendar-header]:gap-2 data-[size=sm]:[&_.c-calendar-heading]:text-sm data-[size=sm]:[&_.c-calendar-heading]:whitespace-nowrap data-[size=sm]:[&_.c-calendar-day]:w-8 data-[size=sm]:[&_.c-calendar-day]:h-8',
  'data-[size=lg]:gap-3 data-[size=lg]:[--calendar-day-size:40px] data-[size=lg]:[&_.c-calendar-grid]:[border-spacing:4px] data-[size=lg]:[&_.c-calendar-grid]:-m-1',
  'data-[size=lg]:[&_.c-calendar-weekday]:w-10 data-[size=lg]:[&_.c-calendar-weekday]:pb-0 data-[size=lg]:[&_.c-calendar-weekday]:text-caption data-[size=lg]:[&_.c-calendar-weekday]:font-regular data-[size=lg]:[&_.c-calendar-day]:w-10 data-[size=lg]:[&_.c-calendar-day]:h-10',
].join(' ')

// `phoneSurface="card"`: on a phone the calendar takes the page's width in a card of its own, its days sharing it.
const phoneSurfaces = [
  'max-md:data-[phone-surface=card]:grid max-md:data-[phone-surface=card]:w-full max-md:data-[phone-surface=card]:pt-3 max-md:data-[phone-surface=card]:px-3.5 max-md:data-[phone-surface=card]:pb-3.5 max-md:data-[phone-surface=card]:border max-md:data-[phone-surface=card]:border-border-muted max-md:data-[phone-surface=card]:rounded-surface max-md:data-[phone-surface=card]:bg-(--card)',
  'max-md:data-[phone-surface=card]:[&_.c-calendar-grid]:w-[calc(100%+8px)] max-md:data-[phone-surface=card]:[&_.c-calendar-grid]:table-fixed max-md:data-[phone-surface=card]:[&_.c-calendar-weekday]:w-auto max-md:data-[phone-surface=card]:[&_.c-calendar-day]:w-auto',
].join(' ')

type CalendarProps = Styled<ComponentProps<typeof CalendarPrimitive>> & {
  /** The frame round the days (see `surfaces`). */
  surface?: 'none' | 'flush'
  /** The days' size (see `sizes`). */
  size?: 'sm' | 'lg'
  /** The frame on a phone (see `phoneSurfaces`). */
  phoneSurface?: 'card'
  /** label: the month's name between the arrows; dropdown: a month and a year select, to jump far (a birthday). */
  captionLayout?: 'label' | 'dropdown'
  /** The arrows as the kit's Button of this variant (shadcn's `buttonVariant`); by default, the calendar's steps. */
  buttonVariant?: ButtonVariant
}

function Calendar({
  className,
  children,
  months,
  showOutsideDays = true,
  captionLayout = 'label',
  buttonVariant,
  weekdayFormat,
  onMonthChange,
  surface,
  size,
  phoneSurface,
  ...props
}: CalendarProps) {
  const root = useRef<HTMLDivElement>(null)
  const { turn, turnTo } = useMonthTurn(() => firstMonthIn(root.current))
  return (
    <CalendarLookContext.Provider value={{ captionLayout, buttonVariant, shortWeekdays: weekdayFormat === undefined }}>
    <TurnContext.Provider value={turn}>
    <CalendarPrimitive
      ref={root}
      data-direction={turn.direction}
      data-surface={surface}
      data-size={size}
      data-phone-surface={phoneSurface}
      onMonthChange={(month, details) => {
        turnTo(month)
        onMonthChange?.(month, details)
      }}
      className={cn(
        'c-calendar inline-grid gap-(--space-16) p-(--space-16) border border-halo rounded-surface bg-(--card) text-foreground data-disabled:opacity-40',
        // Inside a card the card is the frame: a second border and surface would draw a box in a box.
        'in-[.c-card]:grid in-[.c-card]:w-fit in-[.c-card]:max-w-full in-[.c-card]:mx-auto in-[.c-card]:p-0 in-[.c-card]:border-0 in-[.c-card]:bg-transparent',
        headerParts,
        gridParts,
        surfaces,
        sizes,
        phoneSurfaces,
        className,
      )}
      months={months}
      showOutsideDays={showOutsideDays}
      weekdayFormat={weekdayFormat}
      {...props}
    >
      {children ?? <CalendarMonths months={months} />}
    </CalendarPrimitive>
    </TurnContext.Provider>
    </CalendarLookContext.Provider>
  )
}

export type { CalendarProps }
export { Calendar, CalendarDay, CalendarHeader, CalendarMonthGrid, CalendarMonths, CalendarWeekday, firstMonthIn, TurnContext, useMonthTurn }
