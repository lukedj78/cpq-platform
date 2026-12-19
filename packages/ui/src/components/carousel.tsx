import { type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  CarouselContent as CarouselContentPrimitive,
  CarouselIndicatorGroup as CarouselIndicatorGroupPrimitive,
  CarouselIndicator as CarouselIndicatorPrimitive,
  CarouselItem as CarouselItemPrimitive,
  CarouselNext as CarouselNextPrimitive,
  CarouselPlayToggle as CarouselPlayTogglePrimitive,
  CarouselPrevious as CarouselPreviousPrimitive,
  Carousel as CarouselPrimitive,
  CarouselViewport as CarouselViewportPrimitive,
  createCarouselController,
} from '@ui-sdk/react/carousel'
import type { ComponentProps } from 'react'

// The arrows and the play button give under a press (0.9) and spring back, on the bounce curve (stepClass).
const pressStep = 'not-data-disabled:active:scale-[0.9] motion-reduce:active:scale-none'

import { Icon } from '@cpq-platform/ui/components/icon'

// Its icon is sized through --icon-size, not size-…!, so a block's own `svg { width }` still wins over it.
const stepClass = [
  'inline-flex items-center justify-center size-(--control-height) p-0 border border-border rounded-pill bg-transparent text-foreground cursor-pointer',
  // Colours and the fade at an end (data-disabled) in 150ms; the press on the bounce curve.
  '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),border-color_calc(150ms*var(--motion-speed))_var(--ease-out),opacity_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(220ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none',
  'not-data-disabled:hover:bg-accent not-data-disabled:hover:border-foreground data-disabled:opacity-40 data-disabled:cursor-not-allowed',
  '[&_svg]:[--icon-size:18px] [&_svg]:size-[18px]',
]
// A photo's arrow: a disc in the popover's fill over the picture, centred on its side, shown while the pointer or
// focus is on the carousel. On a photo it doesn't darken on hover; it grows a little (1.06).
const photoStepClass = [
  'absolute top-1/2 z-2 inline-flex items-center justify-center size-8 p-0 [translate:0_-50%] border-0 rounded-full bg-popover text-foreground shadow-popup cursor-pointer',
  'opacity-0 [transition:opacity_var(--duration)_var(--ease)] motion-reduce:[transition:none] data-disabled:invisible data-disabled:opacity-0',
  'group-hover/carousel:opacity-100 group-focus-within/carousel:opacity-100 not-data-disabled:hover:bg-popover not-data-disabled:hover:scale-[1.06] not-data-disabled:active:scale-[1.06]',
  'focus-visible:outline-2 focus-visible:outline-popover focus-visible:outline-offset-2',
]
const photoSide = { previous: 'start-3', next: 'end-3' }
// The arrows mirror right to left; play and pause read the same in either direction, so the toggle doesn't.
const mirrorStep = 'rtl:[&_svg]:[scale:-1_1]'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

function Carousel({
  className,
  ...props
}: WithClassName<ComponentProps<typeof CarouselPrimitive>>) {
  return (
    <CarouselPrimitive className={cn('group/carousel relative grid content-start gap-4 min-w-0', className)} {...props} />
  )
}

type CarouselContentProps = WithClassName<
  ComponentProps<typeof CarouselContentPrimitive>
> & {
  viewportClassName?: string
  /** Names the scrolling strip for screen readers. */
  viewportLabel?: string
  /**
   * The space between slides. By default shadcn's: 16px, as each slide's start padding (the strip pulled back by as
   * much). Or the kit's flex gap: none (a slide per page), sm (8px) or md (12px, for several to a page).
   */
  gap?: 'none' | 'sm' | 'md'
}

