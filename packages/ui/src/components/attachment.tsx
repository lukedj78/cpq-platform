'use client'

import { Button, type ButtonProps } from '@cpq-platform/ui/components/button'
import { usePageSettled } from '@cpq-platform/ui/components/use-settled'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type RenderProp, renderAs } from '@cpq-platform/ui/lib/render'
import { Button as ButtonPrimitive } from '@ui-sdk/react/button'
import type { ComponentProps } from 'react'

const trigger = 'c-attachment-trigger absolute inset-0 z-1 cursor-pointer rounded-[inherit] border-0 bg-transparent outline-none'

type AttachmentState = 'idle' | 'uploading' | 'processing' | 'error' | 'done'

/**
 * A file or image in a message or a composer: media, a title, a line of detail
 * and actions. `state` marks an upload in progress, a failure or an empty slot.
 */
function Attachment({
  state = 'done',
  size = 'default',
  orientation = 'horizontal',
  variant,
  className,
  ...props
}: ComponentProps<'div'> & {
  state?: AttachmentState
  size?: 'default' | 'sm' | 'xs'
  orientation?: 'horizontal' | 'vertical'
  /** `outline`: no fill, a quiet edge, as a file mentioned in a list of notes. */
  /** `drop`: where a file is dropped or, once picked, stands: a dashed box as wide as its form, all centred (board D33). */
  variant?: 'outline' | 'drop'
}) {
  const added = usePageSettled()
  return (
    <div
      data-slot="attachment"
      data-added={added ? '' : undefined}
      data-state={state}
      data-size={size}
      data-orientation={orientation}
      aria-busy={state === 'uploading' || state === 'processing' ? true : undefined}
      className={cn(
        'c-attachment relative flex w-fit max-w-full min-w-[160px] shrink-0 flex-wrap items-center gap-(--space-8) rounded-surface border border-halo bg-(--card) text-foreground text-sm',
        variant === 'outline' && 'bg-transparent border-border-muted',
        variant === 'drop' &&
          'w-full flex-col flex-nowrap gap-1.5 rounded-[10px] border-[1.5px] border-dashed border-input bg-transparent px-5 py-[19px]! text-center [&>.c-attachment-media]:size-[22px] [&>.c-attachment-media]:bg-transparent [&>.c-attachment-media_svg]:size-[22px] [&>.c-attachment-media_svg]:[--icon-size:22px] [&>.c-attachment-content]:flex [&>.c-attachment-content]:w-full [&>.c-attachment-content]:flex-col [&>.c-attachment-content]:gap-1.5 [&>.c-attachment-content]:leading-normal [&_.c-attachment-description]:mt-0',
        'has-[>.c-attachment-content]:py-(--space-8) has-[>.c-attachment-content]:not-has-[>.c-attachment-media]:px-2.5 has-[>.c-attachment-media]:p-(--space-8)',
        // Wins over a block's own background, as the hover did when it was plain CSS (a notification's file).
        'has-[>.c-attachment-trigger]:hover:bg-accent!',
        'has-[>.c-attachment-trigger:focus-visible]:outline-2 has-[>.c-attachment-trigger:focus-visible]:outline-offset-2 has-[>.c-attachment-trigger:focus-visible]:outline-(--ring) has-[>.c-attachment-trigger:focus-visible]:outline-solid',
        'data-[state=error]:border-(--destructive) data-[state=idle]:border-dashed data-[size=sm]:text-caption data-[size=xs]:gap-1.5 data-[size=xs]:rounded-[var(--radius-sm)] data-[size=xs]:text-caption',
        'data-[orientation=vertical]:w-[120px] data-[orientation=vertical]:min-w-0 data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch',
        // After Keyframery's, one added after the page loaded settles in from 0.8 and 6px lower, out of a 6px blur: the
        // size on the bounce curve, the rise on the glide, the fade (220ms) and the blur (300ms) on the out curve; the
        // ones that came with the page stay still. Colours in 150ms.
        '[transition:scale_calc(520ms*var(--motion-speed))_var(--ease-bounce),translate_calc(520ms*var(--motion-speed))_var(--ease-glide),opacity_calc(220ms*var(--motion-speed))_var(--ease-out),filter_calc(300ms*var(--motion-speed))_var(--ease-out),background-color_calc(150ms*var(--motion-speed))_var(--ease-out)]',
        'origin-center data-added:starting:translate-y-1.5 data-added:starting:scale-[0.8] data-added:starting:opacity-0 data-added:starting:blur-[6px] motion-reduce:transition-none!',
        // In a group's sideways row it comes in without the scale: the row snaps to its items' scaled edges, so it would
        // scroll a few pixels while one grows and jump back when it's done.
        '[.c-attachment-group>&]:data-added:starting:scale-100',
        className,
      )}
      {...props}
    />
  )
}

