import { cn } from '@cpq-platform/ui/lib/cn'
import {
  MeterIndicator as MeterIndicatorPrimitive,
  MeterLabel as MeterLabelPrimitive,
  Meter as MeterPrimitive,
  MeterTrack as MeterTrackPrimitive,
  MeterValue as MeterValuePrimitive,
} from '@ui-sdk/react/meter'
import type { ComponentProps, CSSProperties, ReactNode } from 'react'

type Styled<T> = Omit<T, 'className'> & { className?: string }

type MeterTone = 'default' | 'success' | 'warning' | 'danger'

type MeterProps = Styled<ComponentProps<typeof MeterPrimitive>> & {
  /** The fill's colour: `warning` near a limit, `danger` past it, `success` where a high reading is good. */
  tone?: MeterTone
}

function Meter({ tone = 'default', className, ...props }: MeterProps) {
  return (
    <MeterPrimitive
      data-tone={tone}
      className={cn('grid w-full grid-cols-[1fr_auto] items-baseline gap-x-(--space-16) gap-y-(--space-8)', className)}
      {...props}
    />
  )
}

function MeterLabel({
  className,
  ...props
}: Styled<ComponentProps<typeof MeterLabelPrimitive>>) {
  return <MeterLabelPrimitive className={cn('text-sm font-label leading-label', className)} {...props} />
}

function MeterValue({
  className,
  ...props
}: Styled<ComponentProps<typeof MeterValuePrimitive>>) {
  return (
    <MeterValuePrimitive
      className={cn(
        'text-sm leading-label text-muted-foreground tabular-nums',
        // In a ring's middle: the reading at the subheading size, in the heading weight and the text colour.
        'in-data-[slot=meter-ring-center]:text-foreground in-data-[slot=meter-ring-center]:text-subheading in-data-[slot=meter-ring-center]:[font-weight:var(--font-weight-heading)]',
        className,
      )}
      {...props}
    />
  )
}

function MeterTrack({
  className,
  ...props
}: Styled<ComponentProps<typeof MeterTrackPrimitive>>) {
  return (
    <MeterTrackPrimitive
      // An inset ring, not a border: the 1px edge must not shrink the fill.
      className={cn('col-span-full h-1.5 overflow-hidden rounded-pill bg-(--track) shadow-[inset_0_0_0_1px_var(--track-border)]', className)}
      {...props}
    />
  )
}

function MeterIndicator({
  className,
  ...props
}: Styled<ComponentProps<typeof MeterIndicatorPrimitive>>) {
  return (
    <MeterIndicatorPrimitive
      className={cn(
        // After Keyframery's: a new reading on the glide curve in 700ms, the fill's colour in 300ms. The Meter's `tone`
        // sets the colour; .tone-danger on an ancestor still turns it red.
        'h-full rounded-pill bg-(--brand) in-[.tone-danger]:bg-(--destructive)',
        'in-data-[tone=danger]:bg-(--destructive) in-data-[tone=warning]:bg-(--warning) in-data-[tone=success]:bg-(--success)',
        '[transition:width_calc(700ms*var(--motion-speed))_var(--ease-glide),background-color_calc(300ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  )
}

type MeterRingProps = Omit<Styled<ComponentProps<typeof MeterTrackPrimitive>>, 'children' | 'style'> & {
  style?: CSSProperties
  /** The ring's outer size, in px. */
  size?: number
  /** The stroke width of the track and the arc, in px. */
  thickness?: number
  /** What sits in the middle of the ring, usually a `MeterValue`. */
  children?: ReactNode
}

/**
 * The meter's track drawn as a ring, with the same geometry as ProgressRing: the arc starts at 12 o'clock, runs
 * clockwise with round ends, and follows the Meter's `tone`. A new reading moves it on the glide curve in 700ms.
 * Use it in place of `MeterTrack`.
 */
function MeterRing({ size = 96, thickness = 8, className, style, children, ...props }: MeterRingProps) {
  const center = size / 2
  const radius = (size - thickness) / 2
  return (
    <MeterTrackPrimitive
      data-slot="meter-ring"
      className={cn('relative grid size-(--meter-ring-size) place-items-center', className)}
      style={{ '--meter-ring-size': `${size}px`, ...style } as CSSProperties}
      {...props}
    >
      {(state: { percent: number }) => (
        <>
          <svg className="absolute inset-0 -rotate-90" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" focusable="false">
            <circle className="fill-none stroke-(--track)" cx={center} cy={center} r={radius} strokeWidth={thickness} />
            <circle
              className={cn(
                'fill-none stroke-(--brand) [stroke-linecap:round] in-[.tone-danger]:stroke-(--destructive)',
                'in-data-[tone=danger]:stroke-(--destructive) in-data-[tone=warning]:stroke-(--warning) in-data-[tone=success]:stroke-(--success)',
                '[transition:stroke-dasharray_calc(700ms*var(--motion-speed))_var(--ease-glide),stroke_calc(300ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
              )}
              cx={center}
              cy={center}
              r={radius}
              strokeWidth={thickness}
              pathLength={100}
              strokeDasharray={`${state.percent} 100`}
            />
          </svg>
          <div data-slot="meter-ring-center" className="relative grid place-items-center">
            {children}
          </div>
        </>
      )}
    </MeterTrackPrimitive>
  )
}

export type { MeterProps, MeterRingProps, MeterTone }
export { Meter, MeterIndicator, MeterLabel, MeterRing, MeterTrack, MeterValue }
