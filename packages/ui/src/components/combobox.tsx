'use client'

import { fieldGroupFocus, inputClearMotion, inputGroupButtonClass } from '@cpq-platform/ui/components/control'
import { Icon } from '@cpq-platform/ui/components/icon'
import { popupHighlight, popupListMotion, popupRowAnchor, popupSurface } from '@cpq-platform/ui/components/popup'
import { usePageSettled } from '@cpq-platform/ui/components/use-settled'
import { cn } from '@cpq-platform/ui/lib/cn'
import { definePrimitive } from '@ui-sdk/core'
import type { ComboboxValueState } from '@ui-sdk/core/combobox'
import {
  Combobox,
  ComboboxChip as ComboboxChipPrimitive,
  ComboboxChipRemove,
  ComboboxChipsOverflow as ComboboxChipsOverflowPrimitive,
  ComboboxChips as ComboboxChipsPrimitive,
  ComboboxClear as ComboboxClearPrimitive,
  ComboboxContent as ComboboxContentPrimitive,
  ComboboxCreate as ComboboxCreatePrimitive,
  ComboboxEmpty as ComboboxEmptyPrimitive,
  ComboboxGroupLabel as ComboboxGroupLabelPrimitive,
  ComboboxGroup as ComboboxGroupPrimitive,
  ComboboxInput as ComboboxInputPrimitive,
  ComboboxItemIndicator as ComboboxItemIndicatorPrimitive,
  ComboboxItem as ComboboxItemPrimitive,
  ComboboxList as ComboboxListPrimitive,
  ComboboxSeparator as ComboboxSeparatorPrimitive,
  ComboboxTrigger as ComboboxTriggerPrimitive,
  ComboboxValue as ComboboxValuePrimitive,
} from '@ui-sdk/react/combobox'
import { createParts } from '@ui-sdk/react/primitive'
import {
  type ComponentProps,
  createContext,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useContext,
  useRef,
  useState,
} from 'react'

type Styled<P> = P extends unknown
  ? Omit<P, 'className'> & { className?: string }
  : never

// Inside a ComboboxControl, ComboboxChips or the list's popup, the field is only the input: they are its frame.
// Anywhere else ComboboxInput draws the frame and its buttons itself, as shadcn's does.
const FramedContext = createContext(false)

const AnchorContext = createContext<{
  anchor: HTMLElement | null
  setAnchor: (element: HTMLElement | null) => void
} | null>(null)

// The field looks and moves like the kit's input group (control.ts), as Autocomplete's: its edge darkens under the
// pointer and takes the accent with focus, and the keyboard's ring closes in from 10px in 900ms. A pill on one line;
// chips that wrap keep rounded corners, not an oval.
const controlClass = [
  'flex w-[min(100%,360px)] min-h-(--control-height) cursor-text items-center gap-1 py-0 ps-5 pe-1',
  'rounded-[min(var(--radius-input),calc(var(--control-height)/2))] border border-border bg-transparent text-foreground',
  'not-has-data-disabled:not-has-[input:focus-visible]:hover:border-muted-foreground has-[input:focus-visible]:border-(--brand)',
  'has-data-disabled:cursor-not-allowed has-data-disabled:border-border has-data-disabled:opacity-40',
  'has-[input[aria-invalid=true]]:border-(--destructive)! has-[input[aria-invalid=true]]:outline-(--destructive) in-data-invalid:border-(--destructive)! in-data-invalid:outline-(--destructive)',
  fieldGroupFocus,
].join(' ')

// The round buttons at its end, after Keyframery's: colours in 150ms, and a press that gives a little and springs
// back (200ms on the bounce curve).
const iconButtonClass = cn(
  inputGroupButtonClass,
  'border-0 [&_svg]:[--icon-size:16px]',
  '[transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(200ms*var(--motion-speed))_var(--ease-bounce)] not-data-disabled:active:scale-[0.85] motion-reduce:transition-none!',
)

// A row of the list: the kit's density, and the anchor of the highlight that glides.
const rowClass = [
  'flex min-h-(--item-height,34px) cursor-pointer items-center gap-2 p-[var(--item-padding,6px_10px)]',
  'rounded-[var(--radius-sm)] leading-label outline-none select-none',
  popupRowAnchor,
  'data-disabled:opacity-40',
].join(' ')

function ComboboxRoot<T = string, Multiple extends boolean | undefined = false>(
  props: ComponentProps<typeof Combobox<T, Multiple>>,
) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <AnchorContext.Provider value={{ anchor, setAnchor }}>
      <Combobox<T, Multiple> {...props} />
    </AnchorContext.Provider>
  )
}

function ComboboxControl({
  className,
  leading = false,
  bare = false,
  ...props
}: ComponentProps<'div'> & {
  /** Something leads the field (an avatar, a flag): it gets a wider gap before the input. */
  leading?: boolean
  /**
   * No edge, padding, ring or type of its own: a frame around it draws them (a cell of a search bar), and its input
   * takes the frame's type.
   */
  bare?: boolean
}) {
  const context = useContext(AnchorContext)
  return (
    <FramedContext value>
      <div
        ref={context?.setAnchor}
        className={cn(
          bare
            ? 'flex min-w-0 cursor-text items-center gap-1 text-inherit [font:inherit] has-data-disabled:cursor-not-allowed has-data-disabled:opacity-40 [&_.c-combobox-input]:min-h-0 [&_.c-combobox-input]:text-[length:inherit] [&_.c-combobox-input]:text-ellipsis'
            : controlClass,
          leading && 'gap-(--space-8)',
          className,
        )}
        {...props}
      />
    </FramedContext>
  )
}

type ComboboxInputProps = Styled<ComponentProps<typeof ComboboxInputPrimitive>> & {
  /** What follows the input inside the field it draws (an icon, a button). */
  children?: ReactNode
  /** The chevron that opens the list, at the field's end (on by default, as shadcn's). */
  showTrigger?: boolean
  /** The button that empties the field (off by default, as shadcn's). */
  showClear?: boolean
}

/**
 * The text field. Inside a ComboboxControl, ComboboxChips or the list's popup it is only the input; anywhere else it
 * draws the whole field, as shadcn's: the input, a Clear button with `showClear`, the chevron unless
 * `showTrigger={false}`, and its children. `className` then goes to the field.
 */
function ComboboxInput({ className, children, showTrigger = true, showClear = false, ...props }: ComboboxInputProps) {
  const framed = useContext(FramedContext)
  if (framed) return (
    <>
      <ComboboxInputPrimitive className={cn(inputClass, className)} {...props} />
      {children}
    </>
  )
  const name = props['aria-label']
  return (
    <ComboboxControl className={className}>
      <ComboboxInputPrimitive className={inputClass} {...props} />
      {children}
      {showClear && <ComboboxClear aria-label={name ? `Clear ${name}` : 'Clear'} disabled={props.disabled} />}
      {showTrigger && <ComboboxTrigger aria-label={name ? `Show ${name}` : 'Show options'} disabled={props.disabled} />}
    </ComboboxControl>
  )
}

const inputClass = cn(
  'c-combobox-input min-h-[calc(var(--control-height)-2px)] min-w-[6ch] flex-1 border-0 bg-transparent p-0 text-inherit [font-family:inherit] [font-style:inherit] [font-weight:inherit] [line-height:inherit] text-body outline-none',
  'placeholder:text-(--subtle-foreground) placeholder:opacity-100 data-disabled:cursor-not-allowed',
)

// A trigger drawn as a field: one row of the chosen words and the chevron, for a combobox that opens from a button.
const fieldTriggerClass =
  'flex w-full min-h-(--control-height) cursor-pointer items-center justify-between gap-(--space-8) py-0 ps-5 pe-3 rounded-(--radius-input) border border-border bg-transparent text-body text-foreground text-start not-data-disabled:hover:border-muted-foreground data-open:border-(--brand) data-disabled:cursor-not-allowed data-disabled:opacity-40'

function ComboboxTrigger({
  className,
  children,
  appearance = 'icon',
  ...props
}: Omit<Styled<ComponentProps<typeof ComboboxTriggerPrimitive>>, 'children'> & {
  children?: ReactNode
  /** `icon` is the round chevron button at a field's end; `field` is a button drawn as a whole field. */
  appearance?: 'icon' | 'field'
}) {
  return (
    <ComboboxTriggerPrimitive
      // The chevron turns over while the list is open, 420ms on the glide curve, as Keyframery's.
      className={cn(appearance === 'field' ? fieldTriggerClass : iconButtonClass, 'data-open:text-(--icon) [&_svg]:transition-[rotate] [&_svg]:duration-[calc(420ms*var(--motion-speed))] [&_svg]:ease-glide data-open:[&_svg]:rotate-180 motion-reduce:[&_svg]:transition-none', className)}
      {...props}
    >
      {children}
      {/* As shadcn's: the chevron always follows what the trigger holds. */}
      <Icon name="chevron-down" />
    </ComboboxTriggerPrimitive>
  )
}

