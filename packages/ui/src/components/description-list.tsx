import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps, ReactNode } from 'react'

// Facts about one record, as the boards draw them (D2's open draft and published version):
// `rows` puts each name on the left and its value on the right, 8px above and below, over a
// hairline; `figures` sets the values large in mono over their names, three to a row (D2's
// "the model in numbers"). A value is mono unless it is words (a person, a time ago).

type DescriptionListVariant = 'rows' | 'figures'

function DescriptionList({ variant = 'rows', className, ...props }: ComponentProps<'dl'> & { variant?: DescriptionListVariant }) {
  return (
    <dl
      data-slot="description-list"
      data-variant={variant}
      className={cn(
        'm-0 grid',
        'data-[variant=rows]:grid-cols-1 data-[variant=rows]:gap-3.5 data-[variant=rows]:text-label',
        'data-[variant=figures]:grid-cols-3 data-[variant=figures]:gap-3',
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
        'in-data-[variant=figures]:flex-col-reverse in-data-[variant=figures]:justify-end in-data-[variant=figures]:gap-0 in-data-[variant=figures]:border-0 in-data-[variant=figures]:py-0',
        className,
      )}
    >
      <dt className="text-muted-foreground in-data-[variant=figures]:text-label">{term}</dt>
      <dd
        data-mono={mono || undefined}
        className="m-0 text-end text-foreground data-mono:font-mono in-data-[variant=figures]:text-start in-data-[variant=figures]:text-figure in-data-[variant=figures]:font-label"
      >
        {children}
      </dd>
    </div>
  )
}

export { DescriptionItem, DescriptionList }
