import { cn } from '@cpq-platform/ui/lib/cn'
import type { ReactNode } from 'react'

// The head of an app page: an optional way back, an optional mark before the
// title (an agent's square, a client's initials), the title with one line
// under it, the page's actions, then a row of state badges. The actions sit on
// the right, level with the title's top, and wrap under it on a phone; a page
// with nothing to do passes none and nothing takes their place. One primary
// action at most, the others outline. header-01 is the app's top bar; this is
// the page's own head, under it.

type PageHeaderProps = {
  /** A way back, above the title: a link (AgentLink) to the list the page belongs to. */
  back?: ReactNode
  /** The name of the way back's landmark, in the page's language. */
  backLabel?: string
  /** A mark before the title: an Avatar, a logo, an icon in a square. */
  leading?: ReactNode
  title: ReactNode
  /** The title's element: h1 on a page, h2 when the head sits inside another page (a pane, a preview). */
  as?: 'h1' | 'h2'
  /** One line under the title: what the page holds, or its key facts. */
  description?: ReactNode
  /** The page's actions: kit Buttons or AgentLinks with buttonClass(). */
  actions?: ReactNode
  /** A row of state under it all: Badges, an AgentAttribution. */
  badges?: ReactNode
  className?: string
}

function PageHeader({ back, backLabel = 'Back', leading, title, as: Title = 'h1', description, actions, badges, className }: PageHeaderProps) {
  return (
    <>
      {back && (
        <nav data-slot="page-header-back" aria-label={backLabel}>
          {back}
        </nav>
      )}
      <header data-slot="page-header" className={cn('grid gap-3', className)}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-[min(100%,30rem)] max-w-3xl flex-1 items-start gap-4">
            {leading && <div className="flex-none">{leading}</div>}
            <div className="grid min-w-0 gap-1">
              <Title className="m-0 font-(family-name:--font-display) text-(length:--text-heading) leading-(--leading-heading) tracking-(--tracking-heading) font-(--font-weight-heading) text-balance text-foreground">
                {title}
              </Title>
              {description && <div className="m-0 text-base text-pretty text-muted-foreground">{description}</div>}
            </div>
          </div>
          {actions && (
            <div data-slot="page-header-actions" className="ms-auto flex flex-wrap items-center justify-end gap-2 sm:pt-1">
              {actions}
            </div>
          )}
        </div>
        {badges && (
          <div data-slot="page-header-badges" className="flex flex-wrap gap-2">
            {badges}
          </div>
        )}
      </header>
    </>
  )
}

export type { PageHeaderProps }
export { PageHeader }
