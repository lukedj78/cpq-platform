import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps } from 'react'

/**
 * An organization's own picture (a logo, its square icon; board C38): whole, never cropped, in the box that holds it
 * (`ItemMedia variant="logo"` or `"mark"`, the brand preview). `alt` names the organization; empty when the name is
 * written beside it. `size="wordmark"`: 16px tall in a line of text, where the name would be (the brand preview).
 */
function Logo({
  className,
  alt,
  size = 'fill',
  ...props
}: Omit<ComponentProps<'img'>, 'children'> & { alt: string; size?: 'fill' | 'wordmark' }) {
  return (
    <img
      data-slot="logo"
      alt={alt}
      className={cn('block max-w-full object-contain', size === 'fill' ? 'max-h-full' : 'h-4 w-auto', className)}
      {...props}
    />
  )
}

export { Logo }
