import { useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { formatDate, useFormatting } from '@softr/sdk'
import { CalendarIcon, X } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { Calendar } from '#/components/ui/calendar.tsx'
import { weekStartOf } from '#/components/kit/calendar-dates.ts'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#/components/ui/input-group.tsx'
import { Popover, PopoverContent } from '#/components/ui/popover.tsx'
import { todayIn } from '#/lib/today.ts'
import { useBlurOnClose } from './blur-on-close.ts'
import { calendarNames, isBlocked } from './calendar-options.ts'
import type { CalendarOptions } from './calendar-options.ts'
import { parseDay } from './date-text.ts'

/**
 * A calendar date with no time. The value is 'yyyy-MM-dd', or '' when empty. It shows in the app's date
 * format. The visitor types the date or picks it in the calendar, which a click on the input opens.
 * Typed text becomes the value on blur or Enter. Text that is not a date, or a day the calendar's
 * `disabled` rules out, goes back to the last value.
 */
export function DateInput({
  id,
  value,
  onChange,
  onBlur,
  calendar,
  placeholder = 'Pick a date',
  labels,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  /** The input sets the mode, the picked day and the week start itself. */
  calendar?: CalendarOptions
  placeholder?: string
  labels?: {
    today?: string
    /** Screen reader only. */
    clear?: string
  }
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const [open, setOpen] = useState(false)
  // The text while the visitor types; null shows the value.
  const [text, setText] = useState<string | null>(null)
  const group = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  // Set on each open: true when a click on the input opened the calendar, so the focus stays in the input
  // to type, and false when the icon or a key did, so the focus moves into the calendar.
  const typing = useRef(false)
  const formatting = useFormatting()
  const label = { today: 'Today', clear: 'Clear', ...labels }
  const selected = value === '' ? undefined : parseISO(value)
  const blurAfterRender = useBlurOnClose(open, onBlur)
  const today = todayIn(formatting.timeZone).day

  function commit() {
    if (text === null) return
    setText(null)
    if (text.trim() === '') return onChange('')
    const typed = parseDay(text, formatting)
    if (typed !== null && !isBlocked(typed, calendar)) onChange(typed)
  }

  function pick(next: string) {
    onChange(next)
    setOpen(false)
  }

  function openCalendar(toType: boolean) {
    typing.current = toType
    setOpen(true)
  }

  return (
    <InputGroup ref={group} data-kit="date-input" className={className}>
      <InputGroupInput
        ref={input}
        id={id}
        role="combobox"
        value={text ?? (selected === undefined ? '' : formatDate(value, formatting, { dateStyle: 'medium' }))}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid}
        aria-haspopup="dialog"
        aria-expanded={open}
        onChange={event => setText(event.target.value)}
        onClick={() => openCalendar(true)}
        // While the calendar is open, its close calls onBlur. After the render, so a save reads the new value.
        onBlur={() => {
          commit()
          if (!open) blurAfterRender()
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
          }
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            openCalendar(false)
          }
        }}
      />
      {value === '' || disabled ? null : (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={label.clear}
            onClick={() => {
              setText(null)
              onChange('')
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
          if (!disabled) openCalendar(false)
        }}
      >
        <CalendarIcon />
      </InputGroupAddon>
      <Popover open={open} onOpenChange={setOpen}>
        {/* Anchored to the whole field, so the calendar lines up with its left edge. */}
        <PopoverContent anchor={group} className="w-auto p-0" align="start" initialFocus={() => !typing.current}>
          <Calendar
            // A new value remounts the calendar, so it shows the month of a date typed while it is open.
            key={value}
            formatters={calendarNames(formatting.dateLocale)}
            {...calendar}
            mode="single"
            weekStartsOn={weekStartOf(formatting)}
            selected={selected}
            defaultMonth={selected ?? calendar?.defaultMonth}
            onSelect={day => pick(day === undefined ? '' : format(day, 'yyyy-MM-dd'))}
          />
          <div className="border-t p-2">
            {/* Today in the app's time zone, the day the app shows as today. */}
            <Button variant="ghost" size="sm" disabled={isBlocked(today, calendar)} onClick={() => pick(today)}>
              {label.today}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </InputGroup>
  )
}
