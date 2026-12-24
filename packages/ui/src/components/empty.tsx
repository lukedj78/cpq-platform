import { enterEmptyContent, enterEmptyDescription, enterEmptyMedia, enterEmptyTitle } from '@cpq-platform/ui/components/enter'
import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import type { ComponentProps } from 'react'

type PartProps = ComponentProps<'div'> & {
  /** Another element in place of the div, as an element or a function of its props: `render={<h3 />}` for a heading. */
  render?: RenderProp
}

/** One of the empty state's parts, drawn by the part's own function below. As shadcn's, each is a div. */
function part(name: string, classes: string, enter: string | undefined, { className, render, ...props }: PartProps) {
  return renderAs('div', render, { 'data-slot': `empty-${name}`, className: cn(classes, enter, className), ...props })
}

/** An empty state: what's missing, why, and what to do next. */
/**
 * `size="sm"`: inside a card of a product screen (People's boards): its parts 8px apart, a 14px title, a caption-size
 * line up to 380px, the steps 4px under it.
 */
function Empty({
  size = 'default',
  flush = false,
  gap,
  className,
  ...props
}: ComponentProps<'div'> & {
  size?: 'default' | 'sm' | 'page'
  /** Inside a card, which pads it: no room at the sides, 8px above and below. */
  flush?: boolean
  /** The gap between its parts in px, in place of the size's. */
  gap?: Gap
}) {
  return (
    <div
      data-slot="empty"
      data-size={size}
      className={cn(
        'flex min-w-0 flex-1 flex-col items-center justify-center gap-6 rounded-surface px-6 py-12 text-center text-balance',
        'data-[size=sm]:gap-3 data-[size=sm]:pt-6 data-[size=sm]:pb-8 data-[size=sm]:[&_[data-slot=empty-header]]:max-w-[380px] data-[size=sm]:[&_[data-slot=empty-title]]:text-sm data-[size=sm]:[&_[data-slot=empty-title]]:font-heading',
        'data-[size=sm]:[&_[data-slot=empty-description]]:text-caption data-[size=sm]:[&_[data-slot=empty-description]]:leading-4 data-[size=sm]:[&_[data-slot=empty-icon]]:mb-1',
        // page: in place of a page's content (board Z3): its words up to 420px across, the title and the text 10px apart.
        'data-[size=page]:[&_[data-slot=empty-header]]:max-w-105 data-[size=page]:[&_[data-slot=empty-header]]:gap-2.5 data-[size=page]:[&_[data-slot=empty-icon]]:mb-1.5',
        flush && 'px-0 py-2',
        gap !== undefined && gapClass[gap],
        className,
      )}
      {...props}
    />
  )
}

function EmptyHeader(props: PartProps) {
  return part('header', 'flex max-w-[24rem] flex-col items-center gap-2', undefined, props)
}
/** The title; give it `render={<h3 />}` (or the level that fits the page) to make it a heading. */
function EmptyTitle(props: PartProps) {
  return part('title', 'm-0 text-subheading font-label tracking-(--tracking-label) [text-transform:var(--label-transform)]', enterEmptyTitle, props)
}
function EmptyDescription(props: PartProps) {
  return part('description', 'm-0 text-sm leading-body text-muted-foreground [&_a]:text-(--link)', enterEmptyDescription, props)
}
/** `gap`: its parts this many px apart instead of 16px. */
function EmptyContent({ gap, ...props }: PartProps & { gap?: Gap }) {
  return part('content', cn('flex w-full max-w-[24rem] flex-col items-center gap-4 text-sm', gap !== undefined && gapClass[gap]), enterEmptyContent, props)
}

// --icon-size too: the Icon reads it, so a kit Icon takes the size.
const media = [
  'mb-2 flex items-center justify-center',
  'data-[variant=icon]:size-11 data-[variant=icon]:rounded-[var(--radius-sm)] data-[variant=icon]:bg-(--brand-soft) data-[variant=icon]:text-foreground data-[variant=icon]:[&_svg]:size-[22px] data-[variant=icon]:[&_svg]:[--icon-size:22px]',
  // circle: a done state's mark (board H3), 56px round on the brand's soft tint.
  // tile: a page's own mark beside no empty state (board B8), 48px, the icon in the brand's colour.
  'data-[variant=tile]:mb-0 data-[variant=tile]:size-12 data-[variant=tile]:rounded-surface data-[variant=tile]:bg-(--brand-soft) data-[variant=tile]:text-(--brand) data-[variant=tile]:[&_svg]:size-5 data-[variant=tile]:[&_svg]:[--icon-size:20px]',
  // quiet: a page there is nothing on (board Z3), 48px on the sunken fill, the icon at 24px in the soft ink.
  'data-[variant=quiet]:size-12 data-[variant=quiet]:rounded-surface data-[variant=quiet]:bg-accent data-[variant=quiet]:text-foreground data-[variant=quiet]:[&_svg]:size-6 data-[variant=quiet]:[&_svg]:[--icon-size:24px]',
  'data-[variant=circle]:size-14 data-[variant=circle]:rounded-full data-[variant=circle]:bg-(--brand-soft) data-[variant=circle]:text-foreground data-[variant=circle]:[&_svg]:size-6 data-[variant=circle]:[&_svg]:[--icon-size:24px]',
].join(' ')

/** An icon, image or avatar above the title; `variant="icon"` frames an icon. */
function EmptyMedia({
  variant = 'default',
  className,
  ...props
}: ComponentProps<'div'> & { variant?: 'default' | 'icon' | 'circle' | 'tile' | 'quiet' }) {
  return (
    <div
      data-slot="empty-icon"
      data-variant={variant}
      aria-hidden={variant === 'default' ? undefined : true}
      className={cn(media, enterEmptyMedia, className)}
      {...props}
    />
  )
}

export { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle }
