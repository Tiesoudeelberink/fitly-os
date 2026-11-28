import { useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  definePage,
  guardRoute,
  pageHead,
  DefaultErrorOverlay,
  defineVisibility,
  formatDateTime,
  isAuthorized,
  isForbiddenError,
  useFormatting,
} from '@softr/sdk'
import {
  LogboekDrawer,
  LogboekRecordDrawer,
} from '#/components/LogboekDrawer.tsx'
import { LogboekCreateDialog } from '#/components/LogboekCreateDialog.tsx'
import { toast } from 'sonner'
import { ConfirmDialog } from '#/components/kit/confirm-dialog.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import { Person } from '#/components/kit/person.tsx'
import { ChevronDown, ChevronUp, MoreHorizontal } from 'lucide-react'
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
import { LocaleText } from '#/components/kit/locale-text.tsx'
import {
  FIELDS,
  PAGE_SIZE,
  listItems,
  loadOptions,
  removeItem,
  toRow,
} from '#/server/logboek.ts'
import type { Options, Patch, Row } from '#/server/logboek.ts'

/**
 * Every record in a table, with the filters a person reaches for first: a search on the title, and —
 * when the inputs for them are given — a status filter. Each one is a URL search param the loader reads
 * and the server function filters on, so a filtered list is shareable and survives a reload, and the
 * rows are the table's own answer rather than one page filtered in the browser.
 *
 * A row opens its record: in place, as `?record=<id>` for the drawer to read, or on a detail
 * page when one exists. The open record is a search param too, so it is not part of what the loader
 * depends on. With a board, `?view=board` shows the rows as a column per status, each read on its own,
 * and a card dragged across writes the status through the entity's own update.
 */

