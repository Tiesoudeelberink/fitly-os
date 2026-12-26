'use client'

import Link from 'next/link'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { HistoryAccount, HistoryWeek } from '@/lib/performance-overview'

/**
 * Performance Overview › Historical Performance: per account the reporting weeks since the start of the
 * collaboration. A matrix of one metric for all accounts, and per account a chart and the full week table.
 * "Voorbeeld" accounts are made up and marked as such; nothing is summed across accounts.
 */

type N = number | null
type Metric = {
  key: string
  label: string
  get: (w: HistoryWeek) => N
  fmt: (v: N) => string
  good: 'up' | 'down' | null
  help: string
}

const eur = (v: N, d = 2) =>
  v === null
    ? 'N/B'
    : `€${v.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d })}`
const int = (v: N) => (v === null ? 'N/B' : v.toLocaleString('nl-NL'))
const ratio = (a: N, b: N) =>
  a === null || b === null || b === 0 ? null : a / b
const nl = (iso: string) => iso.slice(5, 10).split('-').reverse().join('-')

const METRICS: Metric[] = [
  {
    key: 'spend',
    label: 'Spend',
    get: (w) => w.spend,
    fmt: (v) => eur(v, 0),
    good: null,
    help: 'Meta-uitgaven in de week.',
  },
  {
    key: 'leads',
    label: 'Leads',
    get: (w) => w.leads,
    fmt: int,
    good: 'up',
    help: 'Meta-leads in de week.',
  },
  {
    key: 'cpl',
    label: 'CPL',
    get: (w) => ratio(w.spend, w.leads),
    fmt: (v) => eur(v),
    good: 'down',
    help: 'Spend gedeeld door leads.',
  },
  {
    key: 'locBookings',
    label: 'Locatieboekingen',
    get: (w) => w.locBookings,
    fmt: int,
    good: 'up',
    help: 'Leads van deze week die een locatie-afspraak boekten (cohort, kan nog groeien).',
  },
  {
    key: 'clients',
    label: 'Nieuwe klanten',
    get: (w) => w.clients,
    fmt: int,
    good: 'up',
    help: 'Leads van deze week die klant werden (cohort, kan nog groeien).',
  },
  {
    key: 'cpc',
    label: 'Kosten per klant',
    get: (w) => ratio(w.spend, w.clients),
    fmt: (v) => eur(v, 0),
    good: 'down',
    help: 'Spend van de week gedeeld door de nieuwe klanten uit die week.',
  },
  {
    key: 'signed',
    label: 'Getekend in week',
    get: (w) => w.signed,
    fmt: int,
    good: 'up',
    help: 'Klanten die in deze week tekenden, uit welke week de lead ook kwam.',
  },
  {
    key: 'signedValue',
    label: 'Dealwaarde getekend',
    get: (w) => w.signedValue,
    fmt: (v) => eur(v, 0),
    good: 'up',
    help: 'Standaard dealwaarde van de klanten die in deze week tekenden (geen ontvangen omzet).',
  },
]
const DEFAULT_METRIC: Metric = {
  key: 'spend',
  label: 'Spend',
  get: (w) => w.spend,
  fmt: (v) => eur(v, 0),
  good: null,
  help: 'Meta-uitgaven in de week.',
}

/** Background tint: green for the better end of the account's own range, red for the worse end. */
function tint(v: N, vals: number[], good: Metric['good']): string | undefined {
  if (v === null || good === null || vals.length < 2) return undefined
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  if (hi === lo) return undefined
  const pos = (v - lo) / (hi - lo)
  const score = good === 'up' ? pos : 1 - pos
  const strength = Math.round(Math.abs(score - 0.5) * 2 * 28)
  const color =
    score >= 0.5 ? 'var(--color-good)' : 'var(--color-bad)'
  return `color-mix(in oklab, ${color} ${strength}%, transparent)`
}

