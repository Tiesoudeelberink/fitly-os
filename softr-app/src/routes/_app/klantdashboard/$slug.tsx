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
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clapperboard,
  Coins,
  Crosshair,
  ExternalLink,
  Film,
  FlaskConical,
  History,
  Info,
  Layers,
  LineChart,
  ListPlus,
  MapPin,
  Megaphone,
  Minus,
  Phone,
  Play,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { BackLink } from '#/components/kit/back-link.tsx'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { Button } from '#/components/ui/button.tsx'
import { cn } from '#/lib/utils.ts'
import { stamp } from '#/lib/nl-format.ts'
import {
  ClientsDrawer,
  LocationDrawer,
  PhoneDrawer,
} from '#/components/KlantdashboardDrawers.tsx'
import type { Journeys } from '#/components/KlantdashboardDrawers.tsx'
import {
  createTaskFromAdvice,
  generateWeekupdate,
  loadDecisions,
  loadKlantdashboard,
  recordDecision,
} from '#/server/klantdashboard.ts'

/**
 * The Master Client Dashboard of one client, as FITLY OS computes it (same KPI module, same decision
 * rules). Five periods are precomputed; the period tabs only switch between them. The guarantee follows
 * the contract, not the period. Deep dives open in a side panel on this page. Nothing here changes Meta
 * or GoHighLevel: the buttons write a task, a log line or a draft update in this app only.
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
  title: 'Klantdashboard',
})

const FITLY_OS = 'https://fitly-os.vercel.app'

type N = number | null
type Item = {
  kind: 'feit' | 'hypothese' | 'advies'
  title: string
  why: string
  action?: string
  evaluateOn?: string
  tone: string
}
type Point = {
  week: string
  spend: N
  metaLeads: N
  cpl: N
  ghlLeads?: N
  intakes: N
  clients: N
}
type Creative = {
  key: string
  tested: boolean
  name: string
  live: boolean
  status: string | null
  ads: number
  linked: boolean
  driveUrl: string | null
  driveFileId: string | null
  thumb: string | null
  spend: N
  metaLeads: N
  cpl: N
  intakes: N
  clients: N
  costPerClient: N
  advice: string | null
  adviceWhy: string | null
  metaAdIds: string[]
  campaign: string | null
  startedOn: string | null
  format: string | null
  hook: string | null
  angle: string | null
  script: string | null
  body: string | null
  headline: string | null
  lifetime: { spend: N; metaLeads: N; clients: N }
}
type DecisionKey =
  | 'behouden'
  | 'monitoren'
  | 'optimaliseren'
  | 'opschaling_onderzoeken'
  | 'recovery'
  | 'onvoldoende_data'
type Decision = {
  decision: DecisionKey
  label: string
  diagnosis: string
  basis: string
  tone: string
  facts: string[]
  hypotheses: string[]
  actions: {
    title: string
    why: string
    action: string
    owner: string | null
    evaluateOn: string | null
    basis: string
  }[]
}
type Period = {
  key: string
  label: string
  since: string | null
  until: string
  prevKnown: boolean
  kpi: {
    spend: N
    metaLeads: N
    cpl: N
    intakes: N
    shows: N
    clients: N
    ghlLeads: N
    costPerClient: N
    revenue: N
    spendChange: N
    leadsChange: N
    cplChange: N
    intakesChange: N
    clientsChange: N
    costPerClientChange: N
    revenueChange: N
    telIntakes?: N
    locIntakes?: N
    telIntakesChange?: N
    locIntakesChange?: N
  }
  journeys?: Journeys | null
  prev: {
    since: string
    until: string
    spend: N
    metaLeads: N
    cpl: N
    intakes: N
    clients: N
    costPerClient: N
    revenue: N
  } | null
  budget: {
    adBudget: N
    budgetForPeriod: N
    utilisation: N
    dailyBudget: N
    basis: string | null
  }
  funnel: { key: string; label: string; value: N }[] | null
  sales: { bookingRate: N; showRate: N; closingRate: N; noShows: N }
  trend: Point[]
  trendPrev: Point[]
  trendMonth: Point[]
  trendMonthPrev: Point[]
  creatives: Creative[]
  bottleneck: { key: string; label: string; detail: string; tone: string }
  briefing: Item[]
  decision: Decision
  appointments?: {
    bookedLeads: number
    keptLeads: number
    cancelledOnly: number
    appointments: number
    showMarked: boolean
    shows: N
    noShows: N
    intakeToClient: N
    wonWithoutIntake: number
    telLeads?: number
    locLeads?: number
    markedShows?: number
    unmarkedOnSite?: number
    showCoverage?: N
    sources?: string
  } | null
  followUp?: {
    calls: number
    reachedCalls: number
    calledLeads: number
    reachedLeads: number
    callRate: N
    pickUpRate: N
    medianFirstCallMinutes: N
    within5min: number
    measuredFirstCalls: number
    personal: number
    automatic: number
  } | null
}

/** Minutes as words: 45 min, 35,6 uur, 3 dagen (as in FITLY OS). */
function duration(min: number): string {
  if (min < 90) return `${Math.round(min)} min`
  if (min < 48 * 60)
    return `${(min / 60).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} uur`
  return `${Math.round(min / 1440)} dagen`
}
type Dash = {
  slug: string
  name: string
  type: string | null
  city: string | null
  status: string
  mediaBuyer: string | null
  week: N
  phase: string | null
  historical: boolean
  dataEnd: string | null
  metaEnd: string | null
  ghlEnd: string | null
  lastOptimisation: string | null
  ids?: { metaAdAccount: string | null; ghlLocation: string | null }
  dataQuality?: {
    level: 'goed' | 'let_op' | 'beperkt'
    issues: { level: string; text: string }[]
  }
  revenueWeeks?: { week: string; revenue: number; clients: number }[]
  unusedAssets?: {
    name: string
    driveUrl: string | null
    driveFileId: string | null
    status: string | null
    hook: string | null
    angle: string | null
  }[]
  guarantee: {
    target: N
    revenue: N
    revenueSource: string
    ghlDealValue: N
    progress: N
    remaining: N
    start: string | null
    end: string | null
    daysLeft: N
    achievedOn: string | null
    recovery: boolean
    definition: string
  }
  forecast: {
    next30: N
    basisClients: number
    avgDeal: N
    windowEnd: string | null
    assumption: string
  }
  campaign: {
    activeCampaigns: number
    activeAds: number
    offer: string | null
    funnelVersion: string | null
    adBudget: N
  }
  quality: {
    intakesIncomplete: boolean
    reportIntakes: N
    ghlIntakesAllTime: number
    showsUnseparated: boolean
  }
  callDataKnown: boolean
  plans: {
    kind: string
    title: string
    details: string | null
    due: string | null
    status: string
  }[]
  tasks: {
    title: string
    due: string | null
    urgency: string | null
    evaluate: string | null
    owner: string | null
  }[]
  content: {
    liveAds: number
    retest: number
    unused: number
    videos: number
    lastShoot: string | null
    nextShoot?: string | null
    reference?: string | null
    nextShootRule?: string
    proposedLinks: number
    confirmedLinks: number
  }
  contract: {
    start: string
    end: string | null
    value: N
    adBudget: N
    standardDeal: N
    guaranteeType: string | null
    target: N
    discount: N
    extension: string | null
    renewal: string | null
  } | null
  structure: {
    campaign: string
    adsets: { id: string; ads: { name: string; status: string | null }[] }[]
  }[]
  funnelVersions: {
    name: string
    start_date: string | null
    end_date: string | null
    questions: { vraag: string; opties?: string[] }[]
    notes: string | null
  }[]
  scripts: {
    title: string
    hook: string | null
    angle: string | null
    script: string | null
  }[]
  log: {
    kind: string
    title: string
    details: string | null
    happened_on: string
    source: string
  }[]
  history: {
    start: string
    end: string
    scope: string
    spend?: N
    meta_leads?: N
    intakes?: N
    clients?: N
    revenue?: N
  }[]
  benchmarks: {
    segment: string
    period: string
    metric: string
    median: N
    sample_size: N
  }[]
  breakdowns: {
    dimension: string
    key1: string
    key2: string | null
    spend: N
    leads: N
    period_start: string
    period_end: string
  }[]
  updates: {
    kind: string
    period_start: string
    period_end: string
    status: string
    body: string
  }[]
  periods: Period[]
}

const PANELS = {
  campagnes: 'Campagne- en adsetstructuur',
  creatives: 'Volledige creative ranking',
  creative: 'Creative',
  scripts: 'Scripts, hooks en angles',
  platform: 'Facebook vs Instagram en plaatsingen',
  doelgroep: 'Leeftijd en geslacht',
  funnel: 'Funnelversies en formuliervragen',
  historie: 'Historische resultaten',
  benchmarks: 'Branchebenchmarks',
  logboek: 'Optimalisatielogboek',
  contract: 'Contractgegevens',
  updates: 'Wekelijkse klantupdates',
  opvolging: 'Leadopvolging',
  intakes: 'Intakes en booking rate',
  shows: 'Shows en show-up rate',
  closing: 'Closing en intake → klant',
  kwaliteit: 'Datakwaliteit',
  prognose: 'Omzetprognose',
  beslissingen: 'Beslissingen',
  tel: 'Telefonische intakes',
  locatie: 'Intakes op locatie',
  klanten: 'Nieuwe klanten',
} as const
type PanelKey = keyof typeof PANELS

const CREATIVE_FILTERS = {
  live: 'Live',
  historisch: 'Historisch',
  retest: 'Retest',
  ongebruikt: 'Ongebruikt',
} as const
type CreativeFilter = keyof typeof CREATIVE_FILTERS

type Search = {
  periode?: string
  paneel?: PanelKey
  creatives?: CreativeFilter
  creative?: string
}

export const Route = createFileRoute('/_app/klantdashboard/$slug')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    periode: typeof s.periode === 'string' ? s.periode : undefined,
    paneel:
      typeof s.paneel === 'string' && s.paneel in PANELS
        ? (s.paneel as PanelKey)
        : undefined,
    creatives:
      typeof s.creatives === 'string' && s.creatives in CREATIVE_FILTERS
        ? (s.creatives as CreativeFilter)
        : undefined,
    creative: typeof s.creative === 'string' ? s.creative : undefined,
  }),
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: async ({ params }) => {
    const [row, decisions] = await Promise.all([
      loadKlantdashboard({ data: { slug: params.slug } }),
      loadDecisions({ data: { slug: params.slug } }),
    ])
    if (row === null) throw notFound()
    const d = JSON.parse(row.dashboard) as Dash & {
      creativeInfo?: Record<string, Partial<Creative>>
    }
    // Names, texts and thumbnails come once per creative; each period carries only its figures.
    const info = d.creativeInfo ?? {}
    for (const p of d.periods)
      p.creatives = p.creatives.map((c) => ({ ...info[c.key], ...c }))
    return { bijgewerkt: row.bijgewerkt, d, decisions }
  },
  pendingComponent: () => (
    <div className="space-y-3">
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  ),
  notFoundComponent: () => (
    <EmptyState
      title="Geen dashboard voor deze klant"
      description="Deze klant is nog niet ingelezen uit FITLY OS."
    >
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={<Link to="/klantdashboard" />}
      >
        Alle klantdashboards
      </Button>
    </EmptyState>
  ),
  component: DashboardPage,
})

const eur = (v: N | undefined, dec = false) =>
  v === null || v === undefined
    ? 'onbekend'
    : `€${v.toLocaleString('nl-NL', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 })}`
const num = (v: N | undefined) =>
  v === null || v === undefined ? 'onbekend' : v.toLocaleString('nl-NL')
const pct = (v: N | undefined) =>
  v === null || v === undefined ? 'onbekend' : `${Math.round(v * 100)}%`
const date = (v: string | null | undefined) =>
  v ? v.split('-').reverse().join('-') : 'onbekend'
/** Short KPI form: N/B for unknown, as the brief asks. */
const nb = (s: string) => (s === 'onbekend' ? 'N/B' : s)

type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'ai' | 'unknown'

const TONE_CHIP: Record<Tone, string> = {
  neutral: 'border-border bg-card text-foreground',
  good: 'border-positive/25 bg-positive-soft text-positive',
  warn: 'border-warning/30 bg-warning-soft text-warning-strong',
  bad: 'border-destructive/25 bg-destructive-soft text-destructive',
  ai: 'border-ai/25 bg-ai-soft text-ai-strong',
  unknown: 'border-border bg-unknown-soft text-muted-foreground',
}

function Card({
  title,
  icon: Icon,
  action,
  tone,
  className,
  children,
}: {
  title: string
  icon?: React.ComponentType<{ className?: string }>
  action?: React.ReactNode
  tone?: 'ai'
  className?: string
  children: React.ReactNode
}) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-2xl border bg-card p-4 shadow-[0_1px_2px_rgba(17,24,39,0.04),0_4px_14px_rgba(17,24,39,0.04)]',
        tone === 'ai' && 'border-ai/20 bg-ai-soft/60',
        className,
      )}
    >
      <header className="mb-3 flex min-w-0 items-center gap-2">
        {Icon ? (
          <Icon className={cn('size-4 shrink-0', tone === 'ai' && 'text-ai')} />
        ) : null}
        <h2 className="truncate text-[15px] font-semibold">{title}</h2>
        {action ? (
          <div className="ml-auto flex shrink-0 items-center gap-1.5 text-xs">
            {action}
          </div>
        ) : null}
      </header>
      {children}
    </section>
  )
}

function Chip({
  tone = 'neutral',
  icon: Icon,
  title,
  children,
}: {
  tone?: Tone
  icon?: React.ComponentType<{ className?: string }>
  title?: string
  children: React.ReactNode
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        TONE_CHIP[tone],
      )}
    >
      {Icon ? <Icon className="size-3.5" /> : null}
      {children}
    </span>
  )
}

/** Change vs the previous window. `good` says which direction is good; spend has none (neutral). */
function TrendTag({ v, good }: { v: N; good: 'up' | 'down' | 'none' }) {
  if (v === null)
    return (
      <span className="text-[11px] text-muted-foreground">vs vorige: N/B</span>
    )
  const Icon = v > 0 ? ArrowUpRight : v < 0 ? ArrowDownRight : Minus
  const tone: Tone =
    good === 'none' || v === 0
      ? 'unknown'
      : (good === 'up') === v > 0
        ? 'good'
        : 'bad'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold',
        TONE_CHIP[tone],
        'border-0',
      )}
      title="Ten opzichte van de vorige periode van gelijke lengte"
    >
      <Icon className="size-3" />
      {`${v > 0 ? '+' : ''}${Math.round(v * 100)}%`}
    </span>
  )
}

function KpiTile({
  icon: Icon,
  label,
  value,
  change,
  good,
  hint,
  onClick,
  active,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  change: N
  good: 'up' | 'down' | 'none'
  hint?: string
  onClick?: () => void
  active?: boolean
}) {
  const unknown = value === 'N/B'
  const Box = onClick ? 'button' : 'div'
  return (
    <Box
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={cn(
        'min-w-0 rounded-xl border bg-card px-3 py-2.5 text-left',
        onClick &&
          'transition-colors hover:border-ai/50 focus-visible:ring-2 focus-visible:ring-ai/40 focus-visible:outline-none',
        active && 'border-ai ring-1 ring-ai/40',
      )}
      title={hint}
    >
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-ai" />
        <span className="line-clamp-2 leading-tight">{label}</span>
      </p>
      <p
        className={cn(
          'mt-1 truncate text-[22px] leading-7 font-semibold tabular-nums',
          unknown && 'text-unknown',
        )}
      >
        {value}
      </p>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-1">
        <TrendTag v={change} good={good} />
        {onClick ? (
          <span className="text-[10px] font-medium whitespace-nowrap text-ai-strong">
            Analyse ›
          </span>
        ) : null}
      </div>
    </Box>
  )
}

function Bar({ value, tone }: { value: N; tone: Tone }) {
  const w = value === null ? 0 : Math.max(0, Math.min(1, value)) * 100
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-unknown-soft">
      <div
        className={cn(
          'h-full rounded-full',
          tone === 'good'
            ? 'bg-positive'
            : tone === 'warn'
              ? 'bg-warning'
              : tone === 'bad'
                ? 'bg-destructive'
                : 'bg-ai',
        )}
        style={{ width: `${w}%` }}
      />
    </div>
  )
}

function Row({
  label,
  value,
  onClick,
}: {
  label: React.ReactNode
  value: React.ReactNode
  onClick?: () => void
}) {
  const inner = (
    <>
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium tabular-nums">{value}</span>
    </>
  )
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center justify-between gap-3 rounded-md px-1.5 py-1 text-sm hover:bg-muted"
    >
      {inner}
    </button>
  ) : (
    <div className="flex items-center justify-between gap-3 py-1 text-sm">
      {inner}
    </div>
  )
}

const DECISION_LABEL: Record<string, string> = {
  behouden: 'Behouden',
  monitoren: 'Monitoren',
  optimaliseren: 'Optimaliseren',
  opschaling_onderzoeken: 'Opschaling onderzoeken',
  recovery: 'Recovery Mode',
  onvoldoende_data: 'Onvoldoende data',
}
const DECISION_TONE: Record<string, Tone> = {
  behouden: 'good',
  monitoren: 'ai',
  optimaliseren: 'warn',
  opschaling_onderzoeken: 'good',
  recovery: 'bad',
  onvoldoende_data: 'unknown',
}

type Recorded = {
  title: string
  decision: string
  basis: string
  evaluateOn: string | null
  decidedOn: string | null
}

/**
 * The rule that keeps the AI from contradicting itself: a recorded decision whose evaluation date has
 * not passed stands, unless the evidence it rested on (the bottleneck) changed.
 */
function standing(dc: Decision, rec: Recorded | undefined, today: string) {
  if (!rec) return null
  const open = rec.evaluateOn === null || rec.evaluateOn > today
  if (rec.decision === dc.decision)
    return {
      kept: false,
      decision: rec.decision,
      note: `Bevestigt de beslissing van ${date(rec.decidedOn)}.`,
    }
  if (!open)
    return {
      kept: false,
      decision: dc.decision,
      note: `Evaluatiedatum van de beslissing van ${date(rec.decidedOn)} is verstreken: nieuwe beoordeling.`,
    }
  if (rec.basis === dc.basis)
    return {
      kept: true,
      decision: rec.decision,
      note: `Vastgelegde beslissing van ${date(rec.decidedOn)} blijft staan tot de evaluatie op ${date(rec.evaluateOn)}: geen nieuwe onderbouwing.`,
    }
  return {
    kept: false,
    decision: dc.decision,
    note: `Wijkt af van de beslissing van ${date(rec.decidedOn)} (${DECISION_LABEL[rec.decision] ?? rec.decision}) door nieuwe onderbouwing.`,
  }
}

