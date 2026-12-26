import Link from 'next/link'
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Eye,
  ListChecks,
  Send,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { requireViewer } from '@/lib/auth'
import { loadWeeklyOverview, type WeeklyRow } from '@/lib/weekly-overview'

/**
 * Weekly Command Center: every client on one page for the Monday review, most urgent first (by the
 * decision rules, not by CPL alone). A click opens the client's week workspace.
 */

const FILTERS = {
  alle: 'Alle klanten',
  actie: 'Actie vereist',
  behouden: 'Campagne behouden',
  monitoren: 'Monitoren',
  sales: 'Opvolging & sales',
  creative: 'Creative & leadkosten',
  data: 'Onvoldoende data',
  update: 'Weekupdate niet verstuurd',
} as const
type Filter = keyof typeof FILTERS

const match = (r: WeeklyRow, f: Filter) => {
  switch (f) {
    case 'alle':
      return true
    case 'actie':
      return r.decision === 'optimaliseren' || r.decision === 'recovery'
    case 'behouden':
      return (
        r.decision === 'behouden' || r.decision === 'opschaling_onderzoeken'
      )
    case 'monitoren':
      return r.decision === 'monitoren'
    case 'sales':
      return ['opvolging', 'sales', 'show'].includes(r.basis ?? '')
    case 'creative':
      return ['creative', 'leadkosten'].includes(r.basis ?? '')
    case 'data':
      return r.decision === null || r.decision === 'onvoldoende_data'
    case 'update':
      return r.reportWeek !== null && r.updateStatus !== 'Verstuurd'
  }
}

const eur = (v: number | null, dec = false) =>
  v === null
    ? 'N/B'
    : `€${v.toLocaleString('nl-NL', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 })}`
const num = (v: number | null) =>
  v === null ? 'N/B' : v.toLocaleString('nl-NL')

const DECISION_TONE: Record<string, string> = {
  recovery: 'border-destructive/25 bg-destructive-soft text-destructive',
  optimaliseren: 'border-warning/30 bg-warning-soft text-warning-strong',
  monitoren: 'border-ai/25 bg-ai-soft text-ai-strong',
  behouden: 'border-positive/25 bg-positive-soft text-positive',
  opschaling_onderzoeken: 'border-positive/25 bg-positive-soft text-positive',
  onvoldoende_data: 'border-border bg-unknown-soft text-muted-foreground',
}
const UPDATE_TONE: Record<WeeklyRow['updateStatus'], string> = {
  Verstuurd: 'border-positive/25 bg-positive-soft text-positive',
  Concept: 'border-warning/30 bg-warning-soft text-warning-strong',
  'Nog niet gegenereerd': 'border-border bg-unknown-soft text-muted-foreground',
  Onbekend: 'border-border bg-unknown-soft text-muted-foreground',
}

function Counter({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: number
  tone?: string
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-card px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Icon className={cn('size-3.5', tone ?? 'text-ai')} />
        <span className="truncate">{label}</span>
      </p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  )
}

