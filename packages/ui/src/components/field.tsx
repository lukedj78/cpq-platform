import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  FieldDescription as FieldDescriptionPrimitive,
  FieldError as FieldErrorPrimitive,
  FieldGroup as FieldGroupPrimitive,
  FieldLabel as FieldLabelPrimitive,
  FieldLegend as FieldLegendPrimitive,
  Field as FieldPrimitive,
  FieldSet as FieldSetPrimitive,
} from '@ui-sdk/react/field'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactNode } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

// After Keyframery's field parts: a disabled part fades in 150ms.
const fade = 'transition-opacity duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none! data-disabled:opacity-40'

// `responsive`, as shadcn's: stacked, and in a row once its FieldGroup is 28rem wide (`@md`).
type FieldOrientation = 'vertical' | 'horizontal' | 'responsive'

type FieldProps = WithClassName<ComponentProps<typeof FieldPrimitive>> & {
  orientation?: FieldOrientation
  /** In place of 8px (12px in a row) between the label, the control and the notes. */
  gap?: Gap
  /**
   * `item`: one row of a plain list (the guests in a popover; horizontal): its words at the start and its control at the
   * end, centred, 16px apart and 16px above and below, a quiet line between rows.
   * `row`: a setting's row in a card (horizontal): its words at the start and its control at the end, centred, 14px by
   * 20px (12px by 16px on a phone) and 16px apart (12px), a quiet line above it. The first row under a hidden legend
   * draws no line.
   * `switch`: one of a card's switches (board C38's "Dove si usa"; horizontal): its name over its note with no space
   * between, the switch at the end, centred, 16px above and 18px below (10px over the first; 10px above and below on a phone), no line between rows.
   * `pair`: a name and its control in two columns (board E4's simulation; horizontal): the name at the body's size in
   * the muted ink, in a 170px column (110px on a phone) that holds the space between them, the control filling the rest, centred.
   */
  variant?: 'default' | 'row' | 'item' | 'switch' | 'pair'
}

const rowClass =
  'justify-between border-t border-border-muted px-5 py-3.5 data-[orientation=horizontal]:items-center data-[orientation=horizontal]:[&>[role=switch]]:mt-0 [&>[role=switch]]:flex-none [.sr-only+&]:border-t-0 max-md:px-4 max-md:py-3'

function Field({ className, orientation = 'vertical', gap, variant = 'default', ...props }: FieldProps) {
  return (
    <FieldPrimitive
      className={cn(
        'c-field flex min-w-0 flex-col data-[orientation=horizontal]:flex-row data-[orientation=horizontal]:items-start data-[orientation=horizontal]:[&>[role=switch]]:-mt-0.5',
        'data-[orientation=responsive]:@md/field-group:flex-row data-[orientation=responsive]:@md/field-group:items-start data-[orientation=responsive]:@md/field-group:[&>[data-slot=field-label]]:flex-auto',
        gap !== undefined
          ? gapClass[gap]
          : variant === 'row'
            ? 'gap-(--space-8) data-[orientation=horizontal]:gap-4 max-md:data-[orientation=horizontal]:gap-3'
            : variant === 'pair'
              ? 'gap-0'
            : variant === 'item' || variant === 'switch'
              ? 'gap-(--space-8) data-[orientation=horizontal]:gap-4'
            : // The boards' field: 6px from the label to the control (DESIGN.md, label margin).
              'gap-1.5 data-[orientation=horizontal]:gap-3 data-[orientation=responsive]:@md/field-group:gap-3',
        variant === 'row' && rowClass,
        variant === 'item' && 'justify-between py-4 text-start data-[orientation=horizontal]:items-center [&+&]:border-t [&+&]:border-t-border-muted',
        variant === 'pair' &&
          'grid grid-cols-[170px_minmax(0,1fr)] items-center data-[orientation=horizontal]:items-center max-md:grid-cols-[110px_minmax(0,1fr)] [&>[data-slot=field-label]]:text-body [&>[data-slot=field-label]]:font-regular [&>[data-slot=field-label]]:text-muted-foreground',
        variant === 'switch' && 'justify-between pt-4 pb-4.5 first:pt-2.5 max-md:py-2.5 text-start data-[orientation=horizontal]:items-center [&>.c-field-content]:gap-px',
        className,
      )}
      data-variant={variant === 'default' ? undefined : variant}
      data-orientation={orientation}
      {...props}
    />
  )
}

function FieldContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="field-content" className={cn('c-field-content flex min-w-0 flex-col gap-1', className)} {...props} />
}

