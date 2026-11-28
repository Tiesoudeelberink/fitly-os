import { useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { formatDate, useFormatting } from '@softr/sdk'
import { CalendarIcon, Clock, X } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { Calendar } from '#/components/ui/calendar.tsx'
import { weekStartOf } from '#/components/kit/calendar-dates.ts'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#/components/ui/input-group.tsx'
import { Popover, PopoverContent } from '#/components/ui/popover.tsx'
import { todayIn } from '#/lib/today.ts'
import { cn } from '#/lib/utils.ts'
import { useBlurOnClose } from './blur-on-close.ts'
import { calendarNames, isBlocked } from './calendar-options.ts'
import type { CalendarOptions } from './calendar-options.ts'
import { parseTime } from './date-text.ts'
import { fromZoned, zonedParts } from './field-values.ts'

/**
 * Scrolls the list of times to the middle on its `data-show` time, as the popover opens. It sets the
 * list's own scroll, as `scrollIntoView` can move the page too.
 */
function showTime(list: HTMLDivElement | null) {
  const row = list?.querySelector<HTMLElement>(`[data-time="${list.dataset.show}"]`)
  if (list && row) list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2
}

/**
 * A date and time, picked in `timeZone` and stored as a UTC instant. The popover shows a calendar
 * beside a scrolling list of times, `minuteStep` apart, in the app's 12- or 24-hour form. The zone
 * name sits in the popover, not on the closed input. With no `timeZone`, it uses the visitor's.
 *
 * With `typedTime`, a short time input beside the date replaces the list, so the visitor can type any
 * minute. The popover then shows only the calendar, and closes on a pick. The time input shows the time
 * in the app's form. Typed text becomes the value on blur or Enter. Text that is not a time goes back to
 * the last value.
 *
 * The date does not take typed text. A click on it opens the popover.
 */
export function DateTimeInput({
  id,
  value,
  onChange,
  onBlur,
  timeZone: namedZone,
  minuteStep = 5,
  typedTime = false,
  calendar,
  placeholder = 'Pick a date and time',
  labels,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  timeZone?: string
  minuteStep?: number
  /** A typed time in place of the list, for an exact minute such as 14:37. The list is faster for a schedule. */
  typedTime?: boolean
  /** The input sets the mode, the picked day and the week start itself. */
  calendar?: CalendarOptions
  placeholder?: string
  labels?: {
    today?: string
    done?: string
    /** Screen reader only. */
    time?: string
    /** Screen reader only. */
    clear?: string
  }
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const [open, setOpen] = useState(false)
  // The text while the visitor types a time; null shows the value.
  const [timeDraft, setTimeDraft] = useState<string | null>(null)
  const group = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const formatting = useFormatting()
  const label = { today: 'Today', done: 'Done', time: 'Time', clear: 'Clear', ...labels }
  // On a first visit the server does not know the visitor's zone, so it reads in UTC until hydration.
  const timeZone = namedZone ?? formatting.timeZone ?? 'UTC'
  const parts = value === '' ? null : zonedParts(value, timeZone)
  const blurAfterRender = useBlurOnClose(open, onBlur)
  /** A time of day, 'HH:mm', in the app's 12- or 24-hour form. */
  const timeText = (time: string) => formatDate(`2000-01-01T${time}:00Z`, formatting, { parts: { hour: 'numeric', minute: '2-digit' }, timeZone: 'UTC' })
  const times = Array.from({ length: (24 * 60) / minuteStep }, (_, index) => {
    const minutes = index * minuteStep
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
    const mm = String(minutes % 60).padStart(2, '0')
    return { value: `${hh}:${mm}`, label: timeText(`${hh}:${mm}`) }
  })

  // The one time the Tab key stops on: the picked time, or the morning while empty. The first time
  // stands in when the list does not have it.
  const shown = parts?.time ?? '09:00'
  const tabStop = times.some(time => time.value === shown) ? shown : times[0]?.value
  // Today in the zone the time is picked in. A time picked before a day falls on it.
  const today = todayIn(timeZone).day
  const day = () => parts?.date ?? today

  function pick(date: string, time: string) {
    onChange(fromZoned(date, time, timeZone))
  }

  function commitTime() {
    if (timeDraft === null) return
    setTimeDraft(null)
    const typed = parseTime(timeDraft)
    if (typed !== undefined) pick(day(), typed)
  }

  const date = (
    // With a typed time, the pair of inputs is the root, and the date takes the width the time leaves.
    <InputGroup
      ref={group}
      data-kit={typedTime ? undefined : 'date-time-input'}
      className={typedTime ? 'min-w-0 flex-1' : className}
    >
      <InputGroupInput
        ref={input}
        id={id}
        role="combobox"
        readOnly
        value={
          parts === null
            ? ''
            : formatDate(parts.date, formatting, { dateStyle: 'medium' }) + (typedTime ? '' : `, ${timeText(parts.time)}`)
        }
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
      {parts === null || disabled ? null : (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={label.clear}
            onClick={() => {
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
          if (!disabled) setOpen(true)
        }}
      >
        <CalendarIcon />
      </InputGroupAddon>
      <Popover open={open} onOpenChange={setOpen}>
        {/* Anchored to the whole field, so the popover lines up with its left edge. */}
        <PopoverContent anchor={group} className="w-auto gap-0 p-0" align="start">
          <div className="flex">
            <Calendar
              // Six weeks in every month, so the popover keeps its height from month to month.
              fixedWeeks
              formatters={calendarNames(formatting.dateLocale)}
              {...calendar}
              mode="single"
              weekStartsOn={weekStartOf(formatting)}
              selected={parts === null ? undefined : parseISO(parts.date)}
              onSelect={next => {
                if (next === undefined) return
                pick(format(next, 'yyyy-MM-dd'), parts?.time ?? '09:00')
                // With a typed time, the day is the one pick in the popover, so the pick closes it.
                if (typedTime) setOpen(false)
              }}
            />
            {typedTime ? null : (
              // The list takes the calendar's height, and scrolls inside it.
              <div className="relative w-28 border-l">
                {/* It opens on the picked time, or on the morning while empty, not on midnight. */}
                <div
                  ref={showTime}
                  data-show={shown}
                  className="absolute inset-0 overflow-y-auto p-2"
                  // The arrow keys move the focus from one time to the next, as in a menu.
                  onKeyDown={event => {
                    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
                    event.preventDefault()
                    const row = document.activeElement
                    const next = event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling
                    if (next instanceof HTMLElement) next.focus()
                  }}
                >
                  {times.map(time => (
                    // The picked time is the brand button, the others ghost buttons, so the theme styles both.
                    <Button
                      key={time.value}
                      data-time={time.value}
                      variant={parts?.time === time.value ? 'default' : 'ghost'}
                      size="sm"
                      tabIndex={time.value === tabStop ? 0 : -1}
                      aria-pressed={parts?.time === time.value}
                      className="w-full justify-start"
                      onClick={() => pick(day(), time.value)}
                    >
                      {time.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {/* Under both columns, so the zone name has the popover's width and never wraps. */}
          <div className="flex items-center justify-between gap-2 border-t px-3 py-2 text-xs whitespace-nowrap text-muted-foreground">
            <span className="truncate">{timeZone.replace(/_/g, ' ')}</span>
            <span className="flex gap-1">
              {/* Today, in the zone the time is picked in, at the chosen time. It acts as a click on that day. */}
              <Button
                variant="ghost"
                size="xs"
                disabled={isBlocked(today, calendar)}
                onClick={() => {
                  pick(today, parts?.time ?? '09:00')
                  if (typedTime) setOpen(false)
                }}
              >
                {label.today}
              </Button>
              {/* A pick of a day or a time keeps the popover open, as the visitor makes both. Done closes it. */}
              {typedTime ? null : (
                <Button size="xs" onClick={() => setOpen(false)}>
                  {label.done}
                </Button>
              )}
            </span>
          </div>
        </PopoverContent>
      </Popover>
    </InputGroup>
  )
  if (!typedTime) return date
  return (
    <div data-kit="date-time-input" className={cn('flex gap-2', className)}>
      {date}
      <InputGroup className="w-28">
        <InputGroupAddon align="inline-start">
          <Clock />
        </InputGroupAddon>
        <InputGroupInput
          aria-label={label.time}
          // An example of the form the app shows a time in.
          placeholder={timeText('09:00')}
          value={timeDraft ?? (parts === null ? '' : timeText(parts.time))}
          disabled={disabled}
          aria-invalid={invalid}
          onChange={event => setTimeDraft(event.target.value)}
          // After the render, so a save on blur reads the typed time.
          onBlur={() => {
            commitTime()
            blurAfterRender()
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitTime()
            }
          }}
        />
      </InputGroup>
    </div>
  )
}
