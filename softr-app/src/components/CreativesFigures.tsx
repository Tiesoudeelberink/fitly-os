import { formatNumber, useFormatting } from '@softr/sdk'

/** How a creatives figure is written: money in euros, a count, or a percentage. */
export type FigureKind = 'money' | 'cpl' | 'count' | 'percent'

/**
 * A figure in Dutch notation. An empty number is unknown: it shows as a muted N/B, never 0 or a dash.
 * Percent fields hold percentage points (1.46 is 1,46%).
 */
export function Figure({
  value,
  kind,
}: {
  value: number | null
  kind: FigureKind
}) {
  const formatting = useFormatting()
  if (value === null) return <span className="text-muted-foreground">N/B</span>
  const nl = { ...formatting, numberLocale: 'nl-NL' }
  if (kind === 'percent') {
    return (
      <>
        {formatNumber(value, nl, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
        %
      </>
    )
  }
  if (kind === 'count') {
    return (
      <>
        {formatNumber(value, nl, {
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        })}
      </>
    )
  }
  const digits = kind === 'cpl' ? 2 : 0
  return (
    <>
      {formatNumber(value, nl, {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })}
    </>
  )
}
