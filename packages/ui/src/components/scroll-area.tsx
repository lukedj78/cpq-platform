import { cn } from '@cpq-platform/ui/lib/cn'
import {
  ScrollAreaContent as ScrollAreaContentPrimitive,
  ScrollAreaCorner as ScrollAreaCornerPrimitive,
  ScrollArea as ScrollAreaPrimitive,
  ScrollAreaScrollbar as ScrollAreaScrollbarPrimitive,
  ScrollAreaThumb as ScrollAreaThumbPrimitive,
  ScrollAreaViewport as ScrollAreaViewportPrimitive,
} from '@ui-sdk/react/scroll-area'
import { Children, type ComponentProps, isValidElement, type ReactElement, type ReactNode } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

type ScrollAreaProps = WithClassName<
  Omit<ComponentProps<typeof ScrollAreaPrimitive>, 'children'>
> & {
  children?: ReactNode
  /** Which ways it scrolls. A `<ScrollBar orientation="horizontal" />` among the children, as shadcn writes it, adds the horizontal way. */
  orientation?: 'vertical' | 'horizontal' | 'both'
  viewportClassName?: string
  /** `inset="tall"`: a `.c-scroll-area-inset` gets 24px above and below instead of 16, for a column of tall pieces such as plates. */
  inset?: 'tall'
  /**
   * The kit's frame: a hairline border, the surface's corners and a 320px cap on the height (`--scroll-area-max-height`).
   * Off by default, as shadcn's: size the area yourself.
   */
  framed?: boolean
}

type ScrollBarElement = ReactElement<ComponentProps<typeof ScrollBar>>
const isScrollBar = (child: ReactNode): child is ScrollBarElement => isValidElement(child) && child.type === ScrollBar

