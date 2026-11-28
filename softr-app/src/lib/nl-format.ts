/** Dutch notation for the accounts and week pages: € 1.234,56. Unknown is '–', never 0. */

const EURO = new Intl.NumberFormat('nl-NL', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const WHOLE = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 })
const DEC = new Intl.NumberFormat('nl-NL', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export const DASH = '–'

export function euro(v: number | null | undefined): string {
  return v === null || v === undefined ? DASH : EURO.format(v)
}

export function whole(v: number | null | undefined): string {
  return v === null || v === undefined ? DASH : WHOLE.format(v)
}

export function pct(v: number | null | undefined, decimals = false): string {
  if (v === null || v === undefined) return DASH
  const t = decimals ? DEC.format(v) : WHOLE.format(v)
  return `${v > 0 ? '+' : ''}${t}%`
}

export function plainPct(v: number | null | undefined): string {
  return v === null || v === undefined ? DASH : `${DEC.format(v)}%`
}

/** 2026-11-27T10:00:00Z as 27-11-2026 10:00, in Amsterdam time. */
export function stamp(v: string | null | undefined): string {
  if (v === null || v === undefined || v === '') return DASH
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return DASH
  return new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Amsterdam',
  }).format(d)
}

/** The change from one figure to another in percent, null when either is unknown or the old one is 0. */
export function change(
  now: number | null,
  before: number | null,
): number | null {
  if (now === null || before === null || before === 0) return null
  return ((now - before) / before) * 100
}
