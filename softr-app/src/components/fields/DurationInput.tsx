import { Fragment } from 'react'
import { InputGroup, InputGroupInput, InputGroupText } from '#/components/ui/input-group.tsx'
import { joinDuration, splitDuration } from './field-values.ts'
import type { DurationUnit } from './field-values.ts'

const UNIT_NAMES: Record<DurationUnit, string> = { d: 'days', h: 'hours', m: 'minutes', s: 'seconds', ms: 'milliseconds' }

/**
 * A duration as one input group holding a small number field per unit the field shows: `1 h 30 m`. The value is
 * milliseconds, as the datasource stores it, and null when every field is empty. A unit typed past the
 * next one up carries over, so 90 minutes reads back as 1 h 30 m.
 */
export function DurationInput({
  id,
  value,
  onChange,
  onBlur,
  units,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: number | null
  onChange: (value: number | null) => void
  onBlur?: () => void
  units: ReadonlyArray<DurationUnit>
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const parts = splitDuration(value, units)
  return (
    <InputGroup
      data-kit="duration-input"
      role="group"
      className={className}
      // Only when focus leaves the whole box, not when it moves between units.
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.()
      }}
    >
      {units.map((unit, index) => {
        const inputId = index === 0 ? id : `${id}-${unit}`
        const shown = value === null ? '' : String(parts[unit])
        return (
          <Fragment key={unit}>
            <InputGroupInput
              id={inputId}
              inputMode="numeric"
              placeholder="0"
              disabled={disabled}
              aria-invalid={invalid}
              value={shown}
              // As wide as what it holds plus its own padding, so each unit sits close to its number.
              style={{ width: `calc(${Math.max(shown.length, 1)}ch + 1.25rem)` }}
              className="flex-none text-right tabular-nums"
              onChange={event => {
                const typed = event.target.value
                // Whole numbers only: "1.5" or "1:30" would otherwise read as 15 or 130.
                if (!/^\d*$/.test(typed)) return
                const next = { ...parts, [unit]: Number(typed) }
                const allEmpty = typed === '' && units.every(other => other === unit || parts[other] === 0)
                onChange(allEmpty ? null : joinDuration(next))
              }}
            />
            <label htmlFor={inputId}>
              <InputGroupText>
                <span aria-hidden>{unit}</span>
                <span className="sr-only">{UNIT_NAMES[unit]}</span>
              </InputGroupText>
            </label>
          </Fragment>
        )
      })}
    </InputGroup>
  )
}