function ComboboxClear({
  className,
  children,
  ...props
}: Styled<ComponentProps<typeof ComboboxClearPrimitive>>) {
  return (
    <ComboboxClearPrimitive
      className={cn(iconButtonClass, inputClearMotion, className)}
      {...props}
    >
      {children ?? <XIcon />}
    </ComboboxClearPrimitive>
  )
}

type ContentAnchor = ComponentProps<typeof ComboboxContentPrimitive>['anchor']

function ComboboxContent({
  className,
  anchor,
  side = 'bottom',
  sideOffset = 6,
  align = 'start',
  alignOffset = 0,
  ...props
}: Omit<Styled<ComponentProps<typeof ComboboxContentPrimitive>>, 'anchor'> & {
  /** What the list hangs from: an element, or shadcn's ref from `useComboboxAnchor()`. By default, the ComboboxControl. */
  anchor?: ContentAnchor | RefObject<HTMLElement | null>
}) {
  const context = useContext(AnchorContext)
  const own = anchor && typeof anchor === 'object' && 'current' in anchor ? (anchor.current ?? undefined) : anchor
  return (
    <FramedContext value>
    <ComboboxContentPrimitive
      className={cn(
        // The kit's popup: its surface, growing out of the field, and a highlight that glides from row to row.
        'relative m-0 max-h-[min(var(--available-height),380px)] min-w-(--anchor-width) overflow-y-auto p-2',
        popupSurface,
        popupListMotion,
        popupHighlight,
        className,
      )}
      anchor={own ?? context?.anchor ?? undefined}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      {...props}
    />
    </FramedContext>
  )
}

/**
 * The list. Its children can be a function of each visible item and its index, as shadcn's
 * (`{(item) => <ComboboxItem …/>}`), drawn from the combobox's `items` as typing filters them.
 */
function ComboboxList({
  className,
  children,
  ...props
}: Omit<Styled<ComponentProps<typeof ComboboxListPrimitive>>, 'children'> & {
  // oxlint-disable-next-line no-explicit-any -- the items are whatever the combobox was given, as in shadcn
  children?: ReactNode | ((item: any, index: number) => ReactNode)
}) {
  return (
    <ComboboxListPrimitive className={cn(className)} {...props}>
      {typeof children === 'function' ? (state) => state.items.map((item, index) => children(item, index)) : children}
    </ComboboxListPrimitive>
  )
}

/**
 * The chosen value, as words (the labels joined, "France, Chile and 2 more" with `maxLabels`). Its children can be a
 * function of the value, as shadcn's; the second argument is the state, with each value's `labels`.
 */
function ComboboxValue({
  children,
  ...props
}: Omit<ComponentProps<typeof ComboboxValuePrimitive>, 'children'> & {
  // oxlint-disable-next-line no-explicit-any -- one value, null, or a list with `multiple`, as in shadcn
  children?: ReactNode | ((value: any, state: ComboboxValueState) => ReactNode)
}) {
  return (
    <ComboboxValuePrimitive {...props}>
      {typeof children === 'function' ? (state) => children(state.value, state) : children}
    </ComboboxValuePrimitive>
  )
}

/**
 * An option. The check at its end is a `ComboboxItemIndicator`; pass `indicator` to draw
 * your own (`<ComboboxItemIndicator>…</ComboboxItemIndicator>`), or `null` for none.
 */
function ComboboxItem<T = string>({
  className,
  children,
  indicator,
  ...props
}: Styled<Omit<ComponentProps<typeof ComboboxItemPrimitive<T>>, 'children'>> & {
  children?: ReactNode
  indicator?: ReactNode
}) {
  return (
    <ComboboxItemPrimitive<T>
      className={cn('group/item', rowClass, 'justify-between', className)}
      {...props}
    >
      <span className="[&_mark]:bg-transparent [&_mark]:text-inherit [&_mark]:font-label [&_mark]:underline [&_mark]:decoration-(--brand) [&_mark]:underline-offset-[0.2em]">{children}</span>
      {indicator === undefined ? <ComboboxItemIndicator /> : indicator}
    </ComboboxItemPrimitive>
  )
}

