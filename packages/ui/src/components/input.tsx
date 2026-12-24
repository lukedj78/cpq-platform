import { inputClass, inputClearMotion, inputGroupButtonClass, inputGroupClass } from '@cpq-platform/ui/components/control'
import { Icon } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  InputClear as InputClearPrimitive,
  InputGroup as InputGroupPrimitive,
  Input as InputPrimitive,
} from '@ui-sdk/react/input'
import type { ComponentProps } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }

type InputSize = 'xs' | 'sm' | 'md' | 'default' | 'lg'

// Button's heights, so a field and a button of one size line up side by side. `md`: the default height with 14px
// sides and 15px text, a marketing form's field (a newsletter, a contact form, a search on a page).
const sizeClass: Record<InputSize, string> = {
  xs: 'min-h-6 px-2.5 text-caption',
  sm: 'min-h-8 px-3.5 text-sm',
  md: 'px-3.5 text-[15px] leading-label',
  default: '',
  lg: 'min-h-12 px-6',
}

// The text's size, the field's height unchanged. `sm`: the small size from a tablet up and the body's on a phone, where
// a smaller field would make the browser zoom in (a dialog's compact form). `caption`: the caption size (a link to copy).
type InputText = 'default' | 'sm' | 'caption'

const textClass: Record<InputText, string> = {
  default: '',
  sm: 'text-sm max-sm:text-body',
  caption: 'text-caption',
}

type InputAppearance = 'default' | 'filled' | 'card' | 'given'

// Filled: the soft fill with no edge until focus; an invalid field still shows its edge. Card: the card's fill under its
// edge, a field on a tinted band.
const appearanceClass: Record<InputAppearance, string> = {
  default: '',
  card: 'bg-card',
  // Given: a value the person can read but not change, among fields they fill (board B4's email): drawn like them.
  given: 'data-readonly:border-input data-readonly:bg-card',
  filled:
    'bg-card not-data-invalid:not-aria-invalid:border-transparent! not-data-invalid:not-aria-invalid:focus-visible:border-border!',
}

/**
 * The kit's text field. `size` matches Button's: `xs`, `sm`, `default`, `lg`; a number is the HTML `size` (its width in
 * characters), as shadcn's Input passes it on. `appearance="filled"` gives it a fill and no edge until focus; `pill`
 * rounds its ends fully; `mono` sets the value in the mono face.
 */
function Input({
  className,
  size = 'default',
  appearance = 'default',
  pill = false,
  mono = false,
  text = 'default',
  ...props
}: Omit<WithClassName<ComponentProps<typeof InputPrimitive>>, 'size'> & {
  size?: InputSize | number
  appearance?: InputAppearance
  pill?: boolean
  /** The value in the mono face with even digits: a card number, a code, a key. */
  mono?: boolean
  /** The text's size, the height unchanged: `sm` (the body's on a phone) or `caption`. */
  text?: InputText
}) {
  const step = typeof size === 'number' ? 'default' : size
  return (
    <InputPrimitive
      data-size={step}
      size={typeof size === 'number' ? size : undefined}
      className={cn(inputClass, sizeClass[step], appearanceClass[appearance], pill && 'rounded-pill', mono && '[font-family:var(--font-mono)] tabular-nums', textClass[text], className)}
      {...props}
    />
  )
}

function InputGroup({
  className,
  size = 'default',
  ...props
}: WithClassName<ComponentProps<typeof InputGroupPrimitive>> & {
  /** `md`: 14px sides and 15px text, as Input's `md`. */
  size?: 'default' | 'md'
}) {
  return (
    <InputGroupPrimitive
      className={cn(inputGroupClass, size === 'md' && 'px-3.5 text-[15px] [&_.c-input]:text-[15px]', className)}
      {...props}
    />
  )
}

function InputGroupText({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cn('flex-none whitespace-nowrap text-muted-foreground', className)} {...props} />
}

function ClearIcon() {
  return <Icon name="x" />
}

function InputClear({
  className,
  children,
  ...props
}: WithClassName<ComponentProps<typeof InputClearPrimitive>>) {
  return (
    <InputClearPrimitive
      className={cn(inputGroupButtonClass, '', inputClearMotion, className)}
      {...props}
    >
      {children ?? <ClearIcon />}
    </InputClearPrimitive>
  )
}


export type { InputAppearance, InputSize, InputText }
export { Input, InputClear, InputGroup, InputGroupText }