function DecisionCenter({
  d,
  p,
  decisions,
  reference,
  open,
}: {
  d: Dash
  p: Period
  decisions: Recorded[]
  reference: string
  open: (panel: PanelKey) => void
}) {
  const router = useRouter()
  const dc = p.decision
  const st = standing(dc, decisions[0], reference)
  const shown = st?.decision ?? dc.decision
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const evaluateOn =
    dc.actions
      .map((a) => a.evaluateOn)
      .filter((x): x is string => x !== null)
      .sort()[0] ?? null
  const toTask = async (a: Decision['actions'][number]) => {
    setBusy(a.title)
    setMsg(null)
    try {
      const r = await createTaskFromAdvice({
        data: {
          slug: d.slug,
          title: a.title,
          details: `${a.action}\n\nOnderbouwing: ${a.why}\nEvalueren: ${date(a.evaluateOn)}\nBron: Master Client Dashboard (${p.label}).`,
          deadline: a.evaluateOn,
        },
      })
      setMsg(
        r.existing
          ? `"${a.title}" staat al open in Taken.`
          : `Taak "${a.title}" aangemaakt.`,
      )
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Taak aanmaken mislukt.')
    } finally {
      setBusy(null)
    }
  }
  const record = async () => {
    setBusy('beslissing')
    setMsg(null)
    try {
      await recordDecision({
        data: {
          slug: d.slug,
          decision: dc.decision,
          label: dc.label,
          basis: dc.basis,
          diagnosis: dc.diagnosis,
          evaluateOn,
        },
      })
      setMsg('Beslissing vastgelegd in het logboek.')
      await router.invalidate()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Vastleggen mislukt.')
    } finally {
      setBusy(null)
    }
  }
  return (
    <Card
      title="Beslissing van vandaag"
      icon={Sparkles}
      tone="ai"
      className="xl:col-span-7"
      action={
        <>
          <Chip tone={DECISION_TONE[shown] ?? 'neutral'} icon={CircleDot}>
            {DECISION_LABEL[shown] ?? shown}
          </Chip>
          <button
            type="button"
            onClick={() => open('beslissingen')}
            className="text-muted-foreground underline-offset-2 hover:underline"
          >
            Historie ({decisions.length})
          </button>
        </>
      }
    >
      <p className="text-base leading-snug font-semibold">{dc.diagnosis}</p>
      {st ? (
        <p className="mt-1 flex items-center gap-1 text-xs text-ai-strong">
          <History className="size-3.5" /> {st.note}
        </p>
      ) : null}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div>
          <p className="mb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Onderbouwing
          </p>
          <ul className="space-y-1 text-xs">
            {dc.facts.map((f, i) => (
              <li key={`f${i}`} className="flex gap-1.5">
                <span className="mt-px">
                  <Chip tone="neutral">Feit</Chip>
                </span>
                <span>{f}</span>
              </li>
            ))}
            {dc.hypotheses.map((h, i) => (
              <li key={`h${i}`} className="flex gap-1.5">
                <span className="mt-px">
                  <Chip tone="warn">Hypothese</Chip>
                </span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Advies (max. 3)
          </p>
          {dc.actions.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Geen actie nodig: niets veranderen.
            </p>
          ) : (
            <ol className="space-y-2">
              {dc.actions.map((a, i) => (
                <li
                  key={a.title}
                  className="rounded-xl border border-ai/15 bg-card p-2.5"
                >
                  <div className="flex items-start gap-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ai text-[11px] font-semibold text-white">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{a.title}</p>
                      <p className="text-xs">{a.action}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3" />
                          {a.owner ?? 'Eigenaar: niet toegewezen'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="size-3" />
                          Evalueren {date(a.evaluateOn)}
                        </span>
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      onClick={() => void toTask(a)}
                      title="Zet dit advies om in een open taak"
                    >
                      <ListPlus className="size-3.5" /> Taak
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ai/15 pt-2.5">
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null || st?.kept === true}
          onClick={() => void record()}
        >
          <Check className="size-3.5" /> Beslissing vastleggen
        </Button>
        <span className="text-[11px] text-muted-foreground">
          Geen automatische wijzigingen in Meta of GoHighLevel.
        </span>
        {msg ? (
          <span className="ml-auto text-xs font-medium" role="status">
            {msg}
          </span>
        ) : null}
      </div>
    </Card>
  )
}

function SalesCard({
  d,
  p,
  open,
}: {
  d: Dash
  p: Period
  open: (panel: PanelKey) => void
}) {
  const f = p.followUp ?? null
  const a = p.appointments ?? null
  const steps = p.funnel ?? []
  const val = (key: string) => steps.find((s) => s.key === key)?.value ?? null
  const leads = val('leads')
  const share = (v: N) => (v === null || !leads ? null : v / leads)
  const main = steps.filter((s) =>
    ['leads', 'intakes', 'shows', 'klanten'].includes(s.key),
  )
  const contact = steps.filter((s) => ['gebeld', 'bereikt'].includes(s.key))
  const continuous = a ? a.wonWithoutIntake === 0 : true
  const callTone: Tone =
    f?.callRate == null
      ? 'unknown'
      : f.callRate < 0.6
        ? 'bad'
        : f.callRate < 0.8
          ? 'warn'
          : 'good'
  const firstTone: Tone =
    f?.medianFirstCallMinutes == null
      ? 'unknown'
      : f.medianFirstCallMinutes > 60
        ? 'bad'
        : f.medianFirstCallMinutes > 15
          ? 'warn'
          : 'good'
  const intakes = val('intakes')
  const booking = leads && intakes !== null ? intakes / leads : null
  const stats: {
    label: string
    value: string
    tone: Tone
    panel: PanelKey
    note?: string
  }[] = [
    {
      label: 'Belpercentage',
      value: pct(f?.callRate ?? null),
      tone: callTone,
      panel: 'opvolging',
    },
    {
      label: 'Eerste beltijd (mediaan)',
      value:
        f?.medianFirstCallMinutes == null
          ? 'onbekend'
          : duration(f.medianFirstCallMinutes),
      tone: firstTone,
      panel: 'opvolging',
    },
    {
      label: 'Booking rate',
      value: pct(d.quality.intakesIncomplete ? null : booking),
      tone: 'neutral',
      panel: 'intakes',
    },
    {
      label: 'Show-up rate',
      value: pct(p.sales.showRate),
      tone: p.sales.showRate === null ? 'unknown' : 'neutral',
      panel: 'shows',
      note:
        a && !a.showMarked
          ? `${pct(a.showCoverage ?? null)} gemarkeerd`
          : undefined,
    },
    p.sales.closingRate !== null
      ? {
          label: 'Closing rate',
          value: pct(p.sales.closingRate),
          tone: 'neutral',
          panel: 'closing',
        }
      : {
          label: 'Intake → klant',
          value: pct(a?.intakeToClient ?? null),
          tone: 'neutral',
          panel: 'closing',
          note: 'closing rate N/B',
        },
  ]
  return (
    <Card title="Sales & leadopvolging" icon={Target} className="xl:col-span-5">
      {steps.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Geen GoHighLevel-gegevens: N/B.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
          <div className="min-w-0">
            <div className="space-y-1">
              {main.map((s, i) => (
                <div
                  key={s.key}
                  className={cn(
                    'mx-auto flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs',
                    i === main.length - 1
                      ? 'bg-ai text-white'
                      : 'bg-ai-soft text-ai-strong',
                  )}
                  style={{ width: `${100 - i * 9}%` }}
                >
                  <span className="truncate font-medium">{s.label}</span>
                  <span className="font-semibold whitespace-nowrap tabular-nums">
                    {nb(num(s.value))}
                    {s.key !== 'leads' && s.value !== null
                      ? ` (${pct(share(s.value))})`
                      : ''}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-1 text-[10px] leading-tight text-muted-foreground">
              Zelfde leadcohort.{' '}
              {continuous
                ? 'Elke stap is een deel van de vorige.'
                : `${a?.wonWithoutIntake ?? 0} klant zonder geregistreerde intake: niet volledig opeenvolgend.`}
            </p>
            <div className="mt-2 rounded-lg border border-dashed border-ai/30 p-2">
              <p className="mb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                Contact (zelfde cohort, losse stappen)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {contact.map((s) => (
                  <Chip key={s.key} tone="ai" icon={Phone}>
                    {s.label} {nb(num(s.value))}
                    {s.value !== null ? ` · ${pct(share(s.value))}` : ''}
                  </Chip>
                ))}
                <Chip tone="unknown" title="Niet gemeten">
                  WhatsApp N/B
                </Chip>
                <Chip tone="unknown" title="Niet gemeten">
                  Sms N/B
                </Chip>
                <Chip tone="unknown" title="Automatische belpogingen">
                  Automatisch {f ? num(f.automatic) : 'N/B'}
                </Chip>
              </div>
            </div>
          </div>
          <div className="min-w-0">
            {stats.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => open(s.panel)}
                className="flex w-full items-center justify-between gap-2 border-b py-1.5 text-left text-xs last:border-0 hover:bg-muted/60"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    {s.label} <Info className="size-3" />
                  </span>
                  {s.note ? (
                    <span className="block text-[10px] text-muted-foreground">
                      {s.note}
                    </span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-sm font-semibold tabular-nums',
                    TONE_CHIP[s.tone],
                    'border-0',
                  )}
                >
                  {s.tone === 'bad' ? (
                    <AlertTriangle className="mr-0.5 inline size-3" />
                  ) : null}
                  {nb(s.value)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}

const METRICS = {
  cpl: ['CPL', true],
  spend: ['Spend', true],
  metaLeads: ['Leads', false],
  intakes: ['Intakes', false],
  clients: ['Klanten', false],
} as const
type Metric = keyof typeof METRICS

const MONTHS = [
  'jan',
  'feb',
  'mrt',
  'apr',
  'mei',
  'jun',
  'jul',
  'aug',
  'sep',
  'okt',
  'nov',
  'dec',
]

function PerfChart({ p, benchCpl }: { p: Period; benchCpl: N }) {
  const [m, setM] = useState<Metric>('cpl')
  const [month, setMonth] = useState(false)
  const [bench, setBench] = useState(true)
  const points = month ? p.trendMonth : p.trend
  const prevPts = month ? p.trendMonthPrev : p.trendPrev
  const [label, money] = METRICS[m]
  const vals = points.map((x) => x[m])
  const prev = prevPts.map((x) => x[m])
  const benchVal = m === 'cpl' && bench ? benchCpl : null
  const all = [...vals, ...prev, benchVal].filter(
    (v): v is number => v !== null,
  )
  const max = all.length ? Math.max(...all) * 1.15 : 1
  const W = 340
  const H = 170
  const left = 36
  const bottom = 20
  const top = 8
  const n = Math.max(points.length, prevPts.length)
  const step = n > 1 ? (W - left - 8) / (n - 1) : 0
  const x = (i: number) => left + i * step
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max)
  const path = (vs: N[]) =>
    vs
      .map((v, i) =>
        v === null
          ? ''
          : `${i === 0 || vs[i - 1] === null ? 'M' : 'L'}${x(i)},${y(v)}`,
      )
      .join('')
  const tick = (w: string) =>
    month
      ? (MONTHS[Number(w.slice(5, 7)) - 1] ?? w)
      : `${Number(w.slice(8))}-${Number(w.slice(5, 7))}`
  const fmt = (v: number) => (money ? eur(v, v < 100) : num(v))
  const known = vals.filter((v): v is number => v !== null)
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1">
        {(Object.keys(METRICS) as Metric[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setM(k)}
            className={cn(
              'rounded-md px-2 py-0.5 text-xs',
              m === k
                ? 'bg-ai text-white'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {METRICS[k][0]}
          </button>
        ))}
        <span className="ml-auto flex rounded-md border p-0.5 text-[11px]">
          {(['Week', 'Maand'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setMonth(t === 'Maand')}
              className={cn(
                'rounded px-1.5',
                (t === 'Maand') === month
                  ? 'bg-muted font-semibold'
                  : 'text-muted-foreground',
              )}
            >
              {t}
            </button>
          ))}
        </span>
      </div>
      {known.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {label}: geen data in deze periode (N/B)
        </p>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[170px] w-full"
          role="img"
          aria-label={`${label} per ${month ? 'maand' : 'week'}`}
        >
          {[0, max / 2, max].map((t, i) => (
            <g key={i}>
              <line
                x1={left}
                x2={W - 4}
                y1={y(t)}
                y2={y(t)}
                className="stroke-border"
              />
              <text
                x={left - 5}
                y={y(t) + 3}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {money ? `€${Math.round(t)}` : Math.round(t)}
              </text>
            </g>
          ))}
          {benchVal !== null ? (
            <g>
              <line
                x1={left}
                x2={W - 4}
                y1={y(benchVal)}
                y2={y(benchVal)}
                className="stroke-positive"
                strokeDasharray="2 3"
              />
              <text
                x={W - 6}
                y={y(benchVal) - 3}
                textAnchor="end"
                className="fill-positive text-[9px]"
              >
                Fitly-mediaan {eur(benchVal, true)}
              </text>
            </g>
          ) : null}
          {prev.some((v) => v !== null) ? (
            <path
              d={path(prev)}
              fill="none"
              className="stroke-unknown"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
          ) : null}
          <path
            d={path(vals)}
            fill="none"
            className="stroke-ai"
            strokeWidth="2"
          />
          {vals.map((v, i) => {
            if (v === null) return null
            const pv = prev[i] ?? null
            return (
              <circle
                key={i}
                cx={x(i)}
                cy={y(v)}
                r="3"
                className="fill-card stroke-ai"
                strokeWidth="2"
              >
                <title>{`${tick(points[i]?.week ?? '')}: ${fmt(v)}${pv !== null ? ` (vorige: ${fmt(pv)})` : ''}`}</title>
              </circle>
            )
          })}
          {points.map((pt, i) =>
            points.length <= 8 || i % Math.ceil(points.length / 8) === 0 ? (
              <text
                key={pt.week}
                x={x(i)}
                y={H - 5}
                textAnchor="middle"
                className="fill-muted-foreground text-[10px]"
              >
                {tick(pt.week)}
              </text>
            ) : null,
          )}
        </svg>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3 bg-ai" /> {p.label}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-3 border-t border-dashed border-unknown" />
          {prevPts.length ? 'Vorige periode' : 'Vorige periode: N/B'}
        </span>
        {m === 'cpl' ? (
          <button
            type="button"
            onClick={() => setBench(!bench)}
            className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
          >
            <span className="h-0.5 w-3 border-t border-dashed border-positive" />
            Benchmark {bench ? 'aan' : 'uit'}
            {benchCpl === null ? ' (N/B)' : ''}
          </button>
        ) : null}
      </div>
    </div>
  )
}

function Thumb({ c, className }: { c: Creative; className?: string }) {
  return (
    <span
      className={cn(
        'relative block shrink-0 overflow-hidden rounded-md bg-unknown-soft',
        className,
      )}
    >
      {c.thumb ? (
        <img
          src={c.thumb}
          alt=""
          loading="lazy"
          className="size-full object-cover"
        />
      ) : (
        <Film className="absolute inset-0 m-auto size-4 text-unknown" />
      )}
      <Play className="absolute inset-0 m-auto size-4 fill-white text-white drop-shadow" />
    </span>
  )
}

const ADVICE_TONE: Record<string, Tone> = {
  Behouden: 'good',
  Opschalen: 'good',
  Monitoren: 'ai',
  Onderzoeken: 'warn',
  Pauzeren: 'bad',
}

function CreativeCard({
  d,
  p,
  filter,
  setFilter,
  openCreative,
  open,
}: {
  d: Dash
  p: Period
  filter: CreativeFilter
  setFilter: (f: CreativeFilter) => void
  openCreative: (key: string) => void
  open: (panel: PanelKey) => void
}) {
  const [all, setAll] = useState(false)
  const lists: Record<Exclude<CreativeFilter, 'ongebruikt'>, Creative[]> = {
    live: p.creatives.filter((c) => c.live),
    historisch: p.creatives.filter((c) => !c.live),
    retest: p.creatives.filter((c) => c.status === 'retest'),
  }
  const unused = d.unusedAssets ?? []
  const counts: Record<CreativeFilter, number> = {
    live: lists.live.length,
    historisch: lists.historisch.length,
    retest: lists.retest.length,
    ongebruikt: d.content.unused,
  }
  const best = (xs: Creative[]) => xs.find((c) => c.tested) ?? null
  const compare: [string, Creative | null][] = [
    ['Beste historisch', best(lists.historisch)],
    [d.historical ? 'Beste laatst actief' : 'Beste live', best(lists.live)],
  ]
  const rows = filter === 'ongebruikt' ? [] : lists[filter]
  const visible = all ? rows : rows.slice(0, 3)
  const more = filter === 'ongebruikt' ? unused.length > 6 : rows.length > 3
  return (
    <Card
      title="Creative performance"
      icon={Clapperboard}
      className="xl:col-span-4"
      action={
        <button
          type="button"
          onClick={() => open('creatives')}
          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
        >
          Volledige ranking <ExternalLink className="size-3" />
        </button>
      }
    >
      <div className="mb-2 flex flex-wrap gap-1">
        {(Object.keys(CREATIVE_FILTERS) as CreativeFilter[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={cn(
              'rounded-full border px-2 py-0.5 text-[11px] font-medium',
              filter === k
                ? 'border-ai bg-ai text-white'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {k === 'live' && d.historical
              ? 'Laatst actief'
              : CREATIVE_FILTERS[k]}{' '}
            ({counts[k]}
            {k === 'ongebruikt' &&
            d.content.confirmedLinks === 0 &&
            counts[k] > 0
              ? ' max.'
              : ''}
            )
          </button>
        ))}
      </div>
      {filter === 'ongebruikt' ? (
        unused.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            Geen ongebruikte video's bekend.
          </p>
        ) : (
          <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
            {unused.slice(0, all ? 40 : 6).map((u) => (
              <li
                key={u.name}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate">{u.name}</span>
                {u.driveUrl ? (
                  <a
                    href={u.driveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 text-ai-strong hover:underline"
                  >
                    Drive
                  </a>
                ) : null}
              </li>
            ))}
            <li className="text-[10px] text-muted-foreground">
              Koppelingen video ↔ advertentie nog niet bevestigd: dit is een
              bovengrens.
            </li>
          </ul>
        )
      ) : rows.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          Geen creatives in deze selectie.
        </p>
      ) : (
        <table className="w-full table-fixed text-xs">
          <thead>
            <tr className="text-left text-[10px] text-muted-foreground">
              <th className="w-5 font-medium">#</th>
              <th className="font-medium">Video</th>
              <th className="w-12 text-right font-medium">CPL</th>
              <th className="w-9 text-right font-medium">Kl.</th>
              <th className="w-12 text-right font-medium">CPA</th>
              <th className="w-[76px] text-right font-medium">Advies</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((c, i) => (
              <tr
                key={c.key}
                className="cursor-pointer border-t hover:bg-muted/60"
                onClick={() => openCreative(c.key)}
              >
                <td className="py-1.5 text-muted-foreground">{i + 1}</td>
                <td className="py-1.5">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Thumb c={c} className="size-8" />
                    <span className="min-w-0">
                      <span
                        className="line-clamp-2 leading-tight font-medium"
                        title={c.name}
                      >
                        {c.name}
                      </span>
                      {!c.tested ? (
                        <span className="block text-[10px] text-muted-foreground">
                          onder testdrempel
                        </span>
                      ) : null}
                    </span>
                  </span>
                </td>
                <td className="text-right tabular-nums">
                  {nb(eur(c.cpl, true))}
                </td>
                <td className="text-right tabular-nums">
                  {nb(num(c.clients))}
                </td>
                <td className="text-right tabular-nums">
                  {nb(eur(c.costPerClient))}
                </td>
                <td className="text-right">
                  {c.advice ? (
                    <Chip tone={ADVICE_TONE[c.advice] ?? 'neutral'}>
                      {c.advice}
                    </Chip>
                  ) : (
                    <span className="text-unknown">N/B</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {more ? (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
        >
          <ChevronDown
            className={cn('size-3 transition-transform', all && 'rotate-180')}
          />
          {all ? 'Minder tonen' : 'Alles tonen'}
        </button>
      ) : null}
      <div className="mt-2 grid grid-cols-2 gap-2 border-t pt-2 text-[11px]">
        {compare.map(([t, c]) => (
          <div key={t} className="min-w-0">
            <p className="text-muted-foreground">{t}</p>
            {c ? (
              <button
                type="button"
                onClick={() => openCreative(c.key)}
                className="block w-full truncate text-left font-medium hover:underline"
              >
                {c.name}
                <span className="block font-normal text-muted-foreground tabular-nums">
                  CPA {nb(eur(c.costPerClient))} · CPL {nb(eur(c.cpl, true))}
                </span>
              </button>
            ) : (
              <p className="text-unknown">N/B (onder testdrempel)</p>
            )}
          </div>
        ))}
      </div>
    </Card>
  )
}

function ContentCard({
  d,
  p,
  evaluateOn,
}: {
  d: Dash
  p: Period
  evaluateOn: string | null
}) {
  const c = d.content
  const ref = c.reference ?? d.dataEnd
  const overdue = c.nextShoot && ref ? c.nextShoot <= ref : false
  const nextTest =
    d.plans.find(
      (x) => x.kind === 'volgende_test' && x.status !== 'vervallen',
    ) ?? null
  const strategy =
    d.plans.find(
      (x) => x.kind === 'strategie_30d' && x.status !== 'vervallen',
    ) ?? null
  const add = `${FITLY_OS}/dashboard/${d.slug}?paneel=plannen`
  const addLink = (
    <a href={add} target="_blank" rel="noreferrer" className="underline">
      + toevoegen
    </a>
  )
  const focus = strategy?.title ?? p.decision.actions[0]?.title ?? null
  const items: {
    icon: React.ComponentType<{ className?: string }>
    label: string
    value: React.ReactNode
    tone: Tone
  }[] = [
    {
      icon: Layers,
      label: 'Contentvoorraad',
      value: `${p.creatives.filter((x) => x.live).length} actief · ${c.retest} retest · ≤${c.unused} ongebr.`,
      tone: c.unused < 3 ? 'warn' : 'neutral',
    },
    {
      icon: Film,
      label: 'Laatste filmdag',
      value: date(c.lastShoot),
      tone: c.lastShoot ? 'neutral' : 'unknown',
    },
    {
      icon: CalendarClock,
      label: 'Volgende filmdag',
      value: c.nextShoot
        ? overdue
          ? `Inplannen (vanaf ${date(c.nextShoot)})`
          : date(c.nextShoot)
        : 'N/B',
      tone: overdue ? 'warn' : 'neutral',
    },
    {
      icon: FlaskConical,
      label: 'Volgende test',
      value: nextTest ? nextTest.title : addLink,
      tone: nextTest ? 'ai' : 'unknown',
    },
    {
      icon: Target,
      label: 'Strategische focus',
      value: focus ?? addLink,
      tone: focus ? 'ai' : 'unknown',
    },
    {
      icon: CalendarCheck,
      label: 'Evaluatie',
      value: date(evaluateOn),
      tone: evaluateOn ? 'neutral' : 'unknown',
    },
  ]
  return (
    <Card
      title="Content & komende 30 dagen"
      icon={CalendarClock}
      className="xl:col-span-4"
    >
      <ul className="space-y-1.5">
        {items.map((it) => (
          <li
            key={it.label}
            className={cn(
              'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs',
              TONE_CHIP[it.tone],
            )}
          >
            <it.icon className="size-3.5 shrink-0" />
            <span className="w-28 shrink-0 font-medium">{it.label}</span>
            <span className="min-w-0 flex-1 truncate text-right">
              {it.value}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-muted-foreground">
        Filmritme: {c.nextShootRule ?? 'N/B'}
      </p>
    </Card>
  )
}

function DashboardPage() {
  const { d, bijgewerkt, decisions } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [weekMsg, setWeekMsg] = useState<string | null>(null)
  const [weekBusy, setWeekBusy] = useState(false)
  const p =
    d.periods.find((x) => x.key === search.periode) ??
    d.periods.find((x) => x.key === 'eerste3m') ??
    d.periods[0]
  if (!p)
    return (
      <EmptyState
        title="Geen periodes"
        description="De export bevat geen periodes voor deze klant."
      />
    )
  const g = d.guarantee
  const k = p.kpi
  const set = (patch: Partial<Search>) =>
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      resetScroll: false,
    })
  const open = (panel: PanelKey) => set({ paneel: panel })
  // The last day with data: in live mode that is today (the sync runs daily), in historical mode the dataset end.
  const reference = d.dataEnd ?? p.until
  const evaluateOn =
    [
      ...p.decision.actions.map((a) => a.evaluateOn),
      ...d.tasks.map((t) => t.evaluate),
    ]
      .filter((x): x is string => x !== null)
      .sort()[0] ?? null
  const benchmark = (metric: string) =>
    d.benchmarks.find(
      (b) =>
        b.metric === metric && b.period === 'totaal' && b.segment !== 'Alle',
    )?.median ??
    d.benchmarks.find((b) => b.metric === metric && b.period === 'totaal')
      ?.median ??
    null
  const dq = d.dataQuality
  const metaUrl = d.ids?.metaAdAccount
    ? `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${d.ids.metaAdAccount}`
    : null
  const ghlUrl = d.ids?.ghlLocation
    ? `https://app.gohighlevel.com/v2/location/${d.ids.ghlLocation}/dashboard`
    : null
  const weekupdate = async () => {
    setWeekBusy(true)
    setWeekMsg(null)
    try {
      const r = await generateWeekupdate({ data: { slug: d.slug } })
      setWeekMsg(
        r.existing
          ? 'Concept voor deze week bestaat al in Klantupdates.'
          : 'Concept-weekupdate aangemaakt in Klantupdates.',
      )
    } catch (e) {
      setWeekMsg(e instanceof Error ? e.message : 'Weekupdate maken mislukt.')
    } finally {
      setWeekBusy(false)
    }
  }
  const gTone: Tone = g.recovery
    ? 'bad'
    : g.progress === null
      ? 'unknown'
      : g.progress >= 1
        ? 'good'
        : g.progress < 0.5 && (g.daysLeft ?? 99) < 30
          ? 'warn'
          : 'neutral'
  const weeks = d.revenueWeeks ?? []
  const maxRev = Math.max(1, ...weeks.map((w) => w.revenue))
  const util = p.budget.utilisation
  const creativeKey = search.creative
  const deep: PanelKey[] = [
    'campagnes',
    'scripts',
    'platform',
    'doelgroep',
    'funnel',
    'historie',
    'benchmarks',
    'logboek',
    'contract',
    'updates',
  ]

  return (
    <div className="space-y-3">
      <BackLink to="/klantdashboard">Klantdashboards</BackLink>

      {/* Header */}
      <div className="flex flex-wrap items-start gap-3">
        <div
          className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-sidebar text-lg font-bold text-primary"
          aria-hidden
        >
          {d.name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold tracking-tight">
            {d.name}
          </h1>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Chip>{d.type ?? 'Branche N/B'}</Chip>
            <Chip>{d.city ?? 'Locatie N/B'}</Chip>
            <Chip icon={Users}>
              {d.mediaBuyer ?? 'Media buyer: niet toegewezen'}
            </Chip>
            <Chip>
              {d.week ? `Week ${d.week}` : 'Week N/B'}
              {d.phase ? ` · ${d.phase}` : ''}
            </Chip>
            <Chip
              tone={d.status === 'Actief' ? 'good' : 'neutral'}
              icon={CheckCircle2}
            >
              {d.status}
            </Chip>
            {g.recovery ? (
              <Chip tone="bad" icon={AlertTriangle}>
                Recovery Mode
              </Chip>
            ) : null}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {d.historical ? (
              <Chip tone="warn" icon={History}>
                Historische modus · data t/m {date(d.dataEnd)}
              </Chip>
            ) : (
              <Chip tone="good" icon={Zap}>
                Live: Meta + GHL
              </Chip>
            )}
            <Chip icon={CalendarClock}>
              Laatste optimalisatie: {date(d.lastOptimisation)}
            </Chip>
            <Chip icon={CalendarCheck} tone={evaluateOn ? 'ai' : 'unknown'}>
              Volgende evaluatie: {date(evaluateOn)}
            </Chip>
            {dq ? (
              <button type="button" onClick={() => open('kwaliteit')}>
                <Chip
                  tone={
                    dq.level === 'goed'
                      ? 'good'
                      : dq.level === 'let_op'
                        ? 'warn'
                        : 'bad'
                  }
                  icon={dq.level === 'goed' ? ShieldCheck : AlertTriangle}
                  title="Wat de cijfers beperkt"
                >
                  Datakwaliteit:{' '}
                  {dq.level === 'goed'
                    ? 'goed'
                    : dq.level === 'let_op'
                      ? 'let op'
                      : 'beperkt'}{' '}
                  ({dq.issues.length})
                </Chip>
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div
            className="flex rounded-lg border bg-card p-0.5 text-xs"
            role="tablist"
            aria-label="Periode"
          >
            {d.periods.map((x) => (
              <button
                key={x.key}
                type="button"
                role="tab"
                aria-selected={x.key === p.key}
                onClick={() => set({ periode: x.key })}
                className={cn(
                  'rounded-md px-2.5 py-1 whitespace-nowrap',
                  x.key === p.key
                    ? 'bg-sidebar font-semibold text-white'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                {x.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {date(p.since ?? d.contract?.start ?? null)} t/m {date(p.until)}
            {p.prev
              ? ` · vs ${date(p.prev.since)} t/m ${date(p.prev.until)}`
              : ' · geen vergelijkbare vorige periode'}
          </p>
          <div className="flex flex-wrap justify-end gap-1.5">
            {metaUrl ? (
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<a href={metaUrl} target="_blank" rel="noreferrer" />}
              >
                <ExternalLink className="size-3.5" /> Open in Meta
              </Button>
            ) : null}
            {ghlUrl ? (
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<a href={ghlUrl} target="_blank" rel="noreferrer" />}
              >
                <ExternalLink className="size-3.5" /> Open in GHL
              </Button>
            ) : null}
            <Button
              size="sm"
              disabled={weekBusy}
              onClick={() => void weekupdate()}
            >
              <Sparkles className="size-3.5" /> Genereer weekupdate
            </Button>
          </div>
          {weekMsg ? (
            <p className="text-xs font-medium" role="status">
              {weekMsg}{' '}
              <Link to="/updates" className="underline">
                Bekijken
              </Link>
            </p>
          ) : null}
        </div>
      </div>

      {/* Row 1: KPIs */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
        <KpiTile
          icon={Megaphone}
          label="Spend"
          value={nb(eur(k.spend))}
          change={k.spendChange}
          good="none"
          hint="Meta. Een hogere spend is niet vanzelf beter of slechter."
        />
        <KpiTile
          icon={Users}
          label="Leads (Meta)"
          value={nb(num(k.metaLeads))}
          change={k.leadsChange}
          good="up"
          hint={`GHL-leads in dit cohort: ${num(k.ghlLeads)}`}
        />
        <KpiTile
          icon={Crosshair}
          label="CPL"
          value={nb(eur(k.cpl, true))}
          change={k.cplChange}
          good="down"
        />
        <KpiTile
          icon={Phone}
          label="Telefonische intakes"
          value={nb(num(k.telIntakes ?? null))}
          change={k.telIntakesChange ?? null}
          good="up"
          hint="Leads uit deze periode met een geboekte telefonische intake (uniek per lead)."
          onClick={() => open('tel')}
          active={search.paneel === 'tel'}
        />
        <KpiTile
          icon={MapPin}
          label="Intakes op locatie"
          value={nb(num(k.locIntakes ?? null))}
          change={k.locIntakesChange ?? null}
          good="up"
          hint="Leads uit deze periode met een geboekte locatie-intake (uniek per lead, ook zonder telefonische intake)."
          onClick={() => open('locatie')}
          active={search.paneel === 'locatie'}
        />
        <KpiTile
          icon={UserPlus}
          label="Nieuwe klanten"
          value={nb(num(k.clients))}
          change={k.clientsChange}
          good="up"
          hint="Leads uit deze periode die klant zijn geworden (GHL)."
          onClick={() => open('klanten')}
          active={search.paneel === 'klanten'}
        />
        <KpiTile
          icon={Coins}
          label="Kosten per klant"
          value={nb(eur(k.costPerClient))}
          change={k.costPerClientChange}
          good="down"
        />
        <KpiTile
          icon={TrendingUp}
          label="Omzet (dealwaarde)"
          value={nb(eur(k.revenue))}
          change={k.revenueChange}
          good="up"
          hint="GHL-dealwaarde van klanten uit dit leadcohort. Niet de garantie-omzet."
        />
      </div>

      {/* Row 2: business progress */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Card
          title="Omzetgarantie"
          icon={ShieldCheck}
          action={
            <span className="text-muted-foreground">
              {date(g.start)} – {date(g.end)}
            </span>
          }
        >
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums">
              {nb(eur(g.revenue))}
            </span>
            <span className="text-sm text-muted-foreground">
              / {nb(eur(g.target))}
            </span>
            <span
              className={cn(
                'ml-auto text-sm font-semibold',
                gTone === 'good'
                  ? 'text-positive'
                  : gTone === 'bad'
                    ? 'text-destructive'
                    : gTone === 'warn'
                      ? 'text-warning-strong'
                      : 'text-muted-foreground',
              )}
            >
              {g.progress === null
                ? 'N/B'
                : `${pct(g.progress)}${g.progress >= 1 ? ' behaald' : ''}`}
            </span>
          </div>
          <div className="mt-2">
            <Bar value={g.progress} tone={gTone === 'neutral' ? 'ai' : gTone} />
          </div>
          <p className="mt-2 flex items-center gap-1 text-xs">
            {g.recovery ? (
              <>
                <AlertTriangle className="size-3.5 text-destructive" /> Termijn
                voorbij, garantie niet gehaald: Recovery Mode,
                contractvoorwaarden controleren.
              </>
            ) : g.progress !== null && g.progress >= 1 ? (
              <>
                <CheckCircle2 className="size-3.5 text-positive" /> Garantie
                behaald · geen resterende omzet
              </>
            ) : (
              <>
                <CircleDot className="size-3.5 text-muted-foreground" /> Nog{' '}
                {nb(eur(g.remaining))} ·{' '}
                {g.daysLeft === null ? 'deadline N/B' : `${g.daysLeft} dagen`}
              </>
            )}
          </p>
          <p
            className="mt-1 text-[11px] text-muted-foreground"
            title={`GHL-dealwaarde in de termijn: ${eur(g.ghlDealValue)}`}
          >
            Bron: {g.revenueSource} · {g.definition}. Volgt het contract, niet
            het periodefilter.
          </p>
        </Card>

        <Card
          title="Omzetprognose"
          icon={TrendingUp}
          action={
            <button
              type="button"
              onClick={() => open('prognose')}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              title={d.forecast.assumption}
            >
              Komende 30 dagen <Info className="size-3.5" />
            </button>
          }
        >
          <div className="flex items-end gap-3">
            <div className="shrink-0">
              <p className="text-2xl font-bold tabular-nums">
                {nb(eur(d.forecast.next30))}
              </p>
              <p className="text-[11px] text-muted-foreground">
                ≈ {d.forecast.basisClients} klanten ×{' '}
                {nb(eur(d.forecast.avgDeal))}
              </p>
            </div>
            {weeks.length ? (
              <svg
                viewBox={`0 0 ${weeks.length * 10} 40`}
                className="h-12 min-w-0 flex-1"
                preserveAspectRatio="none"
                role="img"
                aria-label="Gewonnen dealwaarde per week, laatste 12 weken"
              >
                {weeks.map((w, i) => (
                  <rect
                    key={w.week}
                    x={i * 10 + 1.5}
                    width="7"
                    y={40 - Math.max(0.5, (w.revenue / maxRev) * 38)}
                    height={Math.max(0.5, (w.revenue / maxRev) * 38)}
                    rx="1.5"
                    className={w.revenue ? 'fill-ai/70' : 'fill-unknown-soft'}
                  >
                    <title>{`Week van ${date(w.week)}: ${eur(w.revenue)} (${w.clients} klanten)`}</title>
                  </rect>
                ))}
              </svg>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Bij gelijkblijvend tempo (laatste 30 dagen t/m{' '}
            {date(d.forecast.windowEnd)}) en gemiddelde dealwaarde. Staafjes:
            echte gewonnen dealwaarde per week.
          </p>
        </Card>

        <Card
          title="Huidige campagne"
          icon={Layers}
          action={
            d.historical ? (
              <Chip tone="unknown" icon={History}>
                Laatst bekend
              </Chip>
            ) : null
          }
        >
          <div>
            <Row
              label="Campagnes · actieve ads"
              value={`${num(d.campaign.activeCampaigns)} · ${num(d.campaign.activeAds)}`}
              onClick={() => open('campagnes')}
            />
            <Row
              label="Aanbod"
              value={
                <span className="block max-w-44 truncate">
                  {d.campaign.offer ?? 'N/B'}
                </span>
              }
            />
            <Row
              label="Funnelversie"
              value={
                <span
                  className="block max-w-44 truncate"
                  title={d.campaign.funnelVersion ?? ''}
                >
                  {d.campaign.funnelVersion ?? 'N/B'}
                </span>
              }
              onClick={() => open('funnel')}
            />
            <Row
              label="Dagbudget · budget periode"
              value={
                <>
                  {p.budget.dailyBudget === null ? (
                    <span className="text-unknown">N/B</span>
                  ) : (
                    eur(p.budget.dailyBudget)
                  )}{' '}
                  · {nb(eur(p.budget.budgetForPeriod))}
                </>
              }
            />
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs">
            <Bar
              value={util}
              tone={
                util === null
                  ? 'unknown'
                  : util > 1.1 || util < 0.7
                    ? 'warn'
                    : 'good'
              }
            />
            <span
              className="shrink-0 font-medium tabular-nums"
              title={p.budget.basis ?? ''}
            >
              {util === null ? 'benutting N/B' : `${pct(util)} benut`}
            </span>
          </div>
        </Card>
      </div>

      {/* Row 3: decision and sales */}
      <div className="grid gap-3 xl:grid-cols-12">
        <DecisionCenter
          d={d}
          p={p}
          decisions={decisions}
          reference={reference}
          open={open}
        />
        <SalesCard d={d} p={p} open={open} />
      </div>

      {/* Row 4: performance, creatives, the next 30 days */}
      <div className="grid gap-3 xl:grid-cols-12">
        <Card
          title="Prestaties & trend"
          icon={LineChart}
          className="xl:col-span-4"
        >
          <PerfChart p={p} benchCpl={benchmark('cpl')} />
        </Card>
        <CreativeCard
          d={d}
          p={p}
          filter={
            search.creatives ??
            (p.creatives.some((c) => c.live && c.tested)
              ? 'live'
              : 'historisch')
          }
          setFilter={(f) => set({ creatives: f })}
          openCreative={(key) => set({ paneel: 'creative', creative: key })}
          open={open}
        />
        <ContentCard d={d} p={p} evaluateOn={evaluateOn} />
      </div>

      {/* Deep dives: all in the side panel, on this page */}
      <div className="flex flex-wrap gap-1.5">
        {deep.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => open(key)}
            className="rounded-lg border bg-card px-2.5 py-1 text-xs hover:bg-muted"
          >
            {PANELS[key]}
          </button>
        ))}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Bron: FITLY OS (Meta t/m {date(d.metaEnd)}, GoHighLevel t/m{' '}
        {date(d.ghlEnd)}, Performance Report, Google Drive), ingelezen{' '}
        {stamp(bijgewerkt)}. Thumbnails zijn tijdelijke links uit de
        privé-opslag. Video's koppelen en de planning invullen doe je in{' '}
        <a
          href={`${FITLY_OS}/dashboard/${d.slug}`}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          FITLY OS
        </a>
        .
      </p>

      <Sheet
        open={search.paneel !== undefined}
        onOpenChange={(o) =>
          o ? null : set({ paneel: undefined, creative: undefined })
        }
      >
        <SheetContent
          className={cn(
            'overflow-y-auto data-[side=right]:w-full',
            search.paneel === 'tel'
              ? 'data-[side=right]:sm:max-w-[620px]'
              : search.paneel === 'locatie' || search.paneel === 'klanten'
                ? 'data-[side=right]:sm:max-w-[min(840px,calc(100vw-2rem))]'
                : 'data-[side=right]:sm:max-w-[520px]',
          )}
        >
          {search.paneel ? (
            <>
              <SheetHeader>
                <SheetTitle>
                  {search.paneel === 'creative'
                    ? (p.creatives.find((c) => c.key === creativeKey)?.name ??
                      'Creative')
                    : PANELS[search.paneel]}
                </SheetTitle>
              </SheetHeader>
              <div className="px-4 pb-6 text-sm">
                <PanelBody
                  d={d}
                  p={p}
                  panel={search.paneel}
                  creativeKey={creativeKey}
                  decisions={decisions}
                  openCreative={(key) =>
                    set({ paneel: 'creative', creative: key })
                  }
                />
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed px-4 py-6 text-center text-muted-foreground">
      {children}
    </p>
  )
}

function CreativePanel({ c }: { c: Creative }) {
  const texts: [string, string | null][] = [
    ['Hook', c.hook],
    ['Angle', c.angle],
    ['Kop', c.headline],
    ['Advertentietekst', c.body],
    ['Script', c.script],
  ]
  return (
    <div className="space-y-4">
      {c.driveFileId ? (
        <div>
          <iframe
            src={`https://drive.google.com/file/d/${c.driveFileId}/preview`}
            title={c.name}
            className="aspect-[9/16] max-h-[420px] w-full rounded-xl border bg-unknown-soft"
            allow="autoplay"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            Speelt alleen af als je Google-account toegang heeft tot de map; de
            video is niet openbaar.{' '}
            {c.driveUrl ? (
              <a
                href={c.driveUrl}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Open in Drive
              </a>
            ) : null}
          </p>
        </div>
      ) : (
        <div className="flex gap-3">
          <Thumb c={c} className="h-40 w-28" />
          <p className="text-xs text-muted-foreground">
            Nog niet gekoppeld aan een video in Google Drive (koppeling nog niet
            bevestigd). Bevestigen doe je in FITLY OS.
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Chip tone={c.live ? 'good' : 'unknown'}>
          {c.live ? 'Actief' : 'Gepauzeerd / historisch'}
        </Chip>
        {c.advice ? (
          <Chip tone={ADVICE_TONE[c.advice] ?? 'neutral'}>{c.advice}</Chip>
        ) : null}
        {!c.tested ? <Chip tone="warn">Onder testdrempel</Chip> : null}
        {c.format ? <Chip>{c.format}</Chip> : null}
      </div>
      {c.adviceWhy ? (
        <p className="text-xs text-muted-foreground">{c.adviceWhy}</p>
      ) : null}
      <div>
        <p className="mb-1 font-semibold">Resultaten in deze periode</p>
        <Row label="Spend" value={nb(eur(c.spend, (c.spend ?? 0) < 100))} />
        <Row label="Meta-leads" value={nb(num(c.metaLeads))} />
        <Row label="CPL" value={nb(eur(c.cpl, true))} />
        <Row label="Intakes" value={nb(num(c.intakes))} />
        <Row label="Nieuwe klanten" value={nb(num(c.clients))} />
        <Row label="Kosten per klant (CPA)" value={nb(eur(c.costPerClient))} />
      </div>
      <div>
        <p className="mb-1 font-semibold">Totaal (hele looptijd)</p>
        <Row
          label="Spend"
          value={nb(eur(c.lifetime.spend, (c.lifetime.spend ?? 0) < 100))}
        />
        <Row label="Meta-leads" value={nb(num(c.lifetime.metaLeads))} />
        <Row label="Klanten" value={nb(num(c.lifetime.clients))} />
      </div>
      <div>
        <p className="mb-1 font-semibold">Advertentie</p>
        <Row
          label="Campagne"
          value={
            <span className="block max-w-64 truncate">
              {c.campaign ?? 'N/B'}
            </span>
          }
        />
        <Row label="Gestart" value={date(c.startedOn)} />
        <Row label="Advertenties" value={num(c.ads)} />
        <Row
          label="Meta-ad-ID"
          value={
            <span className="font-mono text-xs">
              {c.metaAdIds.join(', ') || 'N/B'}
            </span>
          }
        />
      </div>
      {texts.map(([t, v]) => (
        <div key={t}>
          <p className="mb-1 font-semibold">{t}</p>
          {v ? (
            <p className="text-xs whitespace-pre-line">{v}</p>
          ) : (
            <p className="text-xs text-unknown">N/B</p>
          )}
        </div>
      ))}
    </div>
  )
}

function PanelBody({
  d,
  p,
  panel,
  creativeKey,
  decisions,
  openCreative,
}: {
  d: Dash
  p: Period
  panel: PanelKey
  creativeKey: string | undefined
  decisions: Recorded[]
  openCreative: (key: string) => void
}) {
  const f = p.followUp ?? null
  const a = p.appointments ?? null
  const jr = p.journeys ?? null
  switch (panel) {
    case 'tel':
      return jr ? (
        <PhoneDrawer j={jr} slug={d.slug} period={p.label} />
      ) : (
        <Empty>Geen GoHighLevel-gegevens: N/B.</Empty>
      )
    case 'locatie':
      return jr ? (
        <LocationDrawer j={jr} slug={d.slug} period={p.label} />
      ) : (
        <Empty>Geen GoHighLevel-gegevens: N/B.</Empty>
      )
    case 'klanten':
      return jr ? (
        <ClientsDrawer
          j={jr}
          slug={d.slug}
          period={p.label}
          thumbOf={(key) =>
            key ? (p.creatives.find((c) => c.key === key)?.thumb ?? null) : null
          }
          openCreative={openCreative}
        />
      ) : (
        <Empty>Geen GoHighLevel-gegevens: N/B.</Empty>
      )
    case 'creative': {
      const c = p.creatives.find((x) => x.key === creativeKey)
      return c ? (
        <CreativePanel c={c} />
      ) : (
        <Empty>
          Deze creative heeft geen resultaten in {p.label.toLowerCase()}.
        </Empty>
      )
    }
    case 'opvolging':
      return f === null ? (
        <Empty>Geen belgegevens: opvolging N/B.</Empty>
      ) : (
        <div>
          <Row label="Leads in cohort" value={num(p.kpi.ghlLeads)} />
          <Row
            label="Persoonlijk gebelde leads"
            value={`${num(f.calledLeads)} (${pct(f.callRate)})`}
          />
          <Row label="Bereikte leads" value={num(f.reachedLeads)} />
          <Row
            label="Belpogingen"
            value={`${num(f.calls)} (${num(f.reachedCalls)} opgenomen, ${pct(f.pickUpRate)})`}
          />
          <Row label="Persoonlijke belpogingen" value={num(f.personal)} />
          <Row label="Automatische belpogingen" value={num(f.automatic)} />
          <Row label="WhatsApp" value="N/B (niet gemeten)" />
          <Row label="Sms" value="N/B (niet gemeten)" />
          <Row
            label="Eerste belpoging (mediaan)"
            value={
              f.medianFirstCallMinutes === null
                ? 'N/B'
                : duration(f.medianFirstCallMinutes)
            }
          />
          <Row
            label="Binnen 5 minuten gebeld"
            value={`${num(f.within5min)} van ${num(f.measuredFirstCalls)} gemeten`}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            Bron: GoHighLevel-gesprekken (kanaal Bellen), per lead in het cohort
            van {p.label.toLowerCase()}. Leads die alleen via WhatsApp, sms of
            een automatische flow zijn opgevolgd tellen hier als niet gebeld.
          </p>
        </div>
      )
    case 'intakes':
      return a === null ? (
        <Empty>Geen agenda- of pipelinegegevens: intakes N/B.</Empty>
      ) : (
        <div>
          <Row
            label="Leads met een geboekte intake"
            value={num(a.bookedLeads)}
          />
          <Row label="Waarvan telefonisch" value={num(a.telLeads ?? null)} />
          <Row label="Waarvan op locatie" value={num(a.locLeads ?? null)} />
          <Row label="Niet geannuleerd" value={num(a.keptLeads)} />
          <Row label="Alleen geannuleerd" value={num(a.cancelledOnly)} />
          <Row
            label="Booking rate"
            value={pct(p.kpi.ghlLeads ? a.bookedLeads / p.kpi.ghlLeads : null)}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            Een lead met zowel een telefonische intake als een intake op locatie
            telt één keer (telefonisch + locatie kan dus meer zijn dan het
            totaal). Bron: {a.sources ?? 'GHL'}.
          </p>
        </div>
      )
    case 'shows':
      return a === null ? (
        <Empty>Shows N/B.</Empty>
      ) : (
        <div>
          <Row
            label="Shows (gemarkeerd of klant geworden)"
            value={a.showMarked ? num(a.shows) : `≥ ${num(a.shows)}`}
          />
          <Row label="No-shows" value={num(a.noShows)} />
          <Row
            label="Intakes op locatie niet gemarkeerd"
            value={num(a.unmarkedOnSite ?? null)}
          />
          <Row
            label="Registratie show/no-show"
            value={pct(a.showCoverage ?? null)}
          />
          <Row label="Show-up rate" value={pct(p.sales.showRate)} />
          <p className="mt-3 text-xs text-muted-foreground">
            De show-up rate wordt pas berekend als minstens 80% van de intakes
            op locatie als show of no-show is gemarkeerd; anders is het aantal
            shows een minimum.
          </p>
        </div>
      )
    case 'closing':
      return (
        <div>
          <Row
            label="Closing rate (klanten / shows)"
            value={pct(p.sales.closingRate)}
          />
          <Row label="Intake → klant" value={pct(a?.intakeToClient ?? null)} />
          <Row
            label="Klanten zonder geregistreerde intake"
            value={num(a?.wonWithoutIntake ?? null)}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            De closing rate gaat uit van betrouwbare shows en is daarom N/B
            zolang shows onvolledig zijn gemarkeerd. Intake → klant is het deel
            van de leads met een geboekte intake dat klant werd.
          </p>
        </div>
      )
    case 'kwaliteit':
      return !d.dataQuality ? (
        <Empty>Geen datakwaliteitsinformatie.</Empty>
      ) : (
        <ul className="space-y-2">
          {d.dataQuality.issues.map((i) => (
            <li key={i.text} className="flex gap-2">
              <span className="shrink-0">
                <Chip
                  tone={
                    i.level === 'beperkt'
                      ? 'bad'
                      : i.level === 'let_op'
                        ? 'warn'
                        : 'unknown'
                  }
                >
                  {i.level === 'beperkt'
                    ? 'Beperkt'
                    : i.level === 'let_op'
                      ? 'Let op'
                      : 'Info'}
                </Chip>
              </span>
              <span>{i.text}</span>
            </li>
          ))}
        </ul>
      )
    case 'prognose':
      return (
        <div>
          <Row
            label="Verwachte omzet komende 30 dagen"
            value={eur(d.forecast.next30)}
          />
          <Row
            label="Nieuwe klanten laatste 30 dagen"
            value={num(d.forecast.basisClients)}
          />
          <Row label="Gemiddelde dealwaarde" value={eur(d.forecast.avgDeal)} />
          <Row label="Basisvenster t/m" value={date(d.forecast.windowEnd)} />
          <p className="mt-3 text-xs">{d.forecast.assumption}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Onzekerheid: met weinig klanten per maand verschuift de prognose
            sterk door één deal meer of minder. Seizoen, budgetwijzigingen en
            opvolging zijn niet meegenomen.
          </p>
          <ul className="mt-3 space-y-1 text-xs">
            {(d.revenueWeeks ?? []).map((w) => (
              <li key={w.week} className="flex justify-between">
                <span>Week van {date(w.week)}</span>
                <span className="tabular-nums">
                  {eur(w.revenue)} · {w.clients} klanten
                </span>
              </li>
            ))}
          </ul>
        </div>
      )
    case 'beslissingen':
      return decisions.length === 0 ? (
        <Empty>
          Nog geen beslissingen vastgelegd. Leg de beslissing van vandaag vast
          om tegenstrijdig advies te voorkomen.
        </Empty>
      ) : (
        <ul className="space-y-2">
          {decisions.map((x, i) => (
            <li key={i} className="rounded-lg bg-muted/60 p-2.5">
              <p className="font-semibold">
                {DECISION_LABEL[x.decision] ?? x.decision}
              </p>
              <p className="text-xs text-muted-foreground">
                {date(x.decidedOn)} · basis: {x.basis} · evalueren{' '}
                {date(x.evaluateOn)}
              </p>
            </li>
          ))}
        </ul>
      )
    case 'campagnes':
      return d.structure.length === 0 ? (
        <Empty>Geen campagnes bekend.</Empty>
      ) : (
        <div className="space-y-4">
          {d.structure.map((c) => (
            <div key={c.campaign}>
              <p className="font-semibold">{c.campaign}</p>
              {c.adsets.map((s) => (
                <div key={s.id} className="mt-2 rounded-lg bg-muted/60 p-2">
                  <p className="text-xs text-muted-foreground">Adset {s.id}</p>
                  <ul className="mt-1 space-y-0.5">
                    {s.ads.map((ad, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span className="truncate">{ad.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {ad.status ?? '?'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      )
    case 'creatives':
      return (
        <table className="w-full table-fixed text-xs">
          <thead className="text-left whitespace-nowrap text-muted-foreground">
            <tr>
              <th className="py-1">Creative</th>
              <th className="w-14 py-1 text-right">Spend</th>
              <th className="w-11 py-1 text-right">Leads</th>
              <th className="w-14 py-1 text-right">CPL</th>
              <th className="w-11 py-1 text-right">Kl.</th>
              <th className="w-12 py-1 text-right">CPA</th>
            </tr>
          </thead>
          <tbody>
            {p.creatives.map((c, i) => (
              <tr key={c.key} className="border-t">
                <td className="py-1 pr-2">
                  {i + 1}. {c.name}
                  <span className="block text-[10px] text-muted-foreground">
                    {c.live ? 'actief' : 'historisch'}
                    {c.tested ? '' : ' · onder testdrempel'}
                    {c.advice ? ` · ${c.advice}` : ''}
                  </span>
                </td>
                <td className="py-1 text-right whitespace-nowrap tabular-nums">
                  {nb(eur(c.spend))}
                </td>
                <td className="py-1 text-right tabular-nums">
                  {nb(num(c.metaLeads))}
                </td>
                <td className="py-1 text-right whitespace-nowrap tabular-nums">
                  {nb(eur(c.cpl, true))}
                </td>
                <td className="py-1 text-right tabular-nums">
                  {nb(num(c.clients))}
                </td>
                <td className="py-1 text-right whitespace-nowrap tabular-nums">
                  {nb(eur(c.costPerClient))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )
    case 'scripts':
      return d.scripts.length === 0 ? (
        <Empty>Nog geen scripts vastgelegd.</Empty>
      ) : (
        <ul className="space-y-3">
          {d.scripts.map((s, i) => (
            <li key={i} className="rounded-lg bg-muted/60 p-3">
              <p className="font-medium">
                {s.title}
                {s.angle ? (
                  <span className="ml-2 text-xs text-muted-foreground">
                    {s.angle}
                  </span>
                ) : null}
              </p>
              {s.hook ? <p className="mt-1">{s.hook}</p> : null}
              {s.script ? (
                <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">
                  {s.script}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )
    case 'platform':
    case 'doelgroep': {
      const dim = panel === 'platform' ? 'plaatsing' : 'leeftijd_geslacht'
      const rows = d.breakdowns
        .filter((r) => r.dimension === dim)
        .sort((x, y) => (y.spend ?? 0) - (x.spend ?? 0))
      if (rows.length === 0) return <Empty>Geen uitsplitsing opgeslagen.</Empty>
      return (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Totalen {date(rows[0]?.period_start)} t/m{' '}
            {date(rows[0]?.period_end)}.
          </p>
          <table className="w-full text-xs">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1">
                  {panel === 'platform'
                    ? 'Platform · plaatsing'
                    : 'Leeftijd · geslacht'}
                </th>
                <th className="py-1 text-right">Spend</th>
                <th className="py-1 text-right">Leads</th>
                <th className="py-1 text-right">CPL</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t">
                  <td className="py-1">
                    {r.key1}
                    {r.key2 ? ` · ${r.key2}` : ''}
                  </td>
                  <td className="py-1 text-right">{eur(Number(r.spend))}</td>
                  <td className="py-1 text-right">{num(Number(r.leads))}</td>
                  <td className="py-1 text-right">
                    {eur(
                      Number(r.leads)
                        ? Number(r.spend) / Number(r.leads)
                        : null,
                      true,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }
    case 'funnel':
      return d.funnelVersions.length === 0 ? (
        <Empty>Nog geen funnelversies vastgelegd.</Empty>
      ) : (
        <ul className="space-y-3">
          {d.funnelVersions.map((v, i) => (
            <li key={i} className="rounded-lg bg-muted/60 p-3">
              <p className="font-medium">
                {v.name}{' '}
                <span className="text-xs font-normal text-muted-foreground">
                  {v.start_date
                    ? `${date(v.start_date)} – ${v.end_date ? date(v.end_date) : 'nu'}`
                    : 'periode onbekend'}
                </span>
              </p>
              <ol className="mt-1 list-decimal space-y-1 pl-5">
                {v.questions.map((q, j) => (
                  <li key={j}>
                    {q.vraag}
                    {q.opties?.length ? (
                      <span className="block text-xs text-muted-foreground">
                        {q.opties.join(' · ')}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
              {v.notes ? (
                <p className="mt-1 text-xs text-muted-foreground">{v.notes}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )
    case 'historie':
      return d.history.length === 0 ? (
        <Empty>Geen historische rapporten.</Empty>
      ) : (
        <table className="w-full text-xs">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1">Periode</th>
              <th className="py-1 text-right">Spend</th>
              <th className="py-1 text-right">Leads</th>
              <th className="py-1 text-right">Intakes</th>
              <th className="py-1 text-right">Klanten</th>
              <th className="py-1 text-right">Omzet</th>
            </tr>
          </thead>
          <tbody>
            {d.history.map((h, i) => (
              <tr
                key={i}
                className={cn(
                  'border-t',
                  h.scope === 'total' && 'font-semibold',
                )}
              >
                <td className="py-1">
                  {date(h.start)} – {date(h.end)}
                </td>
                <td className="py-1 text-right">{eur(h.spend)}</td>
                <td className="py-1 text-right">{num(h.meta_leads)}</td>
                <td className="py-1 text-right">{num(h.intakes)}</td>
                <td className="py-1 text-right">{num(h.clients)}</td>
                <td className="py-1 text-right">{eur(h.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )
    case 'benchmarks':
      return d.benchmarks.length === 0 ? (
        <Empty>Nog geen benchmarks.</Empty>
      ) : (
        <table className="w-full text-xs">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1">Segment</th>
              <th className="py-1">Periode</th>
              <th className="py-1">KPI</th>
              <th className="py-1 text-right">Mediaan</th>
              <th className="py-1 text-right">n</th>
            </tr>
          </thead>
          <tbody>
            {d.benchmarks.map((b, i) => (
              <tr key={i} className="border-t">
                <td className="py-1">{b.segment}</td>
                <td className="py-1">{b.period.replace('_', ' ')}</td>
                <td className="py-1">{b.metric}</td>
                <td className="py-1 text-right">
                  {b.metric.includes('rate')
                    ? pct(b.median)
                    : eur(b.median, (b.median ?? 0) < 100)}
                </td>
                <td className="py-1 text-right">{b.sample_size ?? '?'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )
    case 'logboek':
      return d.log.length === 0 ? (
        <Empty>Nog geen logboekregels.</Empty>
      ) : (
        <ul className="space-y-2">
          {d.log.map((l, i) => (
            <li key={i} className="border-l-2 border-ai/40 pl-3">
              <p className="text-xs text-muted-foreground">
                {date(l.happened_on)} · {l.kind}
              </p>
              <p className="font-medium">{l.title}</p>
              {l.details ? (
                <p className="text-xs text-muted-foreground">{l.details}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )
    case 'contract': {
      const c = d.contract
      if (!c) return <Empty>Geen contract vastgelegd.</Empty>
      return (
        <div>
          <Row label="Fase" value={d.phase ?? 'onbekend'} />
          <Row label="Looptijd" value={`${date(c.start)} – ${date(c.end)}`} />
          <Row label="Contractwaarde" value={eur(c.value)} />
          <Row
            label="Korting"
            value={c.discount !== null ? eur(c.discount) : 'geen vastgelegd'}
          />
          <Row label="Adbudget" value={eur(c.adBudget)} />
          <Row label="Standaard dealwaarde" value={eur(c.standardDeal)} />
          <Row label="Garantie" value={c.guaranteeType ?? 'onbekend'} />
          <Row label="Garantiedoel" value={eur(c.target)} />
          <Row label="Telt mee" value={d.guarantee.definition} />
          <Row label="Doorwerken" value={c.extension ?? 'niet vastgelegd'} />
          <Row label="Verlenging" value={c.renewal ?? 'niet vastgelegd'} />
        </div>
      )
    }
    case 'updates':
      return d.updates.length === 0 ? (
        <Empty>Nog geen klantupdates.</Empty>
      ) : (
        <ul className="space-y-3">
          {d.updates.map((u, i) => (
            <li key={i} className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">
                {u.kind} {date(u.period_start)} – {date(u.period_end)} ·{' '}
                {u.status}
              </p>
              <p className="mt-1 whitespace-pre-line">{u.body}</p>
            </li>
          ))}
        </ul>
      )
  }
}
