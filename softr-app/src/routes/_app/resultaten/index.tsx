import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import {
  DefaultErrorOverlay,
  definePage,
  guardRoute,
  isForbiddenError,
  pageHead,
} from '@softr/sdk'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { ResultatenRecordDrawer } from '#/components/ResultatenDrawer.tsx'
import { Metric } from '#/components/ResultatenFormat.tsx'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { Pager } from '#/components/kit/pager.tsx'
import { ListSkeleton } from '#/components/kit/skeletons.tsx'
import { FilterBar } from '#/components/kit/filter-bar.tsx'
import { FilterMenu } from '#/components/kit/filter-menu.tsx'
import { SearchBox } from '#/components/kit/search-box.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { StatTile } from '#/components/kit/stat-tile.tsx'
import { usePageReload } from '#/components/kit/navigation-progress.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
import { Tabs, TabsList, TabsTrigger } from '#/components/ui/tabs.tsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table.tsx'
import { cn } from '#/lib/utils.ts'
import { idsOf, paramOf } from '#/lib/field-values.ts'
import {
  PAGE_SIZE,
  listItems,
  loadOptions,
  loadTotals,
  periodeSlug,
  resolvePeriode,
  toRow,
} from '#/server/resultaten.ts'
import type { Options, Totals } from '#/server/resultaten.ts'

/**
 * The Command Center: one period at a time (?periode=), every client's results for it, and the totals
 * of the period above the table. Read-only: the rows come from FITLY OS and are refreshed by a sync.
 * A record opens in a drawer as ?record=<id>.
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
  title: 'Command Center',
})

type Search = {
  q?: string
  sort?: string
  dir?: 'asc' | 'desc'
  /** The page of rows, from 2 on. */
  page?: number
  /** The period: its readable name (30-dagen) or its choice id. */
  periode?: string
  /** Client ids, comma-separated. */
  klant?: string
  /** The record open in the drawer. */
  record?: string
}

export const Route = createFileRoute('/_app/resultaten/')({
  beforeLoad: guardRoute(pageSettings),
  head: pageHead(pageSettings),
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search.q === 'string' && search.q !== '' ? { q: search.q } : {}),
    ...(typeof search.sort === 'string' && search.sort !== ''
      ? { sort: search.sort }
      : {}),
    ...(search.dir === 'asc' || search.dir === 'desc'
      ? { dir: search.dir }
      : {}),
    ...(typeof search.page === 'number' &&
    Number.isInteger(search.page) &&
    search.page > 1
      ? { page: search.page }
      : {}),
    periode:
      typeof search.periode === 'string' && search.periode !== ''
        ? search.periode
        : undefined,
    klant:
      typeof search.klant === 'string' && search.klant !== ''
        ? search.klant
        : undefined,
    ...(typeof search.record === 'string' && search.record !== ''
      ? { record: search.record }
      : {}),
  }),
  // Only the filters: opening a record must not re-run the loader.
  loaderDeps: ({ search }) => ({
    q: search.q,
    periode: search.periode,
    klant: search.klant,
    sort: search.sort,
    dir: search.dir,
    page: search.page,
  }),
  loader: async ({ deps }) => {
    try {
      const options = await loadOptions()
      const periode = resolvePeriode(deps.periode, options.periode)
      let page = deps.page ?? 1
      const filters = {
        q: deps.q,
        klant: deps.klant,
        sort: deps.sort,
        dir: deps.dir,
        periode,
      }
      const [first, totals] = await Promise.all([
        listItems({ data: { ...filters, offset: (page - 1) * PAGE_SIZE } }),
        loadTotals({ data: { q: deps.q, klant: deps.klant, periode } }),
      ])
      let rows = first
      // A page past the end, from an old link, reads as the first.
      if (rows.records.length === 0 && page > 1) {
        page = 1
        rows = await listItems({ data: { ...filters, offset: 0 } })
      }
      return {
        ...rows,
        page,
        options,
        periode,
        totals: totals as Totals | null,
        failed: false,
      }
    } catch (error) {
      // A failed read keeps the page and its filters. In development the error goes to the dev overlay.
      if (import.meta.env.DEV) throw error
      console.error(error)
      const options: Options = {}
      const periode: string | undefined = undefined
      const totals: Totals | null = null
      return {
        records: [],
        total: 0,
        nextOffset: null,
        page: 1,
        options,
        periode,
        totals,
        failed: true,
      }
    }
  },
  pendingComponent: () => <ListSkeleton shape="table" />,
  // A filter keeps the page as it is, the search box too, so the box does not unmount while the user types.
  pendingMs: Infinity,
  errorComponent: ({ error, reset }: { error: unknown; reset: () => void }) =>
    isForbiddenError(error) ? (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">
          Je hebt geen toegang tot deze pagina.
        </p>
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link to="/" />}
        >
          Naar home
        </Button>
      </div>
    ) : (
      <DefaultErrorOverlay error={error} reset={reset} />
    ),
  component: CommandCenterPage,
})

