import { Temporal } from 'temporal-polyfill'

/** The units a duration input can show. A DURATION field stores milliseconds whatever it shows. */
export type DurationUnit = 'd' | 'h' | 'm' | 's' | 'ms'

const UNITS: ReadonlyArray<DurationUnit> = ['d', 'h', 'm', 's', 'ms']

const MS: Record<DurationUnit, number> = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1000, ms: 1 }

/**
 * Milliseconds as the given units, largest first. A unit not shown is carried in the next one shown, so
 * 25 hours reads as 25 h without a day unit, not 1 h.
 */
export function splitDuration(ms: number | null, units: ReadonlyArray<DurationUnit>): Record<DurationUnit, number> {
  const parts: Record<DurationUnit, number> = { d: 0, h: 0, m: 0, s: 0, ms: 0 }
  let rest = Math.round(ms ?? 0)
  for (const unit of UNITS) {
    if (!units.includes(unit)) continue
    parts[unit] = Math.floor(rest / MS[unit])
    rest -= parts[unit] * MS[unit]
  }
  return parts
}

export function joinDuration(parts: Partial<Record<DurationUnit, number>>): number {
  return UNITS.reduce((sum, unit) => sum + Math.round((parts[unit] ?? 0) * MS[unit]), 0)
}

/** A UTC instant as the date and wall time it shows in `timeZone`. */
export function zonedParts(iso: string, timeZone: string): { date: string; time: string } {
  const zoned = Temporal.Instant.from(iso).toZonedDateTimeISO(timeZone)
  return { date: zoned.toPlainDate().toString(), time: zoned.toPlainTime().toString({ smallestUnit: 'minute' }) }
}

/**
 * A date and wall time in `timeZone` as a UTC instant. A time skipped by a DST change moves forward,
 * as a clock would, rather than failing the save.
 */
export function fromZoned(date: string, time: string, timeZone: string): string {
  const zoned = Temporal.PlainDate.from(date)
    .toPlainDateTime(Temporal.PlainTime.from(time))
    .toZonedDateTime(timeZone, { disambiguation: 'compatible' })
  return zoned.toInstant().toString({ smallestUnit: 'second' })
}