export default async function WeeklyPage({ searchParams }: PageProps<'/weekly'>) {
  await requireViewer()
  const sp = await searchParams
  const filter: Filter = typeof sp.filter === 'string' && sp.filter in FILTERS ? (sp.filter as Filter) : 'alle'
  const rows = await loadWeeklyOverview()
  const shown = rows.filter((r) => match(r, filter))
  const analysed = rows.filter((r) => r.decision !== null)
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Weekly Intelligence
        </h1>
        <p className="text-sm text-muted-foreground">
          Alle klanten voor de weekreview, meest urgente eerst. Cijfers: laatste
          7 dagen met data per klant (zie datum per klant). Urgentie volgt uit
          de beslisregels, niet uit CPL alleen.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        <Counter icon={Users} label="Klanten" value={rows.length} />
        <Counter
          icon={AlertTriangle}
          label="Actie vereist"
          value={rows.filter((r) => match(r, 'actie')).length}
          tone="text-warning-strong"
        />
        <Counter
          icon={CheckCircle2}
          label="Campagne behouden"
          value={rows.filter((r) => match(r, 'behouden')).length}
          tone="text-positive"
        />
        <Counter
          icon={Eye}
          label="Monitoren"
          value={rows.filter((r) => match(r, 'monitoren')).length}
        />
        <Counter
          icon={CalendarCheck}
          label="Analyses beschikbaar"
          value={analysed.length}
        />
        <Counter
          icon={Send}
          label="Weekupdate nog versturen"
          value={rows.filter((r) => match(r, 'update')).length}
          tone="text-warning-strong"
        />
        <Counter
          icon={ListChecks}
          label="Open taken"
          value={rows.reduce((t, r) => t + r.openTasks, 0)}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <Link
            key={f}
            href={f === 'alle' ? '/weekly' : `/weekly?filter=${f}`}
            scroll={false}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium',
              filter === f
                ? 'border-ai bg-ai text-white'
                : 'bg-card text-muted-foreground hover:bg-muted',
            )}
          >
            {FILTERS[f]} ({rows.filter((r) => match(r, f)).length})
          </Link>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[1040px] text-xs">
          <thead className="text-left whitespace-nowrap text-muted-foreground">
            <tr className="border-b">
              <th className="px-3 py-2">Klant</th>
              <th className="px-2 py-2">Week</th>
              <th className="px-2 py-2 text-right">Spend</th>
              <th className="px-2 py-2 text-right">Leads</th>
              <th className="px-2 py-2 text-right">CPL</th>
              <th className="px-2 py-2 text-right">Tel.</th>
              <th className="px-2 py-2 text-right">Locatie</th>
              <th className="px-2 py-2 text-right">Shows</th>
              <th className="px-2 py-2 text-right">Klanten</th>
              <th className="px-2 py-2 text-right">CPA</th>
              <th className="px-2 py-2">Belangrijkste inzicht</th>
              <th className="px-2 py-2">Beslissing</th>
              <th className="px-2 py-2">Weekupdate</th>
              <th className="px-3 py-2 text-right">Taken</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr
                key={r.slug}
                className="border-b last:border-0 hover:bg-muted/50"
              >
                <td className="px-3 py-2">
                  <Link
                    href={`/weekly/${r.slug}`}
                    className="flex items-center gap-2 font-medium hover:underline"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sidebar text-[10px] font-bold text-primary">
                      {r.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate">{r.name}</span>
                      <span className="block text-[10px] font-normal text-muted-foreground">
                        {r.mediaBuyer ?? 'Media buyer: niet toegewezen'} · t/m{' '}
                        {r.dataEnd
                          ? r.dataEnd.split('-').reverse().join('-')
                          : 'N/B'}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="px-2 py-2 whitespace-nowrap">
                  {r.week ? `Week ${r.week}` : 'N/B'}
                  <span className="block text-[10px] text-muted-foreground">
                    {r.weeksLeft === null
                      ? 'looptijd N/B'
                      : r.weeksLeft === 0
                        ? 'termijn voorbij'
                        : `nog ${r.weeksLeft} wk`}
                  </span>
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {eur(r.spend)}
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {num(r.metaLeads)}
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {eur(r.cpl, true)}
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {num(r.telIntakes)}
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {num(r.locIntakes)}
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {num(r.shows)}
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {num(r.clients)}
                </td>
                <td className="px-1.5 py-2 text-right whitespace-nowrap tabular-nums">
                  {eur(r.costPerClient)}
                </td>
                <td className="max-w-52 px-2 py-2">
                  <span className="line-clamp-2">
                    {r.insight ??
                      'Nog geen analyse (export zonder beslisregels).'}
                  </span>
                  {r.recommendation ? (
                    <span className="block truncate text-[10px] text-muted-foreground">
                      → {r.recommendation}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2">
                  <span
                    className={cn(
                      'inline-block rounded-lg border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
                      DECISION_TONE[r.decision ?? 'onvoldoende_data'],
                    )}
                  >
                    {r.decisionLabel ?? 'Geen analyse'}
                  </span>
                </td>
                <td className="px-2 py-2">
                  <span
                    className={cn(
                      'inline-block rounded-lg border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
                      UPDATE_TONE[r.updateStatus],
                    )}
                  >
                    {r.reportWeek ? `#${r.reportWeek} · ` : ''}
                    {r.updateStatus}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {r.openTasks}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Ontbrekende cijfers tonen N/B. De weekupdate-status gaat over de laatst volledige
        rapportageweek.
      </p>
    </div>
  )
}
