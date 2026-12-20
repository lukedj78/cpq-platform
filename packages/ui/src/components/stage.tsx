import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps } from 'react'

/**
 * A system page's stage (board Z1, then Z2, Z5–Z8): the canvas under a 16px grid of dots in the strong border colour,
 * a hairline edge, 16px corners, and what stands on it (the raised card with the status code) centred. A backdrop,
 * not a box: a card may stand on it.
 */
function Stage({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="stage"
      className={cn(
        'flex items-center justify-center rounded-2xl border border-border bg-(--canvas)',
        'bg-[radial-gradient(var(--border-strong)_1px,transparent_1px)] bg-size-[16px_16px]',
        className,
      )}
      {...props}
    />
  )
}

export { Stage }
