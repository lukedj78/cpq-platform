'use client'

import { type ToggleSize, type ToggleVariant, toggleClass } from '@cpq-platform/ui/components/toggle'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  ToggleGroup as ToggleGroupPrimitive,
  Toggle as TogglePrimitive,
} from '@ui-sdk/react/toggle'
import { type ComponentProps, type CSSProperties, createContext, use } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

const ToggleGroupContext = createContext<{
  variant?: ToggleVariant
  size?: ToggleSize
  spacing?: number
  glides?: boolean
  segmented?: boolean
}>({})

type ToggleGroupProps<T extends string = string> = WithClassName<
  ComponentProps<typeof ToggleGroupPrimitive<T>>
> & {
  variant?: ToggleVariant
  size?: ToggleSize
  /**
   * One hover highlight that glides from item to item under the pointer, on the motion style's curve.
   * Always on in a segmented group; for a plain one it is off by default, since an item restyled by its
   * page may draw its own hover.
   */
  indicator?: boolean
  /**
   * plain (the default, as shadcn's): the items stand apart, each on sinks in like a single Toggle. segmented (after
   * Keyframery's): the items sit in a sunken track, a darker shade glides under the pointer, and each item that is on
   * is a raised key that grows in.
   */
  appearance?: 'segmented' | 'plain'
  /**
   * As shadcn's: the gap between items in spacing steps (4px each), 2 by default; 0 joins them into one bar. A
   * segmented track keeps its own 2px unless one is given.
   */
  spacing?: number
}

function ToggleGroup<T extends string = string>({
  className,
  variant,
  size,
  indicator = false,
  appearance = 'plain',
  spacing,
  style,
  ...props
}: ToggleGroupProps<T>) {
  const segmented = appearance === 'segmented'
  const glides = indicator || segmented
  const gap = spacing ?? (segmented ? undefined : 2)
  return (
    <ToggleGroupContext value={{ variant, size, spacing: gap, glides, segmented }}>
      <ToggleGroupPrimitive<T>
        style={gap === undefined ? style : { ...({ '--gap': gap } as CSSProperties), ...style }}
        className={cn(
          'group/toggle-group inline-flex flex-wrap items-center data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch',
          // CSS anchor positioning: the hovered item names itself the anchor and the ::before follows it.
          glides && [
            "relative isolate [anchor-scope:--kit-toggle] [&>.c-toggle:not([data-disabled]):hover]:[anchor-name:--kit-toggle]",
            "before:pointer-events-none before:absolute before:-z-20 before:rounded-pill before:bg-accent before:opacity-0 before:content-['']",
            'before:[position-anchor:--kit-toggle] before:top-[anchor(top)] before:bottom-[anchor(bottom)] before:left-[anchor(left)] before:right-[anchor(right)]',
            'before:transition-[top,bottom,left,right,opacity] before:duration-[calc(260ms*var(--motion-speed))] before:ease-glide motion-reduce:before:transition-none',
            'supports-[anchor-name:--kit-toggle]:has-[>.c-toggle:not([data-disabled]):hover]:before:opacity-100',
          ],
          // The sunken track, a pill around pill keys (4px in). Its items' surface is a
          // raised key: the variables the Toggle draws its pressed surface with. Its edge is --border-muted, so the key
          // still reads where the track and the key are both near black (Charlie).
          segmented && [
            'gap-0.5 rounded-pill bg-(--track) p-1',
            'shadow-[inset_0_1px_2px_light-dark(color-mix(in_srgb,var(--foreground)_7%,transparent),var(--overlay)),inset_0_0_0_1px_color-mix(in_srgb,var(--foreground)_4%,transparent)]',
            'before:bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)]',
            '[--toggle-fill:light-dark(var(--popover),color-mix(in_srgb,var(--popover),var(--foreground)_14%))]',
            '[--toggle-shadow:0_0_0_1px_var(--border-muted),0_1px_1px_light-dark(color-mix(in_srgb,var(--foreground)_5%,transparent),var(--overlay)),0_3px_6px_-2px_light-dark(color-mix(in_srgb,var(--foreground)_10%,transparent),var(--overlay))]',
          ],
          // After the track's own gap, so a spacing given to a segmented group wins.
          gap !== undefined && 'gap-[--spacing(var(--gap))]',
          className,
        )}
        data-appearance={appearance}
        data-spacing={gap}
        data-variant={variant}
        data-size={size}
        {...props}
      />
    </ToggleGroupContext>
  )
}

type ToggleGroupItemProps = WithClassName<
  ComponentProps<typeof TogglePrimitive>
> & {
  variant?: ToggleVariant
  size?: ToggleSize
}

function ToggleGroupItem({
  className,
  variant,
  size,
  ...props
}: ToggleGroupItemProps) {
  const group = use(ToggleGroupContext)
  // As shadcn's: the group's variant and size win over the item's.
  const look = { variant: group.variant ?? variant, size: group.size ?? size }
  return (
    <TogglePrimitive
      data-variant={look.variant}
      data-size={look.size}
      data-spacing={group.spacing}
      className={toggleClass({
        ...look,
        className: cn(
          // spacing={0}: one bar, its items square where they meet and sharing an edge (as shadcn's).
          group.spacing === 0 && [
            'shrink-0 rounded-none focus-visible:z-10',
            'group-data-[orientation=horizontal]/toggle-group:first:rounded-s-pill group-data-[orientation=horizontal]/toggle-group:last:rounded-e-pill',
            'group-data-[orientation=vertical]/toggle-group:first:rounded-t-pill group-data-[orientation=vertical]/toggle-group:last:rounded-b-pill',
            look.variant === 'outline' &&
              'group-data-[orientation=horizontal]/toggle-group:not-first:border-s-0 group-data-[orientation=vertical]/toggle-group:not-first:border-t-0',
          ],
          // In a gliding group the item leaves its hover fill to the group's highlight.
          group.glides && 'supports-[anchor-name:--kit-toggle]:not-data-disabled:not-data-pressed:hover:bg-transparent',
          // Segmented: the track is the edge, so an outline item drops its own.
          group.segmented && 'border-transparent not-data-disabled:hover:border-transparent',
          className,
        ),
      })}
      {...props}
    />
  )
}

export type { ToggleGroupItemProps, ToggleGroupProps }
export { ToggleGroup, ToggleGroupItem }
