import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import {
  definePage,
  guardRoute,
  pageHead,
  DefaultErrorOverlay,
  defineVisibility,
  isAuthorized,
  isForbiddenError,
} from '@softr/sdk'
import {
  LearningsDrawer,
  LearningsRecordDrawer,
} from '#/components/LearningsDrawer.tsx'
import { LearningsCreateDialog } from '#/components/LearningsCreateDialog.tsx'
import { toast } from 'sonner'
import { ConfirmDialog } from '#/components/kit/confirm-dialog.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import { MoreHorizontal } from 'lucide-react'
import { EmptyState } from '#/components/kit/empty-state.tsx'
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
import { FieldError } from '#/components/ui/field.tsx'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from '#/components/ui/item.tsx'
import { detailHref } from '#/lib/detail-href.ts'
import { fieldText } from '#/lib/field-text.ts'
import { useOverrides } from '#/lib/use-overrides.ts'
import { cn } from '#/lib/utils.ts'
import { idsOf, paramOf } from '#/lib/field-values.ts'
import {
  FIELDS,
  listItems,
  loadOptions,
  removeItem,
  toRow,
} from '#/server/learnings.ts'
import type { Options, Patch, Row } from '#/server/learnings.ts'

/**
 * Every record as a compact row — title and, when mapped, a status badge — with the filters a person
 * reaches for first: a search on the title, and — when the inputs for them are given — a status filter.
 * Each one is a URL search param the loader reads and the server function filters on, so a filtered list
 * is shareable and survives a reload, and the rows are the server's own answer rather than one page
 * filtered in the browser.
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
  title: 'Knowledge Hub',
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
  customGroups: [
    '0f84512f-607a-43ec-af24-58403b0551ba',
    '0688b0ee-45cd-49ca-933e-62b91fe914a1',
  ],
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
  soort?: string
  bewijsniveau?: string
  klant?: string
  /** The board beside the list, on a page that has one. */
  view?: 'board'
  /** The record open in the drawer. */
  record?: string
}