function CarouselContent({
  className,
  viewportClassName,
  viewportLabel = 'Slides',
  gap,
  ...props
}: CarouselContentProps) {
  return (
    // It scrolls sideways, so it takes focus: arrow keys scroll it when its slides hold nothing focusable.
    <CarouselViewportPrimitive
      className={cn(
        // It takes focus so the keyboard can scroll it: show where focus is.
        'min-w-0 rounded-surface [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-dragging:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring)',
        viewportClassName,
      )}
      tabIndex={0}
      role="group"
      aria-label={viewportLabel}
    >
      <CarouselContentPrimitive
        data-gap={gap}
        className={cn(
          'flex data-[orientation=vertical]:flex-col data-[gap=sm]:gap-2 data-[gap=md]:gap-3',
          // shadcn's spacing, when no gap is given: the strip starts 16px back, and each slide pads 16px at its start.
          'not-data-gap:data-[orientation=horizontal]:-ms-4 not-data-gap:data-[orientation=vertical]:-mt-4',
          className,
        )}
        {...props}
      />
    </CarouselViewportPrimitive>
  )
}

type CarouselItemProps = WithClassName<ComponentProps<typeof CarouselItemPrimitive>> & {
  /** bare (shadcn's): only its content (a photo, a cover); card: a surface 360px tall at the least, with its padding. */
  appearance?: 'card' | 'bare'
  /** glow: the design's glow surface, for the one slide that catches the light. */
  tone?: 'default' | 'glow'
  /**
   * depth: the slide's content follows --slide-scale, --slide-turn (a turn around its upright axis) and
   * --slide-opacity, set by you from the slide's place, and glides between them (480ms; still under reduced motion).
   */
  effect?: 'none' | 'depth'
}

function CarouselItem({
  className,
  appearance = 'bare',
  tone = 'default',
  effect = 'none',
  ...props
}: CarouselItemProps) {
  return (
    <CarouselItemPrimitive
      data-appearance={appearance}
      data-tone={tone === 'default' ? undefined : tone}
      data-effect={effect === 'none' ? undefined : effect}
      className={cn(
        'min-w-0 shrink-0 grow-0 basis-full',
        // shadcn's spacing, inside a strip with no gap: 16px at the slide's start.
        '[[data-slot=carousel-content]:not([data-gap])>&]:data-[orientation=horizontal]:ps-4 [[data-slot=carousel-content]:not([data-gap])>&]:data-[orientation=vertical]:pt-4',
        // --glow may be a gradient or a plain color, so restate the whole background.
        // Plain classes, not keyed on the attribute, so a slide's own (min-h-[220px], p-4) still win over them.
        appearance === 'card' &&
          'grid content-between gap-8 min-h-[360px] p-6 overflow-hidden rounded-surface bg-(--card) text-foreground shadow-[inset_0_0_0_1px_var(--halo)]',
        '[&.tone-glow]:[background:var(--glow)] data-[tone=glow]:tone-glow data-[tone=glow]:[background:var(--glow)]',
        // effect="depth", after Keyframery's: the content turns and scales on the glide curve (480ms), and fades in 460ms.
        'data-[effect=depth]:*:[transform:rotateY(var(--slide-turn,0deg))] data-[effect=depth]:*:[scale:var(--slide-scale,1)] data-[effect=depth]:*:opacity-(--slide-opacity,1)',
        'data-[effect=depth]:*:[transition:transform_calc(480ms*var(--motion-speed))_var(--ease-glide),scale_calc(480ms*var(--motion-speed))_var(--ease-glide),opacity_calc(460ms*var(--motion-speed))_var(--ease-out)] motion-reduce:data-[effect=depth]:*:transition-none',
        // After Keyframery's: a slide off the current page steps back (0.4, 460ms), and its picture with it, a little
        // smaller and out of focus (0.9, 2px blur, 520ms on the glide curve); the current page's come forward. Only
        // once the carousel has marked its current page: the server's HTML marks none, and every slide would start dim.
        '[transition:opacity_calc(460ms*var(--motion-speed))_var(--ease-out)] [[data-slot=carousel]:has([data-active])_&]:not-data-active:opacity-40 motion-reduce:transition-none',
        '[&>:is(figure,img)]:[transition:scale_calc(520ms*var(--motion-speed))_var(--ease-glide),filter_calc(520ms*var(--motion-speed))_var(--ease-glide)] [[data-slot=carousel]:has([data-active])_&]:not-data-active:[&>:is(figure,img)]:scale-90 [[data-slot=carousel]:has([data-active])_&]:not-data-active:[&>:is(figure,img)]:blur-[2px] motion-reduce:[&>:is(figure,img)]:transition-none',
        className,
      )}
      {...props}
    />
  )
}

