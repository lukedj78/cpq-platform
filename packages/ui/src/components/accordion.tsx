import { Icon } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import {
  AccordionHeader as AccordionHeaderPrimitive,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel as AccordionPanelPrimitive,
  Accordion as AccordionPrimitive,
  AccordionTrigger as AccordionTriggerPrimitive,
} from '@ui-sdk/react/accordion'
import type { ComponentProps, ReactNode } from 'react'

type WithClassName<P> = Omit<P, 'className'> & { className?: string }
type WithNodeChildren<P> = WithClassName<Omit<P, 'children'>> & {
  children?: ReactNode
}

type AccordionAppearance = 'default' | 'split' | 'active' | 'outline' | 'box' | 'tabs' | 'tabs-outline' | 'filled'

type AccordionProps<T extends string = string> = WithClassName<
  ComponentProps<typeof AccordionPrimitive<T>>
> & {
  /**
   * default: rows between rules. active: the open row's rule thickens in the brand colour, as its title does.
   * box: the rows inside one framed surface. The rest stack the rows 8px apart as surfaces of their own: split on the
   * popover's fill with its shadow, outline framed, tabs filled with the selection when open, tabs-outline raised and
   * framed when open, filled with the card's fill under the title. Every look but active insets the words 24px.
   */
  appearance?: AccordionAppearance
  /**
   * compact: 14px above and below a question and the answer across the row (a site's questions, read as a list);
   * reading: a page of questions read in full, the question in 17px (16px on a phone) and the answer across the row
   * in 15px at a long line height, nearly the text's colour, kept off the icon's column.
   */
  density?: 'default' | 'compact' | 'reading'
}

function Accordion<T extends string = string>({
  className,
  appearance = 'default',
  density = 'default',
  collapsible = true,
  ...props
}: AccordionProps<T>) {
  return (
    <AccordionPrimitive<T>
      collapsible={collapsible}
      data-appearance={appearance === 'default' ? undefined : appearance}
      data-density={density === 'default' ? undefined : density}
      className={cn(
        'group/accordion border-t border-border-muted data-disabled:opacity-40',
        'data-[appearance=box]:border data-[appearance=box]:border-halo data-[appearance=box]:rounded-surface',
        'data-[appearance=split]:grid data-[appearance=split]:gap-2 data-[appearance=split]:border-t-0 data-[appearance=outline]:grid data-[appearance=outline]:gap-2 data-[appearance=outline]:border-t-0 data-[appearance=tabs]:grid data-[appearance=tabs]:gap-2 data-[appearance=tabs]:border-t-0 data-[appearance=tabs-outline]:grid data-[appearance=tabs-outline]:gap-2 data-[appearance=tabs-outline]:border-t-0 data-[appearance=filled]:grid data-[appearance=filled]:gap-2 data-[appearance=filled]:border-t-0',
        className,
      )}
      {...props}
    />
  )
}

function AccordionItem({
  className,
  ...props
}: WithClassName<ComponentProps<typeof AccordionItemPrimitive>>) {
  return (
    <AccordionItemPrimitive
      className={cn(
        'border-b border-border-muted',
        // A row that stands as a surface of its own: rounded, and what is inside clipped to its corners.
        'group-data-[appearance=split]/accordion:rounded-surface group-data-[appearance=split]/accordion:overflow-hidden group-data-[appearance=outline]/accordion:rounded-surface group-data-[appearance=outline]/accordion:overflow-hidden group-data-[appearance=tabs]/accordion:rounded-surface group-data-[appearance=tabs]/accordion:overflow-hidden group-data-[appearance=tabs-outline]/accordion:rounded-surface group-data-[appearance=tabs-outline]/accordion:overflow-hidden group-data-[appearance=filled]/accordion:rounded-surface group-data-[appearance=filled]/accordion:overflow-hidden',
        'group-data-[appearance=split]/accordion:border-b-0 group-data-[appearance=tabs]/accordion:border-b-0 group-data-[appearance=outline]/accordion:border group-data-[appearance=outline]/accordion:border-halo group-data-[appearance=filled]/accordion:border group-data-[appearance=filled]/accordion:border-halo',
        'group-data-[appearance=split]/accordion:bg-popover group-data-[appearance=split]/accordion:shadow-popup group-data-[appearance=tabs]/accordion:data-open:bg-selected group-data-[appearance=tabs]/accordion:data-open:text-selected-foreground',
        'group-data-[appearance=tabs-outline]/accordion:border group-data-[appearance=tabs-outline]/accordion:border-transparent group-data-[appearance=tabs-outline]/accordion:data-open:border-border-muted group-data-[appearance=tabs-outline]/accordion:data-open:shadow-popup',
        'group-data-[appearance=tabs-outline]/accordion:[transition:box-shadow_calc(150ms*var(--motion-speed))_var(--ease-out),border-color_calc(150ms*var(--motion-speed))_var(--ease-out)] motion-reduce:transition-none',
        'group-data-[appearance=active]/accordion:data-open:border-b-2 group-data-[appearance=active]/accordion:data-open:border-b-brand group-data-[appearance=box]/accordion:last:border-b-0',
        className,
      )}
      {...props}
    />
  )
}

