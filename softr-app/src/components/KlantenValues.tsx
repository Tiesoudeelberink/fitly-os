import { formatDateTime, formatNumber, useFormatting } from '@softr/sdk'
import { LocaleText } from '#/components/kit/locale-text.tsx'

/**
 * How a klanten page writes a figure that may be unknown. An empty number or date is unknown: it reads
 * N/B in the muted colour, never 0 and never a dash. A real 0 reads 0.
 */

/** Unknown: not available. */
export function NB() {
  return <span className="text-muted-foreground">N/B</span>
}

/** A number, with its decimals and an optional prefix or suffix; N/B when it is unknown. */
export function Num({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
}: {
  value: number | null | undefined
  decimals?: number
  prefix?: string
  suffix?: string
}) {
  const formatting = useFormatting()
  if (value === null || value === undefined) return <NB />
  return (
    <span className="tabular-nums">
      {prefix +
        formatNumber(value, formatting, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }) +
        suffix}
    </span>
  )
}

/** An amount in euro, without decimals unless asked for; N/B when it is unknown. */
export function Euro({
  value,
  decimals = 0,
}: {
  value: number | null | undefined
  decimals?: number
}) {
  return <Num value={value} decimals={decimals} prefix="€" />
}

/** A date as the visitor reads it; N/B when it is unknown. */
export function DateOrNB({ value }: { value: string | null | undefined }) {
  const formatting = useFormatting()
  if (value === null || value === undefined || value === '') return <NB />
  return (
    <LocaleText>
      {formatDateTime(value, formatting, { dateStyle: 'medium' })}
    </LocaleText>
  )
}

/** A text, N/B when it is empty. */
export function TextOrNB({ value }: { value: string | null | undefined }) {
  if (value === null || value === undefined || value.trim() === '')
    return <NB />
  return <>{value}</>
}

/** The line under a page header that shows synced figures: where they come from and how recent they are. */
export function BronLine({ date }: { date: string | null | undefined }) {
  return (
    <p className="text-xs text-muted-foreground">
      Bron: FITLY OS (Meta + GoHighLevel) · data t/m <DateOrNB value={date} />
    </p>
  )
}
