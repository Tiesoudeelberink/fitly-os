import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import {
  definePage,
  guardRoute,
  pageHead,
  DefaultErrorOverlay,
  defineVisibility,
  isAuthorized,
  isForbiddenError,
} from '@softr/sdk'
import { KlantenCreateDialog } from '#/components/KlantenCreateDialog.tsx'
import { BronLine, DateOrNB, NB, Num } from '#/components/KlantenValues.tsx'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { Pager } from '#/components/kit/pager.tsx'
import { ListSkeleton } from '#/components/kit/skeletons.tsx'
import { FilterBar } from '#/components/kit/filter-bar.tsx'
import { FilterMenu } from '#/components/kit/filter-menu.tsx'
import { SearchBox } from '#/components/kit/search-box.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { StatusBadge } from '#/components/kit/status-badge.tsx'
import { ViewToggle } from '#/components/kit/view-toggle.tsx'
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
import { detailHref } from '#/lib/detail-href.ts'
import { fieldText } from '#/lib/field-text.ts'
import { useOverrides } from '#/lib/use-overrides.ts'
import { cn } from '#/lib/utils.ts'
import { idsOf, paramOf } from '#/lib/field-values.ts'
import {
  FIELDS,
  PAGE_SIZE,
  listItems,
  loadOptions,
  loadSyncDate,
  toRow,
} from '#/server/klanten.ts'
import type { Options, Patch, Row } from '#/server/klanten.ts'

/**
 * The risk overview of all klanten: a search on the name and a filter per Status, Type, Risico,
 * Verlenging and Media buyer. Each one is a URL search param the loader reads and the server function
 * filters on, so a filtered list is shareable and survives a reload. The default order is the
 * Risicoscore, highest first. A row opens the klant's own page.
 */

const DETAIL_ROUTE = '/klanten' as string | null

const HAS_BOARD = false as boolean

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
  title: 'Klanten',
})
// Who may write: the groups each write is declared for, so the page hides what the server would refuse.
const canCreateRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
})

type Search = {
  q?: string
  status?: string
  sort?: string
  dir?: 'asc' | 'desc'
  /** The page of rows, from 2 on. */
  page?: number
  type?: string
  risico?: string
  verlenging?: string
  mediaBuyer?: string
  /** The board beside the table, on a page that has one. */
  view?: 'board'
  /** The record open in the drawer. */
  record?: string
}

export const Route = createFileRoute('/_app/klanten/')({
  beforeLoad: guardRoute(pageSettings, { forbidden: '/' }),
  head: pageHead(pageSettings),
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search.q === 'string' && search.q !== '' ? { q: search.q } : {}),
    ...(FIELDS.status &&
    typeof search.status === 'string' &&
    search.status !== ''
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
    type:
      typeof search.type === 'string' && search.type !== ''
        ? search.type
        : undefined,
    risico:
      typeof search.risico === 'string' && search.risico !== ''
        ? search.risico
        : undefined,
    verlenging:
      typeof search.verlenging === 'string' && search.verlenging !== ''
        ? search.verlenging
        : undefined,
    mediaBuyer:
      typeof search.mediaBuyer === 'string' && search.mediaBuyer !== ''
        ? search.mediaBuyer
        : undefined,
    ...(HAS_BOARD && search.view === 'board' ? { view: 'board' as const } : {}),
    ...(!DETAIL_ROUTE &&
    typeof search.record === 'string' &&
    search.record !== ''
      ? { record: search.record }
      : {}),
  }),
  // Only the filters: opening a record must not re-run the loader.
  loaderDeps: ({ search }) => ({
    q: search.q,
    ...(FIELDS.status ? { status: search.status } : {}),
    type: search.type,
    risico: search.risico,
    verlenging: search.verlenging,
    mediaBuyer: search.mediaBuyer,
    sort: search.sort,
    dir: search.dir,
    page: search.page,
  }),
  loader: async ({ deps, context }) => {
    try {
      let page = deps.page ?? 1
      // What the status, the filters and the controls pick from, read beside the rows.
      const [first, options, syncDate] = await Promise.all([
        listItems({ data: { ...deps, offset: (page - 1) * PAGE_SIZE } }),
        loadOptions(),
        loadSyncDate(),
      ])
      let rows = first
      // A page past the end, from an old link, reads as the first.
      if (rows.records.length === 0 && page > 1) {
        page = 1
        rows = await listItems({ data: { ...deps, offset: 0 } })
      }
      return {
        ...rows,
        page,
        options,
        syncDate,
        failed: false,
        canCreate: isAuthorized(canCreateRule, context),
      }
    } catch (error) {
      // A failed read keeps the page and its filters. The rows say it failed and offer Try again.
      // Every member a read can have is here, so the page reads it as any other.
      // In development the error goes to the dev overlay instead. The dev log records it,
      // and the overlay reads again when AI is done.
      if (import.meta.env.DEV) throw error
      console.error(error)
      const options: Options = {}
      const hidden: string[] = []
      const syncDate: string | null = null
      return {
        records: [],
        total: 0,
        nextOffset: null,
        hidden,
        board: null,
        page: 1,
        options,
        syncDate,
        failed: true,
        canCreate: isAuthorized(canCreateRule, context),
      }
    }
  },
  pendingComponent: () => <ListSkeleton shape="table" />,
  // The skeleton is for a page with nothing on it yet. A search or a filter keeps the page as it is,
  // the search box too, so the box does not unmount while the user types.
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
  // Held whole, not spread: a linked field's options ride here too, and the drawer and the dialog read
  // them off it rather than a binding this page has no other use for.
  const loaded = Route.useLoaderData()
  const { records: initialRecords, total, page } = loaded
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const router = useRouter()
  const overrides = useOverrides<Patch>()

  const allRecords = initialRecords

  /** One row in the single shape the view reads: what the drawer saved over what the loader read. */
  function rowOf(record: (typeof initialRecords)[number]): Row {
    return { ...toRow(record), ...overrides.of(record.id) }
  }

  /**
   * Opens a row's record on click. Skipped when the click landed on the row's own title link, which
   * already navigates itself, or when it ended a text selection — a plain click after dragging to
   * select text would otherwise still open the record, discarding the selection the drag just made.
   */
  function openRecord(event: React.MouseEvent, id: string) {
    if (window.getSelection()?.toString()) return
    if ((event.target as HTMLElement).closest('a')) return
    if (DETAIL_ROUTE) void navigate({ to: detailHref(DETAIL_ROUTE, id) })
    else
      void navigate({
        search: (prev) => ({ ...prev, record: id }),
        resetScroll: false,
      })
  }

  /** The status badge for a row: a dot in the choice's own colour. N/B when the klant has no status. */
  function statusBadge(record: (typeof initialRecords)[number]) {
    if (!FIELDS.status) return null
    const status = rowOf(record).status
    if (status === null) return null
    const choice = loaded.options.status?.find((column) => column.id === status)
    // A choice deleted in Studio since reads as the label the record holds, uncoloured.
    const label = choice?.label ?? fieldText(record.fields[FIELDS.status.name])
    return <StatusBadge label={label} color={choice?.color} />
  }

  /** A SELECT value as a badge in its own colour, or N/B when it is empty. */
  function choiceBadge(
    field: 'type' | 'verlenging',
    record: (typeof initialRecords)[number],
  ) {
    const value = rowOf(record)[field]
    if (value === null) return <NB />
    const choice = loaded.options[field]?.find((entry) => entry.id === value.id)
    return <StatusBadge label={value.label} color={choice?.color} />
  }

  /** The Risico badge in its colour, with the Risicoscore beside it. */
  function risicoCell(record: (typeof initialRecords)[number]) {
    const row = rowOf(record)
    if (row.risico === null && row.risicoscore === null) return <NB />
    const choice =
      row.risico === null
        ? undefined
        : loaded.options.risico?.find((entry) => entry.id === row.risico?.id)
    return (
      <div className="flex items-center gap-2">
        {row.risico === null ? (
          <NB />
        ) : (
          <StatusBadge label={row.risico.label} color={choice?.color} />
        )}
        <span className="text-sm">
          <Num value={row.risicoscore} />
        </span>
      </div>
    )
  }

  // Without a chosen order the list runs on the Risicoscore, highest first.
  const activeSort = search.sort ?? 'risicoscore'
  const activeDir = search.sort === undefined ? 'desc' : search.dir

  function sortBy(field: string) {
    void navigate({
      search: (prev) => ({
        ...prev,
        sort: field,
        dir:
          activeSort === field && activeDir !== 'desc'
            ? 'desc'
            : activeSort === field
              ? 'asc'
              : field === 'risicoscore'
                ? 'desc'
                : 'asc',
        page: undefined,
      }),
    })
  }

  function sortIndicator(field: string) {
    if (activeSort !== field) return null
    const Icon = activeDir === 'desc' ? ChevronDown : ChevronUp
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

  const isLoading = usePageReload()

  const filtering = [
    search.q,
    search.status,
    search.type,
    search.risico,
    search.verlenging,
    search.mediaBuyer,
  ].some((value) => value !== undefined)

  function clearFilters() {
    void navigate({
      search: (prev) => ({
        ...prev,
        q: undefined,
        status: undefined,
        page: undefined,
        type: undefined,
        risico: undefined,
        verlenging: undefined,
        mediaBuyer: undefined,
      }),
    })
  }

  const count = total === 1 ? '1 klant' : `${total} klanten`

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <PageHeader
          title="Klanten"
          description={loaded.failed ? undefined : count}
        >
          {HAS_BOARD && (
            <ViewToggle
              shape="table"
              board={search.view === 'board'}
              onChange={(board) =>
                void navigate({
                  search: (prev) => ({
                    ...prev,
                    view: board ? 'board' : undefined,
                  }),
                })
              }
            />
          )}
          {!loaded.failed && loaded.canCreate && (
            <KlantenCreateDialog
              options={loaded.options}
              labels={{
                trigger: 'Klant toevoegen',
                title: 'Klant toevoegen',
                description: 'Vul de gegevens van de nieuwe klant in.',
                submit: 'Toevoegen',
                pending: 'Toevoegen…',
                createMore: 'Nog een klant toevoegen',
                shortcut: 'Ctrl of ⌘ + Enter om toe te voegen',
              }}
              onCreated={() => void router.invalidate()}
            />
          )}
        </PageHeader>
        {!loaded.failed && <BronLine date={loaded.syncDate} />}
      </div>

      <FilterBar filtering={filtering} onClear={clearFilters}>
        <SearchBox
          value={search.q}
          placeholder="Zoek klanten"
          onApply={(q) =>
            void navigate({
              search: (prev) => ({ ...prev, q, page: undefined }),
            })
          }
        />
        {FIELDS.status && (
          <FilterMenu
            name={FIELDS.status.name}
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
        )}
        <FilterMenu
          name={'Type'}
          options={loaded.options.type ?? []}
          selected={idsOf(search.type)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                type: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <FilterMenu
          name={'Risico'}
          options={loaded.options.risico ?? []}
          selected={idsOf(search.risico)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                risico: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <FilterMenu
          name={'Verlenging'}
          options={loaded.options.verlenging ?? []}
          selected={idsOf(search.verlenging)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                verlenging: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <FilterMenu
          name={'Media buyer'}
          options={loaded.options.mediaBuyer ?? []}
          selected={idsOf(search.mediaBuyer)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                mediaBuyer: paramOf(ids),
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
          'space-y-6 transition-opacity',
          isLoading && 'pointer-events-none opacity-50',
        )}
      >
        {loaded.failed ? (
          <EmptyState
            title="Klanten laden is niet gelukt"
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
        ) : allRecords.length === 0 ? (
          filtering ? (
            <EmptyState
              title="Geen klanten gevonden"
              description="Pas de zoekopdracht aan of wis de filters."
            >
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Filters wissen
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              title="Nog geen klanten"
              description="Klanten verschijnen hier zodra ze zijn aangemaakt."
            />
          )
        ) : (
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead {...sortableHeader(FIELDS.title.name)}>
                    Naam{sortIndicator(FIELDS.title.name)}
                  </TableHead>
                  <TableHead {...sortableHeader('type')}>
                    Type{sortIndicator('type')}
                  </TableHead>
                  {FIELDS.status && (
                    <TableHead {...sortableHeader(FIELDS.status.name)}>
                      Status{sortIndicator(FIELDS.status.name)}
                    </TableHead>
                  )}
                  <TableHead {...sortableHeader('risicoscore')}>
                    Risico{sortIndicator('risicoscore')}
                  </TableHead>
                  <TableHead {...sortableHeader('contractEind')}>
                    Contract eind{sortIndicator('contractEind')}
                  </TableHead>
                  <TableHead {...sortableHeader('verlenging')}>
                    Verlenging{sortIndicator('verlenging')}
                  </TableHead>
                  <TableHead {...sortableHeader('metaDataTM')}>
                    Meta data t/m{sortIndicator('metaDataTM')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allRecords.map((r) => (
                  <TableRow
                    key={r.id}
                    onClick={(event) => openRecord(event, r.id)}
                  >
                    <TableCell>
                      {DETAIL_ROUTE ? (
                        <Link
                          to={detailHref(DETAIL_ROUTE, r.id)}
                          className="font-medium"
                        >
                          {fieldText(r.fields[FIELDS.title.name]) ||
                            'Zonder naam'}
                        </Link>
                      ) : (
                        <Link
                          to="."
                          search={(prev) => ({ ...prev, record: r.id })}
                          resetScroll={false}
                          className="font-medium"
                        >
                          {rowOf(r).title || 'Zonder naam'}
                        </Link>
                      )}
                    </TableCell>
                    <TableCell>{choiceBadge('type', r)}</TableCell>
                    {FIELDS.status && (
                      <TableCell>{statusBadge(r) ?? <NB />}</TableCell>
                    )}
                    <TableCell>{risicoCell(r)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <DateOrNB value={rowOf(r).contractEind} />
                    </TableCell>
                    <TableCell>{choiceBadge('verlenging', r)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      <DateOrNB value={rowOf(r).metaDataTM} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager page={page} count={Math.ceil(total / PAGE_SIZE)} />
      </div>
    </div>
  )
}
