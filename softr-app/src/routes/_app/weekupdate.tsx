import {
  Link,
  createFileRoute,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { Panel } from '#/components/kit/panel.tsx'
import { StatTile } from '#/components/kit/stat-tile.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table.tsx'
import { DASH, change, euro, pct, stamp, whole } from '#/lib/nl-format.ts'
import { loadWeekupdates, saveWeekNote } from '#/server/accounts.ts'
import type { Week } from '#/server/accounts.ts'

/**
 * The week update of the live accounts: totals against the week before, then one row per account with
 * the largest rise in cost per lead first, so the accounts that need attention are at the top. The team's
 * own note is edited in the table and kept when the next import arrives.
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
  title: 'Weekupdate',
})

/** Below this spend in a week the campaign has most likely stopped. */
const SPEND_BIJNA_NUL = 5

type Search = { week?: string }

export const Route = createFileRoute('/_app/weekupdate')({
  validateSearch: (search: Record<string, unknown>): Search => ({
    week:
      typeof search.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.week)
        ? search.week
        : undefined,
  }),
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: () => loadWeekupdates(),
  pendingComponent: () => (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-28 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  ),
  component: WeekupdatePage,
})

function sum(rows: Week[], key: 'spend' | 'leads' | 'spendVw' | 'leadsVw') {
  const known = rows.map((r) => r[key]).filter((v): v is number => v !== null)
  return known.length === 0 ? null : known.reduce((a, b) => a + b, 0)
}

function warnings(w: Week): string[] {
  const out: string[] = []
  if (w.leads === 0) out.push('0 leads')
  if (w.spend !== null && w.spend < SPEND_BIJNA_NUL)
    out.push('Spend bijna 0, campagne staat waarschijnlijk stil')
  if (w.cplVerschil !== null && w.cplVerschil > 50)
    out.push('Kosten per lead >50% hoger')
  return out
}

function WeekupdatePage() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const weeks = useMemo(() => {
    const m = new Map<string, string>()
    for (const w of data.weeks) if (w.weekStart) m.set(w.weekStart, w.week)
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [data.weeks])
  const current = search.week ?? weeks[0]?.[0]
  const label = weeks.find(([k]) => k === current)?.[1] ?? DASH
  const rows = data.weeks
    .filter((w) => w.weekStart === current)
    .sort(
      (a, b) =>
        (b.cplVerschil ?? -Infinity) - (a.cplVerschil ?? -Infinity) ||
        a.naam.localeCompare(b.naam, 'nl'),
    )
  const vorige = rows.find((r) => r.vorigeWeek !== null)?.vorigeWeek ?? null
  const spend = sum(rows, 'spend')
  const leads = sum(rows, 'leads')
  const spendVw = sum(rows, 'spendVw')
  const leadsVw = sum(rows, 'leadsVw')
  const cpl =
    spend !== null && leads !== null && leads > 0 ? spend / leads : null
  const cplVw =
    spendVw !== null && leadsVw !== null && leadsVw > 0
      ? spendVw / leadsVw
      : null
  const updated =
    rows
      .map((r) => r.gemaaktOp)
      .filter((v): v is string => v !== null)
      .sort()
      .at(-1) ?? null

  const diffCaption = (
    now: number | null,
    before: number | null,
    fmt: (v: number | null) => string,
  ) =>
    before === null
      ? 'Vorige week: –'
      : `Vorige week ${fmt(before)} · ${pct(change(now, before))}`

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekupdate"
        description={`Live accounts per week, grootste stijging in kosten per lead bovenaan. Bron: Meta-weekimport, ingelezen ${stamp(updated)}.`}
      >
        {weeks.length === 0 ? null : (
          <OptionSelect
            label="Kies een week"
            value={current}
            options={weeks.map(([k, v], i) => ({
              value: k,
              label: i === 0 ? `${v} (laatste)` : v,
            }))}
            onChange={(v) => void navigate({ search: { week: v } })}
            className="h-9 min-w-52"
          />
        )}
      </PageHeader>

      {rows.length === 0 ? (
        <Panel title="Geen weekupdates">
          <p className="py-6 text-sm text-muted-foreground">
            Er zijn nog geen weekupdates ingelezen.{' '}
            <Link to="/import" className="underline underline-offset-4">
              Importeer een weekbestand
            </Link>
            .
          </p>
        </Panel>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label={`Spend ${label}`}
              value={euro(spend)}
              caption={diffCaption(spend, spendVw, euro)}
            />
            <StatTile
              label="Leads"
              value={whole(leads)}
              caption={diffCaption(leads, leadsVw, whole)}
            />
            <StatTile
              label="Gemiddelde kosten per lead"
              value={euro(cpl)}
              caption={diffCaption(cpl, cplVw, euro)}
              alert={(change(cpl, cplVw) ?? 0) > 20}
            />
            <StatTile
              label="Accounts deze week"
              value={whole(rows.length)}
              caption={`Met waarschuwing: ${whole(rows.filter((r) => warnings(r).length > 0).length)}`}
            />
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            Gemiddelde kosten per lead = totale spend gedeeld door totale leads.
            Vorige week: {vorige ?? DASH}.
          </p>

          <Panel
            title={`Per account · ${label}`}
            description="Verschil in kosten per lead: groen = goedkoper, rood = meer dan 20% duurder."
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Klant</TableHead>
                    <TableHead className="text-right">Spend</TableHead>
                    <TableHead className="text-right">Leads</TableHead>
                    <TableHead className="text-right">
                      Kosten per lead
                    </TableHead>
                    <TableHead className="text-right">Vorige week</TableHead>
                    <TableHead className="text-right">Verschil</TableHead>
                    <TableHead className="min-w-[16rem]">
                      Wijzigingen in account
                    </TableHead>
                    <TableHead className="min-w-[18rem]">
                      Eigen notitie
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((w) => {
                    const warn = warnings(w)
                    return (
                      <TableRow key={w.id} className="align-top">
                        <TableCell className="max-w-[14rem]">
                          <p className="font-medium whitespace-normal">
                            {w.naam}
                          </p>
                          {warn.map((t) => (
                            <p
                              key={t}
                              className="mt-1 flex items-start gap-1 text-xs font-medium whitespace-normal text-destructive"
                            >
                              <AlertTriangle className="mt-px size-3 shrink-0" />
                              {t}
                            </p>
                          ))}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {euro(w.spend)}
                          <p className="text-xs text-muted-foreground">
                            {euro(w.spendVw)}
                          </p>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {whole(w.leads)}
                          <p className="text-xs text-muted-foreground">
                            {whole(w.leadsVw)}
                          </p>
                        </TableCell>
                        <TableCell className="text-right tabular-nums font-medium">
                          {euro(w.kpl)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {euro(w.kplVw)}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums font-medium ${
                            w.cplVerschil === null
                              ? 'text-muted-foreground'
                              : w.cplVerschil > 20
                                ? 'text-destructive'
                                : w.cplVerschil < 0
                                  ? 'text-positive'
                                  : ''
                          }`}
                        >
                          {pct(w.cplVerschil)}
                        </TableCell>
                        <TableCell className="text-sm whitespace-pre-line">
                          {w.wijzigingen ?? (
                            <span className="text-muted-foreground">
                              {DASH}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <NoteEditor week={w} canEdit={data.canEdit} />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Kleine grijze cijfers onder spend en leads zijn de vorige week.
              Waarschuwing bij 0 leads, spend onder {euro(SPEND_BIJNA_NUL)} of
              kosten per lead meer dan 50% hoger dan vorige week. Lege waarden
              staan als –.
            </p>
          </Panel>
        </>
      )}
    </div>
  )
}

function NoteEditor({ week, canEdit }: { week: Week; canEdit: boolean }) {
  const save = useServerFn(saveWeekNote)
  const router = useRouter()
  const [value, setValue] = useState(week.notitie ?? '')
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle',
  )
  if (!canEdit)
    return (
      <p className="text-sm whitespace-pre-line">
        {week.notitie ?? <span className="text-muted-foreground">{DASH}</span>}
      </p>
    )
  const commit = async () => {
    if (value.trim() === (week.notitie ?? '').trim()) return
    setState('saving')
    try {
      await save({ data: { id: week.id, notitie: value } })
      setState('saved')
      void router.invalidate()
    } catch {
      setState('error')
    }
  }
  return (
    <div className="space-y-1">
      <Textarea
        aria-label={`Eigen notitie ${week.naam}`}
        placeholder="Waarom ging het zo, wat gaan we doen, wat vertellen we de klant?"
        value={value}
        rows={3}
        onChange={(e) => {
          setValue(e.target.value)
          setState('idle')
        }}
        onBlur={() => void commit()}
        className="min-h-20 text-sm"
      />
      <p className="h-4 text-xs text-muted-foreground">
        {state === 'saving'
          ? 'Opslaan…'
          : state === 'saved'
            ? 'Opgeslagen'
            : state === 'error'
              ? 'Niet opgeslagen, probeer opnieuw'
              : 'Slaat op als je ernaast klikt'}
      </p>
    </div>
  )
}
