import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

type Orientation = 'horizontal' | 'vertical'

/**
 * The group's classes, as shadcn's `buttonGroupStyles({ orientation })`: for an element the ButtonGroup can't wrap.
 * Each orientation's rules are its own, so the classes work without a `data-orientation` attribute.
 */
const buttonGroupStyles = cva(
  [
    'c-button-group flex w-fit items-stretch [&>*]:relative [&>*]:m-0 [&>:focus-visible]:z-1 [&>:has(:focus-visible)]:z-1',
    // A group inside a group keeps its gap, like shadcn's nested groups.
    'has-[>.c-button-group]:gap-(--space-8)',
  ],
  {
    variants: {
      orientation: {
        horizontal: [
          // An icon button is fixed at the control height, a text button or a field grows with its padding and line
          // height: in one row they would leave a step where they meet. Here each is exactly the control height.
          '[&>:is(.c-button:not([class*=c-button--size-icon-]),.c-input,.c-select-trigger)]:box-border [&>:is(.c-button:not([class*=c-button--size-icon-]),.c-input,.c-select-trigger)]:h-(--control-height) [&>:is(.c-button:not([class*=c-button--size-icon-]),.c-input,.c-select-trigger)]:min-h-(--control-height) [&>:is(.c-button:not([class*=c-button--size-icon-]),.c-input,.c-select-trigger)]:py-0',
          // Shared edges lose their corners and overlap by a hairline, so outline buttons don't draw a double border (but
          // not over a separator, which would vanish under the next button). A control is any child but a nested group,
          // or the popup a menu or popover puts right after its trigger; "last" means no control follows it.
          '[&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):not(:first-child)]:rounded-s-none [&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):has(~:not(.c-popup,.c-tooltip,[popover]))]:rounded-e-none [&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):not(:first-child):not(.c-button-group-separator,.c-button-group-separator+*)]:-ms-px',
        ],
        vertical: [
          'flex-col [&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):not(:first-child)]:rounded-ss-none [&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):not(:first-child)]:rounded-se-none [&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):has(~:not(.c-popup,.c-tooltip,[popover]))]:rounded-es-none [&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):has(~:not(.c-popup,.c-tooltip,[popover]))]:rounded-ee-none [&>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):not(:first-child):not(.c-button-group-separator,.c-button-group-separator+*)]:-mt-px',
        ],
      },
    },
    defaultVariants: { orientation: 'horizontal' },
  },
)

/** shadcn's `buttonGroupVariants`: the classes, merged so a later class wins (takes `class` or `className`, as a cva does). */
function buttonGroupVariants({ class: extra, className, ...options }: VariantProps<typeof buttonGroupStyles> & { class?: string; className?: string } = {}) {
  return cn(buttonGroupStyles(options), extra, className)
}

// joined={false}: ghost buttons draw no shared edge, so each keeps its own round corners (a button's pill) rather
// than the group's joins.
const apart = [
  '[&[data-orientation=horizontal]>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):not(:first-child)]:rounded-s-pill [&[data-orientation=horizontal]>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):has(~:not(.c-popup,.c-tooltip,[popover]))]:rounded-e-pill',
  '[&[data-orientation=vertical]>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):not(:first-child)]:rounded-t-pill [&[data-orientation=vertical]>:not(.c-button-group,.c-popup,.c-tooltip,[popover]):has(~:not(.c-popup,.c-tooltip,[popover]))]:rounded-b-pill',
].join(' ')

/** Buttons, inputs and menus joined into one control. Name it with aria-label. `joined={false}`: see `apart`. */
function ButtonGroup({
  orientation = 'horizontal',
  joined = true,
  className,
  ...props
}: ComponentProps<'div'> & VariantProps<typeof buttonGroupStyles> & { joined?: boolean }) {
  return (
    <div
      role="group"
      data-slot="button-group"
      data-orientation={orientation}
      className={cn(buttonGroupStyles({ orientation }), !joined && apart, className)}
      {...props}
    />
  )
}

/** A line between buttons that have no border of their own. */
function ButtonGroupSeparator({
  orientation = 'vertical',
  className,
  ...props
}: ComponentProps<'div'> & { orientation?: Orientation }) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      data-slot="button-group-separator"
      data-orientation={orientation}
      className={cn(
        'c-button-group-separator flex-none self-stretch bg-border data-[orientation=vertical]:w-px data-[orientation=horizontal]:h-px',
        // Between filled buttons, a line in their own colors, not the field-edge color.
        '[.c-button--default+&]:bg-[color-mix(in_srgb,var(--primary-foreground)_35%,var(--primary))]',
        // After Keyframery's: it draws itself from its middle as the group comes in, 420ms on the glide curve.
        'data-[orientation=vertical]:animate-[kit-draw-y_calc(420ms*var(--motion-speed))_var(--ease-glide)_both] data-[orientation=horizontal]:animate-[kit-draw-x_calc(420ms*var(--motion-speed))_var(--ease-glide)_both] motion-reduce:animate-none!',
        className,
      )}
      {...props}
    />
  )
}

/** Text inside the group, like a unit or a label; `render` swaps in a Label. */
function ButtonGroupText({
  render,
  className,
  ...props
}: ComponentProps<'span'> & { render?: RenderProp }) {
  return renderAs('span', render, {
    'data-slot': 'button-group-text',
    className: cn(
      'inline-flex flex-none items-center gap-(--space-8) px-(--space-16) border border-border rounded-pill bg-accent text-muted-foreground text-sm font-control whitespace-nowrap [&_svg]:size-4 [&_svg]:[--icon-size:16px]',
      className,
    ),
    ...props,
  })
}

export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants }
