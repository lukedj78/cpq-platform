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
  /** A mono label over the title: the record's code (a product's PB-300). */
  eyebrow?: ReactNode
  /** Badges on the title's line, right after it: the record's state (v4 published, Draft #14). */
  status?: ReactNode
  /** The title's element: h1 on a page, h2 when the head sits inside another page (a pane, a preview). */
  as?: 'h1' | 'h2'
  /** One line under the title: what the page holds, or its key facts. */
  description?: ReactNode
  /** The page's actions: kit Buttons or AgentLinks with buttonClass(). */
  actions?: ReactNode
  /** A row of state under it all: Badges, an AgentAttribution. */
  badges?: ReactNode
  /** `step`: the head of one step in a guided flow (board G2): the eyebrow ("Step 2 of 6") on the title's line, 10px
   * before it, the title at the step-title size (20px), the actions level with both. `section`: the head of one
   * section of a page (board C2's Membri beside the settings' list): the title at the step-title size, its line
   * under it at the body size; an eyebrow stands over the title on a body line (board G27's step). */
  size?: 'default' | 'step' | 'section'
  className?: string
}

function PageHeader({ back, backLabel = 'Back', leading, eyebrow, title, status, as: Title = 'h1', description, actions, badges, size = 'default', className }: PageHeaderProps) {
  const step = size === 'step'
  const small = step || size === 'section'
  return (
    <>
      {back && (
        <nav data-slot="page-header-back" aria-label={backLabel}>
          {back}
        </nav>
      )}
      <header data-slot="page-header" data-size={size} className={cn('grid gap-3', className)}>
        <div className={cn('flex flex-wrap items-end justify-between gap-x-4 gap-y-3', step && 'items-center gap-x-2.5')}>
          <div className={cn('flex min-w-[min(100%,30rem)] flex-1 items-start gap-4', step && 'min-w-0')}>
            {leading && <div className="flex-none">{leading}</div>}
            <div className={cn('grid min-w-0 gap-1.5', step && 'flex items-center gap-2.5', size === 'section' && 'gap-1')}>
              {eyebrow && <div data-slot="page-header-eyebrow" className={cn('font-mono text-mono-label leading-body font-label tracking-[0.04em] text-muted-foreground uppercase', size === 'section' && 'leading-[21px]')}>{eyebrow}</div>}
              <div className="flex flex-wrap items-center gap-2.5">
                <Title className={cn('m-0 font-(family-name:--font-display) text-(length:--text-heading) leading-(--leading-heading) tracking-(--tracking-heading) font-(--font-weight-heading) text-balance text-foreground', small && 'font-sans text-step leading-body tracking-normal font-medium')}>
                  {title}
                </Title>
                {status}
              </div>
              {description && <div className={cn('m-0 max-w-180 text-lead text-pretty text-muted-foreground', size === 'section' && 'text-body')}>{description}</div>}
            </div>
          </div>
          {actions && (
            <div data-slot="page-header-actions" className="ms-auto flex flex-wrap items-center justify-end gap-2">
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
