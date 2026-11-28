import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Star } from 'lucide-react'
import { cn } from '#/lib/utils.ts'

/**
 * Icons from 1 to `max`, stars unless `icon` says otherwise. Clicking the current value clears it.
 * Hovering an icon previews that score. Like a radio group, one icon takes the Tab stop, and the arrow
 * keys change the score.
 */
export function RatingInput({
  id,
  value,
  onChange,
  onBlur,
  max,
  half = false,
  icon = <Star />,
  color,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: number | null
  onChange: (value: number | null) => void
  onBlur?: () => void
  max: number
  /** Half steps, such as 3.5. The form's schema and the stored field must take a decimal. */
  half?: boolean
  /** A set step shows it filled, so use an icon with a closed shape. */
  icon?: ReactNode
  /** A theme token, such as `var(--warning)`. The brand colour by default. */
  color?: string
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const unit = half ? 0.5 : 1
  const steps = Array.from({ length: max / unit }, (_, index) => (index + 1) * unit)
  const [hovered, setHovered] = useState<number | null>(null)
  const buttons = useRef<Array<HTMLButtonElement | null>>([])
  const shown = hovered ?? value

  function step(by: number) {
    const next = Math.min(max, Math.max(unit, (value ?? 0) + by * unit))
    onChange(next)
    buttons.current[next / unit - 1]?.focus()
  }

  return (
    <div
      data-kit="rating-input"
      id={id}
      role="radiogroup"
      aria-invalid={invalid}
      // A set step takes the group's colour: the brand colour, or `color`.
      className={cn('flex flex-wrap text-primary', className)}
      style={color === undefined ? undefined : { color }}
      onBlur={onBlur}
      onMouseLeave={() => setHovered(null)}
      onKeyDown={event => {
        if (disabled) return
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]
        if (by === undefined) return
        event.preventDefault()
        step(by)
      }}
    >
      {steps.map((rating, index) => {
        // With half steps, each icon is two buttons: the first shows its left half, the second its right half.
        const second = half && Number.isInteger(rating)
        const filled = shown !== null && rating <= shown
        // A preview past the saved score is outlined, not filled, so it reads as not yet picked.
        const preview = hovered !== null && rating <= hovered && (value === null || rating > value)
        return (
          <button
            key={rating}
            ref={button => {
              buttons.current[index] = button
            }}
            type="button"
            role="radio"
            aria-checked={value === rating}
            aria-label={`${rating} of ${max}`}
            tabIndex={rating === (value ?? unit) ? 0 : -1}
            disabled={disabled}
            className={cn(
              'flex rounded-sm py-0.5 text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-5',
              half ? (second ? 'pe-0.5' : 'ps-0.5') : 'px-0.5',
              filled && 'text-inherit [&_svg]:fill-current',
              preview && 'text-inherit [&_svg]:fill-none',
            )}
            onMouseEnter={() => {
              if (!disabled) setHovered(rating)
            }}
            onClick={() => onChange(value === rating ? null : rating)}
          >
            {/* A half is as wide as half the icon. The second half moves the icon back by that width. */}
            <span className={cn('flex [&_svg]:shrink-0', half && 'w-2.5 overflow-hidden', second && '[&_svg]:-ms-2.5')}>{icon}</span>
          </button>
        )
      })}
    </div>
  )
}
