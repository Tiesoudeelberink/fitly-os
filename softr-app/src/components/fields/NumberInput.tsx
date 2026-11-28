import { useState } from 'react'
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from '#/components/ui/input-group.tsx'

/**
 * A number with an optional symbol before or after it. `scale` is for display only: a PERCENT stores
 * 0.25 and shows 25, so the input multiplies on the way in and divides on the way out.
 *
 * The text is held locally while typing, so "1." or "-" can be typed without snapping back.
 * Only digits, one decimal point or comma, and a leading minus get in. Anything else is refused.
 */
export function NumberInput({
  id,
  value,
  onChange,
  onBlur,
  precision,
  prefix,
  suffix,
  scale = 1,
  min,
  max,
  disabled,
  placeholder,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: number | null
  onChange: (value: number | null) => void
  onBlur?: () => void
  precision?: number
  prefix?: string
  suffix?: string
  scale?: number
  /** In stored units, as `value` is: for a PERCENT with `scale={100}`, 0 to 100% is min 0 and max 1. */
  min?: number
  /** In stored units, as `value` is. */
  max?: number
  disabled?: boolean
  placeholder?: string
  className?: string
  'aria-invalid'?: boolean
}) {
  const shown = value === null ? '' : String(round(value * scale, precision))
  const [text, setText] = useState(shown)
  // Follow an outside change (a reset, a loaded record) without fighting the user's own typing.
  const [last, setLast] = useState(value)
  if (value !== last) {
    setLast(value)
    setText(shown)
  }

  return (
    <InputGroup data-kit="number-input" className={className}>
      {prefix === undefined ? null : (
        <InputGroupAddon>
          <InputGroupText>{prefix}</InputGroupText>
        </InputGroupAddon>
      )}
      <InputGroupInput
        id={id}
        inputMode="decimal"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={invalid}
        min={min === undefined ? undefined : min * scale}
        max={max === undefined ? undefined : max * scale}
        onChange={event => {
          if (!NUMERIC.test(event.target.value)) return
          setText(event.target.value)
          const parsed = Number(event.target.value.replace(',', '.'))
          const next = event.target.value.trim() === '' || Number.isNaN(parsed) ? null : round(parsed / scale, precisionOf(precision, scale))
          setLast(next)
          onChange(next)
        }}
        onBlur={() => {
          // A half-typed "-" or "1." settles to the number it holds.
          setText(shown)
          onBlur?.()
        }}
      />
      {suffix === undefined ? null : (
        <InputGroupAddon align="inline-end">
          <InputGroupText>{suffix}</InputGroupText>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}

const NUMERIC = /^-?\d*[.,]?\d*$/

/** Stored precision: a percent shown with 0 decimals is stored with 2. */
function precisionOf(precision: number | undefined, scale: number): number | undefined {
  return precision === undefined ? undefined : precision + Math.round(Math.log10(scale))
}

function round(value: number, precision: number | undefined): number {
  return precision === undefined ? value : Number(value.toFixed(precision))
}
