'use client'

import { type ButtonSize, type ButtonVariant, buttonClass } from '@cpq-platform/ui/components/button'
import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { Icon } from '@cpq-platform/ui/components/icon'
import {
  type MessageScrollerScrollable,
  ScrollerContext,
  scrollKind,
  useScroller,
} from '@cpq-platform/ui/components/message-scroller-context'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import {
  createScrollAreaController,
  ScrollAreaContent as ScrollAreaContentPrimitive,
  ScrollArea as ScrollAreaPrimitive,
  ScrollAreaScrollToEnd as ScrollAreaScrollToEndPrimitive,
  ScrollAreaViewport as ScrollAreaViewportPrimitive,
} from '@ui-sdk/react/scroll-area'
import { type ComponentProps, type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'

// The scroller, its viewport, content and end button are ui-sdk's Scroll Area parts and keep its data-slot names
// (scroll-area, scroll-area-viewport…); the turns and the start button are message-scroller-item and -button.

/** Holds the scroll state; put it around the scroller and anything that reads it. */
function MessageScrollerProvider({ children }: { children?: ReactNode }) {
  const [controller] = useState(createScrollAreaController)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const ready = useRef(false)
  const [scrollable, setScrollable] = useState<MessageScrollerScrollable>({ start: false, end: false })
  useEffect(() => {
    ready.current = true
  }, [])
  return <ScrollerContext value={{ controller, viewportRef, ready, scrollable, setScrollable }}>{children}</ScrollerContext>
}

/**
 * A conversation that scrolls on its own: it follows new messages until the
 * reader scrolls up, and keeps their place when older ones load above. Its
 * parent needs a bounded height.
 */
function MessageScroller({ className, ...props }: Omit<ComponentProps<typeof ScrollAreaPrimitive>, 'className' | 'controller' | 'stickToEnd'> & { className?: string }) {
  const { controller } = useScroller('MessageScroller')
  return (
    <ScrollAreaPrimitive
      stickToEnd
      controller={controller}
      className={cn('relative flex size-full min-h-0 flex-col overflow-hidden', className)}
      {...props}
    />
  )
}

/**
 * The scrolling area; name it with `aria-label`. `preserveScrollOnPrepend` keeps the reader's place when older
 * messages load above.
 */
function MessageScrollerViewport({
  className,
  onScroll,
  preserveScrollOnPrepend = false,
  ...props
}: Omit<ComponentProps<typeof ScrollAreaViewportPrimitive>, 'className'> & { className?: string; preserveScrollOnPrepend?: boolean }) {
  const { controller, viewportRef, scrollable, setScrollable } = useScroller('MessageScrollerViewport')
  const sync = () => {
    const next = { start: !controller.isAtStart(), end: !controller.isAtEnd() }
    if (next.start !== scrollable.start || next.end !== scrollable.end) setScrollable(next)
  }
  const syncRef = useRef(sync)
  useLayoutEffect(() => {
    syncRef.current = sync
  })
  // The scroll area moves its edges as content loads and grows, not only on scroll: follow its attributes too.
  useEffect(() => {
    const element = viewportRef.current
    syncRef.current()
    if (!element) return
    const edges = new MutationObserver(() => syncRef.current())
    edges.observe(element, { attributes: true, attributeFilter: ['data-at-start', 'data-at-end'] })
    return () => edges.disconnect()
  }, [viewportRef])
  const first = useRef<{ item: HTMLElement; top: number } | null>(null)
  // Runs after every render: when the first message is a new one, the old first moved down by what loaded above it.
  useLayoutEffect(() => {
    const element = viewportRef.current
    if (!preserveScrollOnPrepend || !element) return
    const item = element.querySelector<HTMLElement>('[data-slot="message-scroller-item"]')
    const before = first.current
    if (item && before && item !== before.item && before.item.isConnected) element.scrollTop += before.item.offsetTop - before.top
    first.current = item ? { item, top: item.offsetTop } : null
  })
  return (
    <ScrollAreaViewportPrimitive
      ref={viewportRef}
      // It scrolls with the keyboard, so it takes focus.
      tabIndex={0}
      onScroll={(event) => {
        sync()
        onScroll?.(event)
      }}
      className={cn(
        'size-full min-h-0 min-w-0 overflow-y-auto overscroll-contain [contain:content] [scrollbar-gutter:stable] [scrollbar-width:thin] [scrollbar-color:var(--scroll-thumb)_transparent]',
        // The browser's own anchoring would move it a second time.
        preserveScrollOnPrepend && '[overflow-anchor:none]',
        // Messages fade out at an edge instead of being cut, but only an edge with more past it: at the end, the
        // latest message shows whole. A mask reads only opacity.
        '[--fade-start:0px] [--fade-end:0px] not-data-at-start:[--fade-start:2rem] not-data-at-end:[--fade-end:2rem]',
        '[mask-image:linear-gradient(to_bottom,transparent,var(--foreground)_var(--fade-start),var(--foreground)_calc(100%-var(--fade-end)),transparent)]',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--ring) focus-visible:outline-solid',
        className,
      )}
      {...props}
    />
  )
}

