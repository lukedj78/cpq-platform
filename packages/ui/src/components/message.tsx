import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps } from 'react'

type Align = 'start' | 'end'

// After Keyframery's: a new message's parts come in one after another, rising 12px out of a 4px blur on the glide
// curve, the header first, the content 50ms after, the footer last (320ms).
const rise = 'transition-[opacity,translate,filter] duration-[calc(460ms*var(--motion-speed))] ease-glide starting:translate-y-3 starting:opacity-0 starting:blur-[4px] motion-reduce:transition-none!'
const line = 'flex min-w-0 items-center gap-(--space-8) px-3 text-muted-foreground text-caption font-label group-has-data-[variant=ghost]/message:px-0'

/** Consecutive messages from one sender, stacked. */
function MessageGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="message-group" className={cn('flex min-w-0 flex-col gap-(--space-8)', className)} {...props} />
}

/** One message row: avatar and content, at the start or (`align="end"`) the end of the line. */
function Message({ align = 'start', className, ...props }: ComponentProps<'div'> & { align?: Align }) {
  return (
    <div
      data-slot="message"
      data-align={align}
      className={cn('group/message flex w-full min-w-0 gap-(--space-8) text-sm data-[align=end]:flex-row-reverse', className)}
      {...props}
    />
  )
}

/** The sender's picture or initials, beside the message. `ai`: eve's mark, a rounded square in the AI tints (board F1). */
function MessageAvatar({ variant = 'default', className, ...props }: ComponentProps<'div'> & { variant?: 'default' | 'ai' }) {
  return (
    <div
      data-slot="message-avatar"
      data-variant={variant}
      className={cn(
        // At the top, beside the header: shadcn's sits at the bottom, which detaches it on tall replies.
        'flex size-8 shrink-0 items-center justify-center self-start overflow-hidden rounded-full bg-(--brand-soft) text-foreground text-caption font-label [&_img]:size-full [&_img]:object-cover',
        // After Keyframery's: it pops up from half its size on the bounce curve, 60ms after the message starts.
        'origin-bottom transition-[scale,opacity] duration-[calc(520ms*var(--motion-speed))] ease-bounce delay-[calc(60ms*var(--motion-speed))] starting:scale-50 starting:opacity-0 motion-reduce:transition-none!',
        'data-[variant=ai]:rounded-(--radius-input) data-[variant=ai]:bg-ai-subtle data-[variant=ai]:text-ai-ink [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  )
}

/** The message body: bubbles, attachments, a trace. */
function MessageContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="message-content"
      className={cn(
        'c-message-content flex w-full min-w-0 flex-col gap-(--space-8) wrap-anywhere [[data-align=end]>&>*]:self-end',
        rise,
        'delay-[calc(50ms*var(--motion-speed))]',
        className,
      )}
      {...props}
    />
  )
}

/** A line above the content, like the sender's name. */
function MessageHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="message-header" className={cn(line, rise, className)} {...props} />
}

/** A line under the content, like the time or a delivery state. */
/** `inset="none"`: flush with the message's text, as actions under a reply with no bubble. */
function MessageFooter({ inset, className, ...props }: ComponentProps<'div'> & { inset?: 'none' }) {
  return (
    <div
      data-slot="message-footer"
      className={cn(line, '[[data-align=end]>.c-message-content>&]:justify-end', rise, 'delay-[calc(320ms*var(--motion-speed))]', inset === 'none' && 'px-0', className)}
      {...props}
    />
  )
}

export { Message, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader }
