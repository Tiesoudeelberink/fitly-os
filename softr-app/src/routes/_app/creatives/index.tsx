import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import {
  definePage,
  guardRoute,
  pageHead,
  DefaultErrorOverlay,
  isForbiddenError,
} from '@softr/sdk'
import {
  CreativesDrawer,
  CreativesRecordDrawer,
} from '#/components/CreativesDrawer.tsx'
import { Figure } from '#/components/CreativesFigures.tsx'
import type { FigureKind } from '#/components/CreativesFigures.tsx'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { Pager } from '#/components/kit/pager.tsx'
import { ListSkeleton } from '#/components/kit/skeletons.tsx'
import { FilterBar } from '#/components/kit/filter-bar.tsx'
import { FilterMenu } from '#/components/kit/filter-menu.tsx'
import { SearchBox } from '#/components/kit/search-box.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { StatusBadge } from '#/components/kit/status-badge.tsx'
import { usePageReload } from '#/components/kit/navigation-progress.tsx'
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
import { fieldText } from '#/lib/field-text.ts'
import { cn } from '#/lib/utils.ts'
import { idsOf, paramOf } from '#/lib/field-values.ts'
import { PAGE_SIZE, listItems, loadOptions, toRow } from '#/server/creatives.ts'
import type { Options } from '#/server/creatives.ts'

/**
 * The creatives library, read-only: the data comes from FITLY OS. Every filter is a URL search param
 * the loader reads and the server filters on. ?hof=1 shows the Hall of Fame: tested creatives with at
 * least 2 clients, cheapest cost per client first. A row opens as ?record=<id>.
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
  title: 'Creatives',
})

type Search = {
  q?: string
  status?: string
  sort?: string
  dir?: 'asc' | 'desc'
  /** The page of rows, from 2 on. */
  page?: number
  klant?: string
  vorm?: string
  advies?: string
  /** 1 shows the Hall of Fame. */
  hof?: 1
  /** The record open in the drawer. */
  record?: string
}

export const Route = createFileRoute('/_app/creatives/')({
  beforeLoad: guardRoute(pageSettings, { forbidden: '/' }),
  head: pageHead(pageSettings),
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search.q === 'string' && search.q !== '' ? { q: search.q } : {}),
    ...(typeof search.status === 'string' && search.status !== ''
      ? { status: search.status }
      : {}),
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
    vorm:
      typeof search.vorm === 'string' && search.vorm !== ''
        ? search.vorm
        : undefined,
    advies:
      typeof search.advies === 'string' && search.advies !== ''
        ? search.advies
        : undefined,
    ...(search.hof === 1 || search.hof === '1' || search.hof === true
      ? { hof: 1 as const }
      : {}),
    ...(typeof search.record === 'string' && search.record !== ''
      ? { record: search.record }
      : {}),
  }),
  // Only the filters: opening a record must not re-run the loader.
  loaderDeps: ({ search }) => ({
    q: search.q,
    status: search.status,
    klant: search.klant,
    vorm: search.vorm,
    advies: search.advies,
    hof: search.hof,
    sort: search.sort,
    dir: search.dir,
    page: search.page,
  }),
  loader: async ({ deps }) => {
    try {
      let page = deps.page ?? 1
      const { hof, ...rest } = deps
      const filters = { ...rest, ...(hof === 1 ? { hof: true } : {}) }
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
      // A failed read keeps the page and its filters; the rows say it failed and offer Try again.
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
  component: ItemsPage,
})

