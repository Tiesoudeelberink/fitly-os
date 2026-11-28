import { useEffect, useState } from 'react'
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
import { TakenDrawer, TakenRecordDrawer } from '#/components/TakenDrawer.tsx'
import { TakenCreateDialog } from '#/components/TakenCreateDialog.tsx'
import {
  KanbanBoard,
  KanbanCard,
  useKanbanBoard,
} from '#/components/kit/board.tsx'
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
import { FilterBar } from '#/components/kit/filter-bar.tsx'
import { FilterMenu } from '#/components/kit/filter-menu.tsx'
import { SearchBox } from '#/components/kit/search-box.tsx'
import { PageHeader } from '#/components/kit/page-header.tsx'
import { StatusBadge } from '#/components/kit/status-badge.tsx'
import { ViewToggle } from '#/components/kit/view-toggle.tsx'
import { usePageReload } from '#/components/kit/navigation-progress.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Checkbox } from '#/components/ui/checkbox.tsx'
import { isOverdue, useToday } from '#/lib/today.ts'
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
  STATUS_DONE,
  STATUS_OPEN,
  listItems,
  loadOptions,
  loadRecord,
  loadVisitor,
  removeItem,
  toRow,
  updateItem,
} from '#/server/taken.ts'
import type { Options, Patch, Row } from '#/server/taken.ts'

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

const HAS_BOARD = true as boolean

/** The board's columns: of the status's live choices, the ones the filter picks, or every one. */
function boardColumns(
  statuses: NonNullable<Options[string]>,
  status: string | undefined,
) {
  const picked = statuses.filter((column) => idsOf(status).includes(column.id))
  return picked.length > 0 ? picked : statuses
}

/** The board view's read in place of the rows: the first page of each column the filters leave. */
async function readBoard(
  options: Promise<Options>,
  status: string | undefined,
  read: (column: string) => ReturnType<typeof listItems>,
) {
  const statuses = (await options).status ?? []
  const board = await Promise.all(
    boardColumns(statuses, status).map(async (column) => ({
      id: column.id,
      ...(await read(column.id)),
    })),
  )
  const records: Awaited<ReturnType<typeof listItems>>['records'] = []
  return {
    records,
    total: board.reduce((sum, start) => sum + start.total, 0),
    nextOffset: null,
    board,
  }
}

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
  title: 'Taken',
})
// Who may write: the groups each write is declared for, so the page hides what the server would refuse.
const canCreateRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: [
    '0f84512f-607a-43ec-af24-58403b0551ba',
    '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    '369b8300-9d6b-4cbd-8173-92ebe829557d',
  ],
})
const canEditRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: [
    '0f84512f-607a-43ec-af24-58403b0551ba',
    '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    '369b8300-9d6b-4cbd-8173-92ebe829557d',
  ],
})
const canDeleteRule = defineVisibility({
  userGroupTypes: ['LOGGED_IN_USERS'],
  customGroups: [
    '0f84512f-607a-43ec-af24-58403b0551ba',
    '0688b0ee-45cd-49ca-933e-62b91fe914a1',
  ],
})

type Search = {
  q?: string
  status?: string
  sort?: string
  dir?: 'asc' | 'desc'
  /** The page of rows, from 2 on. */
  page?: number
  klant?: string
  toegewezenAan?: string
  prioriteit?: string
  mine?: true
  overdue?: true
  /** The board beside the table, on a page that has one. */
  view?: 'board'
  /** The record open in the drawer. */
  record?: string
}

