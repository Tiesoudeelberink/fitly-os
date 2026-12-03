import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Columns3,
  RefreshCw,
  Search,
  UserRound,
} from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import { cn } from '#/lib/utils.ts'
import { PerformanceHistory } from '#/components/PerformanceHistory.tsx'
import { GuaranteeBar, TrajectPanel, restText, weekText } from '#/components/TrajectPanel.tsx'
import {
  CATEGORIES,
  PERIODS,
  loadHistory,
  loadPerformance,
} from '#/server/performance.ts'
import type { Category, Period, Row } from '#/server/performance.ts'

/**
 * Performance Overview › Live Performance: every account in one table, like Meta Ads Manager. Trial with
 * Balans Studio as the only real account; four "Voorbeeld" rows show how a full page looks and never
 * count in the totals or the KPI bar.
 */

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
  title: 'Performance Overview',
})

type Search = {
  tab?: 'live' | 'historie'
  period?: Period
  buyer?: string
  cat?: Category
  q?: string
  sort?: string
  dir?: 'asc' | 'desc'
  view?: string
}

export const Route = createFileRoute('/_app/performance')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    tab: s.tab === 'historie' || s.tab === 'live' ? s.tab : undefined,
    period:
      typeof s.period === 'string' && s.period in PERIODS
        ? (s.period as Period)
        : undefined,
    buyer: typeof s.buyer === 'string' ? s.buyer : undefined,
    cat:
      typeof s.cat === 'string' &&
      (CATEGORIES as readonly string[]).includes(s.cat)
        ? (s.cat as Category)
        : undefined,
    q: typeof s.q === 'string' ? s.q : undefined,
    sort: typeof s.sort === 'string' ? s.sort : undefined,
    dir: s.dir === 'asc' || s.dir === 'desc' ? s.dir : undefined,
    view: typeof s.view === 'string' ? s.view : undefined,
  }),
  loaderDeps: ({ search }) => ({
    period: search.period ?? 'vorige_week',
    tab: search.tab ?? 'live',
  }),
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: async ({ deps }) => ({
    ...(await loadPerformance({ data: { period: deps.period } })),
    history: deps.tab === 'historie' ? await loadHistory() : null,
  }),
  pendingComponent: () => (
    <div className="space-y-3">
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  ),
  component: PerformancePage,
})

type N = number | null
const ratio = (a: N, b: N) =>
  a === null || b === null || b === 0 ? null : a / b
const eur = (v: N, d = 2) =>
  v === null
    ? 'N/B'
    : `€${v.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d })}`
const int = (v: N) => (v === null ? 'N/B' : v.toLocaleString('nl-NL'))
const pct = (v: N) => (v === null ? 'N/B' : `${Math.round(v * 100)}%`)
const dur = (min: N) =>
  min === null
    ? 'N/B'
    : min < 60
      ? `${Math.round(min)}m`
      : min < 2880
        ? `${Math.floor(min / 60)}u ${Math.round(min % 60)}m`
        : `${Math.round(min / 1440)} dagen`
const nl = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('-') : 'N/B'