type AccordionTriggerProps = WithNodeChildren<
  ComponentProps<typeof AccordionTriggerPrimitive>
> & {
  headerClassName?: string
  /** Where the +/− sits: at the end of the row, or before the title (16px from it). */
  indicator?: 'end' | 'start'
}

function AccordionTrigger({
  className,
  headerClassName,
  indicator = 'end',
  children,
  ...props
}: AccordionTriggerProps) {
  return (
    <AccordionHeaderPrimitive
      className={cn('m-0 [font:inherit]', headerClassName)}
    >
      <AccordionTriggerPrimitive
        className={cn(
          'group/trigger flex min-h-14 w-full cursor-pointer items-center gap-6 border-0 bg-transparent px-0 py-4 text-start text-foreground [&>:not([data-slot=accordion-trigger-icon])]:min-w-0',
          '[font-family:inherit] [font-style:inherit] text-subheading font-label leading-label [letter-spacing:var(--tracking-label)] [text-transform:var(--label-transform)]',
          // As shadcn's, the words underline under the pointer (the +/− is an icon, with no line to draw).
          'not-data-disabled:hover:underline not-data-disabled:hover:decoration-(--muted-foreground) not-data-disabled:hover:underline-offset-[0.25em]',
          'data-disabled:cursor-not-allowed data-disabled:opacity-40',
          'data-[indicator=start]:gap-4 data-[indicator=start]:[&>[data-slot=accordion-trigger-icon]]:order-first data-[indicator=start]:[&>[data-slot=accordion-trigger-icon]]:ms-0',
          'group-data-[appearance=split]/accordion:px-6 group-data-[appearance=outline]/accordion:px-6 group-data-[appearance=box]/accordion:px-6 group-data-[appearance=tabs]/accordion:px-6 group-data-[appearance=tabs-outline]/accordion:px-6 group-data-[appearance=filled]/accordion:px-6 group-data-[appearance=filled]/accordion:bg-card',
          'group-data-[appearance=active]/accordion:data-open:text-brand group-data-[appearance=tabs]/accordion:data-open:text-selected-foreground',
          'group-data-[density=compact]/accordion:min-h-0 group-data-[density=compact]/accordion:py-3.5',
          'group-data-[density=reading]/accordion:min-h-16 group-data-[density=reading]/accordion:py-3 group-data-[density=reading]/accordion:text-[17px] max-md:group-data-[density=reading]/accordion:text-[16px]',
          className,
        )}
        data-indicator={indicator === 'end' ? undefined : indicator}
        {...props}
      >
        {children}
        {/* A plus that turns into a minus as the item opens: the two icons cross-fade while it turns. */}
        <span
          data-slot="accordion-trigger-icon"
          className={cn(
            // It turns on the glide curve while the plus and the minus cross-fade on the out curve.
            'ms-auto grid size-5 flex-none text-(--icon) transition-[rotate] ease-glide duration-[calc(480ms*var(--motion-speed))] motion-reduce:transition-none group-data-open/trigger:rotate-180',
            '[&>svg]:size-full! [&>svg]:[grid-area:1/1] [&>svg]:transition-opacity [&>svg]:duration-[calc(150ms*var(--motion-speed))] [&>svg]:ease-out motion-reduce:[&>svg]:transition-none',
            '[&>[data-icon=minus]]:opacity-0 group-data-open/trigger:[&>[data-icon=plus]]:opacity-0 group-data-open/trigger:[&>[data-icon=minus]]:opacity-100',
          )}
          aria-hidden="true"
        >
          <Icon name="plus" />
          <Icon name="minus" />
        </span>
      </AccordionTriggerPrimitive>
    </AccordionHeaderPrimitive>
  )
}

function AccordionContent({
  className,
  children,
  ...props
}: WithNodeChildren<ComponentProps<typeof AccordionPanelPrimitive>>) {
  return (
    <AccordionPanelPrimitive
      className={cn(
        // After Keyframery's: ui-sdk measures the content into --accordion-panel-height, and the height opens in
        // 380ms and closes in 260ms on the out curve. What is inside rises 8px out of a 4px blur, 420ms on the
        // glide curve, 40ms after the panel starts (32ms more for each next part), and fades out at once.
        'h-(--accordion-panel-height) overflow-hidden transition-[height] ease-out duration-[calc(380ms*var(--motion-speed))] motion-reduce:transition-none',
        'data-starting-style:h-0 data-ending-style:h-0 data-ending-style:duration-[calc(260ms*var(--motion-speed))]',
        // The part that moves is an inner wrapper, clipped by the content: the 8px it starts below would otherwise
        // count in the height ui-sdk measures to open to, and the panel would drop by 8px as it let go of that
        // height (Keyframery's does).
        // Each part inside moves on its own beat, the first 40ms in and each next one 32ms later.
        '[&_.c-accordion-motion>*]:transition-[opacity,translate,filter] [&_.c-accordion-motion>*]:duration-[calc(420ms*var(--motion-speed))] [&_.c-accordion-motion>*]:ease-glide [&_.c-accordion-motion>*]:[transition-delay:calc((40ms+32ms*(min(sibling-index(),8)-1))*var(--motion-speed))]',
        'data-starting-style:[&_.c-accordion-motion>*]:translate-y-2 data-starting-style:[&_.c-accordion-motion>*]:opacity-0 data-starting-style:[&_.c-accordion-motion>*]:blur-[4px] data-starting-style:[&_.c-accordion-motion>*]:transition-none',
        'data-ending-style:[&_.c-accordion-motion>*]:opacity-0 data-ending-style:[&_.c-accordion-motion>*]:blur-[4px] data-ending-style:[&_.c-accordion-motion>*]:duration-[calc(150ms*var(--motion-speed))] data-ending-style:[&_.c-accordion-motion>*]:ease-out data-ending-style:[&_.c-accordion-motion>*]:[transition-delay:0ms]',
        'motion-reduce:[&_.c-accordion-motion>*]:transition-none',
      )}
      {...props}
    >
      <div
        className={cn(
          'max-w-[560px] overflow-clip pb-6 text-body leading-body text-muted-foreground',
          // As shadcn's: a link in the answer is underlined, and takes the text colour under the pointer.
          '[&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground',
          'group-data-[appearance=split]/accordion:px-6 group-data-[appearance=outline]/accordion:px-6 group-data-[appearance=box]/accordion:px-6 group-data-[appearance=tabs]/accordion:px-6 group-data-[appearance=tabs-outline]/accordion:px-6 group-data-[appearance=filled]/accordion:px-6 group-data-[appearance=filled]/accordion:pt-4',
          'group-data-[density=compact]/accordion:max-w-none group-data-[density=compact]/accordion:pb-4',
          'group-data-[density=reading]/accordion:max-w-none group-data-[density=reading]/accordion:pe-10 group-data-[density=reading]/accordion:pb-5 group-data-[density=reading]/accordion:text-[15px] group-data-[density=reading]/accordion:leading-[1.6] group-data-[density=reading]/accordion:text-pretty group-data-[density=reading]/accordion:text-[color-mix(in_srgb,var(--foreground)_80%,transparent)] max-md:group-data-[density=reading]/accordion:pe-4 group-data-[density=reading]/accordion:[&_p]:m-0',
          className,
        )}
      >
        <div className="c-accordion-motion grid gap-4">{children}</div>
      </div>
    </AccordionPanelPrimitive>
  )
}

export type { AccordionAppearance, AccordionProps, AccordionTriggerProps }
export { Accordion, AccordionContent, AccordionItem, AccordionTrigger }
