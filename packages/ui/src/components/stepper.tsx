'use client'

import { buttonClass } from '@cpq-platform/ui/components/button'
import { type StepperOrientation, type StepperReason, type StepState, stepper } from '@cpq-platform/ui/components/stepper-primitive'
import { useSettled } from '@cpq-platform/ui/components/use-settled'
import { cn } from '@cpq-platform/ui/lib/cn'
import type { ChangeDetails } from '@ui-sdk/core'
import { createParts, type PartProps } from '@ui-sdk/react/primitive'
import { Children, createContext, isValidElement, type ReactNode, useContext } from 'react'

const parts = createParts(stepper, {
  root: 'div',
  list: 'ol',
  item: 'li',
  step: 'button',
  indicator: 'span',
  title: 'span',
  description: 'span',
  connector: 'span',
  panel: 'div',
  previous: 'button',
  next: 'button',
  progress: 'div',
})

// The look, after Keyframery's stepper, in the kit's tokens. Every colour reads a --stepper-* variable first, so a
// page or a design can recolour one stepper; every time is a base times the motion style's speed.
const rootClass = '@container/stepper flex w-full min-w-0 flex-col gap-6'

const listClass =
  'm-0 flex w-full min-w-0 list-none p-0 data-[orientation=vertical]:flex-col'

const itemClass = [
  'group/item relative flex min-w-0',
  'data-[orientation=horizontal]:flex-1 data-[orientation=horizontal]:flex-col data-[orientation=horizontal]:pe-3 data-[orientation=horizontal]:data-last:flex-none data-[orientation=horizontal]:data-last:pe-0 data-[orientation=horizontal]:data-last:max-w-[40%]',
  'data-[orientation=vertical]:flex-col data-[orientation=vertical]:pb-6 data-[orientation=vertical]:data-last:pb-0',
  // labelPlacement="beside": in a row, the circle, its name and the line to the next step sit on one line.
  '[[data-label-placement=beside]_&]:data-[orientation=horizontal]:flex-row [[data-label-placement=beside]_&]:data-[orientation=horizontal]:items-center [[data-label-placement=beside]_&]:data-[orientation=horizontal]:pe-0',
].join(' ')

// A reachable step sinks a little under a press (240ms on the bounce curve), and its circle takes the accent's rim
// under the pointer.
const stepClass = [
  '-m-1 flex min-w-0 shrink-0 items-center gap-3 border-0 bg-transparent p-1 text-start text-inherit [font:inherit] select-none rounded-[calc(var(--radius-sm)*2/3)]',
  'in-data-[orientation=horizontal]:flex-col in-data-[orientation=horizontal]:items-start in-data-[orientation=horizontal]:gap-2.5 in-data-[orientation=vertical]:items-start',
  '[[data-label-placement=beside]_&]:in-data-[orientation=horizontal]:flex-row [[data-label-placement=beside]_&]:in-data-[orientation=horizontal]:items-center',
  'outline-0 outline-offset-2 outline-(--ring) focus-visible:outline-2',
  'transition-[scale] duration-[calc(240ms*var(--motion-speed))] ease-bounce motion-reduce:transition-none!',
  'data-reachable:cursor-pointer data-reachable:active:scale-[0.97] aria-disabled:cursor-default',
  'data-reachable:not-aria-[current=step]:hover:[&_[data-slot=stepper-indicator]]:shadow-[inset_0_0_0_1.5px_var(--stepper-accent,var(--checked))]',
].join(' ')

// The circle: its fill, colour, rim and size change in 420ms on the bounce curve; the current one grows to 1.05 and
// takes a ring. A finished step's number shrinks into a blur (260ms, out curve) and a check draws itself in its place.
const indicatorClass = [
  'relative grid size-[var(--stepper-size,28px)] shrink-0 place-items-center rounded-full *:[grid-area:1/1]',
  'text-caption leading-none font-label tabular-nums',
  'text-(--stepper-muted,var(--muted-foreground)) shadow-[inset_0_0_0_1px_var(--stepper-track,var(--border))]',
  'transition-[background-color,color,box-shadow,scale] duration-[calc(420ms*var(--motion-speed))] ease-bounce motion-reduce:transition-none!',
  'data-[state=current]:scale-105 data-[state=current]:text-(--stepper-ink,var(--foreground)) data-[state=current]:shadow-[inset_0_0_0_1.5px_var(--stepper-accent,var(--checked)),0_0_0_4px_color-mix(in_oklab,var(--stepper-accent,var(--checked))_12%,transparent)]',
  'data-[state=complete]:bg-[var(--stepper-accent,var(--checked))] data-[state=complete]:text-(--stepper-accent-fg,var(--checked-foreground)) data-[state=complete]:shadow-none',
  'data-[state=error]:bg-[color-mix(in_oklab,var(--stepper-error,var(--destructive))_12%,transparent)] data-[state=error]:text-(--stepper-error,var(--destructive)) data-[state=error]:shadow-[inset_0_0_0_1.5px_var(--stepper-error,var(--destructive))]',
  'in-data-incomplete:text-(--warning) in-data-incomplete:shadow-[inset_0_0_0_1.5px_var(--warning)]',
  '[&>[data-slot=stepper-number]]:transition-[scale,opacity,filter] [&>[data-slot=stepper-number]]:duration-[calc(260ms*var(--motion-speed))] [&>[data-slot=stepper-number]]:ease-out motion-reduce:[&>[data-slot=stepper-number]]:transition-none!',
  'data-[state=complete]:[&>[data-slot=stepper-number]]:scale-50 data-[state=complete]:[&>[data-slot=stepper-number]]:opacity-0 data-[state=complete]:[&>[data-slot=stepper-number]]:blur-[2px]',
  '[&>[data-slot=stepper-check]]:size-[55%] [&>[data-slot=stepper-check]_path]:[stroke-dasharray:1]',
  // The check's animation is always there and lasts 0s until the page has settled, so a check that came with the page
  // stays drawn; changing only the duration later doesn't restart a finished animation.
  '[&>[data-slot=stepper-check]_path]:animate-[kit-stepper-check_0s_linear_both] in-data-settled:[&>[data-slot=stepper-check]_path]:[animation-duration:calc(320ms*var(--motion-speed))] in-data-settled:[&>[data-slot=stepper-check]_path]:[animation-delay:calc(120ms*var(--motion-speed))] motion-reduce:[&>[data-slot=stepper-check]_path]:animate-none!',
].join(' ')

// Below 28rem (md) of the stepper, a horizontal strip shows only the current step's words, so five steps fit a phone.
const wordsHidden = '@max-[28rem]/stepper:in-data-[orientation=horizontal]:not-data-[state=current]:hidden'

const titleClass = [
  'block min-w-0 truncate text-sm leading-[1.35] font-label [text-transform:var(--label-transform)] tracking-(--tracking-label)',
  'text-(--stepper-muted,var(--muted-foreground)) data-[state=current]:text-(--stepper-ink,var(--foreground)) data-[state=complete]:text-(--stepper-ink,var(--foreground)) data-[state=error]:text-(--stepper-error,var(--destructive))',
  'transition-[color] duration-[calc(200ms*var(--motion-speed))] ease-out motion-reduce:transition-none!',
  wordsHidden,
].join(' ')

const descriptionClass = [
  'block min-w-0 text-caption leading-[1.35] text-(--stepper-muted,var(--muted-foreground)) data-[state=error]:text-(--stepper-error,var(--destructive)) in-data-incomplete:text-(--warning)',
  wordsHidden,
].join(' ')

