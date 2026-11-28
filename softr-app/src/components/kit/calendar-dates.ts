import type { EventInput } from '@fullcalendar/react'
import type { Formatting } from '@softr/sdk'
import { fromZoned, zonedParts } from '#/components/fields/field-values.ts'

/**
 * Days and instants as a calendar page reads and writes them. A day is `2026-09-03`. A stored value is a
 * day or an instant, as its DATE or DATETIME field holds it. `zone` is the zone the calendar draws in.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** A day that exists, so a hand-edited link cannot send a loader to a month that does not exist. */
export function isRealDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value)
}

/**
 * Whether a stored date names a day and no time. A DATE field reads back as `2026-09-03`, a DATETIME
 * as the instant `2026-09-03T09:00:00.000Z`, and only the second carries a `T`.
 */
export function isDay(value: string): boolean {
  return !value.includes('T')
}

/**
 * The day after `day`. A stored end names the last day an entry covers, where the calendar reads an
 * all-day end as exclusive: handed over as stored, a three-day entry would draw two.
 */
export function dayAfter(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

/** The day before `day`: the last day an entry covers, from the calendar's exclusive end. */
export function dayBefore(day: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}

/** The seven days of the week `day` falls in, the week starting on `firstDay` (Sunday is 0). */
export function weekOf(day: string, firstDay: number): string[] {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() - firstDay + 7) % 7))
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(date)
    next.setUTCDate(date.getUTCDate() + index)
    return next.toISOString().slice(0, 10)
  })
}

/**
 * The first day of the week in `locale`, as the calendar counts days: Sunday is 0. Monday where the browser
 * cannot tell.
 *
 * Newer engines have getWeekInfo. Older ones have only the weekInfo getter. Both are newer than the app's
 * TypeScript lib, so they are typed here as optional.
 */
export function localeWeekStart(locale: string): number {
  const info: Intl.Locale & {
    getWeekInfo?: () => { firstDay: number }
    weekInfo?: { firstDay: number }
  } = new Intl.Locale(locale)
  return ((info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1) % 7
}

const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6] as const

/**
 * The first day of the week as a calendar counts it, Sunday as 0: the app's fixed start, or the
 * visitor's locale's when the app sets none. The app counts Monday as 1 and Sunday as 7.
 */
export function weekStartOf(
  formatting: Pick<Formatting, 'weekStart' | 'dateLocale'>,
): (typeof WEEK_DAYS)[number] {
  return (
    WEEK_DAYS[
      (formatting.weekStart ?? localeWeekStart(formatting.dateLocale)) % 7
    ] ?? 0
  )
}

/**
 * The day `date` falls on in `zone`. The calendar hands over a whole day as its midnight there, which the
 * browser's own clock may put on the day before.
 */
export function dayIn(date: Date, zone: string): string {
  return zonedParts(date.toISOString(), zone).date
}

/** A day's midnight in `zone`, as an instant. */
export function dayStart(day: string, zone: string): number {
  return Date.parse(fromZoned(day, '00:00', zone))
}

/** `14:30` for an instant, in `zone`. */
export function timeIn(value: string, zone: string): string {
  return zonedParts(value, zone).time
}

/** The moment a stored value starts: a day at its midnight in `zone`, as the calendar places it. */
export function instant(value: string, zone: string): number {
  return isDay(value) ? dayStart(value, zone) : Date.parse(value)
}

/** Where the calendar put a start, in the shape its field stores: a day, or an instant. */
export function storedStart(
  start: Date,
  startIsDay: boolean,
  zone: string,
): string {
  return startIsDay ? dayIn(start, zone) : start.toISOString()
}

/**
 * The calendar's end, back in the shape its field stores. The calendar's whole-day end is exclusive, so a
 * day field takes the day before it, the last day the entry covers.
 */
export function storedEnd(
  end: Date,
  allDay: boolean,
  endIsDay: boolean,
  zone: string,
): string {
  if (!endIsDay) return end.toISOString()
  return allDay ? dayBefore(dayIn(end, zone)) : dayIn(end, zone)
}

/** Whether an entry falls inside `from` to `to`, a stored end naming the last day it covers. */
export function overlaps(
  entry: { start: string; end: string | null },
  from: Date,
  to: Date,
  zone: string,
): boolean {
  const last = entry.end ?? entry.start
  const until = isDay(last)
    ? instant(dayAfter(last), zone) - 1
    : instant(last, zone)
  return instant(entry.start, zone) < to.getTime() && until >= from.getTime()
}

/**
 * The days an event covers, as a list draws it: from its start day to the day before an all-day end, or
 * to the day of a timed end. An end exactly at midnight is the day before's.
 */
export function daysCovered(event: EventInput, zone: string): string[] {
  const start = String(event.start)
  const first = isDay(start) ? start : dayIn(new Date(start), zone)
  const end = event.end === undefined ? null : String(event.end)
  const last =
    end === null
      ? first
      : isDay(end)
        ? dayBefore(end)
        : dayIn(new Date(Date.parse(end) - 1), zone)
  const days = [first]
  for (let day = dayAfter(first); day <= last; day = dayAfter(day))
    days.push(day)
  return days
}

/**
 * A list's events with each busy day cut to `limit`, then a "Show all" row for the rest. An entry over
 * several days always stays, since the list draws it on each of them, and takes room on every one; the
 * day's own entries fill what is left. The row's count is everything on the day.
 */
export function capListDays(
  events: EventInput[],
  limit: number,
  zone: string,
): EventInput[] {
  const byDay = new Map<
    string,
    { spans: number; singles: EventInput[]; total: number }
  >()
  const kept: EventInput[] = []
  for (const event of events) {
    const days = daysCovered(event, zone)
    if (days.length > 1) kept.push(event)
    for (const day of days) {
      const bucket = byDay.get(day) ?? { spans: 0, singles: [], total: 0 }
      bucket.total += 1
      if (days.length > 1) bucket.spans += 1
      else bucket.singles.push(event)
      byDay.set(day, bucket)
    }
  }
  for (const [day, bucket] of byDay) {
    const room = Math.max(limit - bucket.spans, 0)
    kept.push(...bucket.singles.slice(0, room))
    if (bucket.total > bucket.spans + room) {
      kept.push({
        id: `more:${day}`,
        start: day,
        allDay: true,
        title: `Show all ${bucket.total}`,
        classNames: ['cursor-pointer'],
        extendedProps: { more: bucket.total, day, order: 1 },
      })
    }
  }
  return kept
}
