import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CalendarRange,
  Check,
  ChevronLeft,
  Copy,
  History,
  ListPlus,
  MapPin,
  Megaphone,
  MessageCircle,
  NotebookPen,
  Phone,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { cn } from '#/lib/utils.ts'
import { ClientTabs } from '#/components/ClientTabs.tsx'
import { ContentPulse } from '#/components/content/ContentPulse.tsx'
import { createTaskFromAdvice } from '#/server/klantdashboard.ts'
import { WeekupdateGenerator } from '#/components/WeekupdateGenerator.tsx'
import { markAsSent } from '#/server/klantupdates.ts'
import {
  NOTE_SOORT,
  NOTE_TYPE,
  addWeeklyNote,
  loadWeeklyClient,
} from '#/server/weekly.ts'
import type { WeeklyDraft } from '#/server/weekly.ts'

/**
 * A client's week workspace: one reporting week at a time (week 1 to now), its figures, what changed,
 * the week update that was sent (archive) or the draft, the week plan as tasks, and the team's notes.
 * Phase 1 of Weekly Intelligence: the AI week analysis, plan approval and update generator follow.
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
  title: 'Weekly Intelligence',
})

type N = number | null
type Week = {
  n: number
  since: string
  until: string
  complete: boolean
  planSince: string
  planUntil: string
  spend: N
  metaLeads: N
  cpl: N
  activity: {
    newLeads: number
    telBooked: number
    locBooked: number
    shows: number
    noShows: number
    won: number
    wonFromEarlierWeeks: number
    dealValue: N
  }
  cohort: {
    leads: number
    telIntakes: number
    locIntakes: number
    clients: number
  }
  update: {
    number: N
    status: string
    source: string
    body: string
    sentAt: string | null
    reportedSpend: N
    reportedLeads: N
  } | null
  changes: { kind: string; title: string; date: string }[]
}
type Doc = {
  slug: string
  name: string
  type: string | null
  city: string | null
  mediaBuyer: string | null
  week: N
  phase: string | null
  historical: boolean
  dataEnd: string | null
  lastOptimisation: string | null
  dataQuality?: { level: string; issues: { level: string; text: string }[] }
  weekly?: { numbering: string; weeks: Week[] } | null
  creativeInfo?: Record<
    string,
    { name?: string; thumb?: string | null; advice?: string | null }
  >
  periods: {
    key: string
    creatives: {
      key: string
      live: boolean
      tested: boolean
      spend: N
      metaLeads: N
      cpl: N
      clients: N
    }[]
    decision?: {
      decision: string
      label: string
      basis: string
      diagnosis: string
      facts: string[]
      hypotheses: string[]
      actions: {
        title: string
        why: string
        action: string
        owner: string | null
        evaluateOn: string | null
      }[]
    }
  }[]
}

const TABS = {
  overzicht: 'Overzicht',
  weekplan: 'Weekplan',
  weekupdate: 'Weekupdate',
  historie: 'Historie',
  notities: 'Notities',
} as const
type Tab = keyof typeof TABS
type Search = { week?: number; tab?: Tab }

export const Route = createFileRoute('/_app/weekly/$slug')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    week: typeof s.week === 'number' && s.week > 0 ? s.week : undefined,
    tab:
      typeof s.tab === 'string' && s.tab in TABS ? (s.tab as Tab) : undefined,
  }),
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: async ({ params }) => {
    const r = await loadWeeklyClient({ data: { slug: params.slug } })
    if (r === null) throw notFound()
    return { ...r, doc: JSON.parse(r.dashboard) as Doc }
  },
  pendingComponent: () => (
    <div className="space-y-3">
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  ),
  notFoundComponent: () => (
    <EmptyState
      title="Geen klantgegevens"
      description="Deze klant is nog niet ingelezen uit FITLY OS."
    />
  ),
  component: WeeklyClientPage,
})

const eur = (v: N | undefined, dec = false) =>
  v === null || v === undefined
    ? 'N/B'
    : `€${v.toLocaleString('nl-NL', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 })}`
const num = (v: N | undefined) =>
  v === null || v === undefined ? 'N/B' : v.toLocaleString('nl-NL')
const date = (v: string | null | undefined) =>
  v ? v.split('-').reverse().join('-') : 'N/B'
const short = (v: string) => {
  const [, m, d] = v.split('-')
  return `${Number(d)} ${['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][Number(m) - 1] ?? ''}`
}
const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T12:00:00Z`)
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}

function Card({
  title,
  icon: Icon,
  action,
  className,
  children,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      className={cn('min-w-0 rounded-2xl border bg-card p-4', className)}
    >
      <header className="mb-3 flex items-center gap-2">
        <Icon className="size-4 shrink-0 text-ai" />
        <h2 className="truncate text-[15px] font-semibold">{title}</h2>
        {action ? (
          <div className="ml-auto shrink-0 text-xs">{action}</div>
        ) : null}
      </header>
      {children}
    </section>
  )
}

function Delta({
  now,
  before,
  good,
}: {
  now: N
  before: N | undefined
  good: 'up' | 'down' | 'none'
}) {
  if (now === null || before === null || before === undefined || before === 0)
    return (
      <span className="text-[11px] text-muted-foreground">vs vorige: N/B</span>
    )
  const ch = (now - before) / before
  const tone =
    good === 'none' || ch === 0
      ? 'text-muted-foreground'
      : (good === 'up') === ch > 0
        ? 'text-positive'
        : 'text-destructive'
  return (
    <span className={cn('text-[11px] font-semibold', tone)}>
      {ch > 0 ? '▲' : ch < 0 ? '▼' : '='}{' '}
      {`${ch > 0 ? '+' : ''}${Math.round(ch * 100)}%`}
    </span>
  )
}

function Tile({
  icon: Icon,
  label,
  value,
  now,
  before,
  good,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  now: N
  before: N | undefined
  good: 'up' | 'down' | 'none'
  sub?: string
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-card px-3 py-2">
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-ai" />
        <span className="truncate">{label}</span>
      </p>
      <p
        className={cn(
          'text-xl font-semibold tabular-nums',
          value === 'N/B' && 'text-unknown',
        )}
      >
        {value}
      </p>
      <Delta now={now} before={before} good={good} />
      {sub ? (
        <p className="truncate text-[10px] text-muted-foreground">{sub}</p>
      ) : null}
    </div>
  )
}

function Bubble({ text, meta }: { text: string; meta: string }) {
  return (
    <div className="rounded-2xl bg-positive-soft p-3">
      <p className="text-sm whitespace-pre-line text-foreground">{text}</p>
      <p className="mt-2 text-right text-[10px] text-muted-foreground">
        {meta}
      </p>
    </div>
  )
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => setDone(true))
      }}
    >
      {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}{' '}
      {done ? 'Gekopieerd' : 'Kopieer bericht'}
    </Button>
  )
}

function UpdatePanel({
  w,
  latest,
  drafts,
  slug,
}: {
  w: Week
  latest: boolean
  drafts: WeeklyDraft[]
  slug: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const mine = drafts.filter(
    (x) => x.since && x.since >= addDays(w.since, -6) && x.since <= w.until,
  )
  const run = async (f: () => Promise<unknown>, ok: string) => {
    setBusy(true)
    setMsg(null)
    try {
      await f()
      setMsg(ok)
      await router.invalidate()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Mislukt.')
    } finally {
      setBusy(false)
    }
  }
  if (w.update)
    return (
      <div className="space-y-2">
        <span className="inline-flex items-center gap-1 rounded-lg border border-positive/25 bg-positive-soft px-2 py-0.5 text-xs font-medium text-positive">
          <Check className="size-3.5" /> Verstuurd
          {w.update.number ? ` · update #${w.update.number}` : ''}
        </span>
        <Bubble
          text={w.update.body}
          meta={`${w.update.source === 'google_doc_import' ? 'Origineel, geïmporteerd uit Google Doc' : 'Verstuurd'} · verzenddatum ${date(w.update.sentAt)}`}
        />
        <CopyButton text={w.update.body} />
      </div>
    )
  return (
    <div className="space-y-2">
      {mine.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
          Nog geen weekupdate voor deze week.
        </p>
      ) : (
        mine.map((x) => (
          <div key={x.id} className="space-y-2">
            <span
              className={cn(
                'inline-flex rounded-lg border px-2 py-0.5 text-xs font-medium',
                x.sent
                  ? 'border-positive/25 bg-positive-soft text-positive'
                  : 'border-warning/30 bg-warning-soft text-warning-strong',
              )}
            >
              {x.sent ? 'Verstuurd' : 'Concept'} · periode {date(x.since)} –{' '}
              {date(x.until)}
            </span>
            <Bubble
              text={x.text}
              meta={
                x.sent
                  ? `Verstuurd ${date(x.sentOn)}`
                  : 'Concept, nog niet verstuurd'
              }
            />
            <div className="flex flex-wrap gap-1.5">
              <CopyButton text={x.text} />
              {!x.sent ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => markAsSent({ data: { recordId: x.id } }),
                      'Gemarkeerd als verstuurd.',
                    )
                  }
                >
                  <Check className="size-3.5" /> Markeer als verstuurd
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                nativeButton={false}
                render={<Link to="/updates" />}
              >
                Bewerken in Klantupdates
              </Button>
            </div>
          </div>
        ))
      )}
      {latest && mine.length === 0 ? (
        <Button
          size="sm"
          nativeButton={false}
          render={
            <Link
              to="/weekly/$slug"
              params={{ slug }}
              search={{ tab: 'weekupdate' }}
            />
          }
        >
          <Sparkles className="size-3.5" /> Naar de Weekupdate Generator
        </Button>
      ) : null}
      {msg ? <p className="text-xs font-medium">{msg}</p> : null}
    </div>
  )
}

function WeeklyClientPage() {
  const { doc: d, tasks, drafts, notes, klantId } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const weeks = d.weekly?.weeks ?? []
  const last = weeks[weeks.length - 1]
  const w = weeks.find((x) => x.n === search.week) ?? last
  const tab = search.tab ?? 'overzicht'
  const set = (patch: Search) =>
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      resetScroll: false,
    })
  if (!w || !last)
    return (
      <EmptyState
        title="Nog geen weekgegevens"
        description="Lees deze klant opnieuw in vanuit FITLY OS; de export bevat dan de rapportageweken."
      />
    )
  const pw = weeks.find((x) => x.n === w.n - 1)
  const latest = w.n === last.n
  const p7 = d.periods.find((x) => x.key === '7d')
  const dc = p7?.decision
  const openTasks = tasks.filter((t) => t.open)
  const nextEval =
    dc?.actions
      .map((a) => a.evaluateOn)
      .filter((x): x is string => x !== null)
      .sort()[0] ?? null
  const updateStatus = w.update
    ? 'Verstuurd'
    : drafts.some(
          (x) =>
            x.since && x.since >= addDays(w.since, -6) && x.since <= w.until,
        )
      ? 'Concept'
      : 'Nog niet gegenereerd'

  return (
    <div className="space-y-3">
      <Link
        to="/weekly"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Weekly Intelligence
      </Link>

      <ClientTabs slug={d.slug} klantId={klantId} active="weekly" />

      <div className="flex flex-wrap items-start gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sidebar text-base font-bold text-primary">
          {d.name
            .split(/\s+/)
            .slice(0, 2)
            .map((x) => x[0])
            .join('')
            .toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold tracking-tight">
            {d.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Weekupdate #{w.n} · rapportageweek {short(w.since)} –{' '}
            {short(w.until)} · plant {short(w.planSince)} – {short(w.planUntil)}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
            <span
              className="rounded-lg border px-2 py-0.5"
              title={d.weekly?.numbering}
            >
              Dashboardweek {d.week ?? 'N/B'}
              {d.phase ? ` · ${d.phase}` : ''}
            </span>
            <span className="rounded-lg border px-2 py-0.5">
              {d.mediaBuyer ?? 'Media buyer: niet toegewezen'}
            </span>
            <span
              className={cn(
                'rounded-lg border px-2 py-0.5',
                d.historical &&
                  'border-warning/30 bg-warning-soft text-warning-strong',
              )}
            >
              {d.historical
                ? `Historische modus · data t/m ${date(d.dataEnd)}`
                : `Live · t/m ${date(d.dataEnd)}`}
            </span>
            <span className="rounded-lg border px-2 py-0.5">
              Datakwaliteit:{' '}
              {d.dataQuality?.level === 'goed'
                ? 'goed'
                : d.dataQuality?.level === 'let_op'
                  ? 'let op'
                  : d.dataQuality
                    ? 'beperkt'
                    : 'N/B'}
            </span>
            <span className="rounded-lg border px-2 py-0.5">
              Weekupdate: {updateStatus}
            </span>
            <span className="rounded-lg border px-2 py-0.5">
              Laatste optimalisatie: {date(d.lastOptimisation)}
            </span>
            <span className="rounded-lg border border-ai/25 bg-ai-soft px-2 py-0.5 text-ai-strong">
              Volgende evaluatie: {date(nextEval)}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              disabled={!pw}
              onClick={() => set({ week: w.n - 1 })}
            >
              <ArrowLeft className="size-3.5" /> Vorige week
            </Button>
            <OptionSelect
              label="Week"
              value={String(w.n)}
              options={[...weeks].reverse().map((x) => ({
                value: String(x.n),
                label: `Week ${x.n} · ${short(x.since)} – ${short(x.until)}`,
              }))}
              onChange={(v) => set({ week: v ? Number(v) : undefined })}
              className="h-8 min-w-52"
            />
            <Button
              size="sm"
              variant="outline"
              disabled={latest}
              onClick={() => set({ week: w.n + 1 })}
            >
              Volgende <ArrowRight className="size-3.5" />
            </Button>
          </div>
          <Button
            size="sm"
            variant="ghost"
            nativeButton={false}
            render={
              <Link to="/klantdashboard/$slug" params={{ slug: d.slug }} />
            }
          >
            Naar klantdashboard
          </Button>
        </div>
      </div>

      {!w.complete ? (
        <p className="flex items-center gap-1.5 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning-strong">
          <AlertTriangle className="size-4" /> Deze rapportageweek is nog niet
          volledig: data t/m {date(d.dataEnd)}, week loopt t/m {date(w.until)}.
          Cijfers zijn voorlopig.
        </p>
      ) : null}

      <div className="flex gap-1 border-b" role="tablist">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => set({ tab: t === 'overzicht' ? undefined : t })}
            className={cn(
              '-mb-px border-b-2 px-3 py-2 text-sm',
              tab === t
                ? 'border-primary font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {TABS[t]}
          </button>
        ))}
      </div>

      {tab === 'overzicht' ? (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
          <div className="min-w-0 space-y-3">
            <Card
              title="Resultaten rapportageweek"
              icon={CalendarRange}
              action={
                <span className="text-muted-foreground">
                  {short(w.since)} – {short(w.until)}
                </span>
              }
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
                <Tile
                  icon={Megaphone}
                  label="Spend"
                  value={eur(w.spend, true)}
                  now={w.spend}
                  before={pw?.spend}
                  good="none"
                />
                <Tile
                  icon={Users}
                  label="Leads (Meta)"
                  value={num(w.metaLeads)}
                  now={w.metaLeads}
                  before={pw?.metaLeads}
                  good="up"
                />
                <Tile
                  icon={Megaphone}
                  label="CPL"
                  value={eur(w.cpl, true)}
                  now={w.cpl}
                  before={pw?.cpl}
                  good="down"
                />
                <Tile
                  icon={UserPlus}
                  label="Nieuwe klanten"
                  value={num(w.activity.won)}
                  now={w.activity.won}
                  before={pw?.activity.won}
                  good="up"
                  sub={
                    w.activity.won
                      ? `${w.activity.wonFromEarlierWeeks} uit leads van eerdere weken`
                      : undefined
                  }
                />
                <Tile
                  icon={Phone}
                  label="Tel. intakes geboekt"
                  value={num(w.activity.telBooked)}
                  now={w.activity.telBooked}
                  before={pw?.activity.telBooked}
                  good="up"
                />
                <Tile
                  icon={MapPin}
                  label="Locatie-intakes geboekt"
                  value={num(w.activity.locBooked)}
                  now={w.activity.locBooked}
                  before={pw?.activity.locBooked}
                  good="up"
                />
                <Tile
                  icon={CalendarCheck}
                  label="Shows (gemarkeerd)"
                  value={num(w.activity.shows)}
                  now={w.activity.shows}
                  before={pw?.activity.shows}
                  good="up"
                  sub="alleen geregistreerde shows"
                />
                <Tile
                  icon={UserPlus}
                  label="Dealwaarde nieuwe klanten"
                  value={eur(w.activity.dealValue)}
                  now={w.activity.dealValue}
                  before={pw?.activity.dealValue}
                  good="up"
                />
              </div>
              <p className="mt-2 rounded-lg bg-muted/60 px-3 py-2 text-xs">
                <span className="font-medium">
                  Leads van deze week (cohort):
                </span>{' '}
                {w.cohort.leads} leads → {w.cohort.telIntakes} tel. intake →{' '}
                {w.cohort.locIntakes} locatie-intake → {w.cohort.clients} klant
                tot nu toe
                {latest ? ' (kan nog groeien)' : ''}.
              </p>
            </Card>
            {latest && dc ? (
              <Card
                title="Analyse & aanbeveling"
                icon={Sparkles}
                action={
                  <span className="rounded-lg border border-ai/25 bg-ai-soft px-2 py-0.5 font-medium text-ai-strong">
                    {dc.label}
                  </span>
                }
              >
                <p className="text-sm font-semibold">{dc.diagnosis}</p>
                <ul className="mt-2 space-y-1 text-xs">
                  {dc.facts.map((f, i) => (
                    <li key={`f${i}`}>
                      <span className="mr-1 rounded border px-1 text-[10px] font-semibold">
                        Feit
                      </span>
                      {f}
                    </li>
                  ))}
                  {dc.hypotheses.map((h, i) => (
                    <li key={`h${i}`}>
                      <span className="mr-1 rounded border border-warning/30 bg-warning-soft px-1 text-[10px] font-semibold text-warning-strong">
                        Hypothese
                      </span>
                      {h}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Bron: beslisregels over de laatste 7 dagen met data. De
                  AI-weekanalyse per rapportageweek volgt in fase 2.
                </p>
              </Card>
            ) : null}
          </div>
          <div className="min-w-0 space-y-3">
            <ContentPulse slug={d.slug} />
            <Card title="Wijzigingen en beslissingen deze week" icon={History}>
              {w.changes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Geen wijzigingen vastgelegd in het logboek.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {w.changes.map((c, i) => (
                    <li key={i} className="border-l-2 border-ai/40 pl-2">
                      <p className="text-[11px] text-muted-foreground">
                        {date(c.date)} · {c.kind}
                      </p>
                      <p>{c.title}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            {latest && p7 ? (
              <Card title="Creatives (laatste 7 dagen)" icon={Sparkles}>
                <ul className="space-y-2">
                  {p7.creatives
                    .filter((c) => (c.spend ?? 0) > 0)
                    .sort((a, b) => (b.spend ?? 0) - (a.spend ?? 0))
                    .slice(0, 4)
                    .map((c) => {
                      const info = d.creativeInfo?.[c.key]
                      return (
                        <li
                          key={c.key}
                          className="flex items-center gap-2 text-xs"
                        >
                          <span className="size-10 shrink-0 overflow-hidden rounded-lg bg-unknown-soft">
                            {info?.thumb ? (
                              <img
                                src={info.thumb}
                                alt=""
                                className="size-full object-cover"
                              />
                            ) : null}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              {info?.name ?? c.key}
                            </span>
                            <span className="text-muted-foreground">
                              {eur(c.spend, true)} · {num(c.metaLeads)} leads ·
                              CPL {eur(c.cpl, true)}
                            </span>
                          </span>
                          <span className="rounded-lg border px-1.5 py-0.5 text-[10px]">
                            {c.tested ? (info?.advice ?? 'N/B') : 'Meer data'}
                          </span>
                        </li>
                      )
                    })}
                </ul>
              </Card>
            ) : null}
            {latest && dc && dc.actions.length > 0 ? (
              <Card title="Voorgestelde acties" icon={ListPlus}>
                <ActionList slug={d.slug} actions={dc.actions} />
              </Card>
            ) : null}
          </div>
          <div className="min-w-0">
            <Card
              title="Weekupdate"
              icon={MessageCircle}
              className="xl:sticky xl:top-3"
            >
              <UpdatePanel
                w={w}
                latest={latest}
                drafts={drafts}
                slug={d.slug}
              />
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'weekplan' ? (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Card
            title={`Weekplan ${short(w.planSince)} – ${short(w.planUntil)}`}
            icon={ListPlus}
            action={
              <span className="text-muted-foreground">
                {openTasks.length} open
              </span>
            }
          >
            {tasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nog geen taken voor deze klant.
              </p>
            ) : (
              <ul className="divide-y">
                {tasks.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-start gap-2 py-2 text-sm"
                  >
                    <span
                      className={cn(
                        'mt-0.5 size-4 shrink-0 rounded border',
                        !t.open && 'border-positive bg-positive',
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block font-medium',
                          !t.open && 'text-muted-foreground line-through',
                        )}
                      >
                        {t.title}
                      </span>
                      {t.details ? (
                        <span className="line-clamp-2 block text-xs text-muted-foreground">
                          {t.details}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-right text-xs text-muted-foreground">
                      {date(t.deadline)}
                      <span className="block">
                        {t.owner ?? 'niet toegewezen'}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">
              Taken komen uit het centrale takenoverzicht. Het AI-weekplan met
              goedkeuren volgt in fase 3.
            </p>
          </Card>
          <Card title="Taak toevoegen" icon={ListPlus}>
            <TaskForm slug={d.slug} deadline={w.planUntil} />
          </Card>
        </div>
      ) : null}

      {tab === 'weekupdate' ? (
        <div className="space-y-3">
          {w.update ? null : (
            <WeekupdateGenerator slug={d.slug} week={w.n} clientName={d.name} />
          )}
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Card
              title="Gecontroleerde cijfers"
              icon={CalendarRange}
              action={
                <span className="text-muted-foreground">
                  {short(w.since)} – {short(w.until)}
                </span>
              }
            >
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="py-1">KPI</th>
                    <th className="py-1 text-right">In de update</th>
                    <th className="py-1 text-right">Huidige data</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t">
                    <td className="py-1">Spend</td>
                    <td className="text-right">
                      {eur(w.update?.reportedSpend ?? null, true)}
                    </td>
                    <td className="text-right">{eur(w.spend, true)}</td>
                  </tr>
                  <tr className="border-t">
                    <td className="py-1">Leads (Meta)</td>
                    <td className="text-right">
                      {num(w.update?.reportedLeads ?? null)}
                    </td>
                    <td className="text-right">{num(w.metaLeads)}</td>
                  </tr>
                  <tr className="border-t">
                    <td className="py-1">Tel. / locatie-intakes geboekt</td>
                    <td className="text-right">N/B</td>
                    <td className="text-right">
                      {w.activity.telBooked} / {w.activity.locBooked}
                    </td>
                  </tr>
                  <tr className="border-t">
                    <td className="py-1">Nieuwe klanten</td>
                    <td className="text-right">N/B</td>
                    <td className="text-right">
                      {w.activity.won} ({w.activity.wonFromEarlierWeeks} uit
                      eerdere weken)
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-muted-foreground">
                &quot;In de update&quot; is wat de klant destijds is verteld;
                &quot;huidige data&quot; komt uit Meta en GoHighLevel zoals nu
                opgeslagen. Kleine verschillen ontstaan door latere correcties
                in Meta.
              </p>
            </Card>
            <Card title="WhatsApp-weekupdate" icon={MessageCircle}>
              {w.update ? (
                <UpdatePanel
                  w={w}
                  latest={latest}
                  drafts={drafts}
                  slug={d.slug}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Deze week wordt hierboven gemaakt in de Weekupdate Generator.
                  Verstuurde weekupdates blijven ongewijzigd in het archief.
                </p>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'historie' ? (
        <Card title="Alle weken" icon={History}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-xs [&_td]:pr-3 [&_th]:pr-3">
              <thead className="text-left whitespace-nowrap text-muted-foreground">
                <tr>
                  <th className="py-1">Week</th>
                  <th className="py-1">Periode</th>
                  <th className="py-1 text-right">Spend</th>
                  <th className="py-1 text-right">Leads</th>
                  <th className="py-1 text-right">CPL</th>
                  <th className="py-1 text-right">Tel.</th>
                  <th className="py-1 text-right">Locatie</th>
                  <th className="py-1 text-right">Klanten (week)</th>
                  <th className="py-1 text-right">Klanten (cohort)</th>
                  <th className="py-1">Belangrijkste wijziging</th>
                  <th className="py-1">Weekupdate</th>
                </tr>
              </thead>
              <tbody>
                {[...weeks].reverse().map((x) => (
                  <tr
                    key={x.n}
                    className={cn(
                      'cursor-pointer border-t hover:bg-muted/60',
                      x.n === w.n && 'bg-ai-soft/50',
                    )}
                    onClick={() => set({ week: x.n, tab: undefined })}
                  >
                    <td className="py-1.5 font-medium">#{x.n}</td>
                    <td className="whitespace-nowrap">
                      {short(x.since)} – {short(x.until)}
                      {x.complete ? '' : ' (lopend)'}
                    </td>
                    <td className="text-right tabular-nums">{eur(x.spend)}</td>
                    <td className="text-right tabular-nums">
                      {num(x.metaLeads)}
                    </td>
                    <td className="text-right tabular-nums">
                      {eur(x.cpl, true)}
                    </td>
                    <td className="text-right tabular-nums">
                      {x.activity.telBooked}
                    </td>
                    <td className="text-right tabular-nums">
                      {x.activity.locBooked}
                    </td>
                    <td className="text-right tabular-nums">
                      {x.activity.won}
                    </td>
                    <td className="text-right tabular-nums">
                      {x.cohort.clients}
                    </td>
                    <td className="max-w-56 truncate">
                      {x.changes[0]?.title ?? '–'}
                    </td>
                    <td>{x.update ? 'Verstuurd' : 'Geen'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Klanten (week): klant geworden in die week, ongeacht wanneer de lead
            kwam. Klanten (cohort): leads uit die week die tot nu toe klant
            werden. {d.weekly?.numbering}
          </p>
        </Card>
      ) : null}

      {tab === 'notities' ? (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Card title="Notities en klantkennis" icon={NotebookPen}>
            {notes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nog geen notities.
              </p>
            ) : (
              <ul className="space-y-2">
                {notes.map((n) => (
                  <li
                    key={n.id}
                    className="rounded-lg border px-3 py-2 text-sm"
                  >
                    <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      {date(n.date)} · {n.soort ?? 'N/B'}
                      {n.type ? (
                        <span className="rounded border px-1">{n.type}</span>
                      ) : null}
                      {n.by ? `· ${n.by}` : ''}
                    </p>
                    <p className="font-medium">{n.title}</p>
                    {n.details ? (
                      <p className="text-xs whitespace-pre-line text-muted-foreground">
                        {n.details}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Notitie toevoegen" icon={NotebookPen}>
            {klantId ? (
              <NoteForm klantId={klantId} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Klant niet gevonden in Klanten.
              </p>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  )
}

function ActionList({
  slug,
  actions,
}: {
  slug: string
  actions: {
    title: string
    why: string
    action: string
    owner: string | null
    evaluateOn: string | null
  }[]
}) {
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <ol className="space-y-2">
      {actions.map((a, i) => (
        <li key={a.title} className="flex items-start gap-2 text-sm">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ai text-[11px] font-semibold text-white">
            {i + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{a.title}</span>
            <span className="block text-xs text-muted-foreground">
              {a.action}
            </span>
            <span className="text-[11px] text-muted-foreground">
              Evalueren {date(a.evaluateOn)} · {a.owner ?? 'niet toegewezen'}
            </span>
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void createTaskFromAdvice({
                data: {
                  slug,
                  title: a.title,
                  details: `${a.action}\n\nOnderbouwing: ${a.why}`,
                  deadline: a.evaluateOn,
                },
              })
                .then((r) =>
                  setMsg(
                    r.existing
                      ? `"${a.title}" staat al open.`
                      : `Taak "${a.title}" aangemaakt.`,
                  ),
                )
                .catch((e: unknown) =>
                  setMsg(e instanceof Error ? e.message : 'Mislukt.'),
                )
                .finally(() => setBusy(false))
            }}
          >
            <ListPlus className="size-3.5" /> Taak
          </Button>
        </li>
      ))}
      {msg ? <li className="text-xs font-medium">{msg}</li> : null}
    </ol>
  )
}

function TaskForm({ slug, deadline }: { slug: string; deadline: string }) {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [due, setDue] = useState(deadline)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        setBusy(true)
        void createTaskFromAdvice({
          data: { slug, title, details, deadline: due || null },
        })
          .then(async (r) => {
            setMsg(r.existing ? 'Deze taak staat al open.' : 'Taak toegevoegd.')
            setTitle('')
            setDetails('')
            await router.invalidate()
          })
          .catch((err: unknown) =>
            setMsg(err instanceof Error ? err.message : 'Mislukt.'),
          )
          .finally(() => setBusy(false))
      }}
    >
      <Input
        placeholder="Taak"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
        maxLength={200}
      />
      <Textarea
        placeholder="Omschrijving en onderbouwing"
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        rows={3}
      />
      <Input
        type="date"
        value={due}
        onChange={(e) => setDue(e.target.value)}
        aria-label="Deadline"
      />
      <Button size="sm" type="submit" disabled={busy || title.trim() === ''}>
        <ListPlus className="size-3.5" /> Toevoegen
      </Button>
      {msg ? <p className="text-xs font-medium">{msg}</p> : null}
    </form>
  )
}

function NoteForm({ klantId }: { klantId: string }) {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [soort, setSoort] = useState<keyof typeof NOTE_SOORT>(
    'b0e22ff9-f6a5-406c-ac6d-623662263985',
  )
  const [type, setType] = useState<keyof typeof NOTE_TYPE>(
    '5b2f808a-5246-4355-8e14-34afd2451b14',
  )
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        setBusy(true)
        void addWeeklyNote({ data: { klantId, title, details, soort, type } })
          .then(async () => {
            setMsg('Notitie opgeslagen.')
            setTitle('')
            setDetails('')
            await router.invalidate()
          })
          .catch((err: unknown) =>
            setMsg(err instanceof Error ? err.message : 'Mislukt.'),
          )
          .finally(() => setBusy(false))
      }}
    >
      <Input
        placeholder="Onderwerp"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        required
        maxLength={200}
      />
      <Textarea
        placeholder="Wat weet je dat niet in Meta of GoHighLevel staat?"
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        rows={4}
      />
      <div className="flex flex-wrap gap-2">
        <OptionSelect
          label="Soort"
          value={soort}
          options={Object.entries(NOTE_SOORT).map(([value, label]) => ({
            value,
            label,
          }))}
          onChange={(v) => {
            if (v && v in NOTE_SOORT) setSoort(v as keyof typeof NOTE_SOORT)
          }}
        />
        <OptionSelect
          label="Type"
          value={type}
          options={Object.entries(NOTE_TYPE).map(([value, label]) => ({
            value,
            label,
          }))}
          onChange={(v) => {
            if (v && v in NOTE_TYPE) setType(v as keyof typeof NOTE_TYPE)
          }}
        />
      </div>
      <Button size="sm" type="submit" disabled={busy || title.trim() === ''}>
        <NotebookPen className="size-3.5" /> Opslaan
      </Button>
      {msg ? <p className="text-xs font-medium">{msg}</p> : null}
    </form>
  )
}
