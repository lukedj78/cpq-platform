'use client'

import { inputClass, inputGroupButtonClass, inputGroupClass } from '@cpq-platform/ui/components/control'
import { Icon } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  NumberInputControl as NumberInputControlPrimitive,
  NumberInputDecrement as NumberInputDecrementPrimitive,
  NumberInputGroup as NumberInputGroupPrimitive,
  NumberInputIncrement as NumberInputIncrementPrimitive,
  NumberInput as NumberInputPrimitive,
  NumberInputScrubAreaCursor as NumberInputScrubAreaCursorPrimitive,
  NumberInputScrubArea as NumberInputScrubAreaPrimitive,
} from '@ui-sdk/react/number-input'
import { type ComponentProps, type CSSProperties, useEffect, useRef, useState } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

function NumberInput({
  className,
  ...props
}: WithClassName<ComponentProps<typeof NumberInputPrimitive>>) {
  return (
    <NumberInputPrimitive
      className={cn('flex w-full min-w-0 flex-col gap-2', className)}
      {...props}
    />
  )
}

type NumberInputGroupLayout = 'default' | 'inset' | 'stacked' | 'scrub' | 'stepper'

const groupLayout: Record<NumberInputGroupLayout, string> = {
  default: '',
  // Small buttons sit inside the field's edge, 8px from it.
  inset: 'px-(--space-8)',
  // Two half-height buttons, one above the other, close to the end edge.
  stacked: 'pe-1',
  // A scrub handle leads the field.
  scrub: 'gap-1.5 ps-3.5',
  // No frame: two round buttons (Decrement and Increment `round`) with the count between them, as text, not a field in
  // a field. Each part shows its own ring with focus, the count's round as the buttons'.
  stepper:
    'w-auto max-w-none min-h-0 gap-2 p-0 border-0 bg-transparent shadow-none has-[input:focus-visible]:outline-0 [&>.c-input-group-button:first-child]:ms-0 [&>.c-input-group-button:last-child]:me-0 [&_.c-input]:flex-none [&_.c-input]:py-0 [&_.c-input]:rounded-full [&>:focus-visible]:outline-2 [&>:focus-visible]:outline-(--ring) [&>:focus-visible]:outline-offset-2',
}

function NumberInputGroup({
  className,
  layout = 'default',
  ...props
}: WithClassName<ComponentProps<typeof NumberInputGroupPrimitive>> & {
  /** How the buttons or handle sit in the field: `inset`, `stacked`, `scrub`, `stepper`. */
  layout?: NumberInputGroupLayout
}) {
  return (
    <NumberInputGroupPrimitive
      className={cn(inputGroupClass, 'c-number-input-group max-w-[220px]', groupLayout[layout], className)}
      {...props}
    />
  )
}

// After Keyframery's: a step button gives to 0.84 and 1px down under a press and springs back in 280ms on the
// bounce curve; its fill follows in 120ms.
const stepClass = [
  '[transition:background-color_calc(120ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(280ms*var(--motion-speed))_var(--ease-bounce),translate_calc(280ms*var(--motion-speed))_var(--ease-bounce)]',
  'not-data-disabled:active:scale-[0.84] not-data-disabled:active:[translate:0_1px] motion-reduce:transition-none!',
].join(' ')

// After Keyframery's: a digit that changes slides out of its slot as the new one slides in, up from below when the
// value grows and down from above when it shrinks, 500ms on the glide curve.
const valueClass =
  'pointer-events-none absolute inset-0 grid items-center overflow-hidden whitespace-pre text-foreground tabular-nums in-data-typing:invisible'

const digitClass = [
  'inline-grid h-[1lh] overflow-hidden align-top [&>span]:col-start-1 [&>span]:row-start-1',
  '[&>[data-leaving]]:animate-[kit-number-slide-out_calc(500ms*var(--motion-speed))_var(--ease-glide)_forwards]',
  '[&>:not([data-leaving])]:animate-[kit-number-slide-in_calc(500ms*var(--motion-speed))_var(--ease-glide)_backwards]',
  'motion-reduce:[&>*]:animate-none! motion-reduce:[&>[data-leaving]]:hidden',
].join(' ')

// After Keyframery's: while a step button is held the field leans 3px toward it, and springs back in 300ms.
const fieldClass = [
  'relative flex min-w-0 flex-1 self-stretch',
  '[transition:translate_calc(300ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none!',
  '[.c-number-input-group:has([data-slot=number-input-increment]:not([data-disabled]):active)_&]:[translate:3px_0]',
  '[.c-number-input-group:has([data-slot=number-input-decrement]:not([data-disabled]):active)_&]:[translate:-3px_0]',
  'rtl:[.c-number-input-group:has([data-slot=number-input-increment]:not([data-disabled]):active)_&]:[translate:-3px_0]',
  'rtl:[.c-number-input-group:has([data-slot=number-input-decrement]:not([data-disabled]):active)_&]:[translate:3px_0]',
].join(' ')

