import { formatDate } from '@softr/sdk'
import type { Formatting } from '@softr/sdk'
import { dayIn } from '#/lib/today.ts'

/**
 * What a dashboard's loader does with the datasource's answers before the page draws them: a rate from two
 * counts, groups in their field's own choice order and colours, a pivot for a stacked bar. Pure, so a
 * server function can call it.
 */

/** The share one count is of another, 0 when there is nothing to be a share of. */
export function rate(of: number, over: number): number {
  return over === 0 ? 0 : of / over
}

/** A group column as its label: a choice or a person reads as its label, nothing as `empty`, such as "No assignee". */
export function labelOf(
  value: string | number | boolean | null,
  empty = '—',
): string {
  return value === null ? empty : String(value)
}

/** The day, the Monday of the week, or the month a date falls in, as the datasource names that bucket. */
function bucketOf(date: string, bucket: 'day' | 'week' | 'month'): string {
  if (bucket === 'month') return date.slice(0, 7)
  const day = new Date(`${date.slice(0, 10)}T00:00:00Z`)
  if (bucket === 'week')
    day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}

/** The bucket after this one. */
function nextBucket(key: string, bucket: 'day' | 'week' | 'month'): string {
  if (bucket === 'month') {
    const [year = 0, month = 0] = key.split('-').map(Number)
    return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7)
  }
  const day = new Date(`${key}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + (bucket === 'week' ? 7 : 1))
  return day.toISOString().slice(0, 10)
}

/**
 * The lines of a trend as one row per day, week or month, each line's value under `v0`, `v1`… and 0 where
 * a line has none, so an empty week reads as zero and not as a slope. The rows run from the first whole
 * bucket of the window, or the first bucket with data, to today or the last bucket with data. A window
 * that starts inside a week or a month holds only part of it, which would read as a low start, so that
 * bucket is left out. A record with no date is left out too, since it has no place on the line. The
 * bucket today falls in has `current: 1`: it is not over.
 */
export function fillBuckets(
  lines: Array<
    Array<{ x: string | number | boolean | null; v: number | null }>
  >,
  bucket: 'day' | 'week' | 'month',
  from: string | undefined,
  today: string,
): Array<Record<string, string | number>> {
  // Rows that fall in one bucket add up. The datasource can answer a week of a timestamp field with a row per
  // timestamp, so a bucket may arrive in parts.
  const values = lines.map((rows) => {
    const sums = new Map<string, number>()
    for (const row of rows) {
      if (typeof row.x !== 'string') continue
      const key = bucketOf(row.x, bucket)
      sums.set(key, (sums.get(key) ?? 0) + (row.v ?? 0))
    }
    return sums
  })
  const keys = values.flatMap((map) => [...map.keys()]).sort()
  const [earliest] = keys
  if (earliest === undefined) return []
  const last = [bucketOf(today, bucket), ...keys].sort().at(-1) ?? earliest
  const now = bucketOf(today, bucket)
  let key = from === undefined ? earliest : bucketOf(from, bucket)
  const start = bucket === 'month' ? `${key}-01` : key
  // A window that starts inside a bucket skips that bucket, which holds only part of it. The current bucket
  // stays, as a window inside it has no other.
  if (from !== undefined && start !== from.slice(0, 10) && key < now)
    key = nextBucket(key, bucket)
  const rows: Array<Record<string, string | number>> = []
  while (key <= last) {
    const row: Record<string, string | number> = {
      x: key,
      ...(key === now ? { current: 1 } : {}),
    }
    values.forEach((map, index) => {
      row[`v${index}`] = map.get(key) ?? 0
    })
    rows.push(row)
    key = nextBucket(key, bucket)
  }
  return rows
}

/** The theme's chart colours, in turn, for a series or a group that has no colour of its own. */
export const BAR_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

export type Choice = { label: string; color: string | null }

/** A choice's own colour, by its label, as the field holds it now; null for a label the field no longer has. */
export function toneOf(choices: Choice[], label: string): string | null {
  return choices.find((choice) => choice.label === label)?.color ?? null
}

/** The groups in the field's own choice order, each in its choice's colour, so a chart reads as the work flows. */
export function byChoices(
  rows: Array<{ x: string; v: number }>,
  choices: Choice[],
): Array<{ x: string; v: number; c: string | null }> {
  const order = new Map(choices.map((choice, index) => [choice.label, index]))
  return rows
    .map((row) => ({ ...row, c: toneOf(choices, row.x) }))
    .sort(
      (a, b) =>
        (order.get(a.x) ?? choices.length) - (order.get(b.x) ?? choices.length),
    )
}

/** Each series in its choice's colour, by label. */
export function toneMap(choices: Choice[]): Record<string, string | null> {
  return Object.fromEntries(
    choices.map((choice) => [choice.label, choice.color]),
  )
}

export type RankPart = { s: string; v: number; c: string | null }

/** Rows of group, series and value into one row per group, largest total first, each with its parts in the series' colours. */
export function rankSplit(
  rows: Array<{ x: string; s: string; v: number }>,
  choices: Choice[],
): Array<{ x: string; v: number; parts: RankPart[] }> {
  const byX = new Map<string, { x: string; v: number; parts: RankPart[] }>()
  for (const row of rows) {
    const entry = byX.get(row.x) ?? { x: row.x, v: 0, parts: [] }
    entry.v += row.v
    entry.parts.push({ s: row.s, v: row.v, c: toneOf(choices, row.s) })
    byX.set(row.x, entry)
  }
  return [...byX.values()].sort((a, b) => b.v - a.v)
}

/**
 * A date close to now in words, in the app's language. A timestamp less than a day away reads in minutes or
 * hours, as "25m ago" or "4h ago". Any other date within a week reads in days, as "Yesterday" or "In 3 days".
 * A date more than a week away reads as the date itself. Days count in the app's time zone, or in UTC
 * while it is not known.
 */
export function relativeTime(
  value: unknown,
  now: string,
  formatting: Formatting,
): string {
  if (typeof value !== 'string' || value === '') return ''
  const minutes = Math.round((Date.parse(value) - Date.parse(now)) / 60_000)
  // A date alone has no time of day, so only a timestamp reads in hours.
  if (value.length > 10 && Math.abs(minutes) < 24 * 60) {
    const narrow = new Intl.RelativeTimeFormat(formatting.dateLocale, {
      numeric: 'auto',
      style: 'narrow',
    })
    const words =
      minutes === 0
        ? narrow.format(0, 'second')
        : Math.abs(minutes) < 60
          ? narrow.format(minutes, 'minute')
          : narrow.format(Math.round(minutes / 60), 'hour')
    return capitalize(words, formatting)
  }
  if (Number.isNaN(Date.parse(value))) return ''
  const day = dayIn(value, formatting.timeZone)
  const days = Math.round(
    (Date.parse(day) - Date.parse(dayIn(now, formatting.timeZone))) /
      86_400_000,
  )
  if (Math.abs(days) > 7)
    return formatDate(day, formatting, { dateStyle: 'medium' })
  const words = new Intl.RelativeTimeFormat(formatting.dateLocale, {
    numeric: 'auto',
  }).format(days, 'day')
  return capitalize(words, formatting)
}

function capitalize(words: string, formatting: Formatting): string {
  return (
    words.charAt(0).toLocaleUpperCase(formatting.dateLocale) + words.slice(1)
  )
}

/**
 * Rows of x, series and value, as a chart answers, into one row per x with a key per series, as a stacked bar
 * reads. Rows with the same x and series add up. Over a date `bucket`, each date joins its bucket first: the
 * datasource can answer a week of a timestamp field with a row per timestamp.
 */
export function pivot(
  rows: Array<{ x: string; s: string; v: number }>,
  bucket?: 'day' | 'week' | 'month',
): {
  rows: Array<Record<string, string | number>>
  series: string[]
} {
  const series = [...new Set(rows.map((row) => row.s))]
  const byX = new Map<string, Record<string, string | number>>()
  for (const row of rows) {
    // "No date" and other labels stay as they are.
    const x =
      bucket !== undefined && /^\d{4}-/.test(row.x)
        ? bucketOf(row.x, bucket)
        : row.x
    const entry = byX.get(x) ?? { x }
    entry[row.s] = Number(entry[row.s] ?? 0) + row.v
    byX.set(x, entry)
  }
  return { rows: [...byX.values()], series }
}
