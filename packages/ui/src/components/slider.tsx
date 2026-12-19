import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { NumberRoll } from '@cpq-platform/ui/components/number-roll'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  SliderControl as SliderControlPrimitive,
  SliderIndicator as SliderIndicatorPrimitive,
  Slider as SliderPrimitive,
  SliderThumb as SliderThumbPrimitive,
  SliderTrack as SliderTrackPrimitive,
  SliderValue as SliderValuePrimitive,
} from '@ui-sdk/react/slider'
import type { ComponentProps } from 'react'

// After Keyframery's slider: a click or a key sends the thumb and the filled range to the new value on the glide
// curve (420ms), and they follow a drag closely (200ms); the thumb grows 1.3× while dragged, on the bounce curve.
const travel = [
  '[transition:left_calc(420ms*var(--motion-speed))_var(--ease-glide),right_calc(420ms*var(--motion-speed))_var(--ease-glide),bottom_calc(420ms*var(--motion-speed))_var(--ease-glide),width_calc(420ms*var(--motion-speed))_var(--ease-glide),height_calc(420ms*var(--motion-speed))_var(--ease-glide),scale_calc(260ms*var(--motion-speed))_var(--ease-bounce),box-shadow_calc(150ms*var(--motion-speed))_var(--ease-out)]',
  'data-dragging:[transition:left_calc(200ms*var(--motion-speed))_var(--ease-glide),right_calc(200ms*var(--motion-speed))_var(--ease-glide),bottom_calc(200ms*var(--motion-speed))_var(--ease-glide),width_calc(200ms*var(--motion-speed))_var(--ease-glide),height_calc(200ms*var(--motion-speed))_var(--ease-glide),scale_calc(260ms*var(--motion-speed))_var(--ease-bounce),box-shadow_calc(150ms*var(--motion-speed))_var(--ease-out)]',
  'motion-reduce:transition-none!',
].join(' ')

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

type SliderProps<Value extends number | number[] = number | number[]> =
  WithClassName<ComponentProps<typeof SliderPrimitive<Value>>> & {
    /** In place of 8px between the parts it lays out (its value above the control). */
    gap?: Gap
  }

/**
 * The slider's root. Passed no children, it draws its own control as shadcn's does: the track, the filled range and a
 * thumb per value (two for an array `value` or `defaultValue`). Compose `SliderControl`, `SliderTrack`,
 * `SliderRange`, `SliderThumb` and `SliderValue` inside it for anything more.
 */
function Slider<Value extends number | number[] = number | number[]>({
  className,
  children,
  gap,
  ...props
}: SliderProps<Value>) {
  const values: unknown = props.value ?? props.defaultValue
  const thumbs = Array.isArray(values) ? values.length : 1
  const label = props['aria-label']
  return (
    <SliderPrimitive<Value>
      className={cn(
        'flex w-full min-w-0 flex-col data-disabled:opacity-40 data-[orientation=vertical]:h-[200px] data-[orientation=vertical]:w-auto',
        gap === undefined ? 'gap-2' : gapClass[gap],
        className,
      )}
      {...props}
    >
      {children ?? (
        <SliderControl>
          {/* The thumbs sit in the track, which places them, as in the kit's own sliders. */}
          <SliderTrack>
            <SliderRange />
            {Array.from({ length: thumbs }, (_, index) => (
              <SliderThumb
                key={index}
                index={thumbs > 1 ? index : undefined}
                // The field inside the thumb is what a screen reader names: the slider's own name, and which thumb.
                aria-label={label && (thumbs > 1 ? `${label}, ${index + 1} of ${thumbs}` : label)}
              />
            ))}
          </SliderTrack>
        </SliderControl>
      )}
    </SliderPrimitive>
  )
}

function SliderValue({
  className,
  children,
  ...props
}: WithClassName<ComponentProps<typeof SliderValuePrimitive>>) {
  return (
    <SliderValuePrimitive
      className={cn('text-muted-foreground text-sm leading-label tracking-[0] tabular-nums', className)}
      {...props}
    >
      {/* After Keyframery's: the value's digits roll to the new number (NumberRoll); symbols and words stay. */}
      {children ?? ((state: { text: string }) => <NumberRoll text={state.text} />)}
    </SliderValuePrimitive>
  )
}

function SliderControl({
  className,
  inset = false,
  ...props
}: WithClassName<ComponentProps<typeof SliderControlPrimitive>> & {
  /** The track inset 16px at each end, by a thumb's half and its halo: at the ends the thumbs stay inside a narrow column or a sheet. */
  inset?: boolean
}) {
  return (
    <SliderControlPrimitive
      className={cn(
        'flex h-7 cursor-pointer items-center data-disabled:cursor-not-allowed',
        inset && 'px-4',
        'data-[orientation=vertical]:h-auto data-[orientation=vertical]:w-7 data-[orientation=vertical]:flex-1 data-[orientation=vertical]:justify-center',
        className,
      )}
      {...props}
    />
  )
}

function SliderTrack({
  className,
  ...props
}: WithClassName<ComponentProps<typeof SliderTrackPrimitive>>) {
  return (
    <SliderTrackPrimitive
      className={cn(
        // A ring, not a border, so the range keeps the track's full thickness.
        'h-1 w-full rounded-pill bg-(--track) shadow-[0_0_0_1px_var(--track-border)] data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1',
        className,
      )}
      {...props}
    />
  )
}

function SliderRange({
  className,
  ...props
}: WithClassName<ComponentProps<typeof SliderIndicatorPrimitive>>) {
  return (
    <SliderIndicatorPrimitive
      className={cn('rounded-[inherit] bg-checked', travel, className)}
      {...props}
    />
  )
}

type SliderThumbShape = 'circle' | 'square' | 'diamond' | 'ring' | 'needle' | 'pill'

// circle is the kit's own; the others only change the thumb's shape, size and colours.
const thumbShapes: Record<SliderThumbShape, string> = {
  circle: '',
  square: 'rounded-sm bg-background border-2 border-border',
  diamond: 'size-[14px] rotate-45 rounded-sm bg-checked border-2 border-background',
  ring: 'bg-background border-4 border-checked',
  needle: 'size-auto w-[10px] h-[24px] rounded-pill bg-checked border-3 border-background',
  pill: 'size-auto w-[28px] h-[14px] rounded-pill bg-background border-3 border-checked',
}

function SliderThumb({
  className,
  shape = 'circle',
  ...props
}: WithClassName<ComponentProps<typeof SliderThumbPrimitive>> & { shape?: SliderThumbShape }) {
  return (
    <SliderThumbPrimitive
      className={cn(
        'size-[18px] rounded-full bg-foreground shadow-[0_0_0_0_var(--brand-soft)] hover:shadow-[0_0_0_6px_var(--brand-soft)] data-dragging:shadow-[0_0_0_6px_var(--brand-soft)]',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring) data-dragging:scale-[1.3] motion-reduce:data-dragging:scale-none',
        travel,
        thumbShapes[shape],
        className,
      )}
      {...props}
    />
  )
}

// shadcn's name for the filled range.
const SliderIndicator = SliderRange

export type { SliderProps, SliderThumbShape }
export {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderRange,
  SliderThumb,
  SliderTrack,
  SliderValue,
}
