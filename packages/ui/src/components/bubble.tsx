import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import type { ComponentProps } from 'react'

type BubbleVariant = 'default' | 'secondary' | 'muted' | 'tinted' | 'outline' | 'ghost' | 'destructive'

/** Bubbles that belong together, stacked. */
function BubbleGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="bubble-group" className={cn(
        'flex min-w-0 flex-col gap-(--space-8)',
        // After Keyframery's: the bubbles of a group come in one after another, 90ms apart (up to the sixth).
        '*:data-[slot=bubble]:[transition-delay:calc((min(sibling-index(),6)-1)*90ms*var(--motion-speed))]',
        className,
      )} {...props} />
}

/** The surface of a message. `ghost` is plain flowing text, for an assistant's reply. */
function Bubble({
  variant = 'default',
  align = 'start',
  className,
  ...props
}: ComponentProps<'div'> & { variant?: BubbleVariant; align?: 'start' | 'end' }) {
  return (
    <div
      data-slot="bubble"
      data-variant={variant}
      data-align={align}
      className={cn(
        'c-bubble relative flex w-fit max-w-[80%] min-w-0 flex-col gap-1 data-[align=end]:self-end data-[variant=ghost]:max-w-full [[data-align=end]>.c-message-content>&]:self-end',
        // After Keyframery's: it pops out of its tail corner, from 0.6 and 8px lower, out of a 6px blur, on the bounce curve.
        'transition-[scale,translate,opacity,filter] duration-[calc(560ms*var(--motion-speed))] ease-bounce starting:translate-y-2 starting:scale-[0.6] starting:opacity-0 starting:blur-[6px] motion-reduce:transition-none!',
        'ltr:origin-bottom-left rtl:origin-bottom-right ltr:data-[align=end]:origin-bottom-right rtl:data-[align=end]:origin-bottom-left',
        'ltr:[[data-align=end]>.c-message-content>&]:origin-bottom-right rtl:[[data-align=end]>.c-message-content>&]:origin-bottom-left',
        className,
      )}
      {...props}
    />
  )
}

/** The text inside a bubble; render it as a link or button to make the bubble act. */
function BubbleContent({
  render,
  className,
  ...props
}: ComponentProps<'div'> & { render?: RenderProp }) {
  return renderAs('div', render, {
    'data-slot': 'bubble-content',
    className: cn(
      'w-fit max-w-full min-w-0 overflow-hidden rounded-surface border border-transparent px-3 py-(--space-8) text-start text-inherit no-underline wrap-anywhere',
      '[font-family:inherit] [font-style:inherit] [font-weight:inherit] text-sm leading-body [.c-bubble[data-align=end]>&]:self-end',
      // Colours in 150ms on the out curve (a failed message turning sent changes both); as a link or a button, a press
      // gives a little and springs back (Keyframery's).
      '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),border-color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(150ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none!',
      '[&:is(a,button)]:cursor-pointer [&:is(a,button)]:active:scale-[0.97] [&:is(a,button)]:focus-visible:outline-2 [&:is(a,button)]:focus-visible:outline-offset-2 [&:is(a,button)]:focus-visible:outline-(--ring) [&:is(a,button)]:focus-visible:outline-solid',
      '[[data-variant=default]>&]:bg-(--primary) [[data-variant=default]>&]:text-(--primary-foreground) [[data-variant=secondary]>&]:bg-popover [[data-variant=secondary]>&]:text-foreground',
      // A faint tint of the text color: --card is the page color in some designs.
      '[[data-variant=muted]>&]:bg-[color-mix(in_srgb,var(--foreground)_6%,var(--background))] [[data-variant=muted]>&]:text-foreground [[data-variant=tinted]>&]:bg-(--brand-soft) [[data-variant=tinted]>&]:text-foreground',
      '[[data-variant=outline]>&]:border-halo [[data-variant=outline]>&]:bg-(--background) [[data-variant=outline]>&]:text-foreground',
      '[[data-variant=ghost]>&]:rounded-none [[data-variant=ghost]>&]:bg-transparent [[data-variant=ghost]>&]:p-0 [[data-variant=ghost]>&]:text-foreground',
      '[[data-variant=destructive]>&]:bg-(--destructive-soft) [[data-variant=destructive]>&]:text-(--destructive)',
      '[:not([data-variant=default],[data-variant=destructive])>&:is(a,button):hover]:bg-accent',
      className,
    ),
    ...props,
  })
}

/** Reactions pinned to a bubble's edge. */
function BubbleReactions({
  side = 'bottom',
  align = 'end',
  className,
  ...props
}: ComponentProps<'div'> & { side?: 'top' | 'bottom'; align?: 'start' | 'end' }) {
  return (
    <div
      data-slot="bubble-reactions"
      data-side={side}
      data-align={align}
      className={cn(
        'absolute z-1 flex items-center gap-1 rounded-pill bg-popover px-1.5 py-0.5 text-sm shadow-[0_0_0_3px_var(--background)]',
        // Once its bubble has landed, the reactions pop onto its edge from 0.4 (380ms, bounce), as the kit's small marks do.
        '[--kit-pop-from:0.4] animate-[kit-pop_calc(380ms*var(--motion-speed))_var(--ease-bounce)_calc(420ms*var(--motion-speed))_backwards] motion-reduce:animate-none!',
        'data-[side=bottom]:bottom-0 data-[side=bottom]:[transform:translateY(75%)] data-[side=top]:top-0 data-[side=top]:[transform:translateY(-75%)] data-[align=end]:end-3 data-[align=start]:start-3',
        className,
      )}
      {...props}
    />
  )
}

export type { BubbleVariant }
export { Bubble, BubbleContent, BubbleGroup, BubbleReactions }
