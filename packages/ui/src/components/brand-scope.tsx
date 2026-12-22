import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps, CSSProperties } from 'react'

/** The typefaces an organization may wear (board C38), as CSS font stacks. Geist is the platform's own. */
const fontStacks = {
  geist: 'var(--font-sans)',
  inter: '"Inter Variable", "Inter", ui-sans-serif, system-ui, sans-serif',
  'ibm-plex-sans': '"IBM Plex Sans Variable", ui-sans-serif, system-ui, sans-serif',
  'source-sans-3': '"Source Sans 3 Variable", ui-sans-serif, system-ui, sans-serif',
  'work-sans': '"Work Sans Variable", ui-sans-serif, system-ui, sans-serif',
} as const

type BrandFontName = keyof typeof fontStacks

type Brand = {
  /** #RRGGBB, or null for the platform's colour. */
  primary?: string | null
  accent?: string | null
  font?: BrandFontName
  /** Corners in px. */
  radius?: number
}

/**
 * Everything inside wears an organization's brand (white label, board C38): its colour on the actions, the active
 * item and the focus ring, its accent, its typeface and its corners. The tokens are the kit's own, set again for
 * this part of the page, so the primitives inside need nothing of their own. A brand left empty keeps the platform's.
 */
function BrandScope({ brand, className, ...props }: Omit<ComponentProps<'div'>, 'style'> & { brand: Brand }) {
  const primary = brand.primary ?? undefined
  const font = brand.font && brand.font !== 'geist' ? fontStacks[brand.font] : undefined
  const radius = brand.radius === undefined ? undefined : `${brand.radius}px`
  const inputRadius = brand.radius === undefined ? undefined : `${Math.max(0, brand.radius - 2)}px`
  return (
    <div
      data-slot="brand-scope"
      data-branded={primary ? '' : undefined}
      className={cn('font-sans', className)}
      style={
        {
          '--primary': primary,
          '--brand': primary,
          '--ring': primary,
          '--chart-1': brand.accent ?? undefined,
          '--font-sans': font,
          '--radius': radius,
          '--radius-input': inputRadius,
        } as CSSProperties
      }
      {...props}
    />
  )
}

export type { Brand, BrandFontName }
export { BrandScope, fontStacks }