type Col = {
  key: string
  label: string
  get: (r: Row) => N | string
  show: (r: Row) => string
  tone?: (r: Row) => string
  help?: string
  render?: (r: Row) => React.ReactNode
}
const COLS: Col[] = [
  { key: 'traject', label: 'Traject', get: (r) => r.traject?.naam ?? '', show: (r) => r.traject?.naam ?? 'Geen traject', help: 'Huidig traject: eerste 3 maanden met garantie, daarna verlengingen. In te vullen via de actieknop.' },
  { key: 'trajectWeek', label: 'Week', get: (r) => r.traject?.week ?? null, show: (r) => (r.traject ? weekText(r.traject) : 'N/B'), help: 'Week van het traject op basis van spend: één maand adbudget = één maand. Staat een klant uit, dan loopt de klok niet door.' },
  { key: 'trajectClients', label: 'Klanten traject', get: (r) => r.traject?.clients ?? null, show: (r) => int(r.traject?.clients ?? null), help: 'Klanten die sinds de start van het traject tekenden (GHL).' },
  { key: 'trajectRevenue', label: 'Omzet traject', get: (r) => r.traject?.revenue ?? null, show: (r) => eur(r.traject?.revenue ?? null, 0), help: 'Dealwaarde van de klanten die sinds de start van het traject tekenden.' },
  {
    key: 'garantie',
    label: 'Garantie',
    get: (r) => r.traject?.revenueShare ?? null,
    show: (r) => (r.traject ? `${pct(r.traject.revenueShare)} van ${eur(r.traject.garantie, 0)}` : 'N/B'),
    render: (r) =>
      r.traject ? (
        <div className="w-36 space-y-0.5 text-left">
          <div className="flex justify-between text-xs">
            <span>{pct(r.traject.revenueShare)}</span>
            <span className="text-muted-foreground">{eur(r.traject.garantie, 0)}</span>
          </div>
          <GuaranteeBar t={r.traject} />
        </div>
      ) : (
        'N/B'
      ),
    help: 'Omzet van het traject als deel van de garantie. Groen = op schema (omzet loopt voor op de tijd), rood = achter. Het streepje = waar de klant nu staat in de tijd.',
  },
  {
    key: 'garantieRest',
    label: 'Nog te gaan',
    get: (r) => r.traject?.remaining ?? null,
    show: (r) => (r.traject ? restText(r.traject) : 'N/B'),
    tone: (r) =>
      r.traject?.onTrack === false
        ? 'text-destructive font-semibold'
        : r.traject?.remaining !== undefined && r.traject.remaining !== null && r.traject.remaining <= 0
          ? 'text-positive font-semibold'
          : '',
  },
  { key: 'trajectEnd', label: 'Einde traject', get: (r) => r.traject?.expectedEnd ?? '', show: (r) => (r.traject?.done ? 'Afgerond: verlengen?' : nl(r.traject?.expectedEnd ?? null)), help: 'Verwachte einddatum bij het spend-tempo van de laatste 4 weken.' },
  {
    key: 'buyer',
    label: 'Buyer',
    get: (r) => r.buyer ?? '',
    show: (r) => r.buyer ?? 'Niet toegewezen',
  },
  {
    key: 'spend',
    label: 'Spend',
    get: (r) => r.spend,
    show: (r) => eur(r.spend),
  },
  {
    key: 'leads',
    label: 'Leads',
    get: (r) => r.leads,
    show: (r) => int(r.leads),
  },
  {
    key: 'cpl',
    label: 'CPL',
    get: (r) => ratio(r.spend, r.leads),
    show: (r) => eur(ratio(r.spend, r.leads)),
  },
  {
    key: 'locBookings',
    label: 'Locatieboekingen',
    get: (r) => r.locBookings,
    show: (r) => int(r.locBookings),
  },
  {
    key: 'cpb',
    label: 'Kosten per booking',
    get: (r) => ratio(r.spend, r.locBookings),
    show: (r) => eur(ratio(r.spend, r.locBookings)),
    help: 'Spend gedeeld door locatieboekingen.',
  },
  {
    key: 'callRate',
    label: 'Gebeld',
    get: (r) => r.callRate,
    show: (r) => pct(r.callRate),
    tone: (r) =>
      r.callRate === null
        ? ''
        : r.callRate >= 0.85
          ? 'text-positive font-semibold'
          : r.callRate < 0.6
            ? 'text-destructive font-semibold'
            : '',
    help: 'Leads van deze periode met minstens één persoonlijke belpoging, gedeeld door alle leads van de periode.',
  },
  {
    key: 'firstCall',
    label: 'Eerste belpoging',
    get: (r) => r.medianFirstCallMin,
    show: (r) => dur(r.medianFirstCallMin),
    help: 'Mediaan tijd tussen binnenkomst en eerste persoonlijke belpoging, leads van deze periode.',
  },
  {
    key: 'clients',
    label: 'Nieuwe klanten',
    get: (r) => r.clients,
    show: (r) => int(r.clients),
  },
  {
    key: 'cpc',
    label: 'Kosten per klant',
    get: (r) => ratio(r.spend, r.clients),
    show: (r) => eur(ratio(r.spend, r.clients)),
  },
  {
    key: 'cpm',
    label: 'CPM',
    get: (r) => r.cpm,
    show: (r) => eur(r.cpm),
    help: 'Kosten per 1.000 vertoningen (Meta).',
  },
  {
    key: 'ctr',
    label: 'CTR',
    get: (r) => r.ctr,
    show: (r) =>
      r.ctr === null
        ? 'N/B'
        : `${(r.ctr * 100).toLocaleString('nl-NL', { maximumFractionDigits: 1 })}%`,
  },
  {
    key: 'frequency',
    label: 'Frequentie',
    get: (r) => r.frequency,
    show: (r) =>
      r.frequency === null ? 'N/B' : r.frequency.toLocaleString('nl-NL'),
    help: 'Gemiddelde dagfrequentie van Meta, gewogen naar vertoningen. Bereik is niet optelbaar over dagen, dus geen periodefrequentie.',
  },
  {
    key: 'activeAds',
    label: 'Ads met spend',
    get: (r) => r.activeAds,
    show: (r) => int(r.activeAds),
    help: 'Aantal ads dat in de periode geld heeft uitgegeven.',
  },
  {
    key: 'leadToClient',
    label: 'Lead → klant',
    get: (r) => ratio(r.clients, r.leads),
    show: (r) => pct(ratio(r.clients, r.leads)),
  },
  {
    key: 'dealValue',
    label: 'Dealwaarde',
    get: (r) => r.dealValue,
    show: (r) => eur(r.dealValue, 0),
    help: 'Standaard dealwaarde van de nieuwe klanten uit de leads van deze periode. Geen ontvangen omzet.',
  },
]
const PRESETS: Record<string, { label: string; cols: string[] }> = {
  garantie: {
    label: 'Garantie & verlenging',
    cols: ['buyer', 'traject', 'trajectWeek', 'trajectClients', 'trajectRevenue', 'garantie', 'garantieRest', 'trajectEnd'],
  },
  performance: {
    label: 'Performance',
    cols: [
      'buyer',
      'trajectWeek',
      'garantie',
      'spend',
      'leads',
      'cpl',
      'locBookings',
      'cpb',
      'callRate',
      'firstCall',
      'clients',
      'cpc',
    ],
  },
  marketing: {
    label: 'Marketing',
    cols: [
      'buyer',
      'spend',
      'leads',
      'cpl',
      'cpm',
      'ctr',
      'frequency',
      'activeAds',
    ],
  },
  followup: {
    label: 'Lead Follow-up',
    cols: ['buyer', 'leads', 'callRate', 'firstCall', 'locBookings'],
  },
  intake: {
    label: 'Intake Performance',
    cols: ['buyer', 'leads', 'locBookings', 'cpb', 'clients'],
  },
  sales: {
    label: 'Sales Performance',
    cols: ['buyer', 'clients', 'leadToClient', 'cpc', 'dealValue'],
  },
}
const STORE = 'fitly.performance.columns'
const DEFAULT_COLS = [
  'buyer',
  'trajectWeek',
  'garantie',
  'spend',
  'leads',
  'cpl',
  'locBookings',
  'cpb',
  'callRate',
  'firstCall',
  'clients',
  'cpc',
]

