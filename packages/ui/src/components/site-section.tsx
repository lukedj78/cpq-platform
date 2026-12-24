import { cn } from '@cpq-platform/ui/lib/cn'
import { type ComponentProps, createElement, type ReactNode } from 'react'

type SiteSectionProps = ComponentProps<'section'> & {
  /** `subtle`: on the canvas fill, so sections read apart without rules between them. */
  tone?: 'default' | 'subtle'
  /** `hero`: the page's opening; `strip`: one short line across the page; `tight`: an opening whose sections follow at once; `title` and `after-title`: a title alone, and what it introduces 32px below. */
  size?: 'default' | 'hero' | 'tight' | 'strip' | 'title' | 'after-title'
}

const sizes = {
  default: 'md:py-20 [&>div]:gap-7',
  hero: 'md:pt-18 md:pb-14 [&>div]:gap-7',
  tight: 'md:pt-18 md:pb-6 [&>div]:gap-7',
  title: 'max-md:pb-2 md:pt-18 md:pb-4 [&>div]:gap-7',
  'after-title': 'max-md:pt-4 md:pt-4 md:pb-14 [&>div]:gap-7',
  strip: 'max-md:py-7 md:py-8 [&>div]:gap-3.5',
}

/** One section of a public page (boards A1–A3, A6–A10): full width, its content up to 1312px and 28px apart. */
function SiteSection({ tone = 'default', size = 'default', className, children, ...props }: SiteSectionProps) {
  return (
    <section
      data-slot="site-section"
      data-tone={tone}
      className={cn('scroll-mt-17 bg-background px-5 py-10 data-[tone=subtle]:bg-canvas md:px-8 lg:px-16', sizes[size], className)}
      {...props}
    >
      <div className="mx-auto flex w-full max-w-328 flex-col">{children}</div>
    </section>
  )
}

type SiteHeadingProps = Omit<ComponentProps<'div'>, 'title'> & {
  /** Mono small capitals in indigo over the title. */
  eyebrow?: ReactNode
  /** `page`: the opening title of a marketing page; `section`: every other. */
  size?: 'page' | 'section'
  level?: 1 | 2
}

/** A public page's title, with the line over it. */
function SiteHeading({ eyebrow, size = 'section', level = size === 'page' ? 1 : 2, className, children, ...props }: SiteHeadingProps) {
  return (
    <div data-slot="site-heading" className={cn('flex flex-col gap-2.5', className)} {...props}>
      {eyebrow && <SiteEyebrow tone="brand">{eyebrow}</SiteEyebrow>}
      {createElement(
        `h${level}`,
        {
          className:
            size === 'page'
              ? 'm-0 max-w-220 text-headline-site-sm leading-headline-site font-medium tracking-headline-site md:text-headline-site'
              : 'm-0 max-w-190 text-section-site-sm leading-section-site font-medium tracking-section-site md:text-section-site',
        },
        children,
      )}
    </div>
  )
}

/** The words under a public page's title or a section's. */
function SiteLead({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="site-lead" className={cn('m-0 max-w-170 text-body-lg leading-normal text-ink-quiet md:text-lead-site', className)} {...props} />
}

/** Mono small capitals: over a title in indigo, or as the heading (`level`) of a short list in the muted ink. */
function SiteEyebrow({ tone = 'muted', level, className, ...props }: ComponentProps<'p'> & { tone?: 'muted' | 'brand'; level?: 2 | 3 }) {
  return createElement(level ? `h${level}` : 'p', {
    'data-slot': 'site-eyebrow',
    className: cn('m-0 font-mono text-mono-label leading-normal font-medium tracking-[0.04em] uppercase', tone === 'brand' ? 'text-primary' : 'text-muted-foreground', className),
    ...props,
  })
}

export type { SiteHeadingProps, SiteSectionProps }
export { SiteEyebrow, SiteHeading, SiteLead, SiteSection }
