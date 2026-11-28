import { useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { formatDate, useFormatting } from '@softr/sdk'
import { CalendarIcon, X } from 'lucide-react'
import { Calendar } from '#/components/ui/calendar.tsx'
import { weekStartOf } from '#/components/kit/calendar-dates.ts'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#/components/ui/input-group.tsx'
import { Popover, PopoverContent } from '#/components/ui/popover.tsx'
import { useBlurOnClose } from './blur-on-close.ts'
import { calendarNames } from './calendar-options.ts'
import type { CalendarOptions } from './calendar-options.ts'

/** The first and the last day of a range, each 'yyyy-MM-dd', with both included. */
export type DateRange = { from: string; to: string }

/**
 * A range of calendar dates with no time, such as the first and the last day of a trip. The value is
 * null when empty. It shows in the app's date format.
 *
 * The input does not take typed text. A click on it opens a calendar. The first click on a day marks
 * one end. The second click names the other end, in either direction, and closes the calendar. The
 * same day twice is a range of one day.
 */
export function DateRangeInput({
  id,
  value,
  onChange,
  onBlur,
  calendar,
  placeholder = 'Pick a date range',
  labels,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: DateRange | null
  onChange: (value: DateRange | null) => void
  onBlur?: () => void
  /** The input sets the mode, the picked days and the week start itself. */
  calendar?: CalendarOptions
  placeholder?: string
  labels?: {
    /** Screen reader only. */
    clear?: string
  }
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const [open, setOpen] = useState(false)
  // The first day picked on the calendar, until the second click names the other end.
  const [start, setStart] = useState<Date | null>(null)
  const group = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const formatting = useFormatting()
  const label = { clear: 'Clear', ...labels }
  const blurAfterRender = useBlurOnClose(open, onBlur)
  const text = (date: string) => formatDate(date, formatting, { dateStyle: 'medium' })

  function close() {
    setOpen(false)
    setStart(null)
  }

  return (
    <InputGroup ref={group} data-kit="date-range-input" className={className}>
      <InputGroupInput
        ref={input}
        id={id}
        role="combobox"
        readOnly
        value={value === null ? '' : value.from === value.to ? text(value.from) : `${text(value.from)} – ${text(value.to)}`}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="cursor-pointer"
        onClick={() => setOpen(true)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'Enter') {
            event.preventDefault()
            setOpen(true)
          }
        }}
      />
      {value === null || disabled ? null : (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={label.clear}
            onClick={() => {
              onChange(null)
              blurAfterRender()
              // The button goes with the value, so the focus moves back to the field.
              input.current?.focus()
            }}
          >
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      )}
      {/* The icon is not a button of its own: a click on it opens the popover, as a click on the input does. */}
      <InputGroupAddon
        align="inline-start"
        className={disabled ? undefined : 'cursor-pointer'}
        onClick={() => {
          if (!disabled) setOpen(true)
        }}
      >
        <CalendarIcon />
      </InputGroupAddon>
      <Popover
        open={open}
        onOpenChange={next => {
          if (next) setOpen(true)
          else close()
        }}
      >
        {/* Anchored to the whole field, so the calendar lines up with its left edge. */}
        <PopoverContent anchor={group} className="w-auto p-0" align="start">
          <Calendar
            formatters={calendarNames(formatting.dateLocale)}
            {...calendar}
            mode="range"
            weekStartsOn={weekStartOf(formatting)}
            selected={
              start !== null
                ? { from: start, to: undefined }
                : value === null
                  ? undefined
                  : { from: parseISO(value.from), to: parseISO(value.to) }
            }
            defaultMonth={value === null ? calendar?.defaultMonth : parseISO(value.from)}
            onDayClick={clicked => {
              if (start === null) return setStart(clicked)
              const [first, last] = clicked < start ? [clicked, start] : [start, clicked]
              onChange({ from: format(first, 'yyyy-MM-dd'), to: format(last, 'yyyy-MM-dd') })
              close()
            }}
          />
        </PopoverContent>
      </Popover>
    </InputGroup>
  )
}