export const Route = createFileRoute('/_app/kennisbank/')({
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
    soort:
      typeof search.soort === 'string' && search.soort !== ''
        ? search.soort
        : undefined,
    bewijsniveau:
      typeof search.bewijsniveau === 'string' && search.bewijsniveau !== ''
        ? search.bewijsniveau
        : undefined,
    klant:
      typeof search.klant === 'string' && search.klant !== ''
        ? search.klant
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
    soort: search.soort,
    bewijsniveau: search.bewijsniveau,
    klant: search.klant,
    sort: search.sort,
    dir: search.dir,
  }),
  loader: async ({ deps, context }) => {
    try {
      // What the status, the filters and the controls pick from, read beside the rows.
      const [rows, options] = await Promise.all([
        listItems({ data: deps }),
        loadOptions(),
      ])
      return {
        ...rows,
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
        options,
        failed: true,
        canCreate: isAuthorized(canCreateRule, context),
        canEdit: isAuthorized(canEditRule, context),
        canDelete: isAuthorized(canDeleteRule, context),
      }
    }
  },
  pendingComponent: () => <ListSkeleton shape="cards" />,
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
  const { records: initialRecords, nextOffset: initialNextOffset } = loaded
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
      toast.error('Verwijderen is mislukt')
      return
    } finally {
      setRemoving(false)
    }
    setDeleting(null)
    await router.invalidate()
  }

  const [base, setBase] = useState(loaded)
  const [extraRecords, setExtraRecords] = useState<typeof initialRecords>([])
  const [nextOffset, setNextOffset] = useState(initialNextOffset)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreFailed, setMoreFailed] = useState(false)
  // Reset accumulated pages during render when the loader re-runs (filters or sort changed).
  // Doing this during render (not in useEffect) avoids one render of stale accumulated rows.
  if (loaded !== base) {
    setBase(loaded)
    setExtraRecords([])
    setNextOffset(initialNextOffset)
    setMoreFailed(false)
  }
  // The loader's latest read, so a page read that started before a reset is dropped.
  const latest = useRef(loaded)
  useEffect(() => {
    latest.current = loaded
  }, [loaded])

  const allRecords = [...initialRecords, ...extraRecords]

  async function loadMore() {
    if (nextOffset === null || loadingMore) return
    setLoadingMore(true)
    setMoreFailed(false)
    const startedOn = loaded
    try {
      const result = await listItems({
        data: {
          q: search.q,
          status: search.status,
          soort: search.soort,
          bewijsniveau: search.bewijsniveau,
          klant: search.klant,
          sort: search.sort,
          dir: search.dir,
          offset: nextOffset,
        },
      })
      if (latest.current !== startedOn) return
      // An add or a delete here shifts the server's rows, so a row can come again. It shows once.
      setExtraRecords((prev) => [
        ...prev,
        ...result.records.filter(
          (record) => !allRecords.some((row) => row.id === record.id),
        ),
      ])
      setNextOffset(result.nextOffset)
    } catch {
      // A read that started before a reset is not this list's failure.
      if (latest.current === startedOn) setMoreFailed(true)
    } finally {
      setLoadingMore(false)
    }
  }

  /** One row in the single shape the view, the drawer and a board all read: what the drawer saved over what the loader read. */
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

  const isLoading = usePageReload()

  const filtering = [
    search.q,
    search.status,
    search.soort,
    search.bewijsniveau,
    search.klant,
  ].some((value) => value !== undefined)

  function clearFilters() {
    void navigate({
      search: (prev) => ({
        ...prev,
        q: undefined,
        status: undefined,
        soort: undefined,
        bewijsniveau: undefined,
        klant: undefined,
      }),
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Knowledge Hub">
        {HAS_BOARD && (
          <ViewToggle
            shape="list"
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
          <LearningsCreateDialog
            options={loaded.options}
            onCreated={() => void router.invalidate()}
          />
        )}
      </PageHeader>

      <FilterBar filtering={filtering} onClear={clearFilters}>
        <SearchBox
          value={search.q}
          placeholder="Zoek in titel, tekst en tags"
          onApply={(q) => void navigate({ search: (prev) => ({ ...prev, q }) })}
        />
        {FIELDS.status && (
          <FilterMenu
            name={FIELDS.status.name}
            options={loaded.options.status ?? []}
            selected={idsOf(search.status)}
            onChange={(ids) =>
              void navigate({
                search: (prev) => ({ ...prev, status: paramOf(ids) }),
              })
            }
          />
        )}
        <FilterMenu
          name={'Soort'}
          options={loaded.options.soort ?? []}
          selected={idsOf(search.soort)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({ ...prev, soort: paramOf(ids) }),
            })
          }
        />
        <FilterMenu
          name={'Bewijsniveau'}
          options={loaded.options.bewijsniveau ?? []}
          selected={idsOf(search.bewijsniveau)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({ ...prev, bewijsniveau: paramOf(ids) }),
            })
          }
        />
        <FilterMenu
          name={'Klant'}
          options={loaded.options.klant ?? []}
          selected={idsOf(search.klant)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({ ...prev, klant: paramOf(ids) }),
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
            title="De Knowledge Hub laden is mislukt"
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
              title="Niets gevonden"
              description="Probeer een andere zoekopdracht of wis de filters."
            >
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Filters wissen
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              title="Nog niets in de Knowledge Hub"
              description="Learnings, scripts en andere inzichten verschijnen hier zodra ze zijn toegevoegd."
            />
          )
        ) : search.view === 'board' ? (
          <></>
        ) : (
          <ItemGroup>
            {allRecords.map((r) => {
              const row = rowOf(r)
              const firstLine =
                row.tekst
                  .split('\n')
                  .find((line) => line.trim() !== '')
                  ?.trim() ?? ''
              const bewijsColor = loaded.options.bewijsniveau?.find(
                (choice) => choice.id === row.bewijsniveau?.id,
              )?.color
              return (
                <Item
                  key={r.id}
                  role="listitem"
                  variant="outline"
                  data-clickable
                  className="cursor-pointer flex-nowrap"
                  onClick={(event) => openRecord(event, r.id)}
                >
                  <ItemContent className="min-w-0">
                    <ItemTitle>
                      {DETAIL_ROUTE ? (
                        <Link to={detailHref(DETAIL_ROUTE, r.id)}>
                          {fieldText(r.fields[FIELDS.title.name]) || 'Untitled'}
                        </Link>
                      ) : (
                        <Link
                          to="."
                          search={(prev) => ({ ...prev, record: r.id })}
                          resetScroll={false}
                        >
                          {row.title || 'Zonder titel'}
                        </Link>
                      )}
                    </ItemTitle>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      {row.bewijsniveau === null ? (
                        <span>Bewijsniveau N/B</span>
                      ) : (
                        <StatusBadge
                          label={row.bewijsniveau.label}
                          color={bewijsColor}
                        />
                      )}
                      <span>{row.klant?.label ?? 'Algemeen'}</span>
                    </div>
                    {firstLine !== '' && (
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {firstLine}
                      </p>
                    )}
                  </ItemContent>
                  <ItemActions>
                    <div
                      className="relative z-10 shrink-0"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {(loaded.canEdit || loaded.canDelete) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Row actions"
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
                    </div>
                  </ItemActions>
                </Item>
              )
            })}
          </ItemGroup>
        )}
        {nextOffset !== null && (
          <div className="flex flex-col items-center gap-2">
            {moreFailed && <FieldError>Meer laden is mislukt.</FieldError>}
            <Button
              variant="outline"
              disabled={loadingMore}
              onClick={() => void loadMore()}
            >
              {loadingMore
                ? 'Laden…'
                : moreFailed
                  ? 'Opnieuw proberen'
                  : 'Meer laden'}
            </Button>
          </div>
        )}
      </div>
      <>
        <LearningsDrawer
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
            await router.invalidate()
          }}
        />
        {/* A record the page has not loaded, such as one on a later page, is read by its id. */}
        <LearningsRecordDrawer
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
        title="Dit item verwijderen?"
        description="Dit kan niet ongedaan worden gemaakt."
        pending={removing}
        onConfirm={() => {
          if (deleting !== null) void confirmDelete(deleting)
        }}
      />
    </div>
  )
}
