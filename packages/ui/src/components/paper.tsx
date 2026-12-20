import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps } from 'react'

// A printed page shown before it prints (G4's quote preview): a sunken stage, and on it a white page at a fixed
// size with the page's shadow. `page` is the computer's A4-like sheet (520×740, 36px by 40px margins, 11px type,
// its parts 14px apart); `thumb` the phone's small one (250×340, 14px margins, 8px type, 6px apart). The parts set
// their sizes from the page's, so one tree reads right at either size.

type PaperSize = 'page' | 'thumb'

/** The stage the page lies on: the sunken fill, 10px corners, the page centred 20px in (12px on a phone); a page taller than the stage scrolls in it. */
function PaperStage({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="paper-stage"
      className={cn('flex min-h-0 min-w-0 justify-center overflow-auto rounded-surface bg-surface-sunken p-5 max-md:p-3', className)}
      {...props}
    />
  )
}

function Paper({ size = 'page', className, ...props }: ComponentProps<'div'> & { size?: PaperSize }) {
  return (
    <div
      data-slot="paper"
      data-size={size}
      className={cn(
        'group/paper box-border flex flex-none flex-col bg-background text-foreground shadow-(--shadow-paper)',
        'data-[size=page]:h-[740px] data-[size=page]:w-[520px] data-[size=page]:gap-3.5 data-[size=page]:px-10 data-[size=page]:py-9 data-[size=page]:text-[11px]',
        'data-[size=thumb]:h-[340px] data-[size=thumb]:w-[250px] data-[size=thumb]:gap-1.5 data-[size=thumb]:p-3.5 data-[size=thumb]:text-[8px]',
        className,
      )}
      {...props}
    />
  )
}

/** The sender on the left, the document's name, number and date on the right. */
function PaperHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="paper-header" className={cn('flex justify-between gap-4', className)} {...props} />
}

/** The sender's name: 14px semibold on the page, 10px on the thumbnail. */
function PaperTitle({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="paper-title"
      className={cn('font-semibold text-[14px] group-data-[size=thumb]/paper:text-[10px]', className)}
      {...props}
    />
  )
}

/** A quieter line: an address, a date, a measure. `label`: the document's name over its number, in mono capitals. */
function PaperMeta({ variant = 'default', className, ...props }: ComponentProps<'div'> & { variant?: 'default' | 'label' }) {
  return (
    <div
      data-slot="paper-meta"
      data-variant={variant}
      className={cn(
        'text-muted-foreground data-[variant=label]:font-mono data-[variant=label]:font-label data-[variant=label]:tracking-[0.04em] data-[variant=label]:uppercase',
        className,
      )}
      {...props}
    />
  )
}

/** The recipient's box: a faint fill, 6px corners, 10px in. */
function PaperBox({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="paper-box" className={cn('rounded-md bg-canvas p-2.5', className)} {...props} />
}

/** One line of the document (a position): a hairline under it, 8px above and below (3px on the thumbnail). */
function PaperRow({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="paper-row"
      className={cn(
        'flex items-center gap-2.5 border-b border-border-muted py-2 group-data-[size=thumb]/paper:justify-between group-data-[size=thumb]/paper:py-[3px]',
        className,
      )}
      {...props}
    />
  )
}

/** A position's drawing: 56×40, a hairline edge and 6px corners, the picture or its placeholder centred. */
function PaperThumb({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="paper-thumb"
      className={cn(
        'inline-flex h-10 w-14 flex-none items-center justify-center overflow-hidden rounded-md border border-halo text-muted-foreground [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  )
}

/** The figures in mono, right-aligned; `width` keeps a column of amounts lined up (72px). */
function PaperAmount({ column = false, className, ...props }: ComponentProps<'span'> & { column?: boolean }) {
  return (
    <span
      data-slot="paper-amount"
      data-column={column ? '' : undefined}
      className={cn('font-mono tabular-nums data-column:w-[72px] data-column:text-right', className)}
      {...props}
    />
  )
}

/** The totals under the positions, flush right, 2px apart, 6px under the last position; the last one larger. */
function PaperTotals({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="paper-totals"
      className={cn(
        'mt-1.5 flex flex-col items-end gap-0.5 [&>:last-child]:font-mono [&>:last-child]:font-label [&>:last-child]:text-[14px] group-data-[size=thumb]/paper:mt-auto group-data-[size=thumb]/paper:[&>:last-child]:text-[10px] group-data-[size=thumb]/paper:[&>:last-child]:font-bold',
        className,
      )}
      {...props}
    />
  )
}

/** What the page was made from, at its foot: a rule over it, in mono. */
function PaperFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="paper-footer"
      className={cn('mt-auto border-t border-border pt-2 font-mono text-muted-foreground', className)}
      {...props}
    />
  )
}

export type { PaperSize }
export { Paper, PaperAmount, PaperBox, PaperFooter, PaperHeader, PaperMeta, PaperRow, PaperStage, PaperThumb, PaperTitle, PaperTotals }
