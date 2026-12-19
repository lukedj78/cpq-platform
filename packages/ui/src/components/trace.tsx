import { Icon } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  CollapsiblePanel as CollapsiblePanelPrimitive,
  Collapsible as CollapsiblePrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from '@ui-sdk/react/collapsible'
import type { ComponentProps, ReactNode } from 'react'

// The panel opens in 380ms on the out curve and closes in 260ms, as the kit's Collapsible (Keyframery's).
const content =
  'h-(--collapsible-panel-height) min-w-0 overflow-hidden transition-[height] duration-[calc(380ms*var(--motion-speed))] ease-out data-ending-style:h-0 data-ending-style:duration-[calc(260ms*var(--motion-speed))] data-starting-style:h-0 motion-reduce:transition-none'

type TraceStatus = 'running' | 'error' | 'pending'
type WithClassName<P> = Omit<P, 'className'> & { className?: string }

/**
 * What an agent did, one line per step: reasoning, a tool call, a source.
 * Lines expand into their output and nest, so a summary opens into its steps.
 */
function Trace({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="trace" className={cn(
        'flex w-full min-w-0 flex-col gap-(--space-8)',
        // Whatever wraps a line (a trigger, a link, a button) gets the focus ring.
        '[&_:is(a,button):has(>.c-trace-line)]:flex [&_:is(a,button):has(>.c-trace-line)]:w-fit [&_:is(a,button):has(>.c-trace-line)]:max-w-full [&_:is(a,button):has(>.c-trace-line)]:min-w-0',
        '[&_:is(a,button):has(>.c-trace-line)]:rounded-[var(--radius-sm)] [&_:is(a,button):has(>.c-trace-line)]:text-start [&_:is(a,button):has(>.c-trace-line)]:outline-none',
        '[&_:is(a,button):has(>.c-trace-line):focus-visible]:outline-2 [&_:is(a,button):has(>.c-trace-line):focus-visible]:outline-offset-2 [&_:is(a,button):has(>.c-trace-line):focus-visible]:outline-(--ring) [&_:is(a,button):has(>.c-trace-line):focus-visible]:outline-solid',
        // After Keyframery's: the steps come in one after another, rising 8px out of a 4px blur, 55ms apart (up to the tenth).
        '*:animate-[kit-rise_calc(460ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),10)-1)*55ms*var(--motion-speed))_backwards] motion-reduce:*:animate-none!',
        className,
      )} {...props} />
}

/**
 * One step: an icon, a title and a description. `running` shimmers, `error`
 * turns red, `pending` dims a step not started. To make it act, wrap it in a
 * TraceCollapsibleTrigger, a link or a button; never render the line as one.
 */
function TraceLine({ status, className, ...props }: ComponentProps<'span'> & { status?: TraceStatus }) {
  return <span data-slot="trace-line" data-status={status} className={cn(
        'c-trace-line flex w-fit max-w-full min-w-0 items-center gap-(--space-8) text-muted-foreground text-sm [:is(a,button)>&]:cursor-pointer',
        'transition-[color] duration-[calc(150ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        '[:is(a,button):hover>&]:not-data-[status=error]:text-foreground data-[status=error]:text-(--destructive)',
        // Only the icon dims or pulses: the words keep their contrast.
        'data-[status=pending]:[&>.c-trace-icon]:opacity-45',
        // A step that was undone is struck through.
        'data-reverted:[&>.c-trace-title]:line-through',
        'data-[status=running]:[&>.c-trace-icon]:animate-[kit-trace-running_calc(1400ms*var(--motion-speed))_var(--ease-out)_infinite] motion-reduce:[&>.c-trace-icon]:animate-none!',
        className,
      )} {...props} />
}

/** The step's icon; hidden from screen readers. */
function TraceIcon({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="trace-icon" aria-hidden="true" className={cn(
        'c-trace-icon flex size-4 shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:[--icon-size:16px] [.c-trace-title~&]:-ms-1',
        className,
      )} {...props} />
}

/** What the step did, in a few words. */
function TraceTitle({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="trace-title" className={cn(
        // A long step wraps under itself: what the agent did is read in full, never cut.
        'c-trace-title min-w-0 text-start wrap-anywhere',
        className,
      )} {...props} />
}

/** A count, a duration or a diff stat after the title. */
function TraceDescription({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="trace-description" className={cn('shrink-0 text-muted-foreground tabular-nums', className)} {...props} />
}

/** A step that opens into its output or into more steps. */
function TraceCollapsible({ className, ...props }: WithClassName<ComponentProps<typeof CollapsiblePrimitive>>) {
  return <CollapsiblePrimitive data-slot="trace-collapsible" className={cn('flex w-full min-w-0 flex-col', className)} {...props} />
}

/** Wraps a TraceLine and adds the chevron. */
function TraceCollapsibleTrigger({
  className,
  children,
  ...props
}: WithClassName<Omit<ComponentProps<typeof CollapsibleTriggerPrimitive>, 'children'>> & { children?: ReactNode }) {
  return (
    <CollapsibleTriggerPrimitive
      data-slot="trace-collapsible-trigger"
      className={cn(
        'group/trace-trigger flex w-fit max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] border-0 p-0 text-start text-muted-foreground [background:none] [font:inherit]',
        'hover:not-has-data-[status=error]:text-foreground has-data-[status=error]:text-(--destructive) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring) focus-visible:outline-solid',
        className,
      )}
      {...props}
    >
      {children}
      <TraceIcon className="transition-[rotate] duration-[calc(460ms*var(--motion-speed))] ease-glide motion-reduce:transition-none! [[data-open]>&]:rotate-90 rtl:[scale:-1_1]">
        <Icon name="chevron-right" />
      </TraceIcon>
    </CollapsibleTriggerPrimitive>
  )
}

/** The step's output or its own Trace, indented under a rule. */
function TraceCollapsibleContent({
  className,
  children,
  ...props
}: WithClassName<Omit<ComponentProps<typeof CollapsiblePanelPrimitive>, 'children'>> & { children?: ReactNode }) {
  return (
    <CollapsiblePanelPrimitive data-slot="trace-collapsible-content" className={content} {...props}>
      <div data-slot="trace-collapsible-content-inner" className={cn(
          'mt-(--space-8) mr-0 mb-1 ml-[7px] min-w-0 border-s border-border-muted ps-4 pe-1 text-muted-foreground leading-body wrap-anywhere',
          className,
        )}>
        {children}
      </div>
    </CollapsiblePanelPrimitive>
  )
}

export type { TraceStatus }
export {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
}