/**
 * An arrow's look and place, as shadcn's: `variant` and `size` are the kit's Button's (outline, icon-sm), or
 * `variant="step"` for the kit's own round step; `placement` "sides" sets it beside the slides (above and below
 * them when vertical), "inline" leaves it where you put it, in a row of controls under them.
 */
type CarouselStepProps = {
  variant?: ButtonVariant | 'step' | 'photo'
  size?: ButtonSize
  placement?: 'sides' | 'inline'
}

const sideOf = {
  previous:
    'absolute touch-manipulation group-data-[orientation=horizontal]/carousel:inset-y-0 group-data-[orientation=horizontal]/carousel:-start-12 group-data-[orientation=horizontal]/carousel:my-auto group-data-[orientation=vertical]/carousel:-top-12 group-data-[orientation=vertical]/carousel:start-1/2 group-data-[orientation=vertical]/carousel:-translate-x-1/2 group-data-[orientation=vertical]/carousel:rotate-90',
  next: 'absolute touch-manipulation group-data-[orientation=horizontal]/carousel:inset-y-0 group-data-[orientation=horizontal]/carousel:-end-12 group-data-[orientation=horizontal]/carousel:my-auto group-data-[orientation=vertical]/carousel:-bottom-12 group-data-[orientation=vertical]/carousel:start-1/2 group-data-[orientation=vertical]/carousel:-translate-x-1/2 group-data-[orientation=vertical]/carousel:rotate-90',
}

function stepLook(side: 'previous' | 'next', { variant = 'outline', size = 'icon-sm', placement = 'sides' }: CarouselStepProps) {
  // The photo's arrow is the step, redrawn over the picture: its own look comes last, so it wins.
  if (variant === 'photo') return cn(stepClass, mirrorStep, pressStep, photoStepClass, photoSide[side])
  return cn(
    variant === 'step' ? stepClass : [buttonClass({ variant, size }), 'data-disabled:pointer-events-none data-disabled:opacity-50'],
    mirrorStep,
    pressStep,
    placement === 'sides' && sideOf[side],
  )
}

function CarouselPrevious({
  className,
  children,
  variant,
  size,
  placement,
  'aria-label': ariaLabel = 'Previous slide',
  ...props
}: WithClassName<ComponentProps<typeof CarouselPreviousPrimitive>> & CarouselStepProps) {
  return (
    <CarouselPreviousPrimitive
      data-placement={placement ?? 'sides'}
      className={cn(stepLook('previous', { variant, size, placement }), className)}
      aria-label={ariaLabel}
      {...props}
    >
      {children ?? <Icon name="arrow-left" />}
    </CarouselPreviousPrimitive>
  )
}

function CarouselNext({
  className,
  children,
  variant,
  size,
  placement,
  'aria-label': ariaLabel = 'Next slide',
  ...props
}: WithClassName<ComponentProps<typeof CarouselNextPrimitive>> & CarouselStepProps) {
  return (
    <CarouselNextPrimitive
      data-placement={placement ?? 'sides'}
      className={cn(stepLook('next', { variant, size, placement }), className)}
      aria-label={ariaLabel}
      {...props}
    >
      {children ?? <Icon name="arrow-right" />}
    </CarouselNextPrimitive>
  )
}

function CarouselIndicators({
  className,
  ...props
}: WithClassName<ComponentProps<typeof CarouselIndicatorGroupPrimitive>>) {
  return (
    <CarouselIndicatorGroupPrimitive
      className={cn('flex items-center gap-1 has-[>[data-appearance=thumbnail]]:gap-2 has-[>[data-appearance=photo]]:gap-1.5', className)}
      {...props}
    />
  )
}

