import { useEffect, useMemo, useState } from 'react'
import { useFormatting } from '@softr/sdk'
import { zonedParts } from '#/components/fields/field-values.ts'

/**
 * Today, and the dates that count from it, in the app's time zone: the zone the app shows dates in. So a
 * due date the app shows as today is never overdue, and every view agrees on the same record near midnight.
 *
 * A null zone, as on a visitor's first page load before the browser reports one, reads as UTC.
 */

/** Today in a time zone: its calendar day, and the zone a date and time is read in. */
export type Today = { day: string; zone: string }

const DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * The calendar day of a value, as 'yyyy-MM-dd'. A date alone is the same day in every zone. A date and
 * time falls on the day it has in `zone`.
 */
export function dayIn(value: string | Date, zone: string | null): string {
  if (typeof value === 'string' && DAY.test(value)) return value
  return zonedParts(new Date(value).toISOString(), zone ?? 'UTC').date
}

/** Today in `zone`, such as `context.formatting.timeZone` on the server. */
export function todayIn(zone: string | null): Today {
  const known = zone ?? 'UTC'
  return { day: dayIn(new Date(), known), zone: known }
}

/** True when a due date is before today and the record is not done. A value that is not a date is never overdue. */
export function isOverdue(
  value: string | null | undefined,
  today: Today | null,
  done: boolean,
): boolean {
  if (
    today === null ||
    done ||
    value === null ||
    value === undefined ||
    Number.isNaN(Date.parse(value))
  )
    return false
  return dayIn(value, today.zone) < today.day
}

/** How many whole days a date is past `today`, a day in `zone`. 0 when it is not past, or there is none. */
export function daysLate(
  value: unknown,
  today: string,
  zone: string | null,
): number {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) return 0
  return Math.max(
    0,
    Math.round(
      (Date.parse(today) - Date.parse(dayIn(value, zone))) / 86_400_000,
    ),
  )
}

/**
 * Today in the app's time zone, null until mounted, so the server and the browser render the same page.
 * With the app setting "Local", the zone is the visitor's, which the browser reports on mount.
 */
export function useToday(): Today | null {
  const { timeZone } = useFormatting()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return useMemo(
    () => (mounted && timeZone !== null ? todayIn(timeZone) : null),
    [mounted, timeZone],
  )
}