function NumberInputControl({
  className,
  ...props
}: WithClassName<ComponentProps<typeof NumberInputControlPrimitive>>) {
  return (
    <span data-slot="number-input-field" className={fieldClass}>
      <NumberInputControlPrimitive
        className={cn(
          inputClass,
          'text-center tabular-nums',
          // The sliding value is drawn over the field until someone types in it; the input's own text stays, unseen.
          'caret-foreground in-data-rolling:not-in-data-typing:text-transparent',
          className,
        )}
        render={(control, state) => (
          <>
            <input {...control} />
            <ValueSlide value={state.value} />
          </>
        )}
        {...props}
      />
    </span>
  )
}

// Keys that step the value rather than edit its text.
const steps = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'])

/**
 * The input's text, drawn over it so the digits that change can slide. It reads the text the input shows, so format
 * and locale are the field's own.
 */
function ValueSlide({ value }: { value: number | null }) {
  const own = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState<{ now: string; before?: string; up: boolean; turn: number; value: number | null }>({
    now: '',
    up: true,
    turn: 0,
    value,
  })
  useEffect(() => {
    const input = own.current?.previousElementSibling
    if (!(input instanceof HTMLInputElement)) return
    const text = input.value
    setShown((was) =>
      text === was.now
        ? was
        : was.turn === 0 && !was.now
          ? { ...was, now: text, value, turn: 1 }
          : { now: text, before: was.now, up: (value ?? 0) >= (was.value ?? 0), turn: was.turn + 1, value },
    )
  }, [value])
  // The text sits where the input draws its own: its padding, type and alignment, whatever a page sets on it.
  useEffect(() => {
    const to = own.current
    const from = to?.previousElementSibling
    if (!to || !(from instanceof HTMLInputElement)) return
    const copy = () => {
      const style = getComputedStyle(from)
      to.style.paddingInline = `${style.paddingInlineStart} ${style.paddingInlineEnd}`
      // Chrome leaves the font shorthand empty when a font feature is set, so the parts go one by one.
      for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'fontFeatureSettings', 'fontVariationSettings', 'fontVariantNumeric'] as const) {
        to.style[key] = style[key]
      }
      to.style.justifyItems = { center: 'center', right: 'end', end: 'end' }[style.textAlign] ?? 'start'
    }
    copy()
    to.parentElement?.setAttribute('data-rolling', '')
    const observer = new ResizeObserver(copy)
    observer.observe(from)
    // A step button moves focus into the field, so focus alone doesn't mean typing: a click in the field, a paste or a
    // key that isn't a step does. Until then the digits keep sliding, arrow keys included.
    const field = to.parentElement
    const typing = () => field?.setAttribute('data-typing', '')
    const key = (event: KeyboardEvent) => {
      if (!steps.has(event.key) && !event.metaKey && !event.ctrlKey && event.key.length === 1) typing()
      if (event.key === 'Backspace' || event.key === 'Delete') typing()
      if (steps.has(event.key)) field?.removeAttribute('data-typing')
    }
    // A step button or a scrub ends the typing: the digits slide again.
    const root = from.closest('[data-slot=number-input]')
    const press = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-slot^=number-input-increment],[data-slot^=number-input-decrement],[data-slot=number-input-scrub-area]')) {
        field?.removeAttribute('data-typing')
      }
    }
    // Leaving the field formats what was typed, often without changing the number: take the text as it is, unmoved.
    const settle = () => {
      field?.removeAttribute('data-typing')
      requestAnimationFrame(() => setShown((was) => (from.value === was.now ? was : { ...was, now: from.value, before: undefined })))
    }
    from.addEventListener('pointerdown', typing)
    root?.addEventListener('pointerdown', press)
    from.addEventListener('keydown', key)
    from.addEventListener('paste', typing)
    from.addEventListener('blur', settle)
    return () => {
      from.removeEventListener('pointerdown', typing)
      root?.removeEventListener('pointerdown', press)
      from.removeEventListener('keydown', key)
      from.removeEventListener('paste', typing)
      from.removeEventListener('blur', settle)
      observer.disconnect()
      to.parentElement?.removeAttribute('data-rolling')
    }
  }, [])
  // Only the characters that changed move, each in its own slot; the rest stay plain text. Places are counted from
  // the right, so the units stay the units.
  const before = shown.turn > 1 ? shown.before : undefined
  const parts: { text: string; from?: string; key: number }[] = []
  shown.now.split('').forEach((char, index) => {
    const place = shown.now.length - index
    const from = before?.[before.length - place]
    const last = parts.at(-1)
    if (before === undefined || from === char) {
      if (last && last.from === undefined) last.text += char
      else parts.push({ text: char, key: place })
    } else parts.push({ text: char, from: from ?? '', key: place })
  })
  return (
    <span
      ref={own}
      aria-hidden="true"
      data-slot="number-input-value"
      className={valueClass}
      style={{ '--slide': shown.up ? 1 : -1 } as CSSProperties}
    >
      <span>
        {parts.map((part) =>
          part.from === undefined ? (
            <span key={`text-${part.key}`}>{part.text}</span>
          ) : (
            <span key={`turn-${shown.turn}-${part.key}`} data-slot="number-input-digit" className={digitClass}>
              {part.from && <span data-leaving="">{part.from}</span>}
              <span onAnimationEnd={() => setShown((was) => (was.turn === shown.turn ? { ...was, before: undefined } : was))}>
                {part.text}
              </span>
            </span>
          ),
        )}
      </span>
    </span>
  )
}

