import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  XAxis,
} from 'recharts'
import { Fragment, cloneElement, useEffect, useId, useState } from 'react'
import type { ReactElement } from 'react'
import { formatDate, useFormatting } from '@softr/sdk'
import type { DateParts } from '@softr/sdk'
import {
  chartColorVar,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '#/components/ui/chart.tsx'
import type { ChartConfig } from '#/components/ui/chart.tsx'
import { Empty, EmptyDescription } from '#/components/ui/empty.tsx'
import { Progress } from '#/components/ui/progress.tsx'
import { Person } from '#/components/kit/person.tsx'
import { BAR_COLORS } from '#/lib/figures.ts'
import type { RankPart } from '#/lib/figures.ts'
import { cn } from '#/lib/utils.ts'

/** The panels a dashboard draws its answers in, each over rows a loader shaped with `#/lib/figures.ts`. */

/** Turns off the tooltip's slide for the frame it appears in. */
const NO_SLIDE = { transition: 'none' }

/**
 * Recharts slides its tooltip from point to point, which reads well. But a tooltip that appears is placed
 * twice: first at the chart's corner, before its size is known, then at its point. With the slide on, it
 * flies in from the corner. So the slide stays off until it has been placed, then moves it between points.
 */
function useTooltipEntry() {
  const [shown, setShown] = useState(false)
  return { wrapperStyle: shown ? undefined : NO_SLIDE, setShown }
}

/** The tooltip's content, passing on what Recharts gives it, and telling the chart when the tooltip shows. */
function Entry({
  onShown,
  children,
  ...props
}: {
  onShown: (shown: boolean) => void
  children: ReactElement<object>
  active?: boolean
}) {
  useEffect(() => {
    if (props.active !== true) {
      onShown(false)
      return
    }
    // Two frames: one for Recharts to measure the tooltip, one for it to move it to its point.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => onShown(true))
    })
    return () => cancelAnimationFrame(frame)
  }, [props.active, onShown])
  return cloneElement(children, props)
}

function NoData({ className }: { className?: string }) {
  return (
    <Empty data-kit="chart-no-data" className={className}>
      <EmptyDescription>Nothing here yet.</EmptyDescription>
    </Empty>
  )
}

/**
 * One bar per row, one series per key past x, stacked when asked. A lone series carries its value on each
 * bar and keeps one colour: the axis already names each bar, and a colour per bar would repeat the colours
 * other charts use for other things.
 */
