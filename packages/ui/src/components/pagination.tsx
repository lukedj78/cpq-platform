'use client'


import { Icon } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  PaginationEllipsis as PaginationEllipsisPrimitive,
  PaginationFirst as PaginationFirstPrimitive,
  PaginationItem as PaginationItemPrimitive,
  PaginationLast as PaginationLastPrimitive,
  PaginationLink as PaginationLinkPrimitive,
  PaginationList as PaginationListPrimitive,
  PaginationNext as PaginationNextPrimitive,
  PaginationPrevious as PaginationPreviousPrimitive,
  Pagination as PaginationPrimitive,
} from '@ui-sdk/react/pagination'
import { type ComponentProps, createContext, type ReactNode, use } from 'react'

// After Keyframery's: a page link or a step gives under a press (0.92) and springs back, on the bounce curve
// (pageControl times it).
const pressLink = 'not-data-disabled:active:scale-[0.92] motion-reduce:active:scale-none'

// A page link and a step (Previous, Next, First, Last) share the pill.
const pageControl = [
  'c-page-control inline-flex items-center justify-center gap-1.5 min-w-(--control-height) h-(--control-height) px-4 py-0 border border-transparent rounded-pill bg-transparent text-foreground',
  '[font-family:inherit] [font-style:inherit] text-sm font-regular tabular-nums leading-label tracking-[0] no-underline whitespace-nowrap cursor-pointer',
  '[transition:background-color_calc(200ms*var(--motion-speed))_var(--ease-out),border-color_calc(200ms*var(--motion-speed))_var(--ease-out),color_calc(200ms*var(--motion-speed))_var(--ease-out),scale_calc(200ms*var(--motion-speed))_var(--ease-bounce)] motion-reduce:transition-none',
  'not-data-current:not-data-disabled:hover:bg-accent',
  // The list's key marks the current page (it is the anchor); the same weight as its siblings, or it reads as a
  // bigger number.
  'data-current:[anchor-name:--kit-page] data-current:text-[var(--pagination-current-fg,var(--selected-foreground))] data-disabled:opacity-40 data-disabled:cursor-not-allowed',
  'not-supports-[anchor-name:--kit-page]:data-current:bg-[var(--pagination-key-bg,var(--selected))]',
  '[&_svg]:size-4 [&_svg]:[--icon-size:16px] [&_svg]:flex-none rtl:[&_svg]:[scale:-1_1]',
  // Smaller targets on a phone, still above the 24px minimum, so a run of pages fits its width.
  'max-sm:min-w-8 max-sm:h-8',
].join(' ')

// A step that shows only its icon (First, Last) is a circle, not a pill: as wide as it is tall. On a phone the words of
// Previous and Next are for a screen reader and an agent only, as shadcn's are, so they are circles too.
const step = [
  'border-border not-data-disabled:hover:border-foreground not-has-[>:not(svg)]:p-0 not-has-[>:not(svg)]:aspect-square',
  'max-sm:p-0 max-sm:aspect-square max-sm:[&>span]:absolute max-sm:[&>span]:size-px max-sm:[&>span]:overflow-hidden max-sm:[&>span]:[clip-path:inset(50%)] max-sm:[&>span]:whitespace-nowrap',
].join(' ')

type WithClassName<P> = Omit<P, 'className'> & { className?: string }
type WithNodeChildren<P> = WithClassName<Omit<P, 'children'>> & {
  children?: ReactNode
}

// The static parts take the ui-sdk parts' props, so either can stand in the same place; static markup has no state to
// hand a render function.
function StaticList(props: ComponentProps<typeof PaginationListPrimitive>) {
  return <ul data-slot="pagination-content" {...(props as ComponentProps<'ul'>)} />
}
function StaticItem(props: ComponentProps<typeof PaginationItemPrimitive>) {
  return <li data-slot="pagination-item" {...(props as ComponentProps<'li'>)} />
}
function StaticEllipsis(props: ComponentProps<'span'>) {
  return <span aria-hidden data-slot="pagination-ellipsis" {...props} />
}

// Two ways to write it. With `pageCount` or `total` it is ui-sdk's pagination: it keeps the page, draws the current
// one and an agent can page it. Without, it is shadcn's static markup: links with `href`, the current one marked
// `isActive`, and the parts are plain elements in the same look.
const StaticPagination = createContext(false)

type PaginationProps = WithClassName<Omit<ComponentProps<typeof PaginationPrimitive>, 'pageCount'>> & { pageCount?: number }