function StepIcon({ plus }: { plus?: boolean }) {
  return <Icon name={plus ? 'plus' : 'minus'} />
}

type StepAppearance = 'default' | 'inset' | 'half' | 'round'

const stepAppearance: Record<StepAppearance, string> = {
  default: '',
  // A small square button with its own edge, drawn inside the field.
  inset: 'size-6 m-0 border-border rounded-sm',
  // Half a control tall, to stack two: its icon is smaller too (12px).
  half: 'size-auto w-7 h-[calc(var(--control-height)/2-4px)] rounded-sm',
  // A 32px circle in the line, in the ink; at its limit, the quiet line and a faint ink (a group `stepper`).
  round:
    'size-8 m-0 border-border rounded-full text-foreground data-disabled:border-border-muted data-disabled:text-border disabled:border-border-muted disabled:text-border',
}

function NumberInputDecrement({
  className,
  children,
  appearance = 'default',
  ...props
}: WithClassName<ComponentProps<typeof NumberInputDecrementPrimitive>> & {
  /** `inset`: a small square with an edge; `half`: half the field's height, for a stacked pair; `round`: a 32px circle. */
  appearance?: StepAppearance
}) {
  return (
    <NumberInputDecrementPrimitive
      className={cn(inputGroupButtonClass, stepClass, stepAppearance[appearance], className)}
      {...props}
    >
      {children ?? <StepIcon />}
    </NumberInputDecrementPrimitive>
  )
}

function NumberInputIncrement({
  className,
  children,
  appearance = 'default',
  ...props
}: WithClassName<ComponentProps<typeof NumberInputIncrementPrimitive>> & {
  /** `inset`: a small square with an edge; `half`: half the field's height, for a stacked pair; `round`: a 32px circle. */
  appearance?: StepAppearance
}) {
  return (
    <NumberInputIncrementPrimitive
      className={cn(inputGroupButtonClass, stepClass, stepAppearance[appearance], className)}
      {...props}
    >
      {children ?? <StepIcon plus />}
    </NumberInputIncrementPrimitive>
  )
}

/** A handle (a label, a letter) that changes the value while dragged sideways, as in a design tool. */
function NumberInputScrubArea({
  className,
  handle = false,
  ...props
}: WithClassName<ComponentProps<typeof NumberInputScrubAreaPrimitive>> & {
  /** A narrow monospaced caption, for a single letter (X, W) leading the field. */
  handle?: boolean
}) {
  return (
    <NumberInputScrubAreaPrimitive
      className={cn(
        'inline-flex cursor-ew-resize touch-none select-none items-center text-muted-foreground',
        'not-data-disabled:hover:text-foreground data-scrubbing:text-foreground data-disabled:cursor-not-allowed',
        'data-[orientation=vertical]:cursor-ns-resize',
        'transition-[color] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none!',
        handle && 'w-3 justify-center font-mono text-caption',
        className,
      )}
      {...props}
    />
  )
}

/** The cursor drawn while the pointer is locked during a drag; the icon is centred on the pointer. */
function NumberInputScrubAreaCursor({
  className,
  children,
  ...props
}: WithClassName<ComponentProps<typeof NumberInputScrubAreaCursorPrimitive>>) {
  return (
    <NumberInputScrubAreaCursorPrimitive
      className={cn('pointer-events-none text-foreground [&_svg]:-ms-2 [&_svg]:-mt-2 [&_svg]:size-4', className)}
      {...props}
    >
      {children ?? <Icon name="arrow-right-left" />}
    </NumberInputScrubAreaCursorPrimitive>
  )
}

export {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
  NumberInputScrubArea,
  NumberInputScrubAreaCursor,
}