const fieldLabelVariants = cva(
  [
    'font-label leading-label tracking-(--tracking-label) [text-transform:var(--label-transform)] text-foreground cursor-default select-none',
    'in-[.c-field[data-orientation=horizontal]]:not-data-disabled:cursor-pointer in-[.c-field[data-orientation=horizontal]]:data-disabled:cursor-not-allowed',
    fade,
  ],
  {
    variants: {
      // `caption` is the small label, for a label that sits inside the field's frame.
      // `body`: the words of a switch alone on its row, in a short form (board C27).
      size: { default: '', caption: 'text-caption', body: 'text-body' },
      // `regular`: the words of an option beside its checkbox or switch; `heading`: a label that heads a group, at the
      // weight of the titles beside it (a filter's name).
      weight: { default: '', regular: 'font-regular', heading: 'font-(--font-weight-heading)' },
      // `muted`: a quiet label over a figure that reads first (a fare's band, a count).
      tone: { default: '', muted: 'text-muted-foreground' },
      // `name`: a row's name, read as a name whatever the design does to form labels (capitals, tracking): the body's
      // size at the heading's weight; disabled, it turns muted instead of fading.
      variant: {
        default: '',
        name: 'text-body! font-(--font-weight-heading) tracking-[0] [text-transform:none] data-disabled:opacity-100 in-data-disabled:opacity-100 data-disabled:text-muted-foreground in-data-disabled:text-muted-foreground',
      },
      // Where the label sits. `edge`: on the field's top edge, on the page's background (put it in a relative Field).
      // `floating`: on the edge like `edge`, but in the field like a placeholder while it is empty and unfocused,
      // rising to the edge on focus or once filled (260ms on the glide curve). CSS only: it follows the control before
      // it, which must be marked `peer` and carry a placeholder (a single space will do).
      placement: {
        default: '',
        edge: 'absolute start-3.5 top-0 z-1 -translate-y-1/2 bg-background px-1.5 text-caption',
        floating: [
          'pointer-events-none absolute start-3.5 top-0 z-1 -translate-y-1/2 bg-background px-1.5 text-caption',
          '[transition:top_calc(260ms*var(--motion-speed))_var(--ease-glide),font-size_calc(260ms*var(--motion-speed))_var(--ease-glide),color_calc(150ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
          'peer-placeholder-shown:not-peer-focus:top-5.5 peer-placeholder-shown:not-peer-focus:text-body peer-placeholder-shown:not-peer-focus:text-(--subtle-foreground)',
        ],
      },
    },
    compoundVariants: [{ size: 'default', placement: 'default', class: 'text-label' }],
    defaultVariants: { size: 'default', placement: 'default', weight: 'default', tone: 'default', variant: 'default' },
  },
)

type FieldLabelProps = WithClassName<ComponentProps<typeof FieldLabelPrimitive>> &
  VariantProps<typeof fieldLabelVariants>

function FieldLabel({ className, size, placement, weight, tone, variant, ...props }: FieldLabelProps) {
  return <FieldLabelPrimitive className={cn(fieldLabelVariants({ size, placement, weight, tone, variant }), className)} {...props} />
}

function FieldDescription({
  className,
  tone = 'default',
  balance = false,
  steady = false,
  size = 'default',
  ...props
}: WithClassName<ComponentProps<typeof FieldDescriptionPrimitive>> & {
  /** `destructive` turns it to the danger colour, for a note about what went wrong that is not tied to the field's validity. */
  tone?: 'default' | 'destructive'
  /** Lines of even length, for a centred note under a title. */
  balance?: boolean
  /** Stays at full strength when its field is disabled (a note that says why it is). */
  steady?: boolean
  /** `hint`: the boards' hint under a field (.hint), at the caption's size. */
  size?: 'default' | 'hint'
}) {
  return (
    <FieldDescriptionPrimitive
      className={cn('c-field-description m-0 text-sm leading-[1.5] tracking-[0]', size === 'hint' && 'text-caption', tone === 'destructive' ? 'text-(--destructive)' : 'text-muted-foreground', balance && 'text-balance', fade, steady && 'data-disabled:opacity-100 in-data-disabled:opacity-100', className)}
      {...props}
    />
  )
}

type FieldErrorProps = WithClassName<ComponentProps<typeof FieldErrorPrimitive>> & {
  /**
   * shadcn's: the errors of a form library (react-hook-form, TanStack Form). Each message shows once, a list when
   * there are several, and the error shows while there is one, whatever the field's own validity says.
   */
  errors?: Array<{ message?: string } | undefined>
}

function errorsContent(errors: FieldErrorProps['errors']): ReactNode {
  const messages = [...new Set((errors ?? []).map((error) => error?.message).filter((message): message is string => Boolean(message)))]
  if (messages.length === 0) return null
  if (messages.length === 1) return messages[0]
  return (
    <ul className="m-0 ms-4 flex list-disc flex-col gap-1 p-0">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  )
}

