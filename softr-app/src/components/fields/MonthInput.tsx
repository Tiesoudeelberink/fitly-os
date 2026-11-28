import { useRef, useState } from 'react'
import { formatDate, useFormatting } from '@softr/sdk'
import type { Formatting } from '@softr/sdk'
import { CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#/components/ui/input-group.tsx'
import { Popover, PopoverContent } from '#/components/ui/popover.tsx'
import { todayIn } from '#/lib/today.ts'
import { useBlurOnClose } from './blur-on-close.ts'

/**
 * A month of a year with no day, such as a report's period. The value is 'yyyy-MM', as in
 * `<input type="month">`, or '' when empty. A date-only field keeps it as the month's first day, so the
 * form converts both ways.
 *
 * It shows the month's name and the year, in the app's language. The input does not take typed text. A
 * click on it opens the twelve months of a year, with arrows to the year before and after. A click on a
 * month picks it and closes the popover.
 */
export function MonthInput({
  id,
  value,
  onChange,
  onBlur,
  placeholder = 'Pick a month',
  labels,
  disabled,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  placeholder?: string
  /** Screen reader only. */
  labels?: { clear?: string; previousYear?: string; nextYear?: string }
  disabled?: boolean
  className?: string
  'aria-invalid'?: boolean
}) {
  const formatting = useFormatting()
  const picked = MONTH.test(value) ? value : ''
  const thisMonth = todayIn(formatting.timeZone).day.slice(0, 7)
  // The month that takes the focus on open, and the year the popover shows: each open starts on the
  // picked month, or this month.
  const [start, setStart] = useState(picked || thisMonth)
  const [year, setYear] = useState(Number(start.slice(0, 4)))
  const [open, setOpen] = useState(false)
  const startButton = useRef<HTMLButtonElement>(null)
  const group = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const label = { clear: 'Clear', previousYear: 'Previous year', nextYear: 'Next year', ...labels }
  const blurAfterRender = useBlurOnClose(open, onBlur)

  function show() {
    const month = picked || thisMonth
    setStart(month)
    setYear(Number(month.slice(0, 4)))
    setOpen(true)
  }

  return (
    <InputGroup ref={group} data-kit="month-input" className={className}>
      <InputGroupInput
        ref={input}
        id={id}
        role="combobox"
        readOnly
        value={picked === '' ? '' : monthName(picked, formatting, { month: 'long', year: 'numeric' })}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={invalid}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="cursor-pointer"
        onClick={show}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'Enter') {
            event.preventDefault()
            show()
          }
        }}
      />
      {value === '' || disabled ? null : (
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
          if (!disabled) show()
        }}
      >
        <CalendarIcon />
      </InputGroupAddon>
      <Popover open={open} onOpenChange={setOpen}>
        {/* Anchored to the whole field, so the months line up with its left edge. */}
        <PopoverContent anchor={group} className="w-64" align="start" initialFocus={startButton}>
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon-sm" aria-label={label.previousYear} onClick={() => setYear(year - 1)}>
              <ChevronLeft className="[[dir=rtl]_&]:rotate-180" />
            </Button>
            <span className="font-medium" aria-live="polite">
              {monthName(`${year}-01`, formatting, { year: 'numeric' })}
            </span>
            <Button variant="ghost" size="icon-sm" aria-label={label.nextYear} onClick={() => setYear(year + 1)}>
              <ChevronRight className="[[dir=rtl]_&]:rotate-180" />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {MONTHS.map(number => {
              const month = `${year}-${number}`
              return (
                <Button
                  key={month}
                  ref={month === start ? startButton : undefined}
                  variant={month === picked ? 'default' : month === thisMonth ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-current={month === picked ? 'date' : undefined}
                  onClick={() => {
                    onChange(month)
                    setOpen(false)
                  }}
                >
                  {monthName(month, formatting, { month: 'short' })}
                </Button>
              )
            })}
          </div>
        </PopoverContent>
      </Popover>
    </InputGroup>
  )
}

const MONTH = /^\d{4}-\d{2}$/

const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']

function monthName(month: string, formatting: Formatting, parts: { month?: 'long' | 'short'; year?: 'numeric' }): string {
  return formatDate(`${month}-01`, formatting, { parts })
}