function ScrollArea({
  className,
  children,
  orientation: given,
  framed = false,
  // As shadcn's: the bar is there whenever the content overflows, not only on hover or while scrolling.
  type = 'auto',
  viewportClassName,
  inset,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  ...props
}: ScrollAreaProps) {
  const named = Boolean(ariaLabel || ariaLabelledby)
  // shadcn adds a horizontal bar as a child: it goes beside the viewport, not inside the content.
  const all = Children.toArray(children)
  const bars = all.filter(isScrollBar)
  const content = all.filter((child) => !isScrollBar(child))
  const barFor = (axis: 'vertical' | 'horizontal') => bars.find((bar) => (bar.props.orientation ?? 'vertical') === axis)
  const horizontal = barFor('horizontal')
  const orientation = given ?? (horizontal ? 'both' : 'vertical')
  return (
    <ScrollAreaPrimitive
      className={cn(
        'relative flex min-w-0 flex-col overflow-hidden',
        framed && 'max-h-[var(--scroll-area-max-height,320px)] border border-border-muted rounded-surface',
        // Optional inner padding for content that sits straight on the frame.
        '[&_.c-scroll-area-inset]:px-(--space-24) [&_.c-scroll-area-inset]:py-(--space-16)',
        inset === 'tall' && '[&_.c-scroll-area-inset]:py-(--space-24)',
        className,
      )}
      type={type}
      {...props}
    >
      <ScrollAreaViewportPrimitive
        className={cn(
          'w-full min-h-0 flex-[1_1_auto] rounded-[inherit] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          // After Keyframery's: the content fades out at an edge with more beyond it, as deep as what's left to scroll
          // up to 24px, so a fade grows in as you leave an end and is gone once you reach it.
          '[--scroll-area-overflow-y-start:inherit] [--scroll-area-overflow-y-end:inherit] [--scroll-area-overflow-x-start:inherit] [--scroll-area-overflow-x-end:inherit]',
          '[--fade-top:min(var(--scroll-area-fade,24px),var(--scroll-area-overflow-y-start,0px))] [--fade-bottom:min(var(--scroll-area-fade,24px),var(--scroll-area-overflow-y-end,0px))] [--fade-start:min(var(--scroll-area-fade,24px),var(--scroll-area-overflow-x-start,0px))] [--fade-end:min(var(--scroll-area-fade,24px),var(--scroll-area-overflow-x-end,0px))]',
          '[mask-image:linear-gradient(to_bottom,transparent,black_var(--fade-top),black_calc(100%-var(--fade-bottom)),transparent),linear-gradient(to_right,transparent,black_var(--fade-start),black_calc(100%-var(--fade-end)),transparent)] [mask-composite:intersect]',
          'rtl:[mask-image:linear-gradient(to_bottom,transparent,black_var(--fade-top),black_calc(100%-var(--fade-bottom)),transparent),linear-gradient(to_left,transparent,black_var(--fade-start),black_calc(100%-var(--fade-end)),transparent)]',
          // It takes focus so the keyboard can scroll it: show where focus is.
          'focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring) focus-visible:-outline-offset-2',
          viewportClassName,
        )}
        role={named ? 'region' : undefined}
        // A region that scrolls takes focus, so arrow keys and Page Down can scroll it.
        tabIndex={named ? 0 : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
      >
        <ScrollAreaContentPrimitive
          className={cn(orientation === 'horizontal' && 'w-max pb-(--space-16)')}
        >
          {content}
        </ScrollAreaContentPrimitive>
      </ScrollAreaViewportPrimitive>
      {orientation !== 'horizontal' && (barFor('vertical') ?? <ScrollBar orientation="vertical" />)}
      {orientation !== 'vertical' && (horizontal ?? <ScrollBar orientation="horizontal" />)}
      {orientation === 'both' && (
        <ScrollAreaCornerPrimitive />
      )}
    </ScrollAreaPrimitive>
  )
}

function ScrollBar({
  className,
  orientation = 'vertical',
  ...props
}: WithClassName<ComponentProps<typeof ScrollAreaScrollbarPrimitive>>) {
  return (
    <ScrollAreaScrollbarPrimitive
      className={cn(
        'group/scrollbar flex items-start justify-center p-0.5 select-none touch-none data-[orientation=vertical]:w-[11px] data-[orientation=horizontal]:h-[11px] data-[orientation=horizontal]:flex-col',
        // After Keyframery's: it shows in 240ms and fades away more slowly, in 420ms, on the out curve.
        'opacity-0 data-visible:opacity-100 transition-opacity duration-[calc(420ms*var(--motion-speed))] data-visible:duration-[calc(240ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        className,
      )}
      orientation={orientation}
      {...props}
    >
      <ScrollAreaThumbPrimitive
        className={cn(
          'rounded-pill bg-(--scroll-thumb) data-[orientation=vertical]:w-1 data-[orientation=horizontal]:h-1',
          '[[data-hovering]>&]:bg-(--scroll-thumb-hover) data-dragging:bg-(--scroll-thumb-hover)',
          '[[data-hovering]>&]:data-[orientation=vertical]:w-[7px] data-dragging:data-[orientation=vertical]:w-[7px] [[data-hovering]>&]:data-[orientation=horizontal]:h-[7px] data-dragging:data-[orientation=horizontal]:h-[7px]',
          // After Keyframery's: while the bar is hidden the thumb sits 6px out towards the edge, faded, and slides back
          // in as it shows. It thickens on the glide curve.
          'group-not-data-visible/scrollbar:opacity-0 ltr:group-not-data-visible/scrollbar:data-[orientation=vertical]:translate-x-1.5 rtl:group-not-data-visible/scrollbar:data-[orientation=vertical]:-translate-x-1.5 group-not-data-visible/scrollbar:data-[orientation=horizontal]:translate-y-1.5',
          '[transition:width_calc(380ms*var(--motion-speed))_var(--ease-glide),height_calc(380ms*var(--motion-speed))_var(--ease-glide),translate_calc(420ms*var(--motion-speed))_var(--ease-glide),opacity_calc(240ms*var(--motion-speed))_var(--ease-out),background-color_calc(150ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
        )}
      />
    </ScrollAreaScrollbarPrimitive>
  )
}

export type { ScrollAreaProps }
export { ScrollArea, ScrollBar }