const dotClass = [
  'inline-flex items-center justify-center w-5 h-6 p-0 border-0 rounded-pill bg-transparent cursor-pointer data-selected:w-9',
  '[transition:width_calc(560ms*var(--motion-speed))_var(--ease-glide),scale_calc(220ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none',
  "before:content-[''] before:size-2 before:rounded-pill before:bg-border not-data-selected:hover:before:bg-muted-foreground data-selected:before:w-6 data-selected:before:bg-checked",
  'before:[transition:width_calc(560ms*var(--motion-speed))_var(--ease-glide),background-color_calc(200ms*var(--motion-speed))_var(--ease-out)] motion-reduce:before:transition-none',
]
// A photo's dot: 7px, in the popover's fill, the others dimmed (0.6); it doesn't stretch when current.
const photoDotClass = [
  ...dotClass,
  'w-[7px] h-[7px] min-w-0 data-selected:w-[7px] bg-popover opacity-60 data-selected:opacity-100 data-active:opacity-100 aria-[current=true]:opacity-100',
]
// A thumbnail: a square up to 44px (28px at the least), its picture dimmed (0.5) until it is the current one, which
// shows in full inside a 2px ring, in 200ms.
const thumbnailClass = [
  'relative flex-[0_1_44px] min-w-7 aspect-square p-0 border-0 rounded-sm bg-transparent cursor-pointer',
  '[transition:scale_calc(220ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none',
  '*:block *:size-full *:object-cover *:rounded-[inherit] *:opacity-50 data-selected:*:opacity-100',
  '*:outline-2 *:outline-offset-2 *:outline-transparent data-selected:*:outline-(--checked)',
  '*:[transition:opacity_calc(200ms*var(--motion-speed))_var(--ease-out),outline-color_calc(200ms*var(--motion-speed))_var(--ease-out)] motion-reduce:*:transition-none',
]

type CarouselIndicatorProps = WithClassName<ComponentProps<typeof CarouselIndicatorPrimitive>> & {
  /**
   * dot: the kit's dot, stretching into a pill when current; photo: a small dot over a picture (see photoDotClass);
   * thumbnail: the picture you pass as children.
   */
  appearance?: 'dot' | 'photo' | 'thumbnail'
}

function CarouselIndicator({
  className,
  appearance = 'dot',
  ...props
}: CarouselIndicatorProps) {
  return (
    <CarouselIndicatorPrimitive
      data-appearance={appearance === 'dot' ? undefined : appearance}
      className={cn(
        'active:scale-[0.8] motion-reduce:active:scale-none',
        appearance === 'thumbnail' ? thumbnailClass : appearance === 'photo' ? photoDotClass : dotClass,
        className,
      )}
      {...props}
    />
  )
}

type CarouselPlayToggleProps = WithClassName<
  ComponentProps<typeof CarouselPlayTogglePrimitive>
> & {
  /** Its name while stopped. */
  playLabel?: string
  /** Its name while rotating. */
  pauseLabel?: string
}

/**
 * Starts and stops the rotation set by `playing` or `defaultPlaying` on the
 * Carousel (WCAG 2.2.2). By default a play or pause icon, named "Play slides"
 * or "Pause slides" by its state; pass children to show your own.
 */
function CarouselPlayToggle({
  className,
  children,
  playLabel = 'Play slides',
  pauseLabel = 'Pause slides',
  ...props
}: CarouselPlayToggleProps) {
  return (
    <CarouselPlayTogglePrimitive
      className={cn('', stepClass, pressStep, className)}
      {...props}
    >
      {children ??
        ((state) => (
          <>
            <Icon name={state.playing ? 'pause' : 'play'} />
            <span className="sr-only">
              {state.playing ? pauseLabel : playLabel}
            </span>
          </>
        ))}
    </CarouselPlayTogglePrimitive>
  )
}

export type { CarouselContentProps, CarouselIndicatorProps, CarouselItemProps, CarouselPlayToggleProps, CarouselStepProps }
export {
  Carousel,
  CarouselContent,
  CarouselIndicator,
  CarouselIndicators,
  CarouselItem,
  CarouselNext,
  CarouselPlayToggle,
  CarouselPrevious,
  createCarouselController,
}
