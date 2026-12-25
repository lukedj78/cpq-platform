'use client'

import {
  type ButtonEffect,
  type ButtonShape,
  type ButtonSize,
  type ButtonVariant,
  buttonClass,
  buttonVariants,
} from '@cpq-platform/ui/components/button-variants'
import { Button as ButtonPrimitive, type ButtonState } from '@ui-sdk/react/button'
import { type ComponentProps, type PointerEvent, type ReactNode, useSyncExternalStore } from 'react'


type ButtonProps = Omit<ComponentProps<typeof ButtonPrimitive>, 'className'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  effect?: ButtonEffect
  shape?: ButtonShape
  /** Lifted off the page with the popup's shadow: a button that floats over content (a bar's action, over a photo). */
  raised?: boolean
  className?: string
  /** Shows the waiting look from outside, for a button whose action another part runs (an alert dialog's Close). */
  pending?: boolean
}

/**
 * Puts the ripple's origin where the pointer went down, then restarts its
 * animation. `data-rippling` stays afterwards: the wave ends invisible.
 */
function startRipple(event: PointerEvent<HTMLElement>) {
  const button = event.currentTarget
  const box = button.getBoundingClientRect()
  button.style.setProperty('--ripple-x', `${event.clientX - box.left}px`)
  button.style.setProperty('--ripple-y', `${event.clientY - box.top}px`)
  button.removeAttribute('data-rippling')
  // Reading layout between the two lets the same animation run again.
  void button.offsetWidth
  button.setAttribute('data-rippling', '')
}

// Only while the button waits is its content wrapped, so at rest it holds its children directly, as shadcn's does
// (`[&>svg]`, `has-[>svg]` find the icon). The wrapper passes the button's layout on (it fills the button and inherits
// its alignment, gap and direction), so what's inside lays out as if it weren't there. It arrives with the press and
// rises 6px out of a 4px blur and out of sight, 460ms on the glide curve.
const label = [
  'flex flex-[1_1_auto] self-stretch min-w-0 rounded-[inherit] [align-items:inherit] [justify-content:inherit] gap-[inherit] [flex-direction:inherit] [flex-wrap:inherit]',
  'transition-[opacity,translate,filter] duration-[calc(460ms*var(--motion-speed))] ease-glide opacity-0 [translate:0_-6px] blur-[4px] starting:opacity-100 starting:[translate:0_0] starting:blur-none motion-reduce:transition-none',
].join(' ')
// The spinner fades in over it (200ms) and turns once every 700ms.
const spinner =
  'pointer-events-none absolute inset-0 grid place-items-center opacity-100 starting:opacity-0 transition-opacity duration-[calc(200ms*var(--motion-speed))] ease-glide motion-reduce:transition-none'

function withLabel(content: ReactNode, pending: boolean) {
  if (content === undefined || content === null || !pending) return content
  return (
    <>
      <span data-slot="button-label" className={label}>
        {content}
      </span>
      <span data-slot="button-pending" aria-hidden="true" className={spinner}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="size-4 animate-[kit-spinner-turn_calc(700ms*var(--motion-speed))_linear_infinite] motion-reduce:animate-none!">
          <circle cx="8" cy="8" r="5.75" opacity="0.25" />
          <path d="M13.75 8A5.75 5.75 0 0 0 8 2.25" />
        </svg>
      </span>
    </>
  )
}

const subscribeNever = () => () => {}

/**
 * False in the server's HTML, true once React runs the page. A form's submit button waits for it: pressed before, it
 * would send the form natively (a reload with nothing sent) instead of through the page's own handler.
 */
function useHydrated() {
  return useSyncExternalStore(subscribeNever, () => true, () => false)
}

function Button({ variant, size, effect, shape, raised, className, onPointerDown, children, pending, ...props }: ButtonProps) {
  const hydrated = useHydrated()
  const waiting = props.type === 'submit' && !hydrated
  return (
    <ButtonPrimitive
      data-variant={variant ?? 'default'}
      data-size={size ?? 'default'}
      data-effect={effect}
      className={buttonClass({ variant, size, effect, shape, raised, className })}
      onPointerDown={
        effect === 'ripple'
          ? (event: PointerEvent<HTMLButtonElement>) => {
              startRipple(event)
              onPointerDown?.(event)
            }
          : onPointerDown
      }
      {...props}
      disabled={props.disabled || waiting}
    >
      {(state: ButtonState) => withLabel(typeof children === 'function' ? children(state) : children, state.pending || pending === true)}
    </ButtonPrimitive>
  )
}

export type { ButtonEffect, ButtonProps, ButtonShape, ButtonSize, ButtonVariant }
export { Button, buttonClass, buttonVariants }
