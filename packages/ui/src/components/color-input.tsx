'use client'

import { Icon } from '@cpq-platform/ui/components/icon'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@cpq-platform/ui/components/input-group'
import { cn } from '@cpq-platform/ui/lib/cn'
import type { ComponentProps, CSSProperties } from 'react'

const HEX = /^#[0-9a-f]{6}$/i

/**
 * A colour as `#RRGGBB` (board C38's colour-picker): the swatch of the colour, its code in the mono face, and the
 * chevron. The swatch opens the system's colour picker; the code can be typed. `value` is what the person typed, so a
 * code half written stays in the field; the swatch shows the last whole colour. `onValueChange` gets the code as
 * typed, or the picker's colour.
 */
function ColorInput({
  value,
  onValueChange,
  fallback = '#ffffff',
  pickerLabel,
  className,
  disabled,
  readOnly,
  ...props
}: Omit<ComponentProps<typeof InputGroupInput>, 'value' | 'onChange' | 'type'> & {
  value: string
  onValueChange: (value: string) => void
  /** The swatch while the field holds no whole colour. */
  fallback?: string
  /** The swatch's name for screen readers ("Scegli il colore"). */
  pickerLabel: string
}) {
  const colour = HEX.test(value) ? value.toLowerCase() : fallback
  return (
    <InputGroup className={className}>
      <InputGroupInput
        mono
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        className="uppercase"
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(e) => onValueChange(e.target.value.trim())}
        {...props}
      />
      <InputGroupAddon>
        <label
          data-slot="color-input-swatch"
          className={cn(
            'relative size-5 flex-none rounded-[5px] border border-border bg-(--swatch)',
            disabled || readOnly ? 'cursor-default' : 'cursor-pointer',
          )}
          style={{ '--swatch': colour } as CSSProperties}
        >
          <input
            type="color"
            aria-label={pickerLabel}
            className="sr-only"
            value={colour}
            disabled={disabled || readOnly}
            onChange={(e) => onValueChange(e.target.value)}
          />
        </label>
      </InputGroupAddon>
      <InputGroupAddon align="inline-end">
        <Icon name="chevron-down" />
      </InputGroupAddon>
    </InputGroup>
  )
}

export { ColorInput }