const CAT_TONE: Record<
  Category,
  {
    dot: string
    box: string
    icon: React.ComponentType<{ className?: string }>
  }
> = {
  'Actie nodig': {
    dot: 'bg-destructive',
    box: 'border-destructive/25 bg-destructive-soft text-destructive',
    icon: AlertTriangle,
  },
  'Klantactie nodig': {
    dot: 'bg-warning',
    box: 'border-warning/30 bg-warning-soft text-warning-strong',
    icon: UserRound,
  },
  Evalueren: {
    dot: 'bg-ai',
    box: 'border-ai/25 bg-ai-soft text-ai-strong',
    icon: RefreshCw,
  },
  Gezond: {
    dot: 'bg-positive',
    box: 'border-positive/25 bg-positive-soft text-positive',
    icon: CheckCircle2,
  },
  'Onvoldoende data': {
    dot: 'bg-muted-foreground/40',
    box: 'border-border bg-unknown-soft text-muted-foreground',
    icon: CircleHelp,
  },
}

function Delta({ cur, prev, good }: { cur: N; prev: N; good: 'up' | 'down' }) {
  if (cur === null || prev === null || prev === 0)
    return (
      <span className="text-[11px] text-muted-foreground">vs. vorige: N/B</span>
    )
  const ch = (cur - prev) / prev
  const better = good === 'up' ? ch >= 0 : ch <= 0
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded px-1 text-[11px] font-semibold',
        better
          ? 'bg-positive-soft text-positive'
          : 'bg-destructive-soft text-destructive',
      )}
    >
      {ch >= 0 ? (
        <ArrowUp className="size-3" />
      ) : (
        <ArrowDown className="size-3" />
      )}
      {Math.abs(Math.round(ch * 1000) / 10).toLocaleString('nl-NL')}%
    </span>
  )
}