// The line to the next step fills from its start once that step is reached (560ms, out curve) and empties going
// back (300ms). Horizontal it runs at the circle's middle; vertical it hangs under the circle.
const connectorClass = [
  'pointer-events-none absolute overflow-hidden rounded-full bg-(--stepper-track,var(--border))',
  'data-[orientation=horizontal]:top-[calc(var(--stepper-size,28px)/2-0.75px)] data-[orientation=horizontal]:start-[calc(var(--stepper-size,28px)+10px)] data-[orientation=horizontal]:end-[10px] data-[orientation=horizontal]:h-[1.5px]',
  'data-[orientation=vertical]:top-[calc(var(--stepper-size,28px)+6px)] data-[orientation=vertical]:bottom-1.5 data-[orientation=vertical]:start-[calc(var(--stepper-size,28px)/2-0.75px)] data-[orientation=vertical]:w-[1.5px]',
  "after:absolute after:inset-0 after:rounded-full after:bg-[var(--stepper-accent,var(--checked))] after:content-['']",
  'after:origin-left rtl:after:origin-right data-[orientation=vertical]:after:origin-top',
  'data-[orientation=horizontal]:after:scale-x-0 data-[orientation=vertical]:after:scale-y-0 data-filled:after:scale-100!',
  'after:transition-[scale] after:duration-[calc(300ms*var(--motion-speed))] after:ease-out data-filled:after:duration-[calc(560ms*var(--motion-speed))] motion-reduce:after:transition-none!',
  // Beside the names, the line takes the room left in the row, 12px from either end, and 24px at the least.
  '[[data-label-placement=beside]_&]:data-[orientation=horizontal]:relative [[data-label-placement=beside]_&]:data-[orientation=horizontal]:inset-auto [[data-label-placement=beside]_&]:data-[orientation=horizontal]:mx-3 [[data-label-placement=beside]_&]:data-[orientation=horizontal]:min-w-6 [[data-label-placement=beside]_&]:data-[orientation=horizontal]:flex-1',
].join(' ')

// A step's panel arrives 32px from the side you moved toward, out of 6px of blur, 460ms on the glide curve (from
// below or above when vertical). On load, with no move yet, it is simply there.
const panelClass = [
  'min-w-0 outline-none',
  '[--stepper-from:32px_0] data-[direction=backward]:[--stepper-from:-32px_0] rtl:[--stepper-from:-32px_0] rtl:data-[direction=backward]:[--stepper-from:32px_0]',
  'data-[orientation=vertical]:[--stepper-from:0_24px] data-[orientation=vertical]:data-[direction=backward]:[--stepper-from:0_-24px]',
  'data-direction:animate-[kit-stepper-panel_calc(460ms*var(--motion-speed))_var(--ease-glide)_both] motion-reduce:animate-none!',
].join(' ')

const moveClass = 'disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100'

const progressClass = [
  'flex min-w-0 flex-col gap-2',
  '[&>[data-slot=stepper-progress-label]]:text-sm [&>[data-slot=stepper-progress-label]]:leading-label [&>[data-slot=stepper-progress-label]]:text-foreground',
  '[&>[data-slot=stepper-progress-bars]]:flex [&>[data-slot=stepper-progress-bars]]:gap-1',
  '[&>[data-slot=stepper-progress-bars]>span]:h-1 [&>[data-slot=stepper-progress-bars]>span]:flex-1 [&>[data-slot=stepper-progress-bars]>span]:rounded-full [&>[data-slot=stepper-progress-bars]>span]:bg-(--stepper-track,var(--border))',
  '[&>[data-slot=stepper-progress-bars]>span[data-on]]:bg-[var(--stepper-accent,var(--checked))]',
  // A step in error marks its bar too.
  '[&>[data-slot=stepper-progress-bars]>span[data-error][data-error]]:bg-[var(--stepper-error,var(--destructive))]',
  '[&>[data-slot=stepper-progress-bars]>span]:transition-[background-color] [&>[data-slot=stepper-progress-bars]>span]:duration-[calc(300ms*var(--motion-speed))] [&>[data-slot=stepper-progress-bars]>span]:ease-out motion-reduce:[&>[data-slot=stepper-progress-bars]>span]:transition-none!',
].join(' ')

type Found = { order: string[]; errors: string[]; disabled: string[]; titles: Map<string, string> }

const textOf = (node: ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children)
  return ''
}