function ItemsPage() {
  const loaded = Route.useLoaderData()
  const { records, total, page } = loaded
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const router = useRouter()
  const isLoading = usePageReload()
  const hof = search.hof === 1

  function sortBy(field: string) {
    void navigate({
      search: (prev) => ({
        ...prev,
        sort: field,
        dir: prev.sort === field && prev.dir !== 'desc' ? 'desc' : 'asc',
        page: undefined,
      }),
    })
  }

  function sortIndicator(field: string) {
    if (search.sort !== field) return null
    const Icon = search.dir === 'desc' ? ChevronDown : ChevronUp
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

  function openRecord(event: React.MouseEvent, id: string) {
    if (window.getSelection()?.toString()) return
    if ((event.target as HTMLElement).closest('a')) return
    void navigate({
      search: (prev) => ({ ...prev, record: id }),
      resetScroll: false,
    })
  }

  const filtering = [
    search.q,
    search.status,
    search.klant,
    search.vorm,
    search.advies,
  ].some((value) => value !== undefined)

  function clearFilters() {
    void navigate({
      search: (prev) => ({
        ...prev,
        q: undefined,
        status: undefined,
        page: undefined,
        klant: undefined,
        vorm: undefined,
        advies: undefined,
      }),
    })
  }

  function figureCell(value: number | null, kind: FigureKind) {
    return (
      <TableCell className="text-right tabular-nums">
        <Figure value={value} kind={kind} />
      </TableCell>
    )
  }

  const record =
    search.record === undefined
      ? undefined
      : records.find((r) => r.id === search.record)

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <PageHeader title={hof ? 'Creatives: Hall of Fame' : 'Creatives'} />
        <p className="text-xs text-muted-foreground">
          Bron: FITLY OS (Meta + GoHighLevel via het Meta-ad-ID)
        </p>
      </div>

      <FilterBar filtering={filtering} onClear={clearFilters}>
        <SearchBox
          value={search.q}
          placeholder="Zoek creatives"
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
        <FilterMenu
          name="Status"
          options={loaded.options.status ?? []}
          selected={idsOf(search.status)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                status: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <FilterMenu
          name="Vorm"
          options={loaded.options.vorm ?? []}
          selected={idsOf(search.vorm)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                vorm: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <FilterMenu
          name="Advies"
          options={loaded.options.advies ?? []}
          selected={idsOf(search.advies)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                advies: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <Button
          variant={hof ? 'secondary' : 'outline'}
          size="sm"
          aria-pressed={hof}
          onClick={() =>
            void navigate({
              search: (prev) => ({
                ...prev,
                hof: hof ? undefined : 1,
                sort: undefined,
                dir: undefined,
                page: undefined,
              }),
            })
          }
        >
          Hall of Fame
        </Button>
        {isLoading && <Spinner />}
      </FilterBar>

      {hof && (
        <p className="text-xs text-muted-foreground">
          Boven de testdrempel en minstens 2 klanten, goedkoopste kosten per
          klant eerst.
        </p>
      )}

      <div
        aria-busy={isLoading}
        className={cn(
          'space-y-4 transition-opacity',
          isLoading && 'pointer-events-none opacity-50',
        )}
      >
        {loaded.failed ? (
          <EmptyState
            title="Creatives laden is mislukt"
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
              title="Geen creatives gevonden"
              description="Probeer een andere zoekopdracht of wis de filters."
            >
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Filters wissen
              </Button>
            </EmptyState>
          ) : hof ? (
            <EmptyState
              title="Nog geen creatives in de Hall of Fame"
              description="Er is nog geen creative boven de testdrempel met minstens 2 klanten."
            />
          ) : (
            <EmptyState
              title="Nog geen creatives"
              description="Creatives verschijnen hier zodra FITLY OS ze heeft gesynchroniseerd."
            />
          )
        ) : (
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead {...sortableHeader('Naam')}>
                    Naam{sortIndicator('Naam')}
                  </TableHead>
                  <TableHead {...sortableHeader('klant')}>
                    Klant{sortIndicator('klant')}
                  </TableHead>
                  <TableHead {...sortableHeader('Status')}>
                    Status{sortIndicator('Status')}
                  </TableHead>
                  <TableHead {...sortableHeader('vorm')}>
                    Vorm{sortIndicator('vorm')}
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
                  <TableHead {...sortableHeader('gHLLeads', 'right')}>
                    GHL-leads{sortIndicator('gHLLeads')}
                  </TableHead>
                  <TableHead {...sortableHeader('klanten', 'right')}>
                    Klanten{sortIndicator('klanten')}
                  </TableHead>
                  <TableHead {...sortableHeader('kostenPerKlant', 'right')}>
                    Kosten per klant{sortIndicator('kostenPerKlant')}
                  </TableHead>
                  <TableHead {...sortableHeader('advies')}>
                    Advies{sortIndicator('advies')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((r) => {
                  const row = toRow(r)
                  const statusColor = loaded.options.status?.find(
                    (choice) => choice.id === row.status,
                  )?.color
                  const vormColor = loaded.options.vorm?.find(
                    (choice) => choice.id === row.vorm?.id,
                  )?.color
                  const adviesColor = loaded.options.advies?.find(
                    (choice) => choice.id === row.advies?.id,
                  )?.color
                  return (
                    <TableRow
                      key={r.id}
                      className="cursor-pointer"
                      onClick={(event) => openRecord(event, r.id)}
                    >
                      <TableCell>
                        <Link
                          to="."
                          search={(prev) => ({ ...prev, record: r.id })}
                          resetScroll={false}
                          className="font-medium"
                        >
                          {row.title || 'Zonder naam'}
                        </Link>
                        {row.headline !== '' && (
                          <div className="text-xs text-muted-foreground">
                            {row.headline}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        {fieldText(r.fields['klant']) || (
                          <span className="text-muted-foreground">N/B</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {row.statusLabel === '' ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <StatusBadge
                            label={row.statusLabel}
                            color={statusColor}
                          />
                        )}
                      </TableCell>
                      <TableCell>
                        {row.vorm === null ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <StatusBadge
                            label={row.vorm.label}
                            color={vormColor}
                          />
                        )}
                      </TableCell>
                      {figureCell(row.spend, 'money')}
                      {figureCell(row.metaLeads, 'count')}
                      {figureCell(row.cPL, 'cpl')}
                      {figureCell(row.gHLLeads, 'count')}
                      {figureCell(row.klanten, 'count')}
                      {figureCell(row.kostenPerKlant, 'money')}
                      <TableCell>
                        {row.advies === null ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <StatusBadge
                            label={row.advies.label}
                            color={adviesColor}
                          />
                        )}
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
      <>
        <CreativesDrawer
          record={record === undefined ? null : toRow(record)}
          options={loaded.options}
          open={record !== undefined}
          onOpenChange={(isOpen) => {
            if (!isOpen)
              void navigate({
                search: (prev) => ({ ...prev, record: undefined }),
                resetScroll: false,
              })
          }}
        />
        {/* A record the page has not loaded, such as one on a later page, is read by its id. */}
        <CreativesRecordDrawer
          recordId={
            search.record !== undefined && record === undefined
              ? search.record
              : null
          }
          onClose={() =>
            void navigate({
              search: (prev) => ({ ...prev, record: undefined }),
              resetScroll: false,
            })
          }
        />
      </>
    </div>
  )
}