export function BarPanel({
  rows,
  series,
  labels,
  stacked,
  format,
  colors = {},
  bucket,
  className,
}: {
  rows: Array<Record<string, string | number | null>>
  series: string[]
  labels: Record<string, string>
  stacked: boolean
  format: (value: number) => string
  colors?: Record<string, string | null>
  /** Set when each bar is a date bucket, so its axis reads as dates. */
  bucket?: 'day' | 'week' | 'month'
  className?: string
}) {
  const when = useBucketDate(bucket, rows)
  const entry = useTooltipEntry()
  if (rows.length === 0) return <NoData className={className} />
  const config: ChartConfig = Object.fromEntries(
    series.map((key, index) => [
      key,
      {
        label: labels[key] ?? key,
        color: colors[key] ?? BAR_COLORS[index % BAR_COLORS.length],
      },
    ]),
  )
  return (
    <ChartContainer data-kit="bar-panel" config={config} className={cn('h-56 w-full', className)}>
      <BarChart data={rows} margin={{ top: 16, left: 4, right: 4 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="x"
          tickLine={false}
          axisLine={false}
          tickFormatter={when}
        />
        <ChartTooltip
          cursor={false}
          wrapperStyle={entry.wrapperStyle}
          content={
            <Entry onShown={entry.setShown}>
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  when(String(payload[0]?.payload?.x ?? ''))
                }
              />
            </Entry>
          }
        />
        {series.map((key) => (
          <Bar
            key={key}
            dataKey={key}
            stackId={stacked ? 'stack' : undefined}
            fill={`var(${chartColorVar(key)})`}
            radius={2}
          >
            {stacked ? null : (
              <LabelList
                dataKey={key}
                position="top"
                className="fill-foreground text-xs"
                formatter={(value: unknown) => format(Number(value))}
              />
            )}
          </Bar>
        ))}
      </BarChart>
    </ChartContainer>
  )
}

/**
 * A date bucket as the app's format reads it: a day or a week as "10 Aug", a month as "Aug", with the
 * year once the buckets span two. Text that is not a date stays as it is.
 */
function useBucketDate(
  bucket: 'day' | 'week' | 'month' | undefined,
  rows: Array<Record<string, string | number | null>>,
): (x: string) => string {
  const formatting = useFormatting()
  if (bucket === undefined) return (x) => x
  // Only a date counts toward the years: a group such as "No date" has none.
  const years = new Set(
    rows
      .map((row) => String(row.x))
      .filter((x) => /^\d{4}-/.test(x))
      .map((x) => x.slice(0, 4)),
  )
  const parts: DateParts =
    bucket === 'month'
      ? { month: 'short', ...(years.size > 1 ? { year: 'numeric' } : {}) }
      : { day: 'numeric', month: 'short' }
  // A month reads as "2026-08", which is not a day. Its first day is, so it stays in its month in every zone.
  return (x) =>
    formatDate(bucket === 'month' ? `${x}-01` : x, formatting, { parts }) || x
}

/** The colours a trend's lines take in turn, from the second chart colour. */
const LINE_COLORS = ['var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)']

/**
 * One point per date bucket for each line, the area under it washed in its colour, and a legend when there
 * is more than one line. Each bucket reads as a date in the app's format: a day or a week as "10 Aug", a
 * month as "Aug", with the year once the rows span two.
 */
export function TrendPanel({
  rows,
  lines,
  bucket,
  format = String,
  className,
}: {
  rows: Array<Record<string, string | number>>
  lines: Array<{ key: string; label: string }>
  bucket: 'day' | 'week' | 'month'
  format?: (value: number) => string
  className?: string
}) {
  // Each panel's gradients need ids of their own, and an SVG url() reads only plain characters.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const when = useBucketDate(bucket, rows)
  const entry = useTooltipEntry()
  if (rows.length === 0) return <NoData className={className} />
  const color = (index: number) => LINE_COLORS[index % LINE_COLORS.length]
  const config: ChartConfig = Object.fromEntries(
    lines.map((line, index) => [
      line.key,
      { label: line.label, color: color(index) },
    ]),
  )
  // The bucket today falls in is not over, so its segment is dashed: a half week would read as a drop. A
  // third, invisible copy of each line carries the tooltip, so the overlap point is not listed twice.
  const current = rows.findIndex((row) => row.current === 1)
  const split = current > 0
  const data = split
    ? rows.map((row, index) => ({
        ...row,
        ...Object.fromEntries(
          lines.flatMap((line) => [
            [`${line.key}Done`, index < current ? row[line.key] : null],
            [`${line.key}Now`, index >= current - 1 ? row[line.key] : null],
          ]),
        ),
      }))
    : rows
  // The last bucket that is over, against the one before it. Never the current one: a half week against a
  // whole one would almost always read as a drop.
  const last = current === -1 ? rows.length - 1 : current - 1
  const latest = rows[last]
  const before = rows[last - 1]
  const summary =
    latest === undefined || before === undefined
      ? null
      : {
          heading: `${bucket === 'week' ? 'Week of ' : ''}${when(String(latest.x))}, against the ${bucket} before`,
          values: lines.map((line, index) => {
            const value = Number(latest[line.key] ?? 0)
            const change = value - Number(before[line.key] ?? 0)
            return { ...line, index, value, change }
          }),
        }
  return (
    <div data-kit="trend-panel" className={cn('space-y-3', className)}>
      {summary && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{summary.heading}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {summary.values.map((line) => (
              <div key={line.key} className="space-y-0.5">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    aria-hidden
                    className="size-2 rounded-full"
                    style={{ backgroundColor: color(line.index) }}
                  />
                  {line.label}
                </p>
                <p className="flex items-baseline gap-2">
                  <span className="text-xl font-semibold tracking-tight tabular-nums">
                    {format(line.value)}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {line.change === 0
                      ? 'no change'
                      : `${line.change > 0 ? '↑' : '↓'} ${format(Math.abs(line.change))}`}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
      <ChartContainer config={config} className="h-56 w-full">
        <AreaChart data={data} margin={{ top: 16, left: 4, right: 4 }}>
          <defs>
            {lines.map((line) => (
              <linearGradient
                key={line.key}
                id={`${id}-${line.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="5%"
                  stopColor={`var(${chartColorVar(line.key)})`}
                  stopOpacity={0.35}
                />
                <stop
                  offset="95%"
                  stopColor={`var(${chartColorVar(line.key)})`}
                  stopOpacity={0.02}
                />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="x"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            tickFormatter={when}
          />
          <ChartTooltip
            cursor={false}
            wrapperStyle={entry.wrapperStyle}
            content={
              <Entry onShown={entry.setShown}>
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const row = payload[0]?.payload
                    const label = when(String(row?.x ?? ''))
                    return row?.current === 1 ? `${label} · so far` : label
                  }}
                />
              </Entry>
            }
          />
          {lines.map((line) =>
            split ? (
              <Fragment key={line.key}>
                <Area
                  dataKey={`${line.key}Done`}
                  type="monotone"
                  stroke={`var(${chartColorVar(line.key)})`}
                  strokeWidth={2}
                  fill={`url(#${id}-${line.key})`}
                  tooltipType="none"
                  activeDot={false}
                />
                <Area
                  dataKey={`${line.key}Now`}
                  type="monotone"
                  stroke={`var(${chartColorVar(line.key)})`}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="none"
                  tooltipType="none"
                  activeDot={false}
                />
                <Area
                  dataKey={line.key}
                  type="monotone"
                  stroke={`var(${chartColorVar(line.key)})`}
                  strokeOpacity={0}
                  fill="none"
                />
              </Fragment>
            ) : (
              <Area
                key={line.key}
                dataKey={line.key}
                type="monotone"
                stroke={`var(${chartColorVar(line.key)})`}
                strokeWidth={2}
                fill={`url(#${id}-${line.key})`}
              />
            ),
          )}
        </AreaChart>
      </ChartContainer>
      {/* The summary names each line in its colour; without one, a legend does. */}
      {summary === null && lines.length > 1 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {lines.map((line, index) => (
            <span key={line.key} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: color(index) }}
              />
              {line.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

type DonutShare = { x: string; v: number; c?: string | null }

/** The most shares a donut names. The theme has five chart colours, so more would repeat them. */
const DONUT_SHARES = 5

/**
 * The shares a donut names: all of them up to `DONUT_SHARES`. Past that, the largest stay in their order
 * and the rest join one "Other" share, so the total stays whole and the legend stays short. A choice named
 * "Other" means the rest too, so it joins that share and never stands beside it.
 */
function withOther(rows: DonutShare[]): DonutShare[] {
  if (rows.length <= DONUT_SHARES) return rows
  const kept = new Set(
    rows
      .filter((row) => row.x !== 'Other')
      .sort((a, b) => b.v - a.v)
      .slice(0, DONUT_SHARES - 1),
  )
  const rest = rows
    .filter((row) => !kept.has(row))
    .reduce((sum, row) => sum + row.v, 0)
  return [
    ...rows.filter((row) => kept.has(row)),
    { x: 'Other', v: rest, c: 'var(--muted-foreground)' },
  ]
}

/**
 * A whole and its shares: a ring in the choices' colours, the total in its middle, and a line per share
 * with its count and its percentage. In a wide panel the lines sit beside the ring, so the panel is not
 * taller than the charts in its row.
 */
export function DonutPanel({
  rows: all,
  format,
  className,
}: {
  rows: DonutShare[]
  format: (value: number) => string
  className?: string
}) {
  const rows = withOther(all)
  const total = rows.reduce((sum, row) => sum + row.v, 0)
  const entry = useTooltipEntry()
  if (total === 0) return <NoData className={className} />
  const tone = (row: { c?: string | null }, index: number) =>
    row.c ?? BAR_COLORS[index % BAR_COLORS.length]
  const config: ChartConfig = Object.fromEntries(
    rows.map((row, index) => [
      row.x,
      { label: row.x, color: tone(row, index) },
    ]),
  )
  return (
    <div data-kit="donut-panel" className={cn('@container', className)}>
      <div className="flex flex-col gap-4 @sm:flex-row @sm:items-center @sm:gap-6">
        <div className="relative shrink-0">
          <ChartContainer
            config={config}
            className="mx-auto aspect-square h-44"
          >
            <PieChart>
              <ChartTooltip
                cursor={false}
                wrapperStyle={entry.wrapperStyle}
                content={
                  <Entry onShown={entry.setShown}>
                    <ChartTooltipContent hideLabel nameKey="x" />
                  </Entry>
                }
              />
              <Pie
                data={rows}
                dataKey="v"
                nameKey="x"
                innerRadius={52}
                outerRadius={72}
                paddingAngle={2}
                strokeWidth={0}
              >
                {rows.map((row, index) => (
                  <Cell key={row.x} fill={tone(row, index)} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {format(total)}
            </span>
          </div>
        </div>
        <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
          {rows.map((row, index) => (
            <li key={row.x} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: tone(row, index) }}
              />
              <span className="flex-1 truncate text-muted-foreground">
                {row.x}
              </span>
              <span className="font-medium tabular-nums">{format(row.v)}</span>
              <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {Math.round((row.v / total) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/**
 * The groups in order of their figure, each with a bar as long as its share of the largest, split into its
 * parts' colours when it has parts. A ranking of people shows each one's initials beside the name.
 */
export function RankPanel({
  rows,
  format,
  people = false,
  none,
  className,
}: {
  rows: Array<{ x: string; v: number; parts?: RankPart[] }>
  format: (value: number) => string
  /** True when each group is a person: their initials go beside their name. */
  people?: boolean
  /** The label of the group with no value, such as "No assignee", which is nobody and gets no initials. */
  none?: string
  className?: string
}) {
  const max = Math.max(0, ...rows.map((row) => row.v))
  if (rows.length === 0) return <NoData className={className} />
  const parts = rows.flatMap((row) => row.parts ?? [])
  const series = [...new Set(parts.map((part) => part.s))]
  const tone = (name: string) =>
    parts.find((part) => part.s === name)?.c ??
    BAR_COLORS[series.indexOf(name) % BAR_COLORS.length]
  return (
    <div data-kit="rank-panel" className={cn('space-y-3', className)}>
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.x} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-sm">
              {people && row.x !== none ? (
                <Person name={row.x} />
              ) : (
                <span className="truncate">{row.x}</span>
              )}
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {format(row.v)}
              </span>
            </div>
            {row.parts === undefined ? (
              <Progress
                aria-label={row.x}
                value={max === 0 ? 0 : Math.round((row.v / max) * 100)}
              />
            ) : (
              // Segments in their parts' colours: no shadcn part draws a stacked bar.
              <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
                {row.parts.map((part) => (
                  <div
                    key={part.s}
                    className="h-full"
                    style={{
                      width: `${max === 0 ? 0 : (part.v / max) * 100}%`,
                      backgroundColor: tone(part.s),
                    }}
                  />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {series.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
          {series.map((name) => (
            <span key={name} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: tone(name) }}
              />
              {name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