// The steps, read off the items written inside the Stepper, so every part knows the order on the server too.
// Items rendered by a component of your own aren't seen: pass `order` (and `errors`) then.
function findSteps(children: ReactNode, found: Found = { order: [], errors: [], disabled: [], titles: new Map() }, item?: string) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return
    const props = child.props as { value?: unknown; error?: boolean; disabled?: boolean; children?: ReactNode }
    if (child.type === StepperItem && typeof props.value === 'string') {
      found.order.push(props.value)
      if (props.error) found.errors.push(props.value)
      if (props.disabled) found.disabled.push(props.value)
      findSteps(props.children, found, props.value)
      return
    }
    if (child.type === StepperTitle && item && !found.titles.has(item)) found.titles.set(item, textOf(props.children).trim())
    if (child.type === StepperPanel) return
    findSteps(props.children, found, item)
  })
  return found
}

type Labels = { completed: string; error: string; incomplete: string }
// variant="strip", after an airline's booking strip: each name beside its circle, a short line between the steps, the
// row wrapping 12px apart when it runs out of room; in the compact progress, the words in the quiet caption on a phone.
const strip = {
  list: 'flex-wrap gap-y-3 w-auto',
  item: 'data-[orientation=horizontal]:flex-none data-[orientation=horizontal]:data-last:flex-none data-[orientation=horizontal]:flex-row items-center max-w-none data-[orientation=horizontal]:data-last:max-w-none data-[orientation=horizontal]:pe-0 data-[orientation=horizontal]:data-last:pe-0',
  step: 'in-data-[orientation=horizontal]:flex-row in-data-[orientation=horizontal]:items-center',
  title: 'block text-body leading-[1.35] @max-[28rem]/stepper:in-data-[orientation=horizontal]:not-data-[state=current]:block',
  connector: 'relative data-[orientation=horizontal]:top-auto data-[orientation=horizontal]:start-auto data-[orientation=horizontal]:end-auto w-10 ms-4 me-1.5',
  progress: 'max-md:[&>[data-slot=stepper-progress-label]]:text-muted-foreground max-md:[&>[data-slot=stepper-progress-label]]:text-caption',
}

// variant="rail", board G2's steps down the side of a guided flow: one row per step, 9px by 10px on an 8px radius, the
// current row on the primary's wash; a 22px circle in the mono face, filled with the accent once reached (the current
// one too, its number kept), a pixel above the row's middle as the board sets it; the name at body size in the ink (medium when current) over its choice as a caption. No
// line between the rows. In a row (`orientation="horizontal"`, board G27's steps across the top) every step takes the same
// width, 4px apart and 7px above and below, its name still beside the circle and its choice cut at the end of its line; a
// step in error keeps its place with a red circle and a mark. In the compact progress (a phone) the bars come first and the words under them as a mono label.
const rail = {
  list: 'gap-0.5 data-[orientation=horizontal]:gap-1',
  item: 'data-[orientation=vertical]:pb-0 data-[orientation=horizontal]:min-w-0 data-[orientation=horizontal]:pe-0 data-[orientation=horizontal]:data-last:flex-1 data-[orientation=horizontal]:data-last:max-w-none',
  step: 'm-0 w-full gap-2.5 rounded-lg px-2.5 py-[9px] [--stepper-size:22px] in-data-[orientation=vertical]:items-center in-data-[orientation=horizontal]:flex-row in-data-[orientation=horizontal]:items-center in-data-[orientation=horizontal]:gap-2.5 in-data-[orientation=horizontal]:py-[7px] aria-[current=step]:bg-(--primary-wash) data-reachable:active:scale-100',
  indicator:
    'font-mono text-mono-label font-normal -translate-y-px data-[state=current]:scale-100 data-[state=current]:bg-[var(--stepper-accent,var(--checked))] data-[state=current]:text-(--stepper-accent-fg,var(--checked-foreground)) data-[state=current]:shadow-none data-[state=error]:bg-(--destructive) data-[state=error]:text-(--destructive-foreground) data-[state=error]:shadow-none',
  title: 'text-body leading-[1.3] font-normal normal-case tracking-normal text-foreground data-[state=current]:font-medium data-[state=error]:text-foreground data-[state=error]:font-medium',
  // The choice sits on the name's 14px line box (the board's inline caption): 19px a line.
  description: 'leading-[19px] in-data-[orientation=horizontal]:truncate in-data-[orientation=horizontal]:leading-[15.6px]',
  progress:
    'flex-col-reverse gap-3.5 [&>[data-slot=stepper-progress-label]]:font-mono [&>[data-slot=stepper-progress-label]]:text-mono-label [&>[data-slot=stepper-progress-label]]:leading-body [&>[data-slot=stepper-progress-label]]:font-label [&>[data-slot=stepper-progress-label]]:uppercase [&>[data-slot=stepper-progress-label]]:tracking-[0.04em] [&>[data-slot=stepper-progress-label]]:text-muted-foreground [&>[data-slot=stepper-progress-bars]]:gap-1',
}