const contentPadding = {
  sm: 'p-4',
  lg: 'p-6',
}

const contentPhonePadding = {
  sm: 'max-md:p-4',
  'sm-inline': 'max-md:px-4',
}

/**
 * The list of messages, announced as they're added. A short conversation sits at the bottom, next to the field.
 * `gap` is the room between turns in pixels (24 by default); `padding` the room round them (`sm` 16px, `lg` 24px), and
 * `phonePadding` that room on a phone (`sm` 16px all round, `sm-inline` 16px at the sides only).
 */
function MessageScrollerContent({
  gap,
  padding,
  phonePadding,
  className,
  ...props
}: Omit<ComponentProps<typeof ScrollAreaContentPrimitive>, 'className'> & {
  gap?: Gap
  padding?: keyof typeof contentPadding
  phonePadding?: keyof typeof contentPhonePadding
  className?: string
}) {
  return (
    <ScrollAreaContentPrimitive
      role="log"
      aria-relevant="additions"
      className={cn(
        'flex h-max min-h-full flex-col justify-end gap-(--space-24)',
        gap !== undefined && gapClass[gap],
        padding && ['box-border', contentPadding[padding]],
        phonePadding && contentPhonePadding[phonePadding],
        className,
      )}
      {...props}
    />
  )
}

const itemVariants = {
  // A line saying what's under way ("Writing…", "Checking the flights"), its icon beside it, in the quiet caption.
  status: 'flex items-center gap-2 text-caption text-muted-foreground',
  // A frame drawn inside the turn (the agent's browser on a phone): room for its label above and its 2px ring all round,
  // which the turn would clip.
  frame: 'p-0.5 pt-3',
}

/**
 * One turn. `scrollAnchor` marks the reader's own turns: sending one brings them back down, while others' replies
 * are followed only while the reader is at the end. `messageId` lets the page jump to it. `variant`: `status` a
 * line of what's under way, `frame` a turn holding a framed screen (see `itemVariants`).
 */
function MessageScrollerItem({
  messageId,
  scrollAnchor = false,
  variant,
  className,
  ...props
}: ComponentProps<'div'> & { messageId?: string; scrollAnchor?: boolean; variant?: keyof typeof itemVariants }) {
  const { controller, ready } = useScroller('MessageScrollerItem')
  useEffect(() => {
    // Sending a message follows the conversation again, even after the reader scrolled up.
    if (scrollAnchor && ready.current) controller.scrollToEnd({ behavior: 'smooth' })
  }, [scrollAnchor, controller, ready])
  return (
    <div
      data-slot="message-scroller-item"
      data-message-id={messageId}
      data-scroll-anchor={scrollAnchor ? '' : undefined}
      data-variant={variant}
      className={cn(
        'min-w-0 shrink-0 [content-visibility:auto] [contain-intrinsic-size:auto_10rem]',
        // After Keyframery's: a new turn rises 16px into place as it fades in, on the glide curve.
        'transition-[translate,opacity] duration-[calc(520ms*var(--motion-speed))] ease-glide starting:translate-y-4 starting:opacity-0 motion-reduce:transition-none!',
        variant && itemVariants[variant],
        className,
      )}
      {...props}
    />
  )
}