export const Route = createFileRoute('/_app/taken/')({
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
    toegewezenAan:
      typeof search.toegewezenAan === 'string' && search.toegewezenAan !== ''
        ? search.toegewezenAan
        : undefined,
    prioriteit:
      typeof search.prioriteit === 'string' && search.prioriteit !== ''
        ? search.prioriteit
        : undefined,
    mine:
      search.mine === true ||
      search.mine === 1 ||
      search.mine === '1' ||
      search.mine === 'true'
        ? (true as const)
        : undefined,
    overdue:
      search.overdue === true ||
      search.overdue === 1 ||
      search.overdue === '1' ||
      search.overdue === 'true'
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
    toegewezenAan: search.toegewezenAan,
    prioriteit: search.prioriteit,
    mine: search.mine,
    overdue: search.overdue,
    view: search.view,
    sort: search.sort,
    dir: search.dir,
    page: search.page,
  }),
  loader: async ({ deps, context }) => {
    try {
      // The board view has no pages.
      let page = deps.view === 'board' ? 1 : (deps.page ?? 1)
      // What the status, the filters and the controls pick from, read beside the rows.
      const optionsRead = loadOptions()
      const [first, options, visitorId] = await Promise.all([
        deps.view === 'board'
          ? readBoard(optionsRead, deps.status, (column) =>
              listItems({ data: { ...deps, column } }),
            )
          : listItems({
              data: { ...deps, offset: (page - 1) * PAGE_SIZE },
            }).then((read) => ({ ...read, board: null })),
        optionsRead,
        loadVisitor(),
      ])
      let rows = first
      // A page past the end, from an old link, reads as the first.
      if (rows.records.length === 0 && page > 1) {
        page = 1
        rows = {
          ...(await listItems({ data: { ...deps, offset: 0 } })),
          board: null,
        }
      }
      return {
        ...rows,
        page,
        options,
        visitorId,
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
        visitorId: null as string | null,
        failed: true,
        canCreate: isAuthorized(canCreateRule, context),
        canEdit: isAuthorized(canEditRule, context),
        canDelete: isAuthorized(canDeleteRule, context),
      }
    }
  },
  // No pendingComponent: it would replace the page and its filters while a new filter loads.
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

/**
 * A card on the board view: the row the drawer edits, in the column its status puts it, and what its face
 * shows. The face's members are named for the card, so an extra may share a role's name. A list board has
 * no order.
 */
type Card = Row & {
  columnId: string
  position: null
  cardOwner: string
  cardDue: string | null
  cardPriority: { id: string; label: string; color: string | null } | null
  cardBelongsTo: ReadonlyArray<{ id: string; label: string }>
  cardOwnerImage: string | null
}

/** The board view's columns as the loader read them. */
type BoardStarts = Awaited<ReturnType<typeof readBoard>>['board']

/**
 * The board view: a column per status the filters leave, each read through the list's own filters, 25 cards
 * at a time as it scrolls. A card dragged across writes its status through the drawer and lands on top.
 */