function klantenText(count: number, rest: string) {
  return `${count} ${count === 1 ? 'klant' : 'klanten'} ${rest}`
}

function CommandCenterPage() {
  const loaded = Route.useLoaderData()
  const { records, total, page, totals } = loaded
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const router = useRouter()
  const isLoading = usePageReload()
  const periodChoices = loaded.options.periode ?? []

  const effectiveSort = search.sort ?? 'spend'
  const effectiveDir =
    search.dir ?? (search.sort === undefined ? 'desc' : 'asc')

  function sortBy(field: string) {
    void navigate({
      search: (prev) => ({
        ...prev,
        sort: field,
        dir:
          effectiveSort === field
            ? effectiveDir === 'asc'
              ? 'desc'
              : 'asc'
            : field === 'klant'
              ? 'asc'
              : 'desc',
        page: undefined,
      }),
    })
  }

  function sortIndicator(field: string) {
    if (effectiveSort !== field) return null
    const Icon = effectiveDir === 'desc' ? ChevronDown : ChevronUp
    return <Icon className="ml-1 inline-block h-3.5 w-3.5 opacity-60" />
  }

  function sortableHeader(field: string, align: 'left' | 'right' = 'left') {
    return {
      className:
        align === 'right'
          ? 'cursor-pointer select-none text-right'
          : 'cursor-pointer select-none',
      tabIndex: 0,
      onClick: () => sortBy(field),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          sortBy(field)
        }
      },
    }
  }

  const filtering = [search.q, search.klant].some(
    (value) => value !== undefined,
  )

  function clearFilters() {
    void navigate({
      search: (prev) => ({
        ...prev,
        q: undefined,
        klant: undefined,
        page: undefined,
      }),
    })
  }

  function openRecord(event: React.MouseEvent, id: string) {
    if (window.getSelection()?.toString()) return
    if ((event.target as HTMLElement).closest('a')) return
    void navigate({
      search: (prev) => ({ ...prev, record: id }),
      resetScroll: false,
    })
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <PageHeader title="Command Center" />
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            Klanten, intakes en dealwaarde tellen bij de periode waarin de lead
            binnenkwam (cohort). Dealwaarde is geen ontvangen omzet.
          </p>
          <p>
            Bron: FITLY OS (Meta + GoHighLevel). Tot welke datum de data per
            klant loopt, staat bij die klant in de details (Bron).
          </p>
        </div>
      </div>

      <Tabs
        value={loaded.periode ?? ''}
        onValueChange={(value) => {
          const choice = periodChoices.find((item) => item.id === value)
          if (choice === undefined) return
          void navigate({
            search: (prev) => ({
              ...prev,
              periode: periodeSlug(choice.label),
              page: undefined,
            }),
          })
        }}
      >
        <TabsList>
          {periodChoices.map((choice) => (
            <TabsTrigger key={choice.id} value={choice.id}>
              {choice.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {totals !== null && (
        <section className="space-y-2">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatTile
              label="Spend"
              value={<Metric value={totals.spend} kind="eur" />}
            />
            <StatTile
              label="Meta-leads"
              value={<Metric value={totals.metaLeads} kind="int" />}
            />
            <StatTile
              label="CPL"
              value={<Metric value={totals.cpl} kind="eur2" />}
              caption="Spend / Meta-leads"
            />
            <StatTile
              label="Klanten"
              value={<Metric value={totals.klanten} kind="int" />}
            />
            <StatTile
              label="Kosten per klant"
              value={<Metric value={totals.kostenPerKlant} kind="eur" />}
              caption="Alleen klanten met bekende klantdata"
            />
          </div>
          {(totals.unknownMeta > 0 || totals.unknownKlanten > 0) && (
            <p className="text-xs text-muted-foreground">
              {[
                totals.unknownMeta > 0
                  ? klantenText(totals.unknownMeta, 'zonder Meta-data')
                  : null,
                totals.unknownKlanten > 0
                  ? klantenText(totals.unknownKlanten, 'zonder klantdata')
                  : null,
              ]
                .filter((part) => part !== null)
                .join(' · ')}
              . Deze zijn niet meegeteld in de totalen.
            </p>
          )}
        </section>
      )}

      <FilterBar filtering={filtering} onClear={clearFilters}>
        <SearchBox
          value={search.q}
          placeholder="Zoek op naam"
          onApply={(q) =>
            void navigate({
              search: (prev) => ({ ...prev, q, page: undefined }),
            })
          }
        />
        <FilterMenu
          name="Klant"
          options={loaded.options.klant ?? []}
          selected={idsOf(search.klant)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                klant: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        {isLoading && <Spinner />}
      </FilterBar>

      <div
        aria-busy={isLoading}
        className={cn(
          'space-y-4 transition-opacity',
          isLoading && 'pointer-events-none opacity-50',
        )}
      >
        {loaded.failed ? (
          <EmptyState
            title="De resultaten konden niet worden geladen"
            description="Controleer je verbinding en probeer het opnieuw."
          >
            <Button
              variant="outline"
              size="sm"
              onClick={() => void router.invalidate()}
            >
              Opnieuw proberen
            </Button>
          </EmptyState>
        ) : records.length === 0 ? (
          filtering ? (
            <EmptyState
              title="Geen resultaten bij deze filters"
              description="Pas de zoekopdracht aan of wis de filters."
            >
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Filters wissen
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              title="Nog geen resultaten voor deze periode"
              description="Zodra de sync resultaten uit FITLY OS binnenhaalt, verschijnen ze hier."
            />
          )
        ) : (
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead {...sortableHeader('klant')}>
                    Klant{sortIndicator('klant')}
                  </TableHead>
                  <TableHead {...sortableHeader('spend', 'right')}>
                    Spend{sortIndicator('spend')}
                  </TableHead>
                  <TableHead {...sortableHeader('metaLeads', 'right')}>
                    Meta-leads{sortIndicator('metaLeads')}
                  </TableHead>
                  <TableHead {...sortableHeader('cPL', 'right')}>
                    CPL{sortIndicator('cPL')}
                  </TableHead>
                  <TableHead {...sortableHeader('cTR', 'right')}>
                    CTR{sortIndicator('cTR')}
                  </TableHead>
                  <TableHead {...sortableHeader('gHLLeads', 'right')}>
                    GHL-leads{sortIndicator('gHLLeads')}
                  </TableHead>
                  <TableHead {...sortableHeader('intakes', 'right')}>
                    Intakes{sortIndicator('intakes')}
                  </TableHead>
                  <TableHead {...sortableHeader('klanten', 'right')}>
                    Klanten{sortIndicator('klanten')}
                  </TableHead>
                  <TableHead {...sortableHeader('kostenPerKlant', 'right')}>
                    Kosten per klant{sortIndicator('kostenPerKlant')}
                  </TableHead>
                  <TableHead {...sortableHeader('dealwaarde', 'right')}>
                    Dealwaarde{sortIndicator('dealwaarde')}
                  </TableHead>
                  <TableHead {...sortableHeader('openLeads', 'right')}>
                    Open leads{sortIndicator('openLeads')}
                  </TableHead>
                  <TableHead {...sortableHeader('actieveAds', 'right')}>
                    Actieve ads{sortIndicator('actieveAds')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => {
                  const r = toRow(record)
                  return (
                    <TableRow
                      key={record.id}
                      onClick={(event) => openRecord(event, record.id)}
                    >
                      <TableCell>
                        <Link
                          to="."
                          search={(prev) => ({ ...prev, record: record.id })}
                          resetScroll={false}
                          className="font-medium"
                        >
                          {r.klant?.label ?? (r.title || 'Zonder naam')}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.spend} kind="eur" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.metaLeads} kind="int" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.cPL} kind="eur2" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.cTR} kind="pct2" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.gHLLeads} kind="int" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.intakes} kind="int" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.klanten} kind="int" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.kostenPerKlant} kind="eur" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.dealwaarde} kind="eur" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.openLeads} kind="int" />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <Metric value={r.actieveAds} kind="int" />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager page={page} count={Math.ceil(total / PAGE_SIZE)} />
      </div>

      <ResultatenRecordDrawer
        recordId={search.record ?? null}
        onClose={() =>
          void navigate({
            search: (prev) => ({ ...prev, record: undefined }),
            resetScroll: false,
          })
        }
      />
    </div>
  )
}