// Floats over the conversation: the popover's surface and shadow on whichever button variant it takes.
const scrollButtonClass = cn(
  'absolute start-1/2 z-1 bg-popover shadow-popup [translate:-50%_0] rtl:data-visible:[translate:50%_0]',
  'data-[direction=end]:bottom-(--space-16) data-[direction=start]:top-(--space-16) data-[direction=start]:[&_svg]:rotate-180',
  'not-data-visible:pointer-events-none not-data-visible:scale-[0.8] not-data-visible:opacity-0 not-data-visible:blur-[4px] data-[direction=end]:not-data-visible:[translate:-50%_12px] data-[direction=start]:not-data-visible:[translate:-50%_-12px]',
  // After Keyframery's: it drops 12px toward its edge to 0.8 into a 4px blur and comes back springing (460ms on the
  // bounce curve), fading in 200ms and sharpening in 260ms; colours on the out curve.
  '[transition:translate_calc(460ms*var(--motion-speed))_var(--ease-bounce),scale_calc(460ms*var(--motion-speed))_var(--ease-bounce),opacity_calc(200ms*var(--motion-speed))_var(--ease-out),filter_calc(260ms*var(--motion-speed))_var(--ease-out),background-color_calc(150ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out)]',
  'motion-reduce:[transition:opacity_calc(200ms*var(--motion-speed))_linear]!',
)

type MessageScrollerButtonProps = Omit<ComponentProps<'button'>, 'type'> & {
  direction?: 'start' | 'end'
  /** How it scrolls there. */
  behavior?: ScrollBehavior
  /** Names it for screen readers, in place of "Scroll to end" or "Scroll to start". */
  label?: string
  variant?: ButtonVariant
  size?: ButtonSize
  /** Another element in place of the button, as an element or a function of its props. */
  render?: RenderProp
}

/**
 * Shows when there's more past an edge and scrolls there. As shadcn's, it is a secondary icon button by default,
 * with `data-active` "true" or "false" (and the kit's `data-visible` while active).
 */
function MessageScrollerButton({
  direction = 'end',
  behavior = 'smooth',
  label,
  variant = 'secondary',
  size = 'icon-sm',
  render,
  className,
  children,
  onClick,
  ...props
}: MessageScrollerButtonProps) {
  const { controller, scrollable } = useScroller('MessageScrollerButton')
  const content = children ?? (
    <>
      <Icon name="arrow-down" />
      <span className="sr-only">{label ?? (direction === 'end' ? 'Scroll to end' : 'Scroll to start')}</span>
    </>
  )
  const own = {
    'data-direction': direction,
    'data-variant': variant,
    'data-size': size,
    className: cn(buttonClass({ variant, size }), scrollButtonClass, className),
  }
  if (direction === 'end')
    return (
      <ScrollAreaScrollToEndPrimitive
        {...own}
        {...props}
        // The button scrolls smoothly; another behaviour gets there first.
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          onClick?.(event)
          if (behavior !== 'smooth' && !event.defaultPrevented) controller.scrollToEnd({ behavior: scrollKind(behavior) })
        }}
        render={(part, state) => renderAs('button', render, { ...part, 'data-active': state.visible ? 'true' : 'false' })}
      >
        {content}
      </ScrollAreaScrollToEndPrimitive>
    )
  const active = scrollable.start
  return renderAs('button', render, {
    type: 'button',
    'data-slot': 'message-scroller-button',
    'data-active': active ? 'true' : 'false',
    'data-visible': active ? '' : undefined,
    // Hidden at the start, so it leaves the tab order too.
    inert: !active,
    ...own,
    ...props,
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event)
      if (!event.defaultPrevented) controller.scrollToStart({ behavior: scrollKind(behavior) })
    },
    children: content,
  })
}

// shadcn's hooks, from the same file as its parts.
export { useMessageScroller, useMessageScrollerScrollable, useMessageScrollerVisibility } from '@cpq-platform/ui/components/message-scroller-context'
export {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
}
