import { formatNumber, useFormatting } from '@softr/sdk'

/**
 * How the synced figures of Resultaten and Leadmaanden are shown. An empty number is unknown, never 0:
 * it reads N/B in the muted colour. A real 0 shows as 0. Percent fields hold percentage points
 * (1.46 means 1,46%), so they are shown as they are, never scaled.
 */

export type MetricKind = 'int' | 'eur' | 'eur2' | 'pct1' | 'pct2'

type Formatting = ReturnType<typeof useFormatting>

export function metricText(
  value: number,
  kind: MetricKind,
  formatting: Formatting,
): string {
  const digits =
    kind === 'eur2' || kind === 'pct2' ? 2 : kind === 'pct1' ? 1 : 0
  const text = formatNumber(value, formatting, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  if (kind === 'eur' || kind === 'eur2') return '€' + text
  if (kind === 'pct1' || kind === 'pct2') return text + '%'
  return text
}

/** One figure: its formatted value, or a muted N/B when it is unknown. */
export function Metric({
  value,
  kind,
}: {
  value: number | null | undefined
  kind: MetricKind
}) {
  const formatting = useFormatting()
  if (value === null || value === undefined)
    return <span className="text-muted-foreground">N/B</span>
  return <>{metricText(value, kind, formatting)}</>
}

/** The plain unknown marker, for a value that is not a number. */
export function Unknown() {
  return <span className="text-muted-foreground">N/B</span>
}