export function PerformanceHistory({
  accounts,
  dataEnd,
}: {
  accounts: HistoryAccount[]
  dataEnd: string | null
}) {
  const [metricKey, setMetricKey] = useState('spend')
  const [selected, setSelected] = useState<string | null>(null)
  const metric = METRICS.find((m) => m.key === metricKey) ?? DEFAULT_METRIC
  const weeks = accounts[0]?.weeks ?? []
  const account = accounts.find((a) => a.id === selected) ?? accounts[0]

  if (!account || weeks.length === 0)
    return (
      <p className="rounded-xl border border-border bg-card px-3 py-8 text-center text-sm text-muted-foreground">
        Nog geen weekgeschiedenis beschikbaar.
      </p>
    )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {METRICS.map((m) => (
          <button
            key={m.key}
            type="button"
            title={m.help}
            onClick={() => setMetricKey(m.key)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-xs',
              m.key === metric.key
                ? 'border-brand bg-brand font-semibold text-brand-foreground'
                : 'bg-card hover:bg-muted',
            )}
          >
            {m.label}
          </button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">
          Rapportageweken sinds de start · data t/m{' '}
          {dataEnd
            ? dataEnd.slice(0, 10).split('-').reverse().join('-')
            : 'N/B'}
        </span>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border px-3 py-2">
          <p className="text-sm font-semibold">{metric.label} per week</p>
          <p className="text-[11px] text-muted-foreground">
            {metric.help} Kleur: beter of slechter dan de eigen weken van het
            account. Klik op een account voor alle cijfers.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left whitespace-nowrap shadow-[1px_0_0_var(--color-border)]">
                  Account
                </th>
                {weeks.map((w) => (
                  <th
                    key={w.n}
                    className="px-2 py-2 text-right whitespace-nowrap"
                    title={`${nl(w.since)} – ${nl(w.until)}`}
                  >
                    Wk {w.n}
                    {w.complete ? '' : '*'}
                    <span className="block text-[10px] font-normal">
                      {nl(w.since)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const vals = a.weeks
                  .filter((w) => w.complete)
                  .map(metric.get)
                  .filter((v): v is number => v !== null)
                return (
                  <tr
                    key={a.id}
                    className={cn(
                      'border-b last:border-0',
                      a.demo && 'text-muted-foreground',
                      a.id === account.id && 'bg-muted/30',
                    )}
                  >
                    <td className="sticky left-0 z-10 max-w-[9.5rem] overflow-hidden bg-card px-3 py-2 font-medium text-ellipsis whitespace-nowrap shadow-[1px_0_0_var(--color-border)] sm:max-w-none">
                      <button
                        type="button"
                        onClick={() => setSelected(a.id)}
                        className={cn(
                          'hover:underline',
                          a.id === account.id && 'font-semibold',
                        )}
                      >
                        {a.name}
                      </button>
                      {a.demo ? (
                        <span className="ml-1.5 rounded border px-1 text-[10px]">
                          Voorbeeld
                        </span>
                      ) : null}
                    </td>
                    {a.weeks.map((w) => {
                      const v = metric.get(w)
                      return (
                        <td
                          key={w.n}
                          className={cn(
                            'px-2 py-2 text-right whitespace-nowrap tabular-nums',
                            !w.complete && 'italic',
                          )}
                          style={{
                            background: w.complete
                              ? tint(v, vals, metric.good)
                              : undefined,
                          }}
                        >
                          {metric.fmt(v)}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">
          * Week loopt nog. Voorbeeldaccounts zijn verzonnen en dienen alleen om
          de pagina te vullen.
        </p>
      </section>

      <AccountWeeks account={account} metric={metric} />
    </div>
  )
}

function AccountWeeks({
  account,
  metric,
}: {
  account: HistoryAccount
  metric: Metric
}) {
  const vals = account.weeks.map(metric.get)
  const max = Math.max(0, ...vals.filter((v): v is number => v !== null))
  const total = (f: (w: HistoryWeek) => N) =>
    account.weeks.every((w) => f(w) !== null)
      ? account.weeks.reduce((t, w) => t + (f(w) ?? 0), 0)
      : null
  const tot = {
    spend: total((w) => w.spend),
    leads: total((w) => w.leads),
    locBookings: total((w) => w.locBookings),
    clients: total((w) => w.clients),
    signed: total((w) => w.signed),
    signedValue: total((w) => w.signedValue),
  }
  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <p className="text-sm font-semibold">
          {account.name}
          {account.demo ? ' (voorbeelddata)' : ''}
        </p>
        <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
          {account.buyer ?? 'Niet toegewezen'}
        </span>
        {account.slug ? (
          <Link
            href={`/klantdashboard/${account.slug}`}
            className="ml-auto text-xs font-medium underline-offset-2 hover:underline"
          >
            Open klantdashboard ›
          </Link>
        ) : null}
      </div>
      <div className="px-3 pt-3">
        <p className="mb-1 text-xs text-muted-foreground">{metric.label}</p>
        <div className="flex h-32 items-end gap-1">
          {account.weeks.map((w, i) => {
            const v = vals[i] ?? null
            const h = v === null || max === 0 ? 0 : Math.max(2, (v / max) * 100)
            return (
              <div
                key={w.n}
                className="flex h-full flex-1 flex-col items-center justify-end gap-0.5"
                title={`Wk ${w.n} (${nl(w.since)} – ${nl(w.until)}): ${metric.fmt(v)}`}
              >
                <span className="hidden text-[10px] text-muted-foreground tabular-nums sm:block">
                  {v === null ? 'N/B' : metric.fmt(v).replace(',00', '')}
                </span>
                <div
                  className={cn(
                    'w-full rounded-t',
                    v === null
                      ? 'h-1 bg-muted'
                      : w.complete
                        ? 'bg-brand'
                        : 'bg-brand/40',
                  )}
                  style={v === null ? undefined : { height: `${h}%` }}
                />
              </div>
            )
          })}
        </div>
        <div className="flex gap-1 border-t pt-1">
          {account.weeks.map((w) => (
            <span
              key={w.n}
              className="flex-1 text-center text-[10px] text-muted-foreground"
            >
              {w.n}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-y bg-muted/60 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Week</th>
              {METRICS.map((m) => (
                <th
                  key={m.key}
                  className="px-3 py-2 text-right whitespace-nowrap"
                  title={m.help}
                >
                  {m.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...account.weeks].reverse().map((w) => (
              <tr key={w.n} className="border-b last:border-0">
                <td className="px-3 py-1.5 whitespace-nowrap">
                  Wk {w.n}{' '}
                  <span className="text-xs text-muted-foreground">
                    {nl(w.since)} – {nl(w.until)}
                    {w.complete ? '' : ' (loopt)'}
                  </span>
                </td>
                {METRICS.map((m) => (
                  <td
                    key={m.key}
                    className="px-3 py-1.5 text-right whitespace-nowrap tabular-nums"
                  >
                    {m.fmt(m.get(w))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t bg-muted/60 font-semibold whitespace-nowrap">
            <tr>
              <td className="px-3 py-2">Totaal</td>
              <td className="px-3 py-2 text-right tabular-nums">
                {eur(tot.spend, 0)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {int(tot.leads)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {eur(ratio(tot.spend, tot.leads))}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {int(tot.locBookings)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {int(tot.clients)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {eur(ratio(tot.spend, tot.clients), 0)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {int(tot.signed)}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {eur(tot.signedValue, 0)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
