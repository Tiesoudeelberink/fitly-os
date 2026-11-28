import type { Formatting } from '@softr/sdk'

type Part = 'day' | 'month' | 'year'

/** Where the day, the month and the year sit in each fixed date format of the app. FRIENDLY names the month. */
const FIXED_ORDER: Partial<Record<string, Part[]>> = {
  'DD-MM-YYYY': ['day', 'month', 'year'],
  'MM-DD-YYYY': ['month', 'day', 'year'],
  'YYYY-MM-DD': ['year', 'month', 'day'],
}

/**
 * Reads a typed date and gives it as 'yyyy-MM-dd', or null when the text is not a whole date.
 *
 * It reads three numbers in the order the app shows dates in: its fixed format, or else the locale's. A
 * year of four digits first reads as year, month, day in any locale. A month can also be a name in the
 * app's locale or in English, so the text the field shows reads back ("5 janv. 2026", "Jan 5th, 2026").
 * A two-digit year is in this century.
 *
 * Other words are skipped, so the words a locale puts around a date read too: "5 de jan. de 2026",
 * "5 янв. 2026 г.", "2026年1月5日", "Jan 5th, 2026".
 *
 * It never guesses. Text that fits none of these, or names a day that does not exist, is no date.
 */
export function parseDay(text: string, formatting: Pick<Formatting, 'dateLocale' | 'fixedDate'>): string | null {
  const parts = (text.toLowerCase().match(/\d+|[\p{L}\p{M}]+/gu) ?? []).filter(
    part => /^\d+$/.test(part) || monthNamed(part, formatting.dateLocale) !== null,
  )
  if (parts.length !== 3) return null

  const named = parts.map(part => monthNamed(part, formatting.dateLocale))
  const at = named.findIndex(month => month !== null)
  let found: Record<Part, string | undefined>
  if (at === -1) {
    const order = parts[0]?.length === 4 ? ['year', 'month', 'day'] : orderOf(formatting)
    found = { day: parts[order.indexOf('day')], month: parts[order.indexOf('month')], year: parts[order.indexOf('year')] }
  } else {
    // Beside a month name, the year is the number with more than two digits, or else the last one.
    const [first = '', second = ''] = parts.filter((_, index) => index !== at)
    const [day, year] = first.length > 2 ? [second, first] : [first, second]
    found = { day, month: String(named[at]), year }
  }

  const { day = '', month = '', year = '' } = found
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^(\d{2}|\d{4})$/.test(year)) return null
  const y = Number(year.length === 2 ? `20${year}` : year)
  const date = new Date(Date.UTC(y, Number(month) - 1, Number(day)))
  // A day past the month's end rolls over into the next month, so it no longer matches what was typed.
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null
  return date.toISOString().slice(0, 10)
}

/** The order of the day, the month and the year in a numeric date, as the app shows one. */
function orderOf(formatting: Pick<Formatting, 'dateLocale' | 'fixedDate'>): Part[] {
  const fixed = formatting.fixedDate === null ? undefined : FIXED_ORDER[formatting.fixedDate.format]
  if (fixed !== undefined) return fixed
  return new Intl.DateTimeFormat(formatting.dateLocale, { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' })
    .formatToParts(new Date(Date.UTC(2026, 0, 5)))
    .flatMap(part => (part.type === 'day' || part.type === 'month' || part.type === 'year' ? [part.type] : []))
}

/** The month a word names, 1 to 12, in `locale` or in English: its full or short name, or the start of the full one. */
function monthNamed(word: string, locale: string): number | null {
  if (/^\d+$/.test(word)) return null
  for (const names of [monthNames(locale), monthNames('en')]) {
    const index = names.findIndex(([full = '', short = '']) => word === short || (word.length >= 3 && full.startsWith(word)))
    if (index !== -1) return index + 1
  }
  return null
}

const NAMES = new Map<string, string[][]>()

/**
 * Each month's full and short name in `locale`, as the word a date shows it in: "мая", not "май", and
 * "gen" from "de gen.". It is in lower case and without dots, as the words of typed text are.
 */
function monthNames(locale: string): string[][] {
  const known = NAMES.get(locale)
  if (known !== undefined) return known
  const names = Array.from({ length: 12 }, (_, month) =>
    (['long', 'short'] as const).map(style => {
      const parts = new Intl.DateTimeFormat(locale, { day: 'numeric', month: style, year: 'numeric', timeZone: 'UTC' })
        .formatToParts(new Date(Date.UTC(2026, month, 15)))
      const at = parts.findIndex(part => part.type === 'month')
      // Some locales join a letter to the month's word, as Hebrew does with "ב" in "בינו׳".
      const joined = parts[at - 1]?.value.match(/[\p{L}\p{M}]*$/u)?.[0] ?? ''
      const shown = `${joined}${parts[at]?.value ?? ''}`.toLowerCase().replace(/\./g, '')
      return (shown.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).at(-1) ?? ''
    }),
  )
  NAMES.set(locale, names)
  return names
}

/**
 * Reads a typed time, with or without minutes, on a 24-hour or a 12-hour clock: "14:37", "1437",
 * "2:37 pm", "9". It returns 'HH:mm', or undefined for text that is not a time.
 */
export function parseTime(text: string): string | undefined {
  const match = /^(\d{1,2})(?::?(\d{2}))?\s*(?:([ap])\.?m?\.?)?$/i.exec(text.trim())
  if (match === null) return undefined
  const [, hourText, minuteText = '0', half] = match
  let hours = Number(hourText)
  const minutes = Number(minuteText)
  if (half !== undefined) {
    if (hours < 1 || hours > 12) return undefined
    hours = (hours % 12) + (half.toLowerCase() === 'p' ? 12 : 0)
  }
  if (hours > 23 || minutes > 59) return undefined
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}
