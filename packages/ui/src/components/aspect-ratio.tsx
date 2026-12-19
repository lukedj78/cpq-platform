import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps, CSSProperties } from 'react'

/** `framed`: a hairline edge around the box, so an empty or pale picture still shows its shape. */
type AspectRatioProps = ComponentProps<'div'> & { ratio?: number; framed?: boolean }

function AspectRatio({ ratio = 1, framed, className, style, ...props }: AspectRatioProps) {
  return (
    <div
      data-slot="aspect-ratio"
      data-framed={framed || undefined}
      className={cn(
        // After Keyframery's, a new ratio is reached on the glide curve in 620ms.
        'relative w-full aspect-(--ratio) overflow-hidden rounded-surface bg-popover',
        'transition-[aspect-ratio] duration-[calc(620ms*var(--motion-speed))] ease-glide motion-reduce:transition-none',
        'data-framed:border data-framed:border-border-muted',
        '[&>:is(img,video,iframe)]:absolute [&>:is(img,video,iframe)]:inset-0 [&>:is(img,video,iframe)]:size-full [&>:is(img,video,iframe)]:border-0 [&>:is(img,video,iframe)]:object-cover',
        className,
      )}
      style={{ '--ratio': ratio, ...style } as CSSProperties}
      {...props}
    />
  )
}

export type { AspectRatioProps }
export { AspectRatio }
