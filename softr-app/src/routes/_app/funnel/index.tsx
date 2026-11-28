import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import {
  DefaultErrorOverlay,
  FormattedDate,
  definePage,
  guardRoute,
  isForbiddenError,
  pageHead,
} from '@softr/sdk'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { LeadmaandenRecordDrawer } from '#/components/LeadmaandenDrawer.tsx'
import { Metric, Unknown } from '#/components/ResultatenFormat.tsx'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { Pager } from '#/components/kit/pager.tsx'
import { ListSkeleton } from '#/components/kit/skeletons.tsx'
import { FilterBar } from '#/components/kit/filter-bar.tsx'
import { FilterMenu } from '#/components/kit/filter-menu.tsx'
import { SearchBox } from '#/components/kit/search-box.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { usePageReload } from '#/components/kit/navigation-progress.tsx'
import { Badge } from '#/components/ui/badge.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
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
  toRow,
} from '#/server/leadmaanden.ts'
import type { Options } from '#/server/leadmaanden.ts'

/**
 * The funnel per month: every client's leads, intakes, shows and klanten per month, the latest month
 * first, filtered by Klant (?klant=, comma-separated ids). Read-only: the rows come from FITLY OS and
 * are refreshed by a sync. A record opens in a drawer as ?record=<id>.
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
  title: 'Funnel per maand',
})

type Search = {
  q?: string
  sort?: string
  dir?: 'asc' | 'desc'
  /** The page of rows, from 2 on. */
  page?: number
  /** Client ids, comma-separated. */
  klant?: string
  /** The record open in the drawer. */
  record?: string
}

export const Route = createFileRoute('/_app/funnel/')({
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
    klant: search.klant,
    sort: search.sort,
    dir: search.dir,
    page: search.page,
  }),
  loader: async ({ deps }) => {
    try {
      let page = deps.page ?? 1
      const filters = {
        q: deps.q,
        klant: deps.klant,
        sort: deps.sort,
        dir: deps.dir,
      }
      const [first, options] = await Promise.all([
        listItems({ data: { ...filters, offset: (page - 1) * PAGE_SIZE } }),
        loadOptions(),
      ])
      let rows = first
      // A page past the end, from an old link, reads as the first.
      if (rows.records.length === 0 && page > 1) {
        page = 1
        rows = await listItems({ data: { ...filters, offset: 0 } })
      }
      return { ...rows, page, options, failed: false }
    } catch (error) {
      // A failed read keeps the page and its filters. In development the error goes to the dev overlay.
      if (import.meta.env.DEV) throw error
      console.error(error)
      const options: Options = {}
      return {
        records: [],
        total: 0,
        nextOffset: null,
        page: 1,
        options,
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
  component: FunnelPage,
})

function FunnelPage() {
  const loaded = Route.useLoaderData()
  const { records, total, page } = loaded
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const router = useRouter()
  const isLoading = usePageReload()

  const effectiveSort = search.sort ?? 'maand'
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

  const rows = records.map((record) => ({ id: record.id, row: toRow(record) }))
  const hasRunningMonth = rows.some((item) => item.row.lopendeMaand)

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <PageHeader title="Funnel per maand" />
        <p className="text-xs text-muted-foreground">
          Bron: FITLY OS (Meta + GoHighLevel)
        </p>
      </div>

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
            title="De funnel kon niet worden geladen"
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
        ) : rows.length === 0 ? (
          filtering ? (
            <EmptyState
              title="Geen maanden bij deze filters"
              description="Pas de zoekopdracht aan of wis de filters."
            >
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Filters wissen
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              title="Nog geen funnelmaanden"
              description="Zodra de sync maanden uit FITLY OS binnenhaalt, verschijnen ze hier."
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
                  <TableHead {...sortableHeader('maand')}>
                    Maand{sortIndicator('maand')}
                  </TableHead>
                  <TableHead {...sortableHeader('spend', 'right')}>
                    Spend{sortIndicator('spend')}
                  </TableHead>
                  <TableHead {...sortableHeader('leads', 'right')}>
                    Leads{sortIndicator('leads')}
                  </TableHead>
                  <TableHead {...sortableHeader('intakes', 'right')}>
                    Intakes{sortIndicator('intakes')}
                  </TableHead>
                  <TableHead {...sortableHeader('shows', 'right')}>
                    Shows{sortIndicator('shows')}
                  </TableHead>
                  <TableHead {...sortableHeader('klanten', 'right')}>
                    Klanten{sortIndicator('klanten')}
                  </TableHead>
                  <TableHead {...sortableHeader('kostenPerKlant', 'right')}>
                    Kosten per klant{sortIndicator('kostenPerKlant')}
                  </TableHead>
                  <TableHead className="text-right">Lead → klant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(({ id, row: r }) => (
                  <TableRow key={id} onClick={(event) => openRecord(event, id)}>
                    <TableCell>
                      <Link
                        to="."
                        search={(prev) => ({ ...prev, record: id })}
                        resetScroll={false}
                        className="font-medium"
                      >
                        {r.klant?.label ?? (r.title || 'Zonder naam')}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {r.maand === null ? (
                          <Unknown />
                        ) : (
                          <FormattedDate
                            value={r.maand}
                            parts={{ month: 'short', year: 'numeric' }}
                          />
                        )}
                        {r.lopendeMaand && (
                          <Badge variant="outline">lopende maand</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Metric value={r.spend} kind="eur" />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Metric value={r.leads} kind="int" />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Metric value={r.intakes} kind="int" />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Metric value={r.shows} kind="int" />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Metric value={r.klanten} kind="int" />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Metric value={r.kostenPerKlant} kind="eur" />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <Metric value={r.leadNaarKlant} kind="pct1" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {hasRunningMonth && (
          <p className="text-xs text-muted-foreground">
            Lopende maand: nog niet compleet, recente leads kunnen nog klant
            worden.
          </p>
        )}
        <Pager page={page} count={Math.ceil(total / PAGE_SIZE)} />
      </div>

      <LeadmaandenRecordDrawer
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
