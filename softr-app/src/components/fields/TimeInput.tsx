import { useRef } from 'react'
import { Clock } from 'lucide-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group.tsx'

/**
 * A time of day with no date. The value is 'HH:mm:ss', or null when empty.
 *
 * A form or a drawer that saves the value saves it on blur, not on change: the browser fires a change
 * for each part of the time that is typed, so a save on change keeps only the first digit.
 */
export function TimeInput({
  id,
  value,
  onChange,
  onBlur,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: string | null
  onChange: (value: string | null) => void
  onBlur?: () => void
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  // Seconds only show in the picker, and in the value, when the stored time actually has them.
  const hasSeconds = value !== null && !value.endsWith(':00')
  return (
    <InputGroup data-kit="time-input" className={className}>
      <InputGroupInput
        ref={input}
        id={id}
        type="time"
        // The icon at the start opens the picker, so the browser's own icon at the end goes.
        className="[&::-webkit-calendar-picker-indicator]:hidden"
        step={hasSeconds ? 1 : undefined}
        value={value === null ? '' : hasSeconds ? value : value.slice(0, 5)}
        disabled={disabled}
        aria-invalid={invalid}
        onChange={event => {
          const next = event.target.value
          onChange(next === '' ? null : next.length === 5 ? `${next}:00` : next)
        }}
        onBlur={onBlur}
      />
      {/* The icon is not a button of its own: a click on it opens the picker, as the browser's icon does. */}
      <InputGroupAddon
        align="inline-start"
        className={disabled ? undefined : 'cursor-pointer'}
        onClick={() => {
          if (disabled) return
          input.current?.focus()
          try {
            input.current?.showPicker()
          } catch {
            // A cross-origin frame, such as the Studio preview, does not allow the picker. The focused
            // input still takes a typed time.
          }
        }}
      >
        <Clock />
      </InputGroupAddon>
    </InputGroup>
  )
}