/** Shows while its item is selected: a check by default, or the children you give it. */
function ComboboxItemIndicator({
  className,
  children,
  ...props
}: Styled<ComponentProps<typeof ComboboxItemIndicatorPrimitive>>) {
  return (
    <ComboboxItemIndicatorPrimitive
      className={cn(
        'inline-flex text-(--icon) group-data-highlighted/item:text-current [&_svg]:size-4',
        // After Keyframery's: the check draws its stroke as its item is chosen (260ms, 100ms on).
        '[&_svg_:is(path,polyline)]:[stroke-dasharray:30] [&_svg_:is(path,polyline)]:[stroke-dashoffset:0] [&_svg_:is(path,polyline)]:starting:[stroke-dashoffset:30]',
        '[&_svg_:is(path,polyline)]:[transition:stroke-dashoffset_calc(260ms*var(--motion-speed))_var(--ease-out)_calc(100ms*var(--motion-speed))] motion-reduce:[&_svg_*]:transition-none!',
        className,
      )}
      {...props}
    >
      {children ?? (
        <Icon name="check" />
      )}
    </ComboboxItemIndicatorPrimitive>
  )
}

// The combobox's own agent entry sets the query and the value, but can't choose the create
// option. This entry, on the same element, lets an agent choose it, named by its text
// ("Add “Trento”"), as a person clicks it: setQuery and setOpen first, then create.
// (Not `press`: the bridge keeps that verb for buttons.)
const comboboxCreatePress = definePrimitive({
  name: 'combobox-create',
  options: {},
  state: (_options: object) => ({}),
  api: () => {
    let option: HTMLElement | null = null
    return {
      /** Chooses the create option, as clicking it does. */
      create() {
        if (!option?.isConnected) throw new Error('Type the new item first: the create option shows once the text matches no item.')
        if (option.getAttribute('aria-disabled') === 'true') throw new Error('The item is still being created.')
        option.click()
        return true
      },
      bind(el: HTMLElement) {
        option = el
        return () => {
          if (option === el) option = null
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      focus: { none: "The combobox's input keeps focus and points at the option." },
      bind: (el, { api }) => api.bind(el as HTMLElement),
    }),
  }),
  agent: { actions: ['create'] },
})

const CreatePressRoot = createParts(comboboxCreatePress, { root: 'div' }).Root as unknown as (
  props: ComponentProps<'div'>,
) => ReactElement

/**
 * An option that offers the typed text as a new item, when no label matches it exactly.
 * `onCreate(query)` saves it (return a promise for async work) and should add and select
 * the new item; meanwhile the option carries `data-pending`. Its children can be a
 * function of the state (`query`, `pending`, `error`). Put it last in `ComboboxList`.
 * An agent runs `create` on it by its text, once the combobox's query is set and its list open.
 */
function ComboboxCreate({
  className,
  ...props
}: Styled<ComponentProps<typeof ComboboxCreatePrimitive>>) {
  return (
    <ComboboxCreatePrimitive
      className={cn(
        rowClass,
        'justify-start [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-(--icon) data-highlighted:[&>svg]:text-current data-pending:cursor-progress',
        className,
      )}
      render={(partProps) => <CreatePressRoot {...(partProps as ComponentProps<'div'>)} />}
      {...props}
    />
  )
}

function ComboboxEmpty({
  className,
  ...props
}: Styled<ComponentProps<typeof ComboboxEmptyPrimitive>>) {
  return (
    <ComboboxEmptyPrimitive className={cn('px-2.5 py-2 text-muted-foreground empty:hidden', className)} {...props} />
  )
}

function ComboboxGroup({
  className,
  ...props
}: Styled<ComponentProps<typeof ComboboxGroupPrimitive>>) {
  return (
    <ComboboxGroupPrimitive className={cn('[&+&]:mt-1', className)} {...props} />
  )
}

function ComboboxGroupLabel({
  className,
  ...props
}: Styled<ComponentProps<typeof ComboboxGroupLabelPrimitive>>) {
  return (
    <ComboboxGroupLabelPrimitive
      className={cn('px-2.5 pt-2 pb-1 text-muted-foreground text-caption font-label leading-label [letter-spacing:var(--tracking-label)] [text-transform:var(--label-transform)]', className)}
      {...props}
    />
  )
}

/** shadcn's name for a group's label. */
const ComboboxLabel = ComboboxGroupLabel

/** The field inside ComboboxChips, after the chips: shadcn's name for a ComboboxInput there. */
function ComboboxChipsInput({ className, ...props }: Styled<ComponentProps<typeof ComboboxInputPrimitive>>) {
  return <ComboboxInput className={cn('min-w-16', className)} {...props} />
}

/** A ref for ComboboxContent's `anchor`, as in shadcn: put it on the element the list should hang from. */
function useComboboxAnchor() {
  return useRef<HTMLDivElement | null>(null)
}

