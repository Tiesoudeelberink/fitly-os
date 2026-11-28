import type { ComponentProps } from 'react'
import { parseISO } from 'date-fns'
import { dateMatchModifiers } from 'react-day-picker'
import type { Calendar } from '#/components/ui/calendar.tsx'

/**
 * The calendar's own options a page may set on a date input, such as `captionLayout: 'dropdown'` for a
 * month and year menu, `numberOfMonths: 2`, or `disabled` days. The input owns the rest: the mode, the
 * picked days, the clicks and the first day of the week.
 */
export type CalendarOptions = Omit<
  ComponentProps<typeof Calendar>,
  'mode' | 'selected' | 'onSelect' | 'onDayClick' | 'required' | 'weekStartsOn'
>

/** True when the page's `disabled` days rule out a day ('yyyy-MM-dd'), so typing or Today cannot pick it either. */
export function isBlocked(day: string, calendar: CalendarOptions | undefined): boolean {
  return calendar?.disabled !== undefined && dateMatchModifiers(parseISO(day), calendar.disabled)
}

const NAMES = new Map<string, CalendarOptions['formatters']>()

/**
 * The month and weekday names a calendar shows, in the app's locale. The calendar alone names them in
 * English. A weekday is one or two letters, so the widest locale still fits its column.
 */
export function calendarNames(dateLocale: string): CalendarOptions['formatters'] {
  const known = NAMES.get(dateLocale)
  if (known !== undefined) return known
  const caption = new Intl.DateTimeFormat(dateLocale, { month: 'long', year: 'numeric' })
  const month = new Intl.DateTimeFormat(dateLocale, { month: 'short' })
  const weekday = new Intl.DateTimeFormat(dateLocale, { weekday: 'narrow' })
  const names: CalendarOptions['formatters'] = {
    formatCaption: date => caption.format(date),
    formatMonthDropdown: date => month.format(date),
    formatWeekdayName: date => weekday.format(date),
  }
  NAMES.set(dateLocale, names)
  return names
}