type StepperVariant = 'strip' | 'rail'

const StepperContext = createContext<{ interactive: boolean; labels: Labels; titles: Map<string, string>; wrong: boolean[]; incomplete: string[]; variant?: StepperVariant }>({
  interactive: true,
  labels: { completed: 'completed', error: 'error', incomplete: 'incomplete' },
  titles: new Map(),
  wrong: [],
  incomplete: [],
})

type StepperProps = {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string, details: ChangeDetails<StepperReason>) => void
  completed?: string[]
  linear?: boolean
  interactive?: boolean
  orientation?: StepperOrientation
  /** Every step's value in order, when the items are rendered by a component of your own. */
  order?: string[]
  errors?: string[]
  /** Steps gone past with something still missing: the number stays, circle and words in the warning's colour. */
  incomplete?: string[]
  /** What a screen reader hears after a step's name: ", completed", ", error", ", incomplete". */
  labels?: Partial<Labels>
  /** In a row, each step's name under its circle (below), or beside it with the line running on between (beside). */
  labelPlacement?: 'below' | 'beside'
  /** `strip`: a read-only strip, each name beside its circle and a short line between (see `strip`). `rail`: the steps
   * down the side of a guided flow, one row each, the current row tinted (see `rail`). */
  variant?: StepperVariant
  className?: string
  children?: ReactNode
} & Omit<PartProps<'div'>, 'defaultValue' | 'className' | 'children' | 'value' | 'onValueChange'>

function Stepper({ order, errors, incomplete = [], labels, labelPlacement = 'below', interactive = true, variant, className, children, ...props }: StepperProps) {
  const found = findSteps(children)
  const wrong = (order ?? found.order).map((step) => (errors ?? found.errors).includes(step))
  // The check draws itself on a change, not on load.
  const settled = useSettled()
  return (
    <StepperContext.Provider
      value={{ interactive, labels: { completed: 'completed', error: 'error', incomplete: 'incomplete', ...labels }, titles: found.titles, wrong, incomplete, variant }}
    >
      <parts.Root
        {...props}
        interactive={interactive}
        order={order ?? found.order}
        errors={errors ?? found.errors}
        disabled={found.disabled}
        getStepLabel={(value: string) => found.titles.get(value)}
        data-settled={settled ? '' : undefined}
        data-label-placement={labelPlacement === 'below' ? undefined : labelPlacement}
        className={cn(rootClass, className)}
      >
        {children}
      </parts.Root>
    </StepperContext.Provider>
  )
}

function StepperList({ className, ...props }: PartProps<'ol'> & { className?: string }) {
  const { variant } = useContext(StepperContext)
  return <parts.List {...props} className={cn(listClass, variant === 'strip' && strip.list, variant === 'rail' && rail.list, className)} />
}

type StepperItemProps = { value: string; error?: boolean; disabled?: boolean; className?: string } & Omit<
  PartProps<'li'>,
  'className' | 'value'
>

function StepperItem({ className, ...props }: StepperItemProps) {
  const { variant, incomplete } = useContext(StepperContext)
  return <parts.Item {...props} data-incomplete={incomplete.includes(props.value) ? '' : undefined} className={cn(itemClass, variant === 'strip' && strip.item, variant === 'rail' && rail.item, className)} />
}