function FieldError({ className, errors, children, match, ...props }: FieldErrorProps) {
  const fromErrors = errors !== undefined && children === undefined ? errorsContent(errors) : undefined
  if (errors !== undefined && children === undefined && fromErrors === null) return null
  // An error with its own words shows whenever the page draws it: without a `match` the primitive waits for the
  // field's own validity, and what the server refused (a wrong code, an email that did not leave) was never seen.
  const words = fromErrors ?? children
  return (
    <FieldErrorPrimitive
      match={match ?? (words === undefined || words === null ? undefined : true)}
      className={cn(
        'c-field-error text-(--destructive) text-sm leading-[1.5] tracking-[0]',
        // After Keyframery's: an error opens its own height and the gap above it (520ms), rising 16px on the glide
        // curve (760ms) out of a 4px blur (520ms) as it fades in (420ms).
        '[interpolate-size:allow-keywords] [transition:height_calc(520ms*var(--motion-speed))_var(--ease-out),margin_calc(520ms*var(--motion-speed))_var(--ease-out),opacity_calc(420ms*var(--motion-speed))_var(--ease-out),translate_calc(760ms*var(--motion-speed))_var(--ease-glide),filter_calc(520ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none!',
        'starting:h-0 starting:translate-y-4 starting:opacity-0 starting:blur-[4px]',
        '[.c-field[data-orientation=vertical]>&]:starting:-mt-(--space-8) [.c-field-content>&]:starting:-mt-1 [.c-field-set>&]:starting:-mt-(--space-16)',
        className,
      )}
      {...props}
    >
      {words}
    </FieldErrorPrimitive>
  )
}

function FieldSet({
  className,
  gap,
  variant = 'default',
  ...props
}: WithClassName<ComponentProps<typeof FieldSetPrimitive>> & {
  /** In place of 16px between the legend and the fields. */
  gap?: Gap
  /** `rows`: a titled group of Field `row`s in a card, flush, a quiet line between one group and the next. */
  variant?: 'default' | 'rows'
}) {
  return (
    <FieldSetPrimitive
      className={cn(
        'c-field-set m-0 flex min-w-0 flex-col border-0 p-0',
        gap !== undefined ? gapClass[gap] : variant === 'rows' ? 'gap-0' : 'gap-(--space-16)',
        variant === 'rows' && 'not-first:border-t not-first:border-t-border-muted',
        className,
      )}
      {...props}
    />
  )
}

type FieldLegendProps = WithClassName<ComponentProps<typeof FieldLegendPrimitive>> & {
  /**
   * `default` is a heading's size; `label` is the size of a field's label, for a group of fields named like one;
   * `field` is a field's own label to the pixel, 13px and 6px over its options (board G27's choices);
   * `section` names a FieldSet `rows` in a card: the label's size in the muted ink, 16px above, 20px across and 8px
   * under (14px, 16px and 6px on a phone), the full width.
   */
  size?: 'default' | 'label' | 'field' | 'section'
  /** shadcn's name for the same choice: `legend` (a heading's size) or `label`. */
  variant?: 'legend' | 'label'
}

function FieldLegend({ className, variant, size = variant === 'label' ? 'label' : 'default', ...props }: FieldLegendProps) {
  return (
    <FieldLegendPrimitive
      data-variant={size === 'label' ? 'label' : 'legend'}
      className={cn(
        'c-field-legend mb-1 p-0 text-foreground font-label leading-label [text-transform:var(--label-transform)]',
        // label: a group's name set as a field's label, 5px over its options as the boards' .lb (G2's installation type).
        size === 'label' ? 'text-sm mb-[5px] tracking-(--tracking-label)' : 'tracking-[calc(var(--tracking-label)-0.01em)]',
        size === 'default' && 'text-subheading',
        size === 'field' && 'mb-1.5 text-label leading-body tracking-(--tracking-label)',
        size === 'section' && 'text-sm leading-label float-start m-0 box-border w-full px-5 pt-4 pb-2 text-muted-foreground max-md:px-4 max-md:pt-3.5 max-md:pb-1.5',
        fade,
        className,
      )}
      {...props}
    />
  )
}

function FieldGroup({
  className,
  gap,
  ...props
}: WithClassName<ComponentProps<typeof FieldGroupPrimitive>> & {
  /** In place of 24px between the fields. */
  gap?: Gap
}) {
  return (
    // A container, as shadcn's, so a `responsive` Field inside turns to a row by the group's width.
    <FieldGroupPrimitive
      className={cn('@container/field-group flex w-full flex-col', gap === undefined ? 'gap-(--space-24)' : gapClass[gap], className)}
      {...props}
    />
  )
}

/** A line across the form, with optional words in the middle, like "Or continue with". */
function FieldSeparator({ className, children, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-separator"
      data-content={Boolean(children)}
      className={cn(
        'flex min-h-5 items-center gap-3 text-muted-foreground text-label',
        "before:h-px before:flex-1 before:bg-border-muted before:content-[''] after:h-px after:flex-1 after:bg-border-muted after:content-['']",
        className,
      )}
      {...props}
    >
      {children && (
        <span data-slot="field-separator-content" className="flex-none">
          {children}
        </span>
      )}
    </div>
  )
}

/** A title for a field that isn't a label, like the name of a choice card. Its slot is a label's, as in shadcn. */
function FieldTitle({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="field-label" className={cn('text-sm font-label leading-label', className)} {...props} />
}

export type { FieldErrorProps, FieldLabelProps, FieldLegendProps, FieldOrientation, FieldProps }
export {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
}
