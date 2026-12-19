import { cn } from '@cpq-platform/ui/lib/cn'
import {
  ResizableHandle as ResizableHandlePrimitive,
  ResizablePanel as ResizablePanelPrimitive,
  Resizable as ResizablePrimitive,
} from '@ui-sdk/react/resizable'
import type { ComponentProps } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

function ResizablePanelGroup({
  className,
  ...props
}: WithClassName<ComponentProps<typeof ResizablePrimitive>>) {
  return (
    <ResizablePrimitive
      className={cn(
        'c-resizable min-w-0 overflow-hidden rounded-surface border border-halo bg-(--card) data-[orientation=horizontal]:min-h-[360px]',
        // A group inside a panel is part of it: no frame of its own, and it fills the panel.
        'in-[.c-resizable]:h-full in-[.c-resizable]:min-h-0! in-[.c-resizable]:rounded-none in-[.c-resizable]:border-0 in-[.c-resizable]:bg-transparent',
        className,
      )}
      {...props}
    />
  )
}

/** `padding="none"`: the panel's content sits on its edges, as a list or an editor that brings its own. */
function ResizablePanel({
  padding,
  className,
  ...props
}: WithClassName<ComponentProps<typeof ResizablePanelPrimitive>> & { padding?: 'none' }) {
  return (
    <ResizablePanelPrimitive
      className={cn(
        // Narrower than its words, a panel scrolls rather than cutting them, as an editor's panes do.
        'min-h-0 min-w-0 overflow-auto p-6 has-[>.c-resizable]:p-0',
        padding === 'none' && 'p-0',
        // After Keyframery's: a size set from the keyboard or by an agent glides there (460ms on the glide curve);
        // a drag follows the pointer at once.
        'transition-[flex-basis,flex-grow] duration-[calc(460ms*var(--motion-speed))] ease-glide in-data-dragging:transition-none motion-reduce:transition-none!',
        className,
      )}
      {...props}
    />
  )
}

type ResizableHandleProps = WithClassName<
  ComponentProps<typeof ResizableHandlePrimitive>
> & {
  withHandle?: boolean
}

function ResizableHandle({
  className,
  withHandle,
  children,
  ...props
}: ResizableHandleProps) {
  return (
    <ResizableHandlePrimitive
      className={cn(
        'group/handle relative flex flex-none items-center justify-center bg-border-muted outline-none data-disabled:opacity-40',
        'data-[orientation=horizontal]:w-px data-[orientation=vertical]:h-px',
        "after:absolute after:bg-checked after:opacity-0 after:content-[''] data-[orientation=horizontal]:after:inset-x-[-1px] data-[orientation=horizontal]:after:inset-y-0 data-[orientation=vertical]:after:inset-x-0 data-[orientation=vertical]:after:inset-y-[-1px]",
        // After Keyframery's: under the pointer or held, the line draws out from the middle (520ms on the glide curve,
        // its fade 160ms) and goes back in 260ms.
        'after:[scale:var(--line-x,1)_var(--line-y,1)] data-[orientation=horizontal]:[--line-y:0] data-[orientation=vertical]:[--line-x:0]',
        'data-[orientation=horizontal]:data-hovering:[--line-y:1] data-[orientation=horizontal]:data-dragging:[--line-y:1] data-[orientation=horizontal]:focus-visible:[--line-y:1]',
        'data-[orientation=vertical]:data-hovering:[--line-x:1] data-[orientation=vertical]:data-dragging:[--line-x:1] data-[orientation=vertical]:focus-visible:[--line-x:1]',
        'after:[transition:scale_calc(260ms*var(--motion-speed))_var(--ease-out),opacity_calc(260ms*var(--motion-speed))_var(--ease-out)] motion-reduce:after:transition-none!',
        'data-hovering:after:opacity-100 data-dragging:after:opacity-100 focus-visible:after:opacity-100',
        'data-hovering:after:[transition:scale_calc(520ms*var(--motion-speed))_var(--ease-glide),opacity_calc(160ms*var(--motion-speed))_var(--ease-out)] data-dragging:after:[transition:scale_calc(520ms*var(--motion-speed))_var(--ease-glide),opacity_calc(160ms*var(--motion-speed))_var(--ease-out)] focus-visible:after:[transition:scale_calc(520ms*var(--motion-speed))_var(--ease-glide),opacity_calc(160ms*var(--motion-speed))_var(--ease-out)]',
        className,
      )}
      {...props}
    >
      {withHandle ? (
        <span
          className={cn(
            'relative z-1 h-7 w-2 flex-none rounded-pill border border-border bg-popover group-data-[orientation=vertical]/handle:h-2 group-data-[orientation=vertical]/handle:w-7',
            // After Keyframery's: the grip stretches along the line, a little under the pointer (8px) and more while
            // held (24px), 420ms on the glide curve.
            '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),border-color_calc(150ms*var(--motion-speed))_var(--ease-out),height_calc(420ms*var(--motion-speed))_var(--ease-glide),width_calc(420ms*var(--motion-speed))_var(--ease-glide)] motion-reduce:transition-none',
            'group-data-[orientation=horizontal]/handle:group-data-hovering/handle:h-9 group-data-[orientation=horizontal]/handle:group-data-dragging/handle:h-13!',
            'group-data-[orientation=vertical]/handle:group-data-hovering/handle:w-9 group-data-[orientation=vertical]/handle:group-data-dragging/handle:w-13!',
            'group-data-hovering/handle:border-checked group-data-hovering/handle:bg-checked group-data-dragging/handle:border-checked group-data-dragging/handle:bg-checked group-focus-visible/handle:border-checked group-focus-visible/handle:bg-checked',
          )}
        />
      ) : (
        children
      )}
    </ResizableHandlePrimitive>
  )
}

export type { ResizableHandleProps }
export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