function PerformancePage() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const set = (patch: Partial<Search>) =>
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    })
  const [custom, setCustom] = useState<string[] | null>(null)
  const [picker, setPicker] = useState(false)
  const [panel, setPanel] = useState<Row | null>(null)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORE)
      const parsed: unknown = raw ? JSON.parse(raw) : null
      if (Array.isArray(parsed))
        setCustom(
          parsed.filter(
            (x): x is string =>
              typeof x === 'string' && COLS.some((c) => c.key === x),
          ),
        )
    } catch {
      setCustom(null)
    }
  }, [])
  const view = search.view ?? 'performance'
  const colKeys =
    view === 'eigen' && custom ? custom : (PRESETS[view]?.cols ?? DEFAULT_COLS)
  const cols = colKeys
    .map((k) => COLS.find((c) => c.key === k))
    .filter((c): c is Col => Boolean(c))

  const buyers = [
    ...new Set(
      data.rows.map((r) => r.buyer).filter((b): b is string => Boolean(b)),
    ),
  ].sort()
  const inScope = data.rows.filter((r) => {
    if (
      search.buyer === 'none'
        ? r.buyer !== null
        : search.buyer && r.buyer !== search.buyer
    )
      return false
    if (search.q && !r.name.toLowerCase().includes(search.q.toLowerCase()))
      return false
    return true
  })
  const shown = inScope.filter((r) => !search.cat || r.category === search.cat)
  const sorted = useMemo(() => {
    const key = search.sort
    if (!key) return shown
    const col = COLS.find((c) => c.key === key)
    const get =
      key === 'name'
        ? (r: Row) => r.name
        : key === 'prio'
          ? (r: Row) => CATEGORIES.indexOf(r.category)
          : col?.get
    if (!get) return shown
    const dir = search.dir === 'asc' ? 1 : -1
    return [...shown].sort((a, b) => {
      const x = get(a)
      const y = get(b)
      if (x === null || x === '') return 1
      if (y === null || y === '') return -1
      return (
        (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), 'nl')) * dir
      )
    })
  }, [shown, search.sort, search.dir])

  // Totals from the real accounts only: sums first, ratios from the sums.
  const real = inScope.filter((r) => !r.demo)
  const sum = (f: (r: Row) => N) =>
    real.length && real.every((r) => f(r) !== null)
      ? real.reduce((t, r) => t + (f(r) ?? 0), 0)
      : null
  const tot = {
    spend: sum((r) => r.spend),
    leads: sum((r) => r.leads),
    locBookings: sum((r) => r.locBookings),
    clients: sum((r) => r.clients),
    dealValue: sum((r) => r.dealValue),
    prevSpend: sum((r) => r.prev.spend),
    prevLeads: sum((r) => r.prev.leads),
    prevLoc: sum((r) => r.prev.locBookings),
    prevClients: sum((r) => r.prev.clients),
  }
  const kpis = [
    {
      label: 'Spend',
      v: eur(tot.spend),
      d: <Delta cur={tot.spend} prev={tot.prevSpend} good="up" />,
    },
    {
      label: 'Leads',
      v: int(tot.leads),
      d: <Delta cur={tot.leads} prev={tot.prevLeads} good="up" />,
    },
    {
      label: 'CPL',
      v: eur(ratio(tot.spend, tot.leads)),
      d: (
        <Delta
          cur={ratio(tot.spend, tot.leads)}
          prev={ratio(tot.prevSpend, tot.prevLeads)}
          good="down"
        />
      ),
    },
    {
      label: 'Locatieboekingen',
      v: int(tot.locBookings),
      d: <Delta cur={tot.locBookings} prev={tot.prevLoc} good="up" />,
    },
    {
      label: 'Nieuwe klanten',
      v: int(tot.clients),
      d: <Delta cur={tot.clients} prev={tot.prevClients} good="up" />,
    },
    {
      label: 'Kosten per klant',
      v: eur(ratio(tot.spend, tot.clients)),
      d: (
        <Delta
          cur={ratio(tot.spend, tot.clients)}
          prev={ratio(tot.prevSpend, tot.prevClients)}
          good="down"
        />
      ),
    },
  ]
  const sortBy = (key: string) =>
    set({
      sort: key,
      dir: search.sort === key && search.dir === 'desc' ? 'asc' : 'desc',
    })
  const sortIcon = (k: string) =>
    search.sort === k ? (
      search.dir === 'asc' ? (
        <ChevronUp className="inline size-3" />
      ) : (
        <ChevronDown className="inline size-3" />
      )
    ) : null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Performance Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Alle accounts. Eén overzicht.
          </p>
        </div>
        <span
          className="ml-auto rounded-lg border border-warning/30 bg-warning-soft px-2 py-1 text-xs text-warning-strong"
          title="Proefperiode: alleen Balans Studio heeft echte data. De rijen met 'Voorbeeld' zijn verzonnen en tellen niet mee in de totalen."
        >
          Proefperiode: Balans echt, 4 voorbeeldaccounts
        </span>
      </div>

      <div className="flex border-b">
        {(
          [
            ['live', 'Live Performance'],
            ['historie', 'Historical Performance'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => set({ tab: k === 'live' ? undefined : k })}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm',
              (search.tab ?? 'live') === k
                ? 'border-primary font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {data.history ? (
        <PerformanceHistory
          accounts={data.history.accounts}
          dataEnd={data.history.dataEnd}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <OptionSelect
              label="Media buyer"
              value={search.buyer}
              allLabel="Alle media buyers"
              options={[
                ...buyers.map((b) => ({ value: b, label: b })),
                { value: 'none', label: 'Niet toegewezen' },
              ]}
              onChange={(v) => set({ buyer: v })}
              className="h-9 w-48"
            />
            <OptionSelect
              label="Periode"
              value={search.period ?? 'vorige_week'}
              options={Object.entries(PERIODS).map(([value, label]) => ({
                value,
                label,
              }))}
              onChange={(v) => {
                if (v && v in PERIODS) set({ period: v as Period })
              }}
              className="h-9 w-56"
            />
            <span className="text-xs text-muted-foreground">
              {data.since
                ? `${nl(data.since)} – ${nl(data.until)}`
                : `t/m ${nl(data.until)}`}{' '}
              · data t/m {nl(data.dataEnd)}
            </span>
            <div className="relative ml-auto">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={search.q ?? ''}
                onChange={(e) => set({ q: e.target.value || undefined })}
                placeholder="Zoeken in accounts…"
                className="h-9 w-60 pl-8"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => setPicker(true)}>
              <Columns3 className="size-4" /> Kolommen
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            {kpis.map((k) => (
              <div
                key={k.label}
                className="rounded-xl border bg-card px-3 py-2"
              >
                <p className="text-[11px] text-muted-foreground">{k.label}</p>
                <p className="text-xl font-bold tabular-nums">{k.v}</p>
                {k.d}
              </div>
            ))}
          </div>
          <p className="-mt-1 text-[11px] text-muted-foreground">
            KPI&apos;s en totaalrij: alleen echte accounts (voorbeeldaccounts
            tellen niet mee). Ratio&apos;s uit de totalen, niet gemiddeld per
            account.
          </p>

          <section className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card px-3 py-2">
            <div className="mr-2">
              <p className="text-sm font-semibold">Daily Action Radar</p>
              <p className="text-[11px] text-muted-foreground">
                Waar moeten we vandaag op focussen?
              </p>
            </div>
            {CATEGORIES.map((c) => {
              const n = inScope.filter((r) => r.category === c).length
              const T = CAT_TONE[c]
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => set({ cat: search.cat === c ? undefined : c })}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left',
                    T.box,
                    search.cat && search.cat !== c && 'opacity-50',
                  )}
                >
                  <T.icon className="size-4" />
                  <span className="text-lg font-bold tabular-nums">{n}</span>
                  <span className="text-xs">{c}</span>
                </button>
              )
            })}
            {search.cat ? (
              <button
                type="button"
                className="text-xs text-muted-foreground hover:underline"
                onClick={() => set({ cat: undefined })}
              >
                Filter wissen
              </button>
            ) : null}
          </section>

          <section className="overflow-hidden rounded-2xl border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="sticky left-0 z-10 bg-muted px-3 py-2 whitespace-nowrap shadow-[1px_0_0_var(--border)]">
                      <button
                        type="button"
                        onClick={() => sortBy('prio')}
                        title="Sorteren op status"
                      >
                        Status {sortIcon('prio')}
                      </button>
                      <span className="mx-1.5 text-muted-foreground/50">·</span>
                      <button type="button" onClick={() => sortBy('name')}>
                        Account {sortIcon('name')}
                      </button>
                    </th>
                    {cols.map((c) => (
                      <th
                        key={c.key}
                        className={cn(
                          'px-3 py-2 whitespace-nowrap',
                          c.key !== 'buyer' && 'text-right',
                        )}
                        title={c.help}
                      >
                        <button type="button" onClick={() => sortBy(c.key)}>
                          {c.label} {sortIcon(c.key)}
                        </button>
                      </th>
                    ))}
                    <th className="px-3 py-2">Actie</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((r) => (
                    <tr
                      key={r.id}
                      className={cn(
                        'border-b last:border-0 hover:bg-muted/40',
                        r.demo && 'text-muted-foreground',
                      )}
                    >
                      <td className="sticky left-0 z-10 max-w-[10rem] overflow-hidden bg-card px-3 py-2 font-medium text-ellipsis whitespace-nowrap shadow-[1px_0_0_var(--border)] sm:max-w-none">
                        <span
                          className={cn(
                            'mr-2 inline-block size-2.5 rounded-full align-middle',
                            CAT_TONE[r.category].dot,
                          )}
                          title={r.category}
                        />
                        {r.slug ? (
                          <Link
                            to="/weekly/$slug"
                            params={{ slug: r.slug }}
                            className="text-ai-strong underline-offset-2 hover:underline"
                          >
                            {r.name}
                          </Link>
                        ) : (
                          <span title="Voorbeeldaccount: geen echte klant, geen Client Intelligence-pagina">
                            {r.name}
                          </span>
                        )}
                        {r.demo ? (
                          <span className="ml-1.5 rounded border px-1 text-[10px]">
                            Voorbeeld
                          </span>
                        ) : null}
                      </td>
                      {cols.map((c) => (
                        <td
                          key={c.key}
                          className={cn(
                            'px-3 py-2 whitespace-nowrap tabular-nums',
                            c.key !== 'buyer' && 'text-right',
                            c.tone?.(r),
                          )}
                        >
                          {c.render ? (
                            c.render(r)
                          ) : c.key === 'buyer' ? (
                            <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                              {c.show(r)}
                            </span>
                          ) : (
                            c.show(r)
                          )}
                        </td>
                      ))}
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => setPanel(r)}
                          className={cn(
                            'rounded-lg border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
                            CAT_TONE[r.category].box,
                          )}
                        >
                          {r.action} ›
                        </button>
                      </td>
                    </tr>
                  ))}
                  {sorted.length === 0 ? (
                    <tr>
                      <td
                        colSpan={cols.length + 2}
                        className="px-3 py-8 text-center text-sm text-muted-foreground"
                      >
                        Geen accounts in deze selectie.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
                <tfoot className="border-t bg-muted/40 font-semibold">
                  <tr>
                    <td className="sticky left-0 z-10 bg-muted px-3 py-2 whitespace-nowrap shadow-[1px_0_0_var(--border)]">
                      Totaal ({real.length} echt account
                      {real.length === 1 ? '' : 's'})
                    </td>
                    {cols.map((c) => {
                      const v =
                        c.key === 'spend'
                          ? eur(tot.spend)
                          : c.key === 'leads'
                            ? int(tot.leads)
                            : c.key === 'cpl'
                              ? eur(ratio(tot.spend, tot.leads))
                              : c.key === 'locBookings'
                                ? int(tot.locBookings)
                                : c.key === 'cpb'
                                  ? eur(ratio(tot.spend, tot.locBookings))
                                  : c.key === 'clients'
                                    ? int(tot.clients)
                                    : c.key === 'cpc'
                                      ? eur(ratio(tot.spend, tot.clients))
                                      : c.key === 'leadToClient'
                                        ? pct(ratio(tot.clients, tot.leads))
                                        : c.key === 'dealValue'
                                          ? eur(tot.dealValue, 0)
                                          : ''
                      return (
                        <td
                          key={c.key}
                          className={cn(
                            'px-3 py-2 whitespace-nowrap tabular-nums',
                            c.key !== 'buyer' && 'text-right',
                          )}
                        >
                          {v}
                        </td>
                      )
                    })}
                    <td className="px-3 py-2" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
          <p className="text-[11px] text-muted-foreground">
            {real[0]?.basisNote ?? ''} Klik op een accountnaam voor Client
            Intelligence, op een actie voor de onderbouwing. Kolommen sorteer je
            door op de kop te klikken.
          </p>
        </>
      )}

      <Sheet open={picker} onOpenChange={setPicker}>
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-[420px]">
          <SheetHeader>
            <SheetTitle>Kolommen</SheetTitle>
          </SheetHeader>
          <ColumnPicker
            view={view}
            custom={custom ?? DEFAULT_COLS}
            onView={(v) => set({ view: v })}
            onCustom={(keys) => {
              setCustom(keys)
              window.localStorage.setItem(STORE, JSON.stringify(keys))
              set({ view: 'eigen' })
            }}
          />
        </SheetContent>
      </Sheet>

      <Sheet
        open={panel !== null}
        onOpenChange={(o) => (o ? null : setPanel(null))}
      >
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-[480px]">
          {panel ? (
            <>
              <SheetHeader>
                <SheetTitle>{panel.action}</SheetTitle>
              </SheetHeader>
              <div className="space-y-3 px-4 pb-6 text-sm">
                <p className="font-medium">
                  {panel.name}
                  {panel.demo ? ' (voorbeelddata)' : ''}
                </p>
                <span
                  className={cn(
                    'inline-block rounded-lg border px-2 py-0.5 text-xs',
                    CAT_TONE[panel.category].box,
                  )}
                >
                  {panel.category}
                </span>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    Waarom
                  </p>
                  <p>{panel.why}</p>
                </div>
                <TrajectPanel
                  slug={panel.slug}
                  views={panel.trajecten.length ? panel.trajecten : panel.traject ? [panel.traject] : []}
                  records={panel.trajectRecords}
                  demo={panel.demo}
                />
                {panel.facts.length ? (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">
                      Onderliggende data
                    </p>
                    <ul className="list-disc space-y-0.5 pl-4 text-xs">
                      {panel.facts.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <p className="text-xs">
                  <span className="text-muted-foreground">
                    Verantwoordelijke:
                  </span>{' '}
                  {panel.buyer ?? 'niet toegewezen'} ·{' '}
                  <span className="text-muted-foreground">evalueren op:</span>{' '}
                  {nl(panel.evaluateOn)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {panel.basisNote}
                </p>
                {panel.slug ? (
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={
                      <Link to="/weekly/$slug" params={{ slug: panel.slug }} />
                    }
                  >
                    Open Client Intelligence
                  </Button>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ColumnPicker({
  view,
  custom,
  onView,
  onCustom,
}: {
  view: string
  custom: string[]
  onView: (v: string) => void
  onCustom: (keys: string[]) => void
}) {
  const [keys, setKeys] = useState<string[]>(custom)
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= keys.length) return
    const next = [...keys]
    const a = next[i]
    const b = next[j]
    if (a === undefined || b === undefined) return
    next[i] = b
    next[j] = a
    setKeys(next)
  }
  return (
    <div className="space-y-4 px-4 pb-6 text-sm">
      <div>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
          Weergaven
        </p>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(PRESETS).map(([k, p]) => (
            <button
              key={k}
              type="button"
              onClick={() => onView(k)}
              className={cn(
                'rounded-lg border px-2.5 py-1 text-xs',
                view === k
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'hover:bg-muted',
              )}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onCustom(keys)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-xs',
              view === 'eigen'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'hover:bg-muted',
            )}
          >
            Eigen weergave
          </button>
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
          Eigen weergave: tonen, verbergen en volgorde
        </p>
        <ul className="space-y-1">
          {keys.map((k, i) => {
            const c = COLS.find((x) => x.key === k)
            return c ? (
              <li
                key={k}
                className="flex items-center gap-2 rounded-lg border px-2 py-1"
              >
                <input
                  type="checkbox"
                  checked
                  onChange={() => setKeys(keys.filter((x) => x !== k))}
                />
                <span className="flex-1">{c.label}</span>
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  aria-label="Omhoog"
                >
                  <ChevronUp className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  aria-label="Omlaag"
                >
                  <ChevronDown className="size-4" />
                </button>
              </li>
            ) : null
          })}
          {COLS.filter((c) => !keys.includes(c.key)).map((c) => (
            <li
              key={c.key}
              className="flex items-center gap-2 rounded-lg border border-dashed px-2 py-1 text-muted-foreground"
            >
              <input
                type="checkbox"
                checked={false}
                onChange={() => setKeys([...keys, c.key])}
              />
              <span>{c.label}</span>
            </li>
          ))}
        </ul>
        <Button size="sm" className="mt-2" onClick={() => onCustom(keys)}>
          Eigen weergave opslaan
        </Button>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Wordt op dit apparaat bewaard.
        </p>
      </div>
    </div>
  )
}
