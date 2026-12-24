import { type Gap, gapClass } from '@cpq-platform/ui/components/gap'
import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps, ReactNode } from 'react'

// Facts about one record, as the boards draw them (D2's open draft and published version):
// `rows` puts each name on the left and its value on the right, 8px above and below, over a
// hairline; `figures` sets the values large in mono over their names, three to a row (D2's
// "the model in numbers"); `changes` is what a step would change (board G27): bordered rows, the name in ink, then
// the value before in the quiet colour, a chevron and the value after. A value is mono unless it is words (a person, a time ago).

/**
 * `proposal`: eve's proposed values (board G9), ruled and touching at the label size, 9px above and below each, the last row (the new price)
 * unruled, its term in the ink and its figure in the semibold.
 */
type DescriptionListVariant = 'rows' | 'figures' | 'changes' | 'proposal'

function DescriptionList({ variant = 'rows', gap, className, ...props }: ComponentProps<'dl'> & { variant?: DescriptionListVariant; /** Between its rows, in place of its 14px. */ gap?: Gap }) {
  return (
    <dl
      data-slot="description-list"
      data-variant={variant}
      className={cn(
        'm-0 grid',
        'data-[variant=rows]:grid-cols-1 data-[variant=rows]:text-label',
        gap === undefined && 'data-[variant=rows]:gap-3.5',
        'data-[variant=figures]:grid-cols-3 data-[variant=figures]:gap-3',
        'data-[variant=proposal]:grid-cols-1 data-[variant=proposal]:gap-0 data-[variant=proposal]:text-label',
        'data-[variant=changes]:grid-cols-1 data-[variant=changes]:overflow-hidden data-[variant=changes]:rounded-(--radius-surface) data-[variant=changes]:border data-[variant=changes]:border-border data-[variant=changes]:text-body',
        gap !== undefined && gapClass[gap],
        className,
      )}
      {...props}
    />
  )
}

function DescriptionItem({ term, children, mono = true, className }: { term: ReactNode; children: ReactNode; mono?: boolean; className?: string }) {
  return (
    <div
      data-slot="description-item"
      className={cn(
        'flex justify-between gap-3 border-b border-(--surface-sunken) py-2',
        'in-data-[variant=changes]:items-center in-data-[variant=changes]:border-border-muted in-data-[variant=changes]:px-3.5 in-data-[variant=changes]:py-3 in-data-[variant=changes]:last:border-b-0',
        'in-data-[variant=proposal]:py-[9px] in-data-[variant=proposal]:last:border-b-0 in-data-[variant=proposal]:last:pb-0 in-data-[variant=proposal]:last:[&>dt]:text-foreground in-data-[variant=proposal]:last:[&>dd]:font-semibold',
        'in-data-[variant=figures]:flex-col-reverse in-data-[variant=figures]:justify-end in-data-[variant=figures]:gap-0 in-data-[variant=figures]:border-0 in-data-[variant=figures]:py-0',
        className,
      )}
    >
      <dt className="text-muted-foreground in-data-[variant=figures]:text-label in-data-[variant=changes]:font-medium in-data-[variant=changes]:text-foreground">{term}</dt>
      <dd
        data-mono={mono || undefined}
        className="m-0 text-end text-foreground data-mono:font-mono in-data-[variant=figures]:text-start in-data-[variant=figures]:text-figure in-data-[variant=figures]:font-label in-data-[variant=changes]:flex in-data-[variant=changes]:items-center in-data-[variant=changes]:gap-3 in-data-[variant=changes]:text-label in-data-[variant=changes]:[&_svg]:size-3.5"
      >
        {children}
      </dd>
    </div>
  )
}

export { DescriptionItem, DescriptionList }
