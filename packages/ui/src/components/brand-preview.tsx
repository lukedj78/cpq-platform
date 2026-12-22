import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps, ReactNode } from 'react'

/**
 * Board C38's preview: the app and an email as an organization's brand dresses them, drawn small. Lines of text the
 * preview doesn't need are drawn as bars. It reads the brand from the kit's tokens, so put it in a `BrandScope`.
 */

/** The app in miniature: the name and the menu on the canvas, the page on white with its action at the bottom. */
function BrandPreviewApp({
  name,
  items,
  active = 1,
  title,
  action,
  className,
  ...props
}: ComponentProps<'div'> & { name: ReactNode; items: string[]; active?: number; title: ReactNode; action: ReactNode }) {
  return (
    <div
      data-slot="brand-preview-app"
      aria-hidden
      className={cn('flex h-[192px] overflow-hidden rounded-[10px] border border-border bg-surface-sunken/40', className)}
      {...props}
    >
      <div className="flex w-[126px] flex-none flex-col gap-1 px-2 py-2.5">
        <div className="px-1.5 pt-0.5 pb-2 font-semibold text-[11px] text-brand uppercase">{name}</div>
        {items.map((item, i) => (
          <div
            key={item}
            className={cn(
              'flex h-[22px] items-center rounded-[5px] px-2 text-[10px]',
              i === active ? 'bg-brand text-brand-foreground' : 'text-ink-soft',
            )}
          >
            {item}
          </div>
        ))}
      </div>
      <div className="my-1.5 mr-1.5 flex flex-1 flex-col gap-2 rounded-lg bg-background p-3">
        <div className="font-medium text-[13px]">{title}</div>
        <div className="h-2 w-[70%] rounded-pill bg-surface-sunken" />
        <div className="h-2 w-[55%] rounded-pill bg-surface-sunken" />
        <div className="mt-auto flex h-6 items-center self-end rounded-[min(var(--radius),6px)] bg-brand px-2.5 text-[10px] text-brand-foreground">
          {action}
        </div>
      </div>
    </div>
  )
}

/** An email to a customer in miniature: the name, the subject, a line, the button and the sender. */
function BrandPreviewMail({
  name,
  subject,
  action,
  footer,
  className,
  ...props
}: ComponentProps<'div'> & { name: ReactNode; subject: ReactNode; action: ReactNode; footer: ReactNode }) {
  return (
    <div
      data-slot="brand-preview-mail"
      aria-hidden
      className={cn('flex flex-col gap-2 rounded-[10px] border border-border bg-background p-3.5', className)}
      {...props}
    >
      <div className="font-semibold text-[11px] text-brand uppercase">{name}</div>
      <div className="font-medium text-[13px]">{subject}</div>
      <div className="h-2 w-[85%] rounded-pill bg-surface-sunken" />
      <div className="flex h-6 items-center self-start rounded-[min(var(--radius),6px)] bg-brand px-2.5 text-[10px] text-brand-foreground">
        {action}
      </div>
      <div className="text-[10px] text-muted-foreground">{footer}</div>
    </div>
  )
}

export { BrandPreviewApp, BrandPreviewMail }