function TakenBoardView({
  starts,
  rowOf,
  filtering,
}: {
  starts: BoardStarts
  rowOf: (record: BoardStarts[number]['records'][number]) => Row
  /** A search or a filter is on: a card a save takes out of it leaves the board. */
  filtering: boolean
}) {
  const loaded = Route.useLoaderData()
  const deps = Route.useLoaderDeps()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const loadFn = useServerFn(listItems)
  const moveFn = useServerFn(updateItem)
  const removeFn = useServerFn(removeItem)
  const fetchRow = useServerFn(loadRecord)
  const columns = boardColumns(loaded.options.status ?? [], deps.status)
  const formatting = useFormatting()
  const today = useToday()
  const cardOf = (
    record: BoardStarts[number]['records'][number],
    columnId: string,
  ): Card => ({
    ...rowOf(record),
    columnId,
    position: null,
    cardOwner: '',
    cardDue: null,
    cardPriority: null,
    cardBelongsTo: [],
    cardOwnerImage: null,
  })
  const board = useKanbanBoard<string, Card>({
    columns,
    initial: starts.map((start) => ({
      positioned: {
        cards: start.records.map((record) => cardOf(record, start.id)),
        total: start.total,
      },
      unpositioned: { cards: [], total: 0 },
    })),
    ordered: false,
    canMove: loaded.canEdit,
    loadPage: async (columnId, _phase, offset) => {
      const next = await loadFn({ data: { ...deps, column: columnId, offset } })
      return {
        cards: next.records.map((record) => cardOf(record, columnId)),
        total: next.total,
      }
    },
    move: (cardId, columnId) =>
      moveFn({ data: { recordId: cardId, status: columnId } }),
    // No order, so never a key to fill.
    fill: () => Promise.resolve(),
  })
  const [deleting, setDeleting] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  // A card the filters left out while its drawer was open, which leaves when the drawer closes.
  const [excludedId, setExcludedId] = useState<string | null>(null)
  const openId = search.record
  const openCard = openId === undefined ? null : board.card(openId)
  // A card not on the board when it opens, such as one deep in a column, is read by its id. Decided once
  // per card, so a save that takes the card off the board keeps the drawer it has.
  const [opened, setOpened] = useState({
    id: openId,
    byId: openId !== undefined && openCard === null,
  })
  if (opened.id !== openId)
    setOpened({ id: openId, byId: openId !== undefined && openCard === null })
  // However the drawer closes or moves on, the card it left leaves the board.
  useEffect(() => {
    if (excludedId === null || openId === excludedId) return
    board.remove(excludedId)
    setExcludedId(null)
  }, [excludedId, openId, board])

  function closeCard() {
    void navigate({
      search: (prev) => ({ ...prev, record: undefined }),
      resetScroll: false,
    })
  }

  /** A save that changed the status moves the card, or takes it off when the filters leave that status out. */
  function relocate(cardId: string, status: string | null) {
    const column = columns.find((entry) => entry.id === status)
    if (column === undefined) board.remove(cardId)
    else board.relocate(cardId, column.id)
  }

  async function confirmDelete(cardId: string) {
    setRemoving(true)
    try {
      await removeFn({ data: { recordId: cardId } })
    } catch {
      toast.error('Taak verwijderen is niet gelukt')
      return
    } finally {
      setRemoving(false)
    }
    setDeleting(null)
    board.remove(cardId)
    if (openId === cardId) closeCard()
  }

  /**
   * An edited card's fresh read, through the list's filters, lands on the board in the column its status
   * names now. A card the filters leave out, or one gone, leaves the board. A drawer save keeps the card
   * until its drawer is left; the form's save, which closes the form, removes it at once.
   */
  async function replaceCard(recordId: string, fromDrawer = false) {
    let record: Awaited<ReturnType<typeof fetchRow>>
    try {
      record = await fetchRow({ data: { ...deps, recordId } })
    } catch {
      // The save landed; only the read back failed, so a reload shows the record.
      toast.error(
        'De taak is opgeslagen, maar kon niet worden getoond. Laad de pagina opnieuw',
      )
      return
    }
    if (record === null) {
      if (fromDrawer) {
        setExcludedId(recordId)
        return
      }
      board.remove(recordId)
      if (openId === recordId) closeCard()
      return
    }
    if (excludedId === recordId) setExcludedId(null)
    const { id, columnId, position, ...changes } = cardOf(record, '')
    board.patch(id, changes)
    relocate(id, changes.status)
  }

  return (
    <>
      <KanbanBoard
        board={board}
        renderCard={(r) => {
          const pending = board.isPending(r.id)
          return (
            <KanbanCard
              title={r.title}
              // A drag fires no click, so a real click is what opens the record: its page, or the drawer.
              render={
                pending || !DETAIL_ROUTE ? undefined : (
                  <Link to={detailHref(DETAIL_ROUTE, r.id)} />
                )
              }
              onClick={
                pending
                  ? undefined
                  : () =>
                      void navigate({
                        search: (prev) => ({ ...prev, record: r.id }),
                        resetScroll: false,
                      })
              }
              actions={
                !pending &&
                (loaded.canEdit || loaded.canDelete) && (
                  <>
                    {loaded.canEdit && (
                      <DropdownMenuItem
                        onClick={() =>
                          void navigate({
                            search: (prev) => ({ ...prev, record: r.id }),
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
                  </>
                )
              }
            >
              <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                <span>{fieldText(r.klant) || '—'}</span>
                <span aria-hidden="true">·</span>
                <span>{fieldText(r.toegewezenAan) || '—'}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={cn(
                    'tabular-nums',
                    isOverdue(r.deadline, today, r.status === STATUS_DONE) &&
                      'text-destructive',
                  )}
                >
                  <LocaleText>
                    {r.deadline === null
                      ? 'N/B'
                      : formatDateTime(r.deadline, formatting, {
                          dateStyle: 'medium',
                        })}
                  </LocaleText>
                </span>
              </p>
            </KanbanCard>
          )
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeleting(null)
        }}
        title="Deze taak verwijderen?"
        description="Dit kan niet ongedaan worden gemaakt."
        pending={removing}
        onConfirm={() => {
          if (deleting !== null) void confirmDelete(deleting)
        }}
      />
      <TakenDrawer
        record={
          openCard === null ? null : { ...openCard, status: openCard.columnId }
        }
        options={loaded.options}
        canEdit={loaded.canEdit}
        canDelete={loaded.canDelete}
        open={openId !== undefined && !opened.byId}
        onOpenChange={(isOpen) => {
          if (!isOpen) closeCard()
        }}
        onSaved={(cardId, { status, ...changes }) => {
          board.patch(cardId, changes)
          if (status !== undefined) relocate(cardId, status)
          if (filtering) void replaceCard(cardId, true)
        }}
        onDeleted={(cardId) => {
          board.remove(cardId)
          closeCard()
        }}
      />
      {/* The card is not loaded, so its saves are not on the board. A reload would drop the pages the columns
          loaded by scrolling, so the counts catch up on the next load. */}
      <TakenRecordDrawer
        recordId={opened.byId ? (openId ?? null) : null}
        canEdit={loaded.canEdit}
        canDelete={loaded.canDelete}
        onClose={closeCard}
      />
    </>
  )
}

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
  const tickFn = useServerFn(updateItem)
  /** Ticks a task done (Status Klaar) or open again, in one click: the row moves at once and moves back if the write fails. */
  async function toggleDone(recordId: string, done: boolean) {
    const before = rowOf(initialRecords.find((r) => r.id === recordId)!).status
    overrides.onSaved(recordId, { status: done ? STATUS_DONE : STATUS_OPEN })
    try {
      await tickFn({
        data: { recordId, status: done ? STATUS_DONE : STATUS_OPEN },
      })
      toast(done ? 'Taak afgevinkt' : 'Taak weer geopend')
      if (filtering) await router.invalidate()
    } catch {
      overrides.onSaved(recordId, { status: before })
      toast.error('Taak bijwerken is niet gelukt')
    }
  }
  async function confirmDelete(recordId: string) {
    setRemoving(true)
    try {
      await removeFn({ data: { recordId } })
    } catch {
      toast.error('Taak verwijderen is niet gelukt')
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
  // A new read of the loader starts the board over: a new filter, or a record added.
  const [boardRead, setBoardRead] = useState({ of: loaded, key: 0 })
  if (boardRead.of !== loaded)
    setBoardRead({ of: loaded, key: boardRead.key + 1 })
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
      ...(pending?.toegewezenAan === undefined
        ? {}
        : { toegewezenAan: pending.toegewezenAan }),
      ...(pending?.deadline === undefined
        ? {}
        : { deadline: pending.deadline }),
      ...(pending?.prioriteit === undefined
        ? {}
        : { prioriteit: pending.prioriteit }),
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
  const today = useToday()

  const filtering = [
    search.q,
    search.status,
    search.klant,
    search.toegewezenAan,
    search.prioriteit,
    search.mine,
    search.overdue,
  ].some((value) => value !== undefined)

  function clearFilters() {
    void navigate({
      search: (prev) => ({
        ...prev,
        q: undefined,
        status: undefined,
        page: undefined,
        klant: undefined,
        toegewezenAan: undefined,
        prioriteit: undefined,
        mine: undefined,
        overdue: undefined,
      }),
    })
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Taken"
        description={
          loaded.failed
            ? undefined
            : `${total === 1 ? '1 taak' : `${total} taken`}${filtering ? ' gevonden' : ''}`
        }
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
                  page: undefined,
                }),
              })
            }
          />
        )}
        {!loaded.failed && loaded.canCreate && (
          <TakenCreateDialog
            options={loaded.options}
            visitor={
              loaded.options.toegewezenAan?.find(
                (option) => option.id === loaded.visitorId,
              ) ?? null
            }
            onCreated={() => void router.invalidate()}
          />
        )}
      </PageHeader>

      <FilterBar filtering={filtering} onClear={clearFilters}>
        <SearchBox
          value={search.q}
          placeholder="Zoek in taken"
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
          name={'Toegewezen aan'}
          options={loaded.options.toegewezenAan ?? []}
          selected={idsOf(search.toegewezenAan)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                toegewezenAan: paramOf(ids),
                page: undefined,
              }),
            })
          }
        />
        <FilterMenu
          name={'Prioriteit'}
          options={loaded.options.prioriteit ?? []}
          selected={idsOf(search.prioriteit)}
          onChange={(ids) =>
            void navigate({
              search: (prev) => ({
                ...prev,
                prioriteit: paramOf(ids),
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
          Mijn taken
        </Button>
        <Button
          variant={search.overdue === true ? 'secondary' : 'outline'}
          aria-pressed={search.overdue === true}
          onClick={() =>
            void navigate({
              search: (prev) => ({
                ...prev,
                overdue: prev.overdue === true ? undefined : true,
                page: undefined,
              }),
            })
          }
        >
          Verlopen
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
            title="Taken laden is niet gelukt"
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
        ) : loaded.board === null && allRecords.length === 0 ? (
          filtering ? (
            <EmptyState
              title="Geen taken gevonden"
              description="Pas je zoekopdracht aan of wis de filters."
            >
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Filters wissen
              </Button>
            </EmptyState>
          ) : (
            <EmptyState
              title="Nog geen taken"
              description="Voeg je eerste taak toe met Nieuwe taak. Daarna vink je hem hier met één klik af."
            />
          )
        ) : search.view === 'board' ? (
          <>
            {loaded.board !== null && (
              <TakenBoardView
                key={boardRead.key}
                starts={loaded.board}
                rowOf={rowOf}
                filtering={filtering}
              />
            )}
          </>
        ) : (
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <span className="sr-only">Klaar</span>
                  </TableHead>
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
                  {/* Toegewezen aan, Deadline and Prioriteit keep their own names. */}
                  <TableHead {...sortableHeader('toegewezenAan')}>
                    Toegewezen aan{sortIndicator('toegewezenAan')}
                  </TableHead>
                  <TableHead {...sortableHeader('deadline')}>
                    Deadline{sortIndicator('deadline')}
                  </TableHead>
                  <TableHead {...sortableHeader('prioriteit')}>
                    Prioriteit{sortIndicator('prioriteit')}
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
                      <TableCell
                        className="w-10"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Checkbox
                          aria-label={`Markeer “${rowOf(r).title}” als klaar`}
                          checked={rowOf(r).status === STATUS_DONE}
                          disabled={!loaded.canEdit}
                          onCheckedChange={(checked) =>
                            void toggleDone(r.id, checked === true)
                          }
                        />
                      </TableCell>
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
                            <span
                              className={cn(
                                rowOf(r).status === STATUS_DONE &&
                                  'text-muted-foreground line-through',
                              )}
                            >
                              {rowOf(r).title || 'Zonder titel'}
                            </span>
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
                        {fieldText(shown['toegewezenAan']) === '' ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <Person name={fieldText(shown['toegewezenAan'])} />
                        )}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'tabular-nums',
                          isOverdue(
                            rowOf(r).deadline,
                            today,
                            rowOf(r).status === STATUS_DONE,
                          )
                            ? 'text-destructive'
                            : 'text-muted-foreground',
                        )}
                      >
                        {shown['deadline'] === null ? (
                          'N/B'
                        ) : (
                          <LocaleText>
                            {formatDateTime(shown['deadline'], formatting, {
                              dateStyle: 'medium',
                            })}
                          </LocaleText>
                        )}
                      </TableCell>
                      <TableCell>
                        {fieldText(shown['prioriteit']) === '' ? (
                          <span className="text-muted-foreground">N/B</span>
                        ) : (
                          <StatusBadge
                            label={fieldText(shown['prioriteit'])}
                            color={
                              loaded.options['prioriteit']?.find(
                                (choice) =>
                                  choice.id === shown['prioriteit']?.id,
                              )?.color
                            }
                          />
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
                                  aria-label="Acties voor deze taak"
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
        {loaded.board === null && (
          <Pager page={page} count={Math.ceil(total / PAGE_SIZE)} />
        )}
      </div>
      {loaded.board === null && (
        <>
          <TakenDrawer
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
          <TakenRecordDrawer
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
      )}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeleting(null)
        }}
        title="Deze taak verwijderen?"
        description="Dit kan niet ongedaan worden gemaakt."
        pending={removing}
        onConfirm={() => {
          if (deleting !== null) void confirmDelete(deleting)
        }}
      />
    </div>
  )
}