function Pagination({ className, ...props }: PaginationProps) {
  if (props.pageCount === undefined && props.total === undefined) {
    const { children, ...rest } = props as ComponentProps<'nav'>
    return (
      <StaticPagination value>
        <nav aria-label="Pagination" data-slot="pagination" className={cn(className)} {...rest}>
          {children}
        </nav>
      </StaticPagination>
    )
  }
  return <PaginationPrimitive className={cn(className)} {...(props as ComponentProps<typeof PaginationPrimitive>)} />
}

type PaginationAppearance = 'default' | 'outline' | 'primary' | 'card' | 'bordered' | 'underline'

// An appearance restyles the key with the design's tokens; page links and steps take the key's corners, so a hover
// fill has its shape, and the flat looks drop the steps' edge.
const appearances: Record<PaginationAppearance, string> = {
  default: '',
  outline:
    '[--pagination-key-bg:transparent] [--pagination-key-shadow:inset_0_0_0_1px_var(--border)] [--pagination-current-fg:var(--foreground)] [--pagination-key-radius:var(--radius-sm)] [&_.c-page-control]:rounded-sm',
  primary:
    '[--pagination-key-bg:var(--primary)] [--pagination-current-fg:var(--primary-foreground)] [--pagination-key-radius:var(--radius-sm)] [&_.c-page-control]:rounded-sm',
  card: '[--pagination-key-bg:var(--popover)] [--pagination-key-shadow:var(--shadow-popup)] [--pagination-current-fg:var(--foreground)] [--pagination-key-radius:var(--radius-sm)] p-1 bg-accent rounded-[calc(var(--radius-sm)+4px)] [&_.c-page-control]:rounded-sm [&_.c-page-control]:border-transparent!',
  bordered:
    '[--pagination-key-radius:0] gap-0 max-sm:gap-0 border border-border rounded-input overflow-hidden [&_.c-page-control]:rounded-none [&_.c-page-control]:border-0 [&>li+li]:border-s [&>li+li]:border-border',
  underline:
    '[--pagination-key-bg:transparent] [--pagination-key-shadow:inset_0_-2px_0_var(--foreground)] [--pagination-current-fg:var(--foreground)] [--pagination-key-radius:0] border-b border-border-muted [&_.c-page-control]:rounded-none [&_.c-page-control]:border-0',
}

function PaginationContent({
  className,
  appearance = 'default',
  ...props
}: WithClassName<ComponentProps<typeof PaginationListPrimitive>> & { appearance?: PaginationAppearance }) {
  const List = use(StaticPagination) ? StaticList : PaginationListPrimitive
  return (
    <List
      data-appearance={appearance}
      className={cn(
        'relative isolate m-0 flex flex-wrap items-center gap-1 p-0 list-none max-sm:gap-0.5',
        // After Keyframery's: one key marks the current page and glides to the next one (340ms on the glide curve);
        // it fades in 160ms when no page link is current. A page can restyle it through --pagination-key-bg,
        // --pagination-key-shadow, --pagination-key-radius and --pagination-current-fg. Where anchors aren't
        // supported, the current link fills itself.
        "[anchor-scope:--kit-page] before:pointer-events-none before:absolute before:-z-10 before:opacity-0 before:content-['']",
        'before:[position-anchor:--kit-page] before:top-[anchor(top)] before:right-[anchor(right)] before:bottom-[anchor(bottom)] before:left-[anchor(left)]',
        'before:rounded-[var(--pagination-key-radius,var(--radius-pill))] before:bg-[var(--pagination-key-bg,var(--selected))] before:shadow-[var(--pagination-key-shadow,none)]',
        'before:[transition:top_calc(340ms*var(--motion-speed))_var(--ease-glide),right_calc(340ms*var(--motion-speed))_var(--ease-glide),bottom_calc(340ms*var(--motion-speed))_var(--ease-glide),left_calc(340ms*var(--motion-speed))_var(--ease-glide),opacity_calc(160ms*var(--motion-speed))_var(--ease-out)]',
        'supports-[anchor-name:--kit-page]:has-[[data-slot=pagination-link][data-current]]:before:opacity-100 motion-reduce:before:transition-none!',
        appearances[appearance],
        className,
      )}
      {...props}
    />
  )
}

