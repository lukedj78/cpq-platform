import { cn } from '@cpq-platform/ui/lib/cn'
import type { CSSProperties } from 'react'

// The sample of a colour beside its name: a 36px square on the line, filled with the colour itself (data, never a
// token). Without a colour, a dashed square: a colour still to say. The words next to it name it, so it is decoration.

type SwatchProps = {
  /** The colour as #RRGGBB. */
  color?: string
  className?: string
}

function Swatch({ color, className }: SwatchProps) {
  return (
    <span
      aria-hidden
      data-slot="swatch"
      style={color ? ({ '--swatch': color } as CSSProperties) : undefined}
      className={cn(
        'inline-block size-9 flex-none rounded-sm border border-(--border-strong)',
        color ? 'bg-(--swatch)' : 'border-dashed',
        className,
      )}
    />
  )
}

export type { SwatchProps }
export { Swatch }
