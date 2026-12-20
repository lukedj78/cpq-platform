import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { cn } from '@cpq-platform/ui/lib/cn'
import { Label as LabelPrimitive } from '@ui-sdk/react/label'
import { cva } from 'class-variance-authority'
import type { ComponentProps } from 'react'

type LabelVariant = 'default' | 'choice' | 'card' | 'tile' | 'chip' | 'row' | 'line' | 'option'
type LabelSize = 'default' | 'sm'

type LabelProps = Omit<ComponentProps<typeof LabelPrimitive>, 'className'> & {
  variant?: LabelVariant
  /** `sm`: the small text size and an 8px gap, for a choice among other small text (a sidebar's filter, a toolbar). */
  size?: LabelSize
  /** In place of its variant's gap between the control and the words. */
  gap?: Gap
  /**
   * The words' weight, beside a control too: `regular` (an option in a list of filters, a consent), `label` (a setting
   * named like a field, its switch at the end).
   */
  weight?: 'default' | 'regular' | 'label'
  className?: string
}

const labelVariants = cva(
  [
    'inline-flex items-center gap-2.5 text-label font-label leading-label tracking-(--tracking-label) [text-transform:var(--label-transform)] text-foreground cursor-pointer select-none',
    'has-[[data-disabled]]:opacity-40 has-[[data-disabled]]:cursor-not-allowed',
    // After Keyframery's: colour and fade in 180ms.
    'transition-[color,opacity] duration-[calc(180ms*var(--motion-speed))] ease-out motion-reduce:transition-none!',
  ],
  {
    variants: {
      variant: {
        // Wrapping a checkbox, radio or switch, the words name an option, not a field.
        default:
          'has-[>:is(.c-checkbox,.c-radio,.c-switch)]:font-control has-[>:is(.c-checkbox,.c-radio,.c-switch)]:tracking-[0] has-[>:is(.c-checkbox,.c-radio,.c-switch)]:normal-case',
        // A line of text around a checkbox or a switch: body size, regular weight and tracking, 50% faded when disabled.
        choice:
          'text-body font-regular leading-body tracking-body normal-case has-[[data-disabled]]:opacity-50',
        // A tile around one option (a checkbox, a radio or a switch and its words): the edge takes the checked colour.
        // In a RadioGroup `cards` the group's one ring glides to the chosen tile, so the tile's own edge hides.
        card:
          'relative items-start gap-3 p-4 rounded-surface border border-border has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring) transition-[color,opacity,border-color,scale] has-data-checked:border-(--checked) in-data-ring:has-data-checked:border-transparent not-has-data-disabled:active:scale-[0.98]',
        // A tile like `card` on the quiet edge, taking the ink's edge once chosen (a saved card or a new one).
        tile: 'relative items-start gap-3 p-4 rounded-surface border border-border-muted has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring) transition-[color,opacity,border-color,scale] has-data-checked:border-foreground not-has-data-disabled:active:scale-[0.98]',
        // A priced option in a guided step (board G2): a 10px-round card on the line, 14px inside, its lines 6px apart at
        // the body's weight; chosen, the checked edge and a 3px halo of the primary's tint; out of reach, the canvas's
        // fill and the subtle ink.
        option:
          'relative flex-col items-stretch gap-1.5 p-3.5 rounded-surface border border-border bg-(--card) text-body font-regular has-[[data-disabled]]:opacity-100 tracking-[0] normal-case leading-body has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring) transition-[border-color,box-shadow] has-data-checked:border-(--checked) has-data-checked:shadow-[0_0_0_3px_var(--primary-subtle)] has-data-disabled:bg-canvas has-data-disabled:text-subtle-foreground has-data-disabled:cursor-not-allowed',
        // A chip around one option; the control inside is hidden or shows only once chosen. Chosen, it takes the selected fill.
        chip:
          'relative justify-center gap-1.5 px-3 py-1.5 rounded-sm border border-border transition-[color,opacity,background-color,border-color,scale] has-data-checked:border-(--selected) has-data-checked:bg-(--selected) has-data-checked:text-(--selected-foreground) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring) not-has-data-disabled:active:scale-[0.96]',
        // A full-width row in a list (a CheckboxGroup or RadioGroup `list`, or a plain box): the words at one end, the control at the other. The words name an option: the control's weight, no tracking, no capitals.
        row: 'w-full justify-between px-4 py-3 not-first:border-t not-first:border-border-muted has-[>:is(.c-checkbox,.c-radio,.c-switch)]:font-control has-[>:is(.c-checkbox,.c-radio,.c-switch)]:tracking-[0] has-[>:is(.c-checkbox,.c-radio,.c-switch)]:normal-case',
        // A choice on a line of a plain list (in a card): 8px above and below it, a quiet line above it.
        line: 'items-start py-2 border-t border-t-border-muted has-[>:is(.c-checkbox,.c-radio,.c-switch)]:font-control has-[>:is(.c-checkbox,.c-radio,.c-switch)]:tracking-[0] has-[>:is(.c-checkbox,.c-radio,.c-switch)]:normal-case',
      },
      weight: {
        default: '',
        regular: 'font-regular has-[>:is(.c-checkbox,.c-radio,.c-switch)]:font-regular',
        label: 'font-label has-[>:is(.c-checkbox,.c-radio,.c-switch)]:font-label',
      },
      size: {
        default: '',
        sm: 'gap-2 text-sm',
      },
    },
    defaultVariants: { variant: 'default', size: 'default', weight: 'default' },
  },
)

function Label({ variant, size, gap, weight, className, ...props }: LabelProps) {
  return (
    <LabelPrimitive
      data-variant={variant}
      data-size={size}
      className={cn(labelVariants({ variant, size, weight }), gap !== undefined && gapClass[gap], className)}
      {...props}
    />
  )
}

export type { LabelProps, LabelSize, LabelVariant }
export { Label }