function PaginationItem({
  className,
  ...props
}: WithClassName<ComponentProps<typeof PaginationItemPrimitive>>) {
  const Item = use(StaticPagination) ? StaticItem : PaginationItemPrimitive
  return (
    <Item
      className={cn(
        // After Keyframery's: a page that appears grows in from 0.75 out of a 3px blur, 300ms on the glide curve.
        'flex transition-[opacity,scale,filter] duration-[calc(300ms*var(--motion-speed))] ease-glide starting:scale-75 starting:opacity-0 starting:blur-[3px] motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  )
}

type ShadcnLinkProps = {
  /** shadcn's static markup: marks the current page. ui-sdk's pagination knows it from its page. */
  isActive?: boolean
  /** shadcn's button size, kept as `data-size`: the kit sizes page links by the design's control height. */
  size?: string
}

type PaginationLinkProps = WithClassName<Omit<ComponentProps<typeof PaginationLinkPrimitive>, 'page'>> &
  ShadcnLinkProps & {
    /** The page it goes to, from 1: needed with `pageCount` or `total`, not in static markup. */
    page?: number
  }

const linkClass = cn(pageControl, 'px-(--space-8) text-muted-foreground not-data-current:not-data-disabled:hover:text-foreground', pressLink)

function PaginationLink({ className, isActive, size = 'icon', ...props }: PaginationLinkProps) {
  if (use(StaticPagination))
    return (
      <a
        data-slot="pagination-link"
        aria-current={isActive ? 'page' : undefined}
        data-current={isActive ? '' : undefined}
        data-active={isActive ? 'true' : 'false'}
        data-size={size}
        className={cn(linkClass, className)}
        {...(props as ComponentProps<'a'>)}
      />
    )
  return <PaginationLinkPrimitive data-size={size} className={cn(linkClass, className)} {...(props as ComponentProps<typeof PaginationLinkPrimitive>)} />
}

/** A step in static markup: a link with its own name for a screen reader, as shadcn's. */
function StaticStep({ slot, label, className, children, ...props }: ComponentProps<'a'> & { slot: string; label: string }) {
  return (
    <a data-slot={slot} aria-label={label} className={className} {...props}>
      {children}
    </a>
  )
}

type StepProps<P> = WithNodeChildren<P> &
  ShadcnLinkProps & {
    /** shadcn's name for the words beside the arrow; children do the same. */
    text?: ReactNode
  }

function PaginationPrevious({
  className,
  text = 'Previous',
  children = text,
  isActive: _isActive,
  size = 'default',
  ...props
}: StepProps<ComponentProps<typeof PaginationPreviousPrimitive>>) {
  const content = (
    <>
      <Icon name="chevron-left" />
      {children != null && children !== false && <span>{children}</span>}
    </>
  )
  const classes = cn(pageControl, step, pressLink, className)
  if (use(StaticPagination))
    return (
      <StaticStep slot="pagination-previous" label="Go to previous page" data-size={size} className={classes} {...(props as ComponentProps<'a'>)}>
        {content}
      </StaticStep>
    )
  return (
    <PaginationPreviousPrimitive data-size={size} className={classes} {...props}>
      {content}
    </PaginationPreviousPrimitive>
  )
}

function PaginationNext({
  className,
  text = 'Next',
  children = text,
  isActive: _isActive,
  size = 'default',
  ...props
}: StepProps<ComponentProps<typeof PaginationNextPrimitive>>) {
  const content = (
    <>
      {children != null && children !== false && <span>{children}</span>}
      <Icon name="chevron-right" />
    </>
  )
  const classes = cn(pageControl, step, pressLink, className)
  if (use(StaticPagination))
    return (
      <StaticStep slot="pagination-next" label="Go to next page" data-size={size} className={classes} {...(props as ComponentProps<'a'>)}>
        {content}
      </StaticStep>
    )
  return (
    <PaginationNextPrimitive data-size={size} className={classes} {...props}>
      {content}
    </PaginationNextPrimitive>
  )
}

function PaginationFirst({
  className,
  ...props
}: WithClassName<ComponentProps<typeof PaginationFirstPrimitive>>) {
  return (
    <PaginationFirstPrimitive
      className={cn(pageControl, step, pressLink, className)}
      {...props}
    />
  )
}

function PaginationLast({
  className,
  ...props
}: WithClassName<ComponentProps<typeof PaginationLastPrimitive>>) {
  return (
    <PaginationLastPrimitive
      className={cn(pageControl, step, pressLink, className)}
      {...props}
    />
  )
}

function PaginationEllipsis({
  className,
  children,
  ...props
}: WithNodeChildren<ComponentProps<typeof PaginationEllipsisPrimitive>>) {
  const isStatic = use(StaticPagination)
  const Ellipsis = isStatic ? StaticEllipsis : PaginationEllipsisPrimitive
  return (
    <Ellipsis
      className={cn(
        'inline-flex items-center justify-center min-w-(--control-height) h-(--control-height) text-muted-foreground text-sm [&_svg]:size-4',
        'max-sm:min-w-8 max-sm:h-8',
        className,
      )}
      {...props}
    >
      {children ?? <Icon name="more-horizontal" />}
      {isStatic && <span className="sr-only">More pages</span>}
    </Ellipsis>
  )
}

export type { PaginationAppearance }

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationFirst,
  PaginationItem,
  PaginationLast,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
}