function StepperStep({
  className,
  children,
  ...props
}: Omit<PartProps<'button'>, 'className' | 'children' | 'value'> & { className?: string; children?: ReactNode }) {
  const { interactive, labels, variant } = useContext(StepperContext)
  return (
    <parts.Step {...props} render={interactive ? undefined : <span />} className={cn(stepClass, variant === 'strip' && strip.step, variant === 'rail' && rail.step, className)}>
      {({ state }: { state: StepState }) => (
        <>
          {children}
          {state === 'complete' || state === 'error' ? (
            <span className="sr-only">, {state === 'complete' ? labels.completed : labels.error}</span>
          ) : null}
          <span className="sr-only hidden in-data-incomplete:block">, {labels.incomplete}</span>
        </>
      )}
    </parts.Step>
  )
}

/** The circle: the step's number, a check once it's done, a mark when it's in error. `children` replace the number. */
function StepperIndicator({ className, children, ...props }: PartProps<'span'> & { className?: string; children?: ReactNode }) {
  const { variant } = useContext(StepperContext)
  return (
    <parts.Indicator {...props} className={cn(indicatorClass, variant === 'rail' && rail.indicator, className)}>
      {({ state, index }: { state: StepState; index: number }) => (
        <>
          <span data-slot="stepper-number">{children ?? index + 1}</span>
          {state === 'complete' ? (
            <svg data-slot="stepper-check" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3.5 8.5l3 3 6-7" pathLength={1} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
        </>
      )}
    </parts.Indicator>
  )
}

function StepperTitle({ className, ...props }: PartProps<'span'> & { className?: string }) {
  const { variant } = useContext(StepperContext)
  return <parts.Title {...props} className={cn(titleClass, variant === 'strip' && strip.title, variant === 'rail' && rail.title, className)} />
}

function StepperDescription({ className, ...props }: PartProps<'span'> & { className?: string }) {
  const { variant } = useContext(StepperContext)
  return <parts.Description {...props} className={cn(descriptionClass, variant === 'rail' && rail.description, className)} />
}

function StepperConnector({ className, ...props }: PartProps<'span'> & { className?: string }) {
  const { variant } = useContext(StepperContext)
  return <parts.Connector {...props} className={cn(connectorClass, variant === 'strip' && strip.connector, className)} />
}

function StepperPanel({ className, ...props }: { value: string; className?: string } & Omit<PartProps<'div'>, 'className' | 'value'>) {
  return <parts.Panel {...props} className={cn(panelClass, className)} />
}

function StepperPrevious({ className, ...props }: PartProps<'button'> & { className?: string }) {
  return <parts.Previous {...props} className={buttonClass({ variant: 'outline', className: cn(moveClass, className) })} />
}

function StepperNext({ className, ...props }: PartProps<'button'> & { className?: string }) {
  return <parts.Next {...props} className={buttonClass({ className: cn(moveClass, className) })} />
}

type ProgressState = { index: number; count: number; value: string }

/** The compact form: "Step 2 of 5 · Title" and a bar per step. Pass `children` to word it in another language. */
function StepperProgress({
  className,
  children,
  ...props
}: Omit<PartProps<'div'>, 'children' | 'className'> & {
  className?: string
  children?: (progress: ProgressState & { title: string }) => ReactNode
}) {
  const { titles, variant, wrong } = useContext(StepperContext)
  return (
    <parts.Progress {...props} className={cn(progressClass, variant === 'strip' && strip.progress, variant === 'rail' && rail.progress, className)}>
      {({ index, count, value }: ProgressState) => {
        const title = titles.get(value) ?? value
        return (
          <>
            <span data-slot="stepper-progress-label">
              {children ? children({ index, count, value, title }) : `Step ${index + 1} of ${count} · ${title}`}
            </span>
            <span data-slot="stepper-progress-bars" aria-hidden="true">
              {Array.from({ length: count }, (_, bar) => (
                <span key={bar} data-on={bar <= index ? '' : undefined} data-error={wrong[bar] ? '' : undefined} />
              ))}
            </span>
          </>
        )
      }}
    </parts.Progress>
  )
}

export type { StepperProps }
export {
  Stepper,
  StepperConnector,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperProgress,
  StepperStep,
  StepperTitle,
}