function ComboboxSeparator({
  className,
  ...props
}: Styled<ComponentProps<typeof ComboboxSeparatorPrimitive>>) {
  return (
    <ComboboxSeparatorPrimitive
      className={cn('-mx-2 my-1.5 h-px bg-border-muted', className)}
      {...props}
    />
  )
}

function ComboboxChips({
  className,
  ...props
}: Styled<ComponentProps<typeof ComboboxChipsPrimitive>>) {
  return (
    <FramedContext value>
    <ComboboxChipsPrimitive
      className={cn(
        controlClass,
        // Chips wrap inside it; with an overflow part they stay on one line, and it hides the ones that don't fit.
        'c-combobox-chips w-[min(100%,480px)] flex-wrap py-1 ps-1 has-[.c-combobox-chips-overflow]:flex-nowrap [&_.c-combobox-input]:min-h-[30px] [&_.c-combobox-input]:ps-(--space-8)',
        className,
      )}
      {...props}
    />
    </FramedContext>
  )
}

function ComboboxChip<T = string>({
  className,
  children,
  removeLabel,
  showRemove = true,
  ...props
}: Styled<Omit<ComponentProps<typeof ComboboxChipPrimitive<T>>, 'children'>> & {
  children?: ReactNode
  /** The remove button's name: "Remove <the chip's words>" by default, or "Remove" when they aren't plain text. */
  removeLabel?: string
  /** The X that removes the chip (on by default, as shadcn's). */
  showRemove?: boolean
}) {
  // A chip added once the page is up pops in from 0.6 (380ms, bounce), as Keyframery's; the ones it loads with are
  // simply there.
  const added = usePageSettled()
  return (
    <ComboboxChipPrimitive<T>
      data-added={added ? '' : undefined}
      className={cn(
        'inline-flex min-h-[30px] items-center gap-0.5 ps-3 pe-[3px] rounded-pill border-0 bg-selected text-selected-foreground text-sm font-control leading-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring)',
        '[transition:scale_calc(380ms*var(--motion-speed))_var(--ease-bounce),opacity_calc(380ms*var(--motion-speed))_var(--ease-out)] data-added:starting:scale-[0.6] data-added:starting:opacity-0 motion-reduce:transition-none!',
        className,
      )}
      {...props}
    >
      {children}
      {showRemove && (
      <ComboboxChipRemove
        // Dimmed chip text, so it reads on a light chip; a press gives a little and springs back.
        className="inline-grid size-6 cursor-pointer place-items-center rounded-pill border-0 bg-transparent p-0 text-[color-mix(in_srgb,var(--selected-foreground)_62%,transparent)] [&_svg]:size-3.5 [&_svg]:[--icon-size:14px] not-data-disabled:hover:bg-accent not-data-disabled:hover:text-selected-foreground [transition:background-color_calc(150ms*var(--motion-speed))_var(--ease-out),color_calc(150ms*var(--motion-speed))_var(--ease-out),scale_calc(200ms*var(--motion-speed))_var(--ease-bounce)] not-data-disabled:active:scale-[0.85] motion-reduce:transition-none!"
        aria-label={removeLabel ?? (typeof children === 'string' || typeof children === 'number' ? `Remove ${children}` : 'Remove')}
      >
        <XIcon />
      </ComboboxChipRemove>
      )}
    </ComboboxChipPrimitive>
  )
}

/**
 * Keeps the chips on one line: place it in `ComboboxChips`, after the chips. It hides the
 * chips that don't fit and shows how many are hidden ("+2 more" by default; children can
 * be a function of its state, `count` and `labels`, for your own words).
 */
function ComboboxChipsOverflow({
  className,
  ...props
}: Styled<ComponentProps<typeof ComboboxChipsOverflowPrimitive>>) {
  return (
    <ComboboxChipsOverflowPrimitive
      // "+2 more": the chips that don't fit, in the chip's shape but quieter.
      className={cn('c-combobox-chips-overflow inline-flex flex-none min-h-[30px] items-center px-2.5 rounded-pill bg-accent text-muted-foreground text-sm font-control leading-none whitespace-nowrap [&[hidden]]:hidden', className)}
      {...props}
    />
  )
}

function XIcon() {
  return <Icon name="x" />
}

export {
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxChipsOverflow,
  ComboboxClear,
  ComboboxContent,
  ComboboxControl,
  ComboboxCreate,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
  ComboboxRoot as Combobox,
  ComboboxSeparator,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
}