const DETAIL_ROUTE = null as string | null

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
  title: 'Logboek',
})
// Who may write: the groups each write is declared for, so the page hides what the server would refuse.
const canCreateRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: [
    '0f84512f-607a-43ec-af24-58403b0551ba',
    '0688b0ee-45cd-49ca-933e-62b91fe914a1',
  ],
})
const canEditRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
})
const canDeleteRule = defineVisibility({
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
  klant?: string
  soort?: string
  beslissing?: string
  mine?: true
  /** The board beside the table, on a page that has one. */
  view?: 'board'
  /** The record open in the drawer. */
  record?: string
}

export const Route = createFileRoute('/_app/logboek/')({
  beforeLoad: guardRoute(pageSettings),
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
    klant:
      typeof search.klant === 'string' && search.klant !== ''
        ? search.klant
        : undefined,
    soort:
      typeof search.soort === 'string' && search.soort !== ''
        ? search.soort
        : undefined,
    beslissing:
      typeof search.beslissing === 'string' && search.beslissing !== ''
        ? search.beslissing
        : undefined,
    mine:
      search.mine === true ||
      search.mine === 1 ||
      search.mine === '1' ||
      search.mine === 'true'
        ? (true as const)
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
    klant: search.klant,
    soort: search.soort,
    beslissing: search.beslissing,
    mine: search.mine,
    sort: search.sort,
    dir: search.dir,
    page: search.page,
  }),
  loader: async ({ deps, context }) => {
    try {
      let page = deps.page ?? 1
      // What the status, the filters and the controls pick from, read beside the rows.
      const [first, options] = await Promise.all([
        listItems({ data: { ...deps, offset: (page - 1) * PAGE_SIZE } }),
        loadOptions(),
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
        failed: false,
        canCreate: isAuthorized(canCreateRule, context),
        canEdit: isAuthorized(canEditRule, context),
        canDelete: isAuthorized(canDeleteRule, context),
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
      return {
        records: [],
        total: 0,
        nextOffset: null,
        hidden,
        board: null,
        page: 1,
        options,
        failed: true,
        canCreate: isAuthorized(canCreateRule, context),
        canEdit: isAuthorized(canEditRule, context),
        canDelete: isAuthorized(canDeleteRule, context),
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
  const [deleting, setDeleting] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const removeFn = useServerFn(removeItem)
  async function confirmDelete(recordId: string) {
    setRemoving(true)
    try {
      await removeFn({ data: { recordId } })
    } catch {
      toast.error('Logregel verwijderen is niet gelukt')
      return
    } finally {
      setRemoving(false)
    }
    setDeleting(null)
    await reloadPage()
  }
  async function reloadPage() {
    if (allRecords.length > 1 || page === 1) {
      await router.invalidate()
      return
    }
    await navigate({
      search: (prev) => ({
        ...prev,
        page: page === 2 ? undefined : page - 1,
        record: undefined,
      }),
      resetScroll: false,
    })
  }
  const formatting = useFormatting()

  const allRecords = initialRecords

  /** One row in the single shape the view, the drawer and a board all read: what the drawer saved over what the loader read. */
  function rowOf(record: (typeof initialRecords)[number]): Row {
    return { ...toRow(record), ...overrides.of(record.id) }
  }

  /** A record's fields as its row shows them: a value the drawer saved in place of the one the loader read. */
  function shownFields(record: (typeof initialRecords)[number]) {
    const pending = overrides.of(record.id)
    return {
      ...record.fields,
      ...(pending?.klant === undefined ? {} : { klant: pending.klant }),
      ...(pending?.soort === undefined ? {} : { soort: pending.soort }),
      ...(pending?.beslissing === undefined
        ? {}
        : { beslissing: pending.beslissing }),
      ...(pending?.advertentie === undefined
        ? {}
        : { advertentie: pending.advertentie }),
      ...(pending?.datum === undefined ? {} : { datum: pending.datum }),
      ...(pending?.door === undefined ? {} : { door: pending.door }),
    }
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

  /**
   * The status badge for a row: a dot in the choice's own color when the field schema recorded
   * one, a plain badge otherwise. `null` when there is no status to show, so the caller supplies
   * its own fallback for that.
   */
  function statusBadge(record: (typeof initialRecords)[number]) {
    if (!FIELDS.status) return null
    const status = rowOf(record).status
    if (status === null) return null
    const choice = loaded.options.status?.find((column) => column.id === status)
    // A choice deleted in Studio since reads as the label the record holds, uncoloured.
    const label = choice?.label ?? fieldText(record.fields[FIELDS.status.name])
    return <StatusBadge label={label} color={choice?.color} />
  }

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

  const isLoading = usePageReload()

  const filtering = [
    search.q,
    search.status,
    search.klant,
    search.soort,
    search.beslissing,
    search.mine,
  ].some((value) => value !== undefined)

  function clearFilters() {
    void navigate({
      search: (prev) => ({
        ...prev,
        q: undefined,
        status: undefined,
        page: undefined,
        klant: undefined,
        soort: undefined,
        beslissing: undefined,
        mine: undefined,
      }),
    })
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Logboek"
        description="Leg beslissingen en campagnewijzigingen vast; na 14 dagen is te zien wat er daarna gebeurde."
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
          <LogboekCreateDialog
            options={loaded.options}
            onCreated={() => void router.invalidate()}
          />
        )}
      </PageHeader>

      <FilterBar filtering={filtering} onClear={clearFilters}>
        <SearchBox
          value={search.q}
          placeholder="Zoek in het logboek"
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
          name={'Klant'}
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
          name={'Soort'}
          options={loaded.options.soort ?? []}
          selected={idsOf(search.soort)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                soort: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <FilterMenu
          name={'Beslissing'}
          options={loaded.options.beslissing ?? []}
          selected={idsOf(search.beslissing)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                beslissing: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <Button
          variant={search.mine === true ? 'secondary' : 'outline'}
          aria-pressed={search.mine === true}
          onClick={() =>
            void navigate({
              search: (prev) => ({
                ...prev,
                mine: prev.mine === true ? undefined : true,
                page: undefined,
              }),
            })
          }
        >
          Mijn logregels
        </Button>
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
            title="Logboek laden is niet gelukt"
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
              title="Geen logregels gevonden"
              description="Pas je zoekopdracht aan of wis de filters."
            >
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Filters wissen
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              title="Nog geen logregels"
              description="Leg met Nieuwe logregel vast wat je doet: een campagnewijziging, een beslissing of een gesprek met de klant. Dan kun je later terugkijken wat het opleverde."
            />
          )
        ) : search.view === 'board' ? (
          <></>
        ) : (
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead {...sortableHeader(FIELDS.title.name)}>
                    {FIELDS.title.name}
                    {sortIndicator(FIELDS.title.name)}
                  </TableHead>
                  {FIELDS.status && (
                    <TableHead {...sortableHeader(FIELDS.status.name)}>
                      {FIELDS.status.name}
                      {sortIndicator(FIELDS.status.name)}
                    </TableHead>
                  )}
                  <TableHead {...sortableHeader('klant')}>
                    Klant{sortIndicator('klant')}
                  </TableHead>
                  <TableHead {...sortableHeader('soort')}>
                    Soort{sortIndicator('soort')}
                  </TableHead>
                  <TableHead {...sortableHeader('beslissing')}>
                    Beslissing{sortIndicator('beslissing')}
                  </TableHead>
                  <TableHead {...sortableHeader('advertentie')}>
                    Advertentie{sortIndicator('advertentie')}
                  </TableHead>
                  <TableHead {...sortableHeader('datum')}>
                    Datum{sortIndicator('datum')}
                  </TableHead>
                  <TableHead {...sortableHeader('door')}>
                    Door{sortIndicator('door')}
                  </TableHead>
                  <TableHead className="w-10">
                    <span className="sr-only">Acties</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allRecords
                  .map((r) => ({ r, shown: shownFields(r) }))
                  .map(({ r, shown }) => (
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
                              'Untitled'}
                          </Link>
                        ) : (
                          <Link
                            to="."
                            search={(prev) => ({ ...prev, record: r.id })}
                            resetScroll={false}
                            className="font-medium"
                          >
                            {rowOf(r).title || 'Zonder titel'}
                          </Link>
                        )}
                      </TableCell>
                      {FIELDS.status && (
                        <TableCell>{statusBadge(r) ?? '—'}</TableCell>
                      )}
                      <TableCell>
                        {fieldText(shown['klant']) || (
                          <span className="text-muted-foreground">N/B</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {fieldText(shown['soort']) === '' ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <StatusBadge
                            label={fieldText(shown['soort'])}
                            color={
                              loaded.options['soort']?.find(
                                (choice) => choice.id === shown['soort']?.id,
                              )?.color
                            }
                          />
                        )}
                      </TableCell>
                      <TableCell>
                        {fieldText(shown['beslissing']) === '' ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <StatusBadge
                            label={fieldText(shown['beslissing'])}
                            color={
                              loaded.options['beslissing']?.find(
                                (choice) =>
                                  choice.id === shown['beslissing']?.id,
                              )?.color
                            }
                          />
                        )}
                      </TableCell>
                      <TableCell>
                        {fieldText(shown['advertentie']) || (
                          <span className="text-muted-foreground">N/B</span>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {shown['datum'] === null ? (
                          'N/B'
                        ) : (
                          <LocaleText>
                            {formatDateTime(shown['datum'], formatting, {
                              dateStyle: 'medium',
                            })}
                          </LocaleText>
                        )}
                      </TableCell>
                      <TableCell>
                        {fieldText(shown['door']) === '' ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <Person name={fieldText(shown['door'])} />
                        )}
                      </TableCell>
                      <TableCell
                        className="w-10"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {(loaded.canEdit || loaded.canDelete) && (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label="Acties voor deze logregel"
                                />
                              }
                            >
                              <MoreHorizontal />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {loaded.canEdit && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    void navigate({
                                      search: (prev) => ({
                                        ...prev,
                                        record: r.id,
                                      }),
                                      resetScroll: false,
                                    })
                                  }
                                >
                                  Bewerken
                                </DropdownMenuItem>
                              )}
                              {loaded.canDelete && (
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeleting(r.id)}
                                >
                                  Verwijderen
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager page={page} count={Math.ceil(total / PAGE_SIZE)} />
      </div>
      <>
        <LogboekDrawer
          record={
            search.record !== undefined
              ? allRecords.find((r) => r.id === search.record) != null
                ? rowOf(allRecords.find((r) => r.id === search.record)!)
                : null
              : null
          }
          options={loaded.options}
          canEdit={loaded.canEdit}
          canDelete={loaded.canDelete}
          open={
            search.record !== undefined &&
            allRecords.some((r) => r.id === search.record)
          }
          onOpenChange={(isOpen) => {
            if (!isOpen)
              void navigate({
                search: (prev) => ({ ...prev, record: undefined }),
                resetScroll: false,
              })
          }}
          onSaved={overrides.onSaved}
          onDeleted={async () => {
            void navigate({
              search: (prev) => ({ ...prev, record: undefined }),
              resetScroll: false,
            })
            await reloadPage()
          }}
        />
        {/* A record the page has not loaded, such as one on a later page, is read by its id. */}
        <LogboekRecordDrawer
          recordId={
            search.record !== undefined &&
            !allRecords.some((r) => r.id === search.record)
              ? search.record
              : null
          }
          canEdit={loaded.canEdit}
          canDelete={loaded.canDelete}
          onClose={(changed) => {
            void navigate({
              search: (prev) => ({ ...prev, record: undefined }),
              resetScroll: false,
            })
            if (changed) void router.invalidate()
          }}
        />
      </>
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeleting(null)
        }}
        title="Deze logregel verwijderen?"
        description="Dit kan niet ongedaan worden gemaakt."
        pending={removing}
        onConfirm={() => {
          if (deleting !== null) void confirmDelete(deleting)
        }}
      />
    </div>
  )
}
