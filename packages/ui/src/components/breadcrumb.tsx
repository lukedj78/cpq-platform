import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import type { ComponentProps } from 'react'

// After Keyframery's: the trail comes in from the side, each crumb and separator 36ms after the one before,
// out of a 4px blur, 460ms on the glide curve.
// The delay sits inside the shorthand: a separate transition-delay class lost to it, and the crumbs came in together.
const crumbIn =
  "[transition:opacity_calc(460ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),12)-1)*36ms*var(--motion-speed)),translate_calc(460ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),12)-1)*36ms*var(--motion-speed)),filter_calc(460ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),12)-1)*36ms*var(--motion-speed))] starting:translate-x-4 rtl:starting:-translate-x-4 starting:opacity-0 starting:blur-[4px] motion-reduce:transition-none"

import { Icon } from '@cpq-platform/ui/components/icon'

function Breadcrumb({ className, ...props }: ComponentProps<'nav'>) {
  return (
    <nav
      aria-label="Breadcrumb"
      data-slot="breadcrumb"
      className={cn(className)}
      {...props}
    />
  )
}

/**
 * `variant="field"`: the trail in a box as tall as a control, edged like a text field. `variant="title"`: the trail as
 * the app bar's title (the boards' top bar): the crumb size, medium weight, one line, 8px each side of a separator.
 */
function BreadcrumbList({ variant, className, ...props }: ComponentProps<'ol'> & { variant?: 'field' | 'title' }) {
  return (
    <ol
      data-slot="breadcrumb-list"
      data-variant={variant}
      className={cn(
        'm-0 flex flex-wrap items-center gap-[4px_var(--space-8)] p-0 list-none text-sm leading-label text-muted-foreground',
        variant === 'field' && 'min-h-(--control-height) px-3 border border-border rounded-input',
        variant === 'title' && 'flex-nowrap gap-2 text-crumb font-label tracking-[-0.01em] whitespace-nowrap [&_[data-slot=breadcrumb-page]]:font-label',
        className,
      )}
      {...props}
    />
  )
}

function BreadcrumbItem({ className, ...props }: ComponentProps<'li'>) {
  return <li data-slot="breadcrumb-item" className={cn('inline-flex items-center', crumbIn, className)} {...props} />
}

/** `render` swaps the link, as in shadcn: `render={<Link href="/docs" />}` for a router's link. */
function BreadcrumbLink({ className, render, ...props }: ComponentProps<'a'> & { render?: RenderProp }) {
  return renderAs('a', render, {
    'data-slot': 'breadcrumb-link',
    className: cn(
        // A third of --radius-sm: 2px in Midnight, square in Charlie.
        // Dressed as a Badge (Breadcrumb 7), a crumb keeps its own corner and, as the page, its weight and colour.
        'text-muted-foreground no-underline [--crumb-radius:calc(var(--radius-sm)/3)] rounded-(--crumb-radius) [&.c-badge]:rounded-(--crumb-radius)',
        // After Keyframery's: under the pointer it takes the link colour and a 1px line grows under it from the start
        // (320ms, glide), drawn as a background so it can grow.
        'bg-[linear-gradient(currentColor,currentColor)] bg-no-repeat [background-position:0_100%] rtl:[background-position:100%_100%] [background-size:0%_1px]',
        '[transition:color_calc(150ms*var(--motion-speed))_var(--ease-out),background-size_calc(320ms*var(--motion-speed))_var(--ease-glide)] motion-reduce:transition-none',
        'hover:text-(--link) hover:[background-size:100%_1px] [&.c-badge]:bg-none',
        // An icon before the name sits beside it, centred, 6px away.
        'has-[>svg]:inline-flex has-[>svg]:items-center has-[>svg]:gap-1.5',
      className,
    ),
    ...props,
  })
}

function BreadcrumbPage({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      aria-current="page"
      data-slot="breadcrumb-page"
      // A new current page fades to its colour (200ms), as Keyframery's.
      className={cn('text-foreground font-regular [&.c-badge]:font-regular [&.c-badge]:text-foreground [transition:color_calc(200ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none has-[>svg]:inline-flex has-[>svg]:items-center has-[>svg]:gap-1.5', className)}
      {...props}
    />
  )
}

function BreadcrumbSeparator({ children, className, ...props }: ComponentProps<'li'>) {
  return (
    <li
      role="presentation"
      aria-hidden="true"
      data-slot="breadcrumb-separator"
      className={cn(
        'inline-flex items-center text-(--subtle-foreground) [&_svg]:size-3.5 [&_svg]:[--icon-size:14px]',
        crumbIn,
        // A drawn separator (a chevron) draws itself as it comes in, on its crumb's beat (the delay is inherited).
        '[&_svg]:[transition-delay:inherit] [&_svg_:is(path,polyline,line)]:[stroke-dasharray:80px] [&_svg_:is(path,polyline,line)]:[transition-property:stroke-dashoffset] [&_svg_:is(path,polyline,line)]:[transition-duration:calc(300ms*var(--motion-speed))] [&_svg_:is(path,polyline,line)]:[transition-timing-function:var(--ease-out)] [&_svg_:is(path,polyline,line)]:[transition-delay:inherit] [&_svg_:is(path,polyline,line)]:starting:[stroke-dashoffset:80px] motion-reduce:[&_svg_*]:transition-none!',
        className,
      )}
      {...props}
    >
      {/* As shadcn's: a chevron, turned for right to left. */}
      {children ?? <Icon name="chevron-right" className="rtl:-scale-x-100" />}
    </li>
  )
}

function BreadcrumbEllipsis({
  label = 'More pages',
  className,
  ...props
}: ComponentProps<'span'> & { label?: string }) {
  return (
    <span
      data-slot="breadcrumb-ellipsis"
      className={cn('inline-flex items-center [&_svg]:size-4 [&_svg]:[--icon-size:16px]', className)}
      {...props}
    >
      <Icon name="more-horizontal" />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
}