/** Attachments in a row that scrolls sideways. */
function AttachmentGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="attachment-group" className={cn(
        'c-attachment-group flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain py-1 [scrollbar-width:none] [&>.c-attachment]:flex-none [&>.c-attachment]:snap-start',
        className,
      )} {...props} />
}

/** A file icon (`variant="icon"`) or a thumbnail (`variant="image"`). */
function AttachmentMedia({
  variant = 'icon',
  className,
  ...props
}: ComponentProps<'div'> & { variant?: 'icon' | 'image' }) {
  return (
    <div
      data-slot="attachment-media"
      data-variant={variant}
      className={cn(
        'c-attachment-media relative flex aspect-square w-10 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-sm)] bg-(--brand-soft) text-foreground',
        '[&_img]:size-full [&_img]:object-cover [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:[--icon-size:16px]',
        '[[data-size=sm]>&]:w-8 [[data-size=xs]>&]:w-7 [[data-orientation=vertical]>&]:w-full [[data-orientation=vertical]>&]:[&_svg]:size-6 [[data-orientation=vertical]>&]:[&_svg]:[--icon-size:24px]',
        '[[data-state=error]>&]:bg-(--destructive-soft) [[data-state=error]>&]:text-(--destructive)',
        // A thumbnail stays dimmed until its upload is done, and comes up in 420ms on the out curve (Keyframery's).
        'data-[variant=image]:opacity-60 [:is([data-state=done],[data-state=idle])>&[data-variant=image]]:opacity-100 transition-[opacity] duration-[calc(420ms*var(--motion-speed))] ease-out motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  )
}

/** The title and description. */
function AttachmentContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="attachment-content" className={cn('c-attachment-content max-w-full min-w-0 flex-1 leading-[1.25]', className)} {...props} />
}

/** The file name. */
function AttachmentTitle({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="attachment-title" className={cn(
        // A long file name breaks where it must and runs to two lines before it is cut.
        'line-clamp-2 font-label wrap-anywhere',
        // Never below 0.7: at half opacity the file name falls under 4.5:1 in light designs.
        '[:is([data-state=uploading],[data-state=processing])>.c-attachment-content>&]:animate-[kit-attachment-pulse_calc(1400ms*var(--motion-speed))_var(--ease-out)_infinite] motion-reduce:animate-none!',
        className,
      )} {...props} />
}

/** A size, a type or an upload error. */
function AttachmentDescription({ className, ...props }: ComponentProps<'span'>) {
  return <span data-slot="attachment-description" className={cn(
        'mt-0.5 block overflow-hidden text-ellipsis whitespace-nowrap text-muted-foreground text-caption [[data-state=error]>.c-attachment-content>&]:text-(--destructive)',
        className,
      )} {...props} />
}

/** The attachment's buttons, above its full-card trigger. */
function AttachmentActions({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="attachment-actions" className={cn(
        'relative z-2 flex shrink-0 items-center [[data-orientation=vertical]>&]:absolute [[data-orientation=vertical]>&]:end-3 [[data-orientation=vertical]>&]:top-3 [[data-orientation=vertical]>&]:gap-1',
        className,
      )} {...props} />
}

/** A small icon button, like Remove or Retry; give it an `aria-label`. */
function AttachmentAction({ variant = 'ghost', size = 'icon-xs', className, ...props }: ButtonProps) {
  return (
    <Button
      data-slot="attachment-action"
      variant={variant}
      size={size}
      className={cn(className)}
      {...props}
    />
  )
}

/** Makes the whole card open the file: a button, or a link with `render={<a href />}`. */
function AttachmentTrigger({
  render,
  className,
  type,
  ...props
}: ComponentProps<'button'> & { render?: RenderProp }) {
  // A link stays a link; a button is ui-sdk's, so an agent can press it too.
  if (render) {
    return renderAs('button', render, {
      'data-slot': 'attachment-trigger',
      type,
      className: cn(trigger, className),
      ...props,
    })
  }
  return (
    <ButtonPrimitive
      data-slot="attachment-trigger"
      className={cn(trigger, className)}
      {...(props as Omit<ComponentProps<typeof ButtonPrimitive>, 'className'>)}
    />
  )
}

export type { AttachmentState }
export {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
}
