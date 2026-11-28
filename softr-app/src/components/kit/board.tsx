import {
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { CSSProperties, ReactElement, ReactNode, RefObject } from 'react'
import { useRender } from '@base-ui/react/use-render'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine'
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element'
import { attachClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import type { Edge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/types'
import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing'
import {
  CornerDownLeft,
  FoldHorizontal,
  MoreHorizontal,
  Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardContent } from '#/components/ui/card.tsx'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu.tsx'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip.tsx'
import { fieldText } from '#/lib/field-text.ts'
import { cn } from '#/lib/utils.ts'

/**
 * The board every page draws: the engine behind its columns, the card's look, and the parts a page
 * shows around them. The same for every board, so change a page's cards and data, never this file to
 * fit one page.
 *
 * `useKanbanBoard` owns every rule that goes wrong quietly, so no page re-implements one: where a
 * column's next page starts after cards moved out of it, dropping a card a page hands back twice,
 * reverting a failed move, the order keys, and filling keys for cards that have none. The page owns the
 * data — the first page of each column and the server functions behind a page, a move, a fill and a
 * create — and what a card shows.
 *
 * Order is a fractional-index key per card. A drop takes a key between its positioned neighbours, so a
 * move is one write and nothing is ever renumbered. Without a position field there is no order: a card
 * moved to another column lands on top, and a drop inside its own column changes nothing.
 */

/** Digits and lowercase only, so every backend's text sort agrees with byte order. */
export const POSITION_DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'

/** No store to watch: the value is read in the browser, once per render. */
function subscribeNever(): () => void {
  return () => {}
}

/** Where the page's board keeps its collapsed columns in browser storage. Each page has its own. */
function collapsedKey(): string {
  return `kanban:collapsed:${location.pathname}`
}

/** A board's collapsed columns as storage holds them. Null with no storage, or nothing stored. */
function storedCollapsed(): string | null {
  try {
    return localStorage.getItem(collapsedKey())
  } catch {
    return null
  }
}

/** The column ids in a stored value. None for a value that is not ours. */
function collapsedIn(stored: string | null): Set<string> {
  if (stored === null) return new Set()
  try {
    const ids: unknown = JSON.parse(stored)
    if (!Array.isArray(ids)) return new Set()
    return new Set(ids.filter((id): id is string => typeof id === 'string'))
  } catch {
    return new Set()
  }
}

/** A choice of the priority field: its label and the colour its choice carries, if any. */
export type Priority = { label: string; color: string | null }

/**
 * The choice a SELECT's value on a record names, labelled and coloured as `choices`, the field's choices
 * now, hold it. Null when it names none of them.
 */
export function priorityOf(
  value: unknown,
  choices: ReadonlyArray<{ id: string; label: string; color?: string | null }>,
): (Priority & { id: string }) | null {
  const id =
    typeof value === 'object' && value !== null && 'id' in value
      ? value.id
      : null
  const choice = choices.find((c) => c.id === id)
  return choice === undefined
    ? null
    : { id: choice.id, label: choice.label, color: choice.color ?? null }
}

/** A linked field's records on a record, one or several, as `{ id, label }`. */
export function linksIn(value: unknown): Array<{ id: string; label: string }> {
  const entries: unknown[] = Array.isArray(value) ? value : [value]
  return entries.flatMap((entry) =>
    typeof entry === 'object' &&
    entry !== null &&
    'id' in entry &&
    typeof entry.id === 'string'
      ? [{ id: entry.id, label: fieldText(entry) }]
      : [],
  )
}

/**
 * What a card shows, top to bottom: `cover`, `title`, `children`, `footer`.
 *
 * The menu is beside the link or the button, never inside it: a click on the menu opens only the menu.
 */
export function KanbanCard({
  title,
  cover = null,
  children,
  footer,
  onClick,
  render,
  actions,
  labels,
  className,
}: {
  title: string
  cover?: string | null
  children?: ReactNode
  /** A row of small parts, such as a date. A part with `ml-auto` goes to the far edge. */
  footer?: ReactNode
  onClick?: () => void
  /** Makes the card a link, e.g. `<Link to="/tasks/1" />`. It wins over `onClick`. */
  render?: ReactElement
  actions?: ReactNode
  labels?: {
    /** The "..." button's label. */
    actions?: string
    untitled?: string
  }
  className?: string
}) {
  const text = { actions: 'Actions', untitled: 'Untitled', ...labels }
  // The menu's name says whose it is, as every card has one.
  const actionsName = `${text.actions} ${title === '' ? text.untitled : title}`
  const opens = render !== undefined || onClick !== undefined
  const body = useRender({
    render:
      render ??
      (onClick ? <button type="button" onClick={onClick} /> : undefined),
    defaultTagName: 'div',
    props: {
      // A gap, not a margin: a footer that shows nothing leaves no space after the title.
      className: cn(
        'flex flex-col gap-2',
        // No focus line of its own: the board's card surface around it shows the focus.
        opens && 'w-full cursor-pointer text-left outline-none',
      ),
      // A link or a button drags as itself, which would stop the drag of the card around it. The mark
      // tells the card surface which part takes the focus.
      ...(opens ? { draggable: false, 'data-card-open': '' } : {}),
      children: (
        <>
          {cover && (
            <img
              src={cover}
              alt=""
              draggable={false}
              className="h-32 w-full rounded-sm object-cover"
            />
          )}
          {/* The padding keeps a long title clear of the menu's button. */}
          <p
            className={cn(
              'line-clamp-2 text-sm font-medium',
              actions && 'pr-8',
              title === '' && 'text-muted-foreground',
            )}
          >
            {title === '' ? text.untitled : title}
          </p>
          {children}
          {/* A footer whose parts all show nothing takes no room. */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground empty:hidden">
            {footer}
          </div>
        </>
      ),
    },
  })
  return (
    <div data-kit="kanban-card" className={cn('group/kanban-card relative', className)}>
      {body}
      {actions && (
        <DropdownMenu>
          <Tip label={text.actions}>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={actionsName}
                  draggable={false}
                  // The button is on the middle of the title's first line, and its right edge is the edge of
                  // the card's content, as for a part at the end of the footer. With a mouse, the button
                  // shows only for the card under the pointer, for the keyboard's focus, and while its menu
                  // is open. A touch screen has no hover, so it shows always.
                  className="absolute -top-1 right-0 pointer-fine:opacity-0 pointer-fine:group-hover/kanban-card:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:aria-expanded:opacity-100"
                />
              }
            >
              <MoreHorizontal />
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="end">{actions}</DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}

/** An icon-only button with its label in a tooltip, so a mouse user sees what a screen reader says. */
function Tip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export type BoardCard<TColumnId extends string> = {
  id: string
  columnId: TColumnId
  /** The card's order key, or null when the record has none yet. */
  position: string | null
}

/** One page of one column, as a server function returns it. */
export type BoardPage<TCard> = { cards: TCard[]; total: number }

/**
 * A column's two runs on the server: the cards with a key, ordered by it, then the cards without one. A
 * board with no position field has only the first.
 */
export type Phase = 'positioned' | 'unpositioned'

/**
 * The loader's start of one column: a page of its positioned run, and a page of its unpositioned run
 * when the positioned page holds that whole run — otherwise no cards, only the unpositioned total.
 */
export type ColumnStart<TCard> = {
  positioned: BoardPage<TCard>
  unpositioned: BoardPage<TCard>
}

type BoardOptions<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
> = {
  columns: ReadonlyArray<{
    readonly id: TColumnId
    readonly label: string
    readonly color?: string | null
    readonly icon?: ReactNode
  }>
  /** The loader's start of each column, in the order of `columns`. */
  initial: ReadonlyArray<ColumnStart<TCard>>
  /**
   * Whether the table has a position field. Without one there is no order and no reorder, and the board
   * only ever asks for the positioned phase: the page passes the whole column as it.
   */
  ordered: boolean
  loadPage: (
    columnId: TColumnId,
    phase: Phase,
    offset: number,
  ) => Promise<BoardPage<TCard>>
  /**
   * Writes a drop. `fromColumnId` is where the card was, so a page can ask for more before it writes.
   * Rejecting with `MoveCancelled` puts the card back without a toast.
   */
  move: (
    cardId: string,
    columnId: TColumnId,
    position: string | null,
    fromColumnId: TColumnId,
  ) => Promise<unknown>
  /** Writes keys for cards that had none, all or nothing from the board's side. */
  fill: (positions: Array<{ id: string; position: string }>) => Promise<unknown>
  /**
   * Whether the visitor may move cards. Without it no card drags, and no card gets a key from `fill`, so a
   * column whose cards lack keys has no add at the end. True when left out.
   */
  canMove?: boolean
  labels?: {
    reorderFailed?: string
    moveFailed?: string
  }
}

/** Where a new card goes in its column: on top, or after its last card. */
export type Place = 'top' | 'end'

/**
 * How the columns add a card. Each mode shows an add button in every column header and one after its
 * last card. `at` is the place of the button the visitor used, and where the new card goes.
 */
export type BoardAdd<TColumnId extends string> = {
  /** The add buttons' name, e.g. "Add task". The buttons show an icon only, so this is their label. */
  label: string
} & (
  | {
      /** The visitor types a title in the column, and Enter saves the card. Use when a title alone can be saved. */
      mode: 'title'
      /** What the empty title field says, e.g. "Task name". */
      placeholder?: string
      /** The text of the button that saves the card, e.g. "Add task". */
      saveLabel?: string
      /** Saves a card with this title in the column, at `at`. Resolves false when the save failed. */
      onSave: (
        columnId: TColumnId,
        title: string,
        at: Place,
      ) => Promise<boolean>
    }
  | {
      /** A click opens the page's own add form. Use when a card needs more than a title. */
      mode: 'form'
      /**
       * Opens the page's add form for the column. The add buttons wait while a returned promise runs, as
       * when the place's key is saved first.
       */
      onOpen: (columnId: TColumnId, at: Place) => void | Promise<unknown>
    }
)

/** A move the page called off, such as a form closed without saving: the card goes back quietly. */
export class MoveCancelled extends Error {}

/** One phase of one column, paged on its own. */
type Segment = {
  /** The server's count of this phase, moved by every local change that takes a card in or out of it. */
  total: number
  /** Where the last page this phase fetched ended, on the server's count at the time. */
  fetchedEnd: number
  /**
   * Every card the server may have counted before fetchedEnd: what membersOf read when that request was
   * sent and when its page landed, the page's own cards among them.
   */
  presentAtFetch: ReadonlySet<string>
  /** The server has no more of this phase to page in. */
  ended: boolean
}

type Column = {
  /** Every positioned card, then every unpositioned one. */
  ids: string[]
  segments: Record<Phase, Segment>
  loading: boolean
  /** The last page request for this column failed. Retried by hand; the sentinel does not re-fire on its own. */
  failed: boolean
}

type State<TColumnId extends string, TCard extends BoardCard<TColumnId>> = {
  ordered: boolean
  cards: Map<string, TCard>
  columns: Map<TColumnId, Column>
  /** Cards with a write in flight: they cannot be dragged until it settles. */
  busy: Set<string>
  /** Cards created here that the server has not answered for yet: they cannot be opened either. */
  pending: Set<string>
  /**
   * The React key of a card saved from a pending one: the pending card's, so React keeps the element and
   * the card does not fade in a second time.
   */
  renderKeys: Map<string, string>
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`KanbanBoard: no ${what}`)
  return value
}

function columnIn<TColumnId extends string, TCard extends BoardCard<TColumnId>>(
  state: State<TColumnId, TCard>,
  columnId: TColumnId,
): Column {
  return must(state.columns.get(columnId), `column ${columnId}`)
}

/** The phase a card with this key is in. Without a position field, every card is positioned. */
function phaseOf(ordered: boolean, position: string | null): Phase {
  return !ordered || position !== null ? 'positioned' : 'unpositioned'
}

function totalIn(column: Column): number {
  return column.segments.positioned.total + column.segments.unpositioned.total
}

/**
 * Whether the server has cards of this column the board has not paged in: its last phase has not ended.
 * Read from the pages rather than the totals, since a fill that failed after landing in part leaves the
 * totals short of the cards on screen.
 */
function hasMoreIn(ordered: boolean, column: Column): boolean {
  return !column.segments[ordered ? 'unpositioned' : 'positioned'].ended
}

function withSegment(
  column: Column,
  phase: Phase,
  changes: Partial<Segment>,
): Column {
  return {
    ...column,
    segments: {
      ...column.segments,
      [phase]: { ...column.segments[phase], ...changes },
    },
  }
}

/** The column with `delta` cards moved into (or, negative, out of) one of its phases. */
function counted(column: Column, phase: Phase, delta: number): Column {
  return withSegment(column, phase, {
    total: column.segments[phase].total + delta,
  })
}

function phaseOfCard<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(state: State<TColumnId, TCard>, cardId: string): Phase {
  return phaseOf(
    state.ordered,
    must(state.cards.get(cardId), `card ${cardId}`).position,
  )
}

/** Where the positioned run of `ids` ends: just past its last positioned card. */
function positionedEnd<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(state: State<TColumnId, TCard>, ids: string[]): number {
  for (let index = ids.length; index > 0; index--) {
    if (phaseOfCard(state, must(ids[index - 1], 'id')) === 'positioned')
      return index
  }
  return 0
}

function withColumn<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(
  state: State<TColumnId, TCard>,
  columnId: TColumnId,
  column: Column,
): State<TColumnId, TCard> {
  const columns = new Map(state.columns)
  columns.set(columnId, column)
  return { ...state, columns }
}

/**
 * A page of one phase merged in: a positioned page at the end of the positioned run, an unpositioned page
 * at the end of the column. A card already on the board keeps its local state: the page is older than
 * whatever moved it. An empty page ends the phase whatever its total says, so a total the pages never
 * reach cannot keep a phase asking for the same offset.
 */
function mergePage<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(
  state: State<TColumnId, TCard>,
  columnId: TColumnId,
  phase: Phase,
  offset: number,
  page: BoardPage<TCard>,
  /** What `membersOf` read just before the request that fetched `page` was sent. */
  membersAtRequest: string[],
): State<TColumnId, TCard> {
  const column = columnIn(state, columnId)
  const cards = new Map(state.cards)
  const fresh: string[] = []
  for (const card of page.cards) {
    if (cards.has(card.id)) continue
    cards.set(card.id, card)
    fresh.push(card.id)
  }
  const ids = [...column.ids]
  ids.splice(
    phase === 'positioned' ? positionedEnd(state, ids) : ids.length,
    0,
    ...fresh,
  )
  const withCards = { ...state, cards }
  const fetchedEnd = offset + page.cards.length
  const total =
    page.cards.length === 0
      ? ids.filter((id) => phaseOfCard(withCards, id) === phase).length
      : page.total
  const merged = withColumn(withCards, columnId, {
    ...withSegment(column, phase, {
      total,
      fetchedEnd,
      ended: page.cards.length === 0 || fetchedEnd >= total,
    }),
    ids,
    loading: false,
    failed: false,
  })
  const presentAtFetch = new Set([
    ...membersAtRequest,
    ...membersOf(merged, columnId, phase),
  ])
  return withColumn(
    merged,
    columnId,
    withSegment(columnIn(merged, columnId), phase, { presentAtFetch }),
  )
}

/**
 * The cards the server may count in one phase of `columnId` right now: every card the board shows there
 * in that phase, and every card with a write in flight wherever it now sits, since one still leaving this
 * column or phase may not have left it on the server yet. A card counted here that the server never had
 * only costs a duplicate later.
 */
function membersOf<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(state: State<TColumnId, TCard>, columnId: TColumnId, phase: Phase): string[] {
  return [
    ...columnIn(state, columnId).ids.filter(
      (id) => phaseOfCard(state, id) === phase,
    ),
    ...state.busy,
  ]
}

/**
 * Where a phase's next page starts: its `fetchedEnd`, less every card the server may have counted before
 * it that is no longer in the column or no longer in that phase — moved out, relocated by the drawer,
 * deleted, or given a key by a fill or a drop, whether it was fetched, dropped in or created here, and
 * whether its write has landed yet. A card that came back counts nothing. It errs early, never late: a
 * card asked for twice is dropped by mergePage, a card skipped is lost.
 */
function nextOffset<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(state: State<TColumnId, TCard>, columnId: TColumnId, phase: Phase): number {
  const segment = columnIn(state, columnId).segments[phase]
  let gone = 0
  for (const id of segment.presentAtFetch) {
    const card = state.cards.get(id)
    if (
      card === undefined ||
      card.columnId !== columnId ||
      phaseOf(state.ordered, card.position) !== phase
    )
      gone++
  }
  return Math.max(0, segment.fetchedEnd - gone)
}

/** The card taken out of its column and phase and put into `columnId` at `index`, the totals following. */
function placeCard<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(
  state: State<TColumnId, TCard>,
  cardId: string,
  columnId: TColumnId,
  index: number,
  position: string | null,
): State<TColumnId, TCard> {
  const card = must(state.cards.get(cardId), `card ${cardId}`)
  const from = columnIn(state, card.columnId)
  let next = withColumn(
    state,
    card.columnId,
    counted(
      { ...from, ids: from.ids.filter((id) => id !== cardId) },
      phaseOf(state.ordered, card.position),
      -1,
    ),
  )
  const to = columnIn(next, columnId)
  const ids = to.ids.filter((id) => id !== cardId)
  ids.splice(index, 0, cardId)
  next = withColumn(
    next,
    columnId,
    counted({ ...to, ids }, phaseOf(state.ordered, position), 1),
  )
  const cards = new Map(next.cards)
  cards.set(cardId, { ...card, columnId, position })
  return { ...next, cards }
}

/** New keys for cards where they sit: a card given its first key, or losing it, changes phase. */
function withPositions<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(
  state: State<TColumnId, TCard>,
  positions: Array<{ id: string; position: string | null }>,
): State<TColumnId, TCard> {
  const cards = new Map(state.cards)
  let next: State<TColumnId, TCard> = { ...state, cards }
  for (const { id, position } of positions) {
    const card = cards.get(id)
    if (card === undefined) continue
    cards.set(id, { ...card, position })
    const was = phaseOf(state.ordered, card.position)
    const now = phaseOf(state.ordered, position)
    if (was !== now) {
      next = withColumn(
        next,
        card.columnId,
        counted(counted(columnIn(next, card.columnId), was, -1), now, 1),
      )
    }
  }
  return next
}

function withoutBusy<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(state: State<TColumnId, TCard>, cardIds: string[]): State<TColumnId, TCard> {
  const busy = new Set(state.busy)
  for (const id of cardIds) busy.delete(id)
  return { ...state, busy }
}

/**
 * Keys a fill gave in `columnId`, taken back. Only a card that still holds the key the fill gave it goes
 * back to none: another write since then owns it now.
 *
 * A failed fill may have landed in part. So a card put back to no key may hold one on the server, and it
 * counts as gone from the unpositioned phase.
 */
function withFillsUndone<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(
  state: State<TColumnId, TCard>,
  columnId: TColumnId,
  fills: Array<{ id: string; position: string }>,
): State<TColumnId, TCard> {
  const reverts = fills
    .filter(({ id, position }) => state.cards.get(id)?.position === position)
    .map(({ id }) => ({ id, position: null }))
  const reverted = withPositions(state, reverts)
  const holder = columnIn(reverted, columnId)
  const presentAtFetch = new Set(holder.segments.unpositioned.presentAtFetch)
  let forgotten = 0
  for (const { id } of reverts) if (presentAtFetch.delete(id)) forgotten++
  const fetchedEnd = holder.segments.unpositioned.fetchedEnd - forgotten
  return withColumn(
    reverted,
    columnId,
    withSegment(holder, 'unpositioned', { presentAtFetch, fetchedEnd }),
  )
}

/** A card taken off the board: the drawer deleted it, or its create failed. */
function removeCard<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(state: State<TColumnId, TCard>, cardId: string): State<TColumnId, TCard> {
  const card = state.cards.get(cardId)
  if (card === undefined) return state
  const column = columnIn(state, card.columnId)
  const cards = new Map(state.cards)
  cards.delete(cardId)
  const busy = new Set(state.busy)
  busy.delete(cardId)
  const pending = new Set(state.pending)
  pending.delete(cardId)
  const renderKeys = new Map(state.renderKeys)
  renderKeys.delete(cardId)
  return withColumn(
    { ...state, cards, busy, pending, renderKeys },
    card.columnId,
    counted(
      { ...column, ids: column.ids.filter((id) => id !== cardId) },
      phaseOf(state.ordered, card.position),
      -1,
    ),
  )
}

/**
 * Keys for the dropped card and for every unpositioned card in its new column, in on-screen order. Each
 * run of cards needing a key sits between the nearest positioned cards on either side, so a drop beside
 * an unpositioned card never takes `null` — the end of the column — for a neighbour. A positioned card
 * whose key is not strictly greater than the nearest accepted key before it is treated the same as an
 * unpositioned one, so an out-of-order or duplicate neighbour is refilled instead of left to block the
 * gap — the accepted keys this produces are always strictly increasing, so `before` and `after` are
 * never equal or reversed.
 */
function planKeys<TColumnId extends string, TCard extends BoardCard<TColumnId>>(
  state: State<TColumnId, TCard>,
  ids: string[],
  draggedId: string | null,
): Map<string, string> {
  const positionOf = (id: string): string | null =>
    id === draggedId ? null : must(state.cards.get(id), `card ${id}`).position
  const effective: Array<string | null> = []
  let lastGood: string | null = null
  for (const id of ids) {
    const raw = positionOf(id)
    if (raw !== null && (lastGood === null || raw > lastGood)) {
      effective.push(raw)
      lastGood = raw
    } else {
      effective.push(null)
    }
  }
  const keys = new Map<string, string>()
  let start = 0
  while (start < ids.length) {
    if (effective[start] !== null) {
      start++
      continue
    }
    let end = start
    while (end < ids.length && effective[end] === null) end++
    const before =
      start > 0 ? must(effective[start - 1], 'position before') : null
    const after =
      end < ids.length ? must(effective[end], 'position after') : null
    const run = generateNKeysBetween(
      before,
      after,
      end - start,
      POSITION_DIGITS,
    )
    run.forEach((key, offset) => keys.set(must(ids[start + offset], 'id'), key))
    start = end
  }
  return keys
}

/**
 * The board from the loader's starts: each column's positioned page, then its unpositioned page only once
 * the positioned page ended that phase — before that, only the unpositioned total, so no unpositioned card
 * shows above a positioned one still to come.
 */
function initialState<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(options: BoardOptions<TColumnId, TCard>): State<TColumnId, TCard> {
  if (options.initial.length !== options.columns.length) {
    throw new Error(
      'KanbanBoard: initial must hold one start per column, in the order of columns',
    )
  }
  const segment = (): Segment => ({
    total: 0,
    fetchedEnd: 0,
    presentAtFetch: new Set(),
    ended: false,
  })
  let state: State<TColumnId, TCard> = {
    ordered: options.ordered,
    cards: new Map(),
    columns: new Map(
      options.columns.map((column): [TColumnId, Column] => [
        column.id,
        {
          ids: [],
          segments: { positioned: segment(), unpositioned: segment() },
          loading: false,
          failed: false,
        },
      ]),
    ),
    busy: new Set(),
    pending: new Set(),
    renderKeys: new Map(),
  }
  options.columns.forEach((column, index) => {
    const start = must(options.initial[index], `initial start ${index}`)
    if (!options.ordered && start.unpositioned.total !== 0) {
      throw new Error(
        'KanbanBoard: a board without order passes the whole column as positioned',
      )
    }
    state = mergePage(state, column.id, 'positioned', 0, start.positioned, [])
    const merged = columnIn(state, column.id)
    state = merged.segments.positioned.ended
      ? mergePage(state, column.id, 'unpositioned', 0, start.unpositioned, [])
      : withColumn(
          state,
          column.id,
          withSegment(merged, 'unpositioned', {
            total: start.unpositioned.total,
          }),
        )
  })
  return state
}

export function useKanbanBoard<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>(options: BoardOptions<TColumnId, TCard>) {
  const [initial] = useState(() => initialState(options))
  // Held in a ref and re-rendered on each change: the writes are async, and each step has to read the
  // state as it is when it runs, not as it was when the drop began.
  const store = useRef(initial)
  const [, rerender] = useReducer((count: number) => count + 1, 0)
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })
  const canMove = options.canMove ?? true
  const created = useRef(0)
  const text = {
    reorderFailed: 'Could not reorder',
    moveFailed: 'Could not move the card',
    ...options.labels,
  }

  function commit(next: State<TColumnId, TCard>) {
    store.current = next
    rerender()
  }

  /** A card dropped into `columnId` at `index`, counted as if the card were not in that column. */
  async function drop(cardId: string, columnId: TColumnId, index: number) {
    const before = store.current
    const card = before.cards.get(cardId)
    if (card === undefined || before.busy.has(cardId)) return
    const { ordered, move, fill } = latest.current
    const fromColumn = card.columnId
    const fromIndex = columnIn(before, fromColumn).ids.indexOf(cardId)
    const toColumn = columnIn(before, columnId)
    const target = toColumn.ids.filter((id) => id !== cardId)
    let at = ordered ? Math.min(Math.max(index, 0), target.length) : 0
    // Checked on the unadjusted index: the adjustment below can turn a drop back onto the card's own
    // spot into a real move, and a same-column no-op should stay a no-op regardless of paging.
    if (fromColumn === columnId && (!ordered || at === fromIndex)) return
    // Past every loaded card is only the end of the column when there is nothing left to page in: with
    // more pages behind it, that key would collide with one already seeded further down on the server.
    if (
      ordered &&
      at === target.length &&
      toColumn.ids.length < totalIn(toColumn)
    ) {
      at = target.length === 0 ? 0 : target.length - 1
    }

    const ids = [...target.slice(0, at), cardId, ...target.slice(at)]
    let keys = new Map<string, string>()
    if (ordered) {
      try {
        keys = planKeys(before, ids, cardId)
      } catch {
        toast.error(text.reorderFailed)
        return
      }
    }
    const position = ordered
      ? must(keys.get(cardId), 'key for the dropped card')
      : card.position
    const fills = [...keys]
      .filter(([id]) => id !== cardId)
      .map(([id, key]) => ({ id, position: key }))
    const filledIds = fills.map(({ id }) => id)

    const placed = withPositions(
      placeCard(before, cardId, columnId, at, position),
      fills,
    )
    commit({ ...placed, busy: new Set([...placed.busy, cardId, ...filledIds]) })
    try {
      // The fill first: the dropped card's key rests on neighbours that only hold theirs once it lands.
      if (fills.length > 0) await fill(fills)
      await move(cardId, columnId, ordered ? position : null, fromColumn)
      commit(withoutBusy(store.current, [cardId, ...filledIds]))
    } catch (error) {
      if (!(error instanceof MoveCancelled)) {
        toast.error(
          fills.length > 0 ? text.reorderFailed : text.moveFailed,
        )
      }
      if (!store.current.cards.has(cardId)) {
        commit(withoutBusy(store.current, filledIds))
        return
      }
      const back = placeCard(
        store.current,
        cardId,
        fromColumn,
        Math.max(fromIndex, 0),
        card.position,
      )
      // A fill that landed stays when the move fails, so it is taken back like a failed one.
      commit(
        withoutBusy(withFillsUndone(back, columnId, fills), [
          cardId,
          ...filledIds,
        ]),
      )
    }
  }

  /**
   * The column's next page: of its positioned phase until that has ended, then of its unpositioned phase,
   * so every unpositioned card lands after every positioned one.
   */
  async function loadMore(columnId: TColumnId) {
    const state = store.current
    const column = columnIn(state, columnId)
    if (column.loading || !hasMoreIn(state.ordered, column)) return
    const phase: Phase =
      state.ordered && column.segments.positioned.ended
        ? 'unpositioned'
        : 'positioned'
    const offset = nextOffset(state, columnId, phase)
    const membersAtRequest = membersOf(state, columnId, phase)
    commit(
      withColumn(state, columnId, { ...column, loading: true, failed: false }),
    )
    try {
      const page = await latest.current.loadPage(columnId, phase, offset)
      commit(
        mergePage(
          store.current,
          columnId,
          phase,
          offset,
          page,
          membersAtRequest,
        ),
      )
    } catch {
      commit(
        withColumn(store.current, columnId, {
          ...columnIn(store.current, columnId),
          loading: false,
          failed: true,
        }),
      )
    }
  }

  /**
   * The key a new card on top of `columnId` takes: before the column's first loaded key, or the first key
   * of all when it has none. Null without a position field.
   */
  function topPosition(columnId: TColumnId): string | null {
    if (!latest.current.ordered) return null
    const state = store.current
    const first =
      columnIn(state, columnId)
        .ids.map((id) => state.cards.get(id)?.position ?? null)
        .find((key) => key !== null) ?? null
    return generateKeyBetween(null, first, POSITION_DIGITS)
  }

  /**
   * The keys the cards of `columnId` need before a card can go after its last one. A card with no key
   * sorts after every keyed one, so each gets a key, in its order on screen. Only right once every card
   * of the column is loaded, since a later page may hold larger keys. None without a position field, or
   * for a visitor who cannot move cards: the board shows them no add at the end then.
   */
  function endFills(
    state: State<TColumnId, TCard>,
    columnId: TColumnId,
  ): Array<{ id: string; position: string }> {
    if (!state.ordered || !canMove) return []
    const column = columnIn(state, columnId)
    if (hasMoreIn(state.ordered, column)) {
      throw new Error(
        `KanbanBoard: ${columnId} has cards to load, so it has no known end`,
      )
    }
    return [...planKeys(state, column.ids, null)].map(([id, position]) => ({
      id,
      position,
    }))
  }

  /** The key after the last keyed card of `columnId`. Null without a position field. */
  function keyAfterLast(
    state: State<TColumnId, TCard>,
    columnId: TColumnId,
  ): string | null {
    if (!state.ordered) return null
    const last =
      columnIn(state, columnId)
        .ids.map((id) => state.cards.get(id)?.position ?? null)
        .filter((key) => key !== null)
        .at(-1) ?? null
    return generateKeyBetween(last, null, POSITION_DIGITS)
  }

  /**
   * Shows `fills` at once and saves them, the cards busy meanwhile. Rejects when the save fails, the keys
   * taken back.
   */
  async function saveFills(
    columnId: TColumnId,
    fills: Array<{ id: string; position: string }>,
  ) {
    if (fills.length === 0) return
    const filledIds = fills.map(({ id }) => id)
    try {
      await latest.current.fill(fills)
    } catch (error) {
      commit(
        withoutBusy(withFillsUndone(store.current, columnId, fills), filledIds),
      )
      throw error
    }
    commit(withoutBusy(store.current, filledIds))
  }

  /**
   * The key a new card after the last card of `columnId` takes, for a card the page's form makes. The
   * cards with no key get theirs first, see `endFills`. Rejects when those keys are not saved.
   */
  async function endPosition(columnId: TColumnId): Promise<string | null> {
    const state = store.current
    const fills = endFills(state, columnId)
    const filled = withPositions(state, fills)
    commit({
      ...filled,
      busy: new Set([...filled.busy, ...fills.map(({ id }) => id)]),
    })
    await saveFills(columnId, fills)
    // Read once the fill is done: a drop meanwhile may have put a card at the end.
    return keyAfterLast(store.current, columnId)
  }

  /** Whether `columnId` shows its add after the last card: all its cards loaded, and each sortable. */
  function canAddAtEnd(columnId: TColumnId): boolean {
    const state = store.current
    const column = columnIn(state, columnId)
    if (hasMoreIn(state.ordered, column)) return false
    if (!state.ordered || canMove) return true
    // A visitor who cannot move cards gives no card a key, so a new card would sort above the keyless ones.
    return column.ids.every((id) => phaseOfCard(state, id) === 'positioned')
  }

  /**
   * A card created in `columnId`, on top or after its last card: shown at once as pending, then replaced
   * by the saved record. At the end, the cards before it get their keys first, see `endFills`, while the
   * pending card already shows. Resolves false when a write fails, the pending card gone again.
   */
  async function create(
    columnId: TColumnId,
    makeCard: (id: string, position: string | null) => TCard,
    persist: (position: string | null) => Promise<TCard>,
    at: Place = 'top',
  ): Promise<boolean> {
    const fills = at === 'end' ? endFills(store.current, columnId) : []
    const filledIds = fills.map(({ id }) => id)
    const state = withPositions(store.current, fills)
    const column = columnIn(state, columnId)
    // The pending card holds its key on the board, so a drop at the end meanwhile goes after it.
    const position =
      at === 'top' ? topPosition(columnId) : keyAfterLast(state, columnId)
    // A card with a key ends the positioned run, before the cards that have none.
    const index =
      at === 'top'
        ? 0
        : state.ordered
          ? positionedEnd(state, column.ids)
          : column.ids.length
    created.current += 1
    const pendingId = `pending-${created.current}`
    const ids = [...column.ids]
    ids.splice(index, 0, pendingId)
    const cards = new Map(state.cards)
    cards.set(pendingId, makeCard(pendingId, position))
    commit(
      withColumn(
        {
          ...state,
          cards,
          busy: new Set([...state.busy, ...filledIds, pendingId]),
          pending: new Set(state.pending).add(pendingId),
        },
        columnId,
        counted({ ...column, ids }, phaseOf(state.ordered, position), 1),
      ),
    )
    try {
      await saveFills(columnId, fills)
    } catch {
      commit(removeCard(store.current, pendingId))
      return false
    }
    try {
      const saved = await persist(position)
      if (saved.columnId !== columnId) {
        throw new Error(
          `KanbanBoard: create persisted into ${saved.columnId}, not ${columnId}`,
        )
      }
      const now = store.current
      const holder = columnIn(now, columnId)
      const nextCards = new Map(now.cards)
      nextCards.delete(pendingId)
      const busy = new Set(now.busy)
      busy.delete(pendingId)
      const pending = new Set(now.pending)
      pending.delete(pendingId)
      // A page requested while the card was pending counted the placeholder; its departure is the saved card's.
      const phases: Phase[] = ['positioned', 'unpositioned']
      let segmented = holder
      for (const phase of phases) {
        const presentAtFetch = new Set(holder.segments[phase].presentAtFetch)
        if (presentAtFetch.delete(pendingId)) presentAtFetch.add(saved.id)
        segmented = withSegment(segmented, phase, { presentAtFetch })
      }
      if (nextCards.has(saved.id)) {
        // A concurrent page already merged this card: mergePage set total from the server's own count,
        // which already includes it, so only the placeholder is dropped — total is left as it is.
        commit(
          withColumn({ ...now, cards: nextCards, busy, pending }, columnId, {
            ...segmented,
            ids: holder.ids.filter((id) => id !== pendingId),
          }),
        )
        return true
      }
      nextCards.set(saved.id, saved)
      const renderKeys = new Map(now.renderKeys).set(saved.id, pendingId)
      commit(
        withColumn(
          { ...now, cards: nextCards, busy, pending, renderKeys },
          columnId,
          {
            ...segmented,
            ids: holder.ids.map((id) => (id === pendingId ? saved.id : id)),
          },
        ),
      )
      return true
    } catch {
      commit(removeCard(store.current, pendingId))
      return false
    }
  }

  /** A drawer save: the card's own fields changed, its column and order untouched. */
  function patch(
    cardId: string,
    changes: Partial<Omit<TCard, 'id' | 'columnId' | 'position'>>,
  ) {
    const card = store.current.cards.get(cardId)
    if (card === undefined) return
    const cards = new Map(store.current.cards)
    cards.set(cardId, { ...card, ...changes })
    commit({ ...store.current, cards })
  }

  /**
   * A drawer save that changed the status: the write is done, so only the board moves. On an ordered
   * board a card with a key lands where its key sorts among the loaded keys, never past the positioned
   * run, so the next create and the next drop read keys in order; otherwise it lands on top.
   */
  function relocate(cardId: string, columnId: TColumnId) {
    const state = store.current
    const card = state.cards.get(cardId)
    if (card === undefined || card.columnId === columnId) return
    commit(
      placeCard(
        state,
        cardId,
        columnId,
        landingIndex(state, columnId, card.position),
        card.position,
      ),
    )
  }

  /** Where a card with this key lands in `columnId`, by the rule `relocate` describes. */
  function landingIndex(
    state: State<TColumnId, TCard>,
    columnId: TColumnId,
    key: string | null,
  ): number {
    if (!latest.current.ordered || key === null) return 0
    const ids = columnIn(state, columnId).ids
    const after = ids.findIndex((id) => {
      const position = must(state.cards.get(id), `card ${id}`).position
      return position !== null && position > key
    })
    return after === -1 ? positionedEnd(state, ids) : after
  }

  /**
   * A card the server already saved, put into its column where `relocate` would put it. Nothing happens
   * when the board already holds it.
   */
  function adopt(card: TCard) {
    const state = store.current
    if (state.cards.has(card.id)) return
    const column = columnIn(state, card.columnId)
    const ids = [...column.ids]
    ids.splice(landingIndex(state, card.columnId, card.position), 0, card.id)
    const cards = new Map(state.cards).set(card.id, card)
    commit(
      withColumn(
        { ...state, cards },
        card.columnId,
        counted({ ...column, ids }, phaseOf(state.ordered, card.position), 1),
      ),
    )
  }

  function remove(cardId: string) {
    commit(removeCard(store.current, cardId))
  }

  const state = store.current
  return {
    columns: options.columns,
    ordered: options.ordered,
    cardsIn: (columnId: TColumnId): TCard[] =>
      columnIn(state, columnId).ids.map((id) =>
        must(state.cards.get(id), `card ${id}`),
      ),
    totalOf: (columnId: TColumnId): number =>
      totalIn(columnIn(state, columnId)),
    /** Whether the visitor may move cards. The board reads it for the drag, the hook for an add at the end. */
    canMove,
    hasMore: (columnId: TColumnId): boolean =>
      hasMoreIn(state.ordered, columnIn(state, columnId)),
    canAddAtEnd,
    isLoading: (columnId: TColumnId): boolean =>
      columnIn(state, columnId).loading,
    hasFailed: (columnId: TColumnId): boolean =>
      columnIn(state, columnId).failed,
    isBusy: (cardId: string): boolean => state.busy.has(cardId),
    isPending: (cardId: string): boolean => state.pending.has(cardId),
    card: (cardId: string): TCard | null => state.cards.get(cardId) ?? null,
    drop,
    loadMore,
    create,
    topPosition,
    endPosition,
    adopt,
    patch,
    relocate,
    remove,
    /** The React key a card renders under. */
    keyOf: (cardId: string): string => state.renderKeys.get(cardId) ?? cardId,
  }
}

export type KanbanBoardState<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
> = ReturnType<typeof useKanbanBoard<TColumnId, TCard>>

/**
 * The tints of a column with a `background` colour.
 *
 * Each tint is the column's colour at a set lightness, so all columns are equally light. Its strength
 * is capped, so a bold colour stays soft.
 *
 * In order: the surface, its hover, a line on it, its text and icons, and its quieter text. Both text
 * tones read on the surface at 4.5 to 1.
 */
const COLUMN_TINTS = cn(
  '[--column-surface:oklch(from_var(--column-color)_0.97_min(c,0.04)_h)] dark:[--column-surface:oklch(from_var(--column-color)_0.27_min(c,0.05)_h)]',
  '[--column-hover:oklch(from_var(--column-color)_0.92_min(c,0.06)_h)] dark:[--column-hover:oklch(from_var(--column-color)_0.33_min(c,0.07)_h)]',
  '[--column-line:oklch(from_var(--column-color)_0.82_min(c,0.1)_h)] dark:[--column-line:oklch(from_var(--column-color)_0.45_min(c,0.1)_h)]',
  '[--column-text:oklch(from_var(--column-color)_0.3_min(c,0.08)_h)] dark:[--column-text:oklch(from_var(--column-color)_0.93_min(c,0.05)_h)]',
  '[--column-quiet:oklch(from_var(--column-color)_0.45_min(c,0.08)_h)] dark:[--column-quiet:oklch(from_var(--column-color)_0.78_min(c,0.06)_h)]',
)

/**
 * A ghost button's hover in a tinted column: the column's own hover tint and text tone, not the theme's
 * neutral ones.
 */
const TINTED_HOVER =
  'group-data-tinted/column:hover:bg-(--column-hover) group-data-tinted/column:hover:text-(--column-text) group-data-tinted/column:aria-expanded:bg-(--column-hover) group-data-tinted/column:aria-expanded:text-(--column-text)'

/**
 * A narrow board, as on a phone, shows the edge of the next column, whatever the size. The column
 * and its content read the width from `--column-width`.
 */
const COLUMN_WIDTHS = {
  sm: '[--column-width:85cqw] @lg/board:[--column-width:--spacing(64)]',
  md: '[--column-width:85cqw] @lg/board:[--column-width:--spacing(72)]',
  lg: '[--column-width:85cqw] @lg/board:[--column-width:--spacing(88)]',
  custom: '[--column-width:85cqw] @lg/board:[--column-width:var(--column-custom)]',
}

/** The board's fixed texts. Each has an English default. */
export type BoardLabels = {
  /** Read before the column name. */
  collapse?: string
  /** Read before the column name. */
  expand?: string
  /** The "..." button's label. */
  columnActions?: string
  loadFailed?: string
  retry?: string
  /** Screen reader only. */
  loading?: string
  addFailed?: string
  /** Ends the name of the add button after the last card, e.g. "Add task To do, at the end". */
  addAtEnd?: string
}

export function KanbanBoard<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>({
  board,
  renderCard,
  add,
  columnActions,
  collapsible = true,
  variant = 'default',
  columnWidth = 'md',
  columnColor = ['dot'],
  labels,
  className,
}: {
  board: KanbanBoardState<TColumnId, TCard>
  renderCard: (card: TCard) => ReactNode
  add?: BoardAdd<TColumnId>
  columnActions?: (columnId: TColumnId) => ReactNode
  collapsible?: boolean
  /** `grid` joins the columns in one frame. `plain` gives them no surface. */
  variant?: 'default' | 'grid' | 'plain'
  /** One of the sizes, or a width in pixels. */
  columnWidth?: 'sm' | 'md' | 'lg' | number
  /**
   * Where a column shows its `color`, in any combination. A column without one shows none. `label` puts
   * the name in a tinted pill, with the dot and the icon inside it. A `plain` column shows no `background`.
   */
  columnColor?: Array<'dot' | 'icon' | 'label' | 'background'>
  labels?: BoardLabels
  className?: string
}) {
  const { canMove } = board
  const text: Required<BoardLabels> = {
    collapse: 'Collapse',
    expand: 'Expand',
    columnActions: 'Actions',
    loadFailed: 'Could not load more cards',
    retry: 'Try again',
    loading: 'Loading…',
    addFailed: 'Could not add the card',
    addAtEnd: 'at the end',
    ...labels,
  }
  const scrollRef = useRef<HTMLDivElement>(null)
  // Held in a ref: the board is a new object every render, and re-registering the monitor while a card
  // is in the air cancels the drag.
  const latest = useRef(board)
  useEffect(() => {
    latest.current = board
  })

  // The browser reads storage on its first render, so a board that mounts again, as on a filter change,
  // shows its collapsed columns at once. The server render and the hydration pass read nothing, so they
  // agree, and every column starts expanded there.
  const stored = useSyncExternalStore(
    subscribeNever,
    storedCollapsed,
    () => null,
  )
  // A toggle on this board wins over what storage held when it mounted.
  const [toggled, setToggled] = useState<Set<string> | null>(null)
  const collapsed = toggled ?? collapsedIn(stored)

  function toggle(columnId: TColumnId) {
    const next = new Set(collapsed)
    if (!next.delete(columnId)) next.add(columnId)
    setToggled(next)
    try {
      localStorage.setItem(collapsedKey(), JSON.stringify([...next]))
    } catch {
      // No storage: the column still toggles, it is just not remembered.
    }
  }

  useEffect(() => {
    const element = scrollRef.current
    if (element === null) return
    return combine(
      autoScrollForElements({ element }),
      monitorForElements({
        canMonitor: ({ source }) => typeof source.data.cardId === 'string',
        // The OS may draw its own cursor during a native drag; this is what the page can ask for.
        onDragStart: () => {
          document.body.style.cursor = 'grabbing'
        },
        onDrop: ({ source, location }) => {
          // A cancelled drag ends here too.
          document.body.style.cursor = ''
          const cardId = source.data.cardId
          const target = location.current.dropTargets[0]
          if (typeof cardId !== 'string' || target === undefined) return
          const current = latest.current
          const columnId = current.columns.find(
            (column) => column.id === target.data.columnId,
          )?.id
          if (columnId === undefined) return
          const others = current
            .cardsIn(columnId)
            .filter((card) => card.id !== cardId)
          // A collapsed column shows no cards to drop between, so the card goes on top.
          let index = target.data.collapsed === true ? 0 : others.length
          if (target.data.type === 'card') {
            const at = others.findIndex(
              (card) => card.id === target.data.cardId,
            )
            // -1 is the card dropped onto itself, which moves nothing.
            if (at === -1) return
            index = at + (extractClosestEdge(target.data) === 'bottom' ? 1 : 0)
          }
          void current.drop(cardId, columnId, index)
        },
      }),
      () => {
        document.body.style.cursor = ''
      },
    )
  }, [])

  return (
    // The columns measure this element. It cannot be the scroll box, whose width in a grid follows
    // its columns.
    <div
      data-kit="kanban-board"
      data-variant={variant}
      className={cn('@container/board', className)}
    >
      <div
        ref={scrollRef}
        className={cn(
          'flex scroll-fade-x overflow-x-auto',
          variant === 'grid'
            ? // The frame ends at the last column.
              'w-fit max-w-full items-stretch rounded-xl border'
            : // The padding keeps each column's ring inside the scroll box, which would clip it.
              'items-start p-0.5 pb-2',
          // A plain column has no surface, so its own padding is the space to the next column.
          variant === 'default' && 'gap-4',
        )}
      >
        {board.columns.map((column) => (
          <BoardColumn
            key={column.id}
            board={board}
            columnId={column.id}
            label={column.label}
            color={column.color ?? null}
            renderCard={renderCard}
            collapsed={collapsible && collapsed.has(column.id)}
            onToggle={collapsible ? () => toggle(column.id) : undefined}
            add={add}
            icon={column.icon}
            actions={columnActions?.(column.id)}
            variant={variant}
            width={columnWidth}
            colorParts={columnColor}
            canMove={canMove}
            labels={text}
          />
        ))}
      </div>
    </div>
  )
}

function BoardColumn<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>({
  board,
  columnId,
  label,
  color,
  renderCard,
  collapsed,
  onToggle,
  add,
  icon,
  actions,
  variant,
  width,
  colorParts,
  canMove,
  labels,
}: {
  board: KanbanBoardState<TColumnId, TCard>
  columnId: TColumnId
  label: string
  color: string | null
  renderCard: (card: TCard) => ReactNode
  collapsed: boolean
  /** Left out, the column has no collapse button. */
  onToggle?: () => void
  add?: BoardAdd<TColumnId>
  icon: ReactNode
  actions: ReactNode
  variant: 'default' | 'grid' | 'plain'
  width: 'sm' | 'md' | 'lg' | number
  colorParts: ReadonlyArray<'dot' | 'icon' | 'label' | 'background'>
  canMove: boolean
  labels: Required<BoardLabels>
}) {
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  // Collapse and Expand are different buttons, so the one pressed unmounts. Focus moves to the other.
  const toggleRef = useRef<HTMLButtonElement>(null)
  const toggled = useRef(false)
  useEffect(() => {
    if (!toggled.current) return
    toggled.current = false
    toggleRef.current?.focus()
  }, [collapsed])
  // The column animates only once the visitor toggles it, so the first render and a resize do not.
  const [moved, setMoved] = useState(false)
  function toggle() {
    toggled.current = true
    setMoved(true)
    onToggle?.()
  }

  // The column stays a drop target while collapsed. Only the expanded column has a list to scroll.
  useEffect(() => {
    const element = ref.current
    if (element === null) return
    const list = listRef.current
    return combine(
      dropTargetForElements({
        element,
        getData: () => ({ type: 'column', columnId, collapsed }),
        canDrop: ({ source }) => typeof source.data.cardId === 'string',
        getDropEffect: () => 'move',
        onDragEnter: () => setOver(true),
        onDragLeave: () => setOver(false),
        onDrop: () => setOver(false),
      }),
      ...(list === null ? [] : [autoScrollForElements({ element: list })]),
    )
  }, [columnId, collapsed])

  const pill = color !== null && colorParts.includes('label')
  const dot = color && colorParts.includes('dot') && (
    <span
      aria-hidden
      // The margin is for the header row only: a collapsed column and the pill centre the dot.
      className={cn('size-2 shrink-0 rounded-full', !collapsed && !pill && 'ml-1')}
      style={{ backgroundColor: color }}
    />
  )
  const glyph = icon && (
    <span
      aria-hidden
      // Without its colour, the icon takes the count's quiet tone. In a pill it takes the pill's text.
      className={cn(
        'flex shrink-0 [&_svg]:size-4',
        !pill &&
          'text-muted-foreground group-data-tinted/column:text-(--column-quiet)',
      )}
      style={color && colorParts.includes('icon') ? { color } : undefined}
    >
      {icon}
    </span>
  )
  const grid = variant === 'grid'
  const tinted =
    color !== null && colorParts.includes('background') && variant !== 'plain'
  const frame = cn(
    'group/column flex shrink-0 flex-col transition-[background-color,box-shadow]',
    // A grid column has no ring of its own: the board frames the columns, and a line divides them.
    grid ? 'border-r last:border-r-0' : 'rounded-xl',
    // The width grows or shrinks while the new content fades in. Only an expanded column clips: the
    // collapsed one shows its button's focus ring.
    moved &&
      'motion-safe:transition-[width,background-color,box-shadow] motion-safe:duration-200 motion-safe:ease-out motion-safe:*:transition-opacity motion-safe:*:duration-200 motion-safe:*:ease-out motion-safe:*:starting:opacity-0',
    moved && !collapsed && 'overflow-hidden',
    // The header's text and icons take the tone. A card sets its own text colour, so it is not touched.
    (tinted || pill) && COLUMN_TINTS,
    tinted && 'text-(--column-text)',
    !over &&
      (tinted
        ? 'bg-(--column-surface)'
        : variant === 'default' && 'bg-muted/50 dark:bg-muted/30'),
    over && (tinted ? 'bg-(--column-hover)' : 'bg-accent'),
    // A grid column has no ring of its own, so only the fill shows the drop.
    over &&
      !grid &&
      (tinted ? 'ring-2 ring-(--column-color)' : 'ring-2 ring-ring'),
  )
  // The tints read the colour from here, and a custom width its size. React's style type has no
  // custom properties, so the cast adds these.
  const tint = {
    '--column-color': color ?? undefined,
    '--column-custom': typeof width === 'number' ? `${width}px` : undefined,
  } as CSSProperties

  if (collapsed) {
    return (
      // The column shows the hover, so the highlight has the column's shape, not the button's.
      <div
        ref={ref}
        data-tinted={tinted || undefined}
        className={cn(
          'w-10',
          tinted ? 'hover:bg-(--column-hover)' : 'hover:bg-muted',
          frame,
        )}
        style={tint}
      >
        <Button
          variant="ghost"
          // The button fills the strip and has the column's corners, so its focus ring follows the column's
          // shape. The strip around it shows the hover, so the button's own is cleared.
          className="h-auto w-full flex-1 items-start rounded-[inherit] p-0 hover:bg-transparent dark:hover:bg-transparent"
          ref={toggleRef}
          aria-label={`${labels.expand} ${label}`}
          onClick={toggle}
        >
          <span className="flex flex-col items-center gap-2 py-4">
            <span
              className={cn(
                'flex flex-col items-center gap-2',
                pill &&
                  'gap-1.5 rounded-full bg-(--column-hover) px-0.5 py-2 text-(--column-text)',
              )}
            >
              {dot}
              {glyph}
              <span className="text-sm font-medium [writing-mode:vertical-rl]">
                {label}
              </span>
            </span>
            {/* The count runs down like the name, so a long one does not widen the column. */}
            <span className="text-sm text-muted-foreground [writing-mode:vertical-rl] group-data-tinted/column:text-(--column-quiet)">
              {board.totalOf(columnId)}
            </span>
          </span>
        </Button>
      </div>
    )
  }

  const cards = board.cardsIn(columnId)
  const addable = add !== undefined

  // The header holds the collapse button, then the add button and the actions menu when there are some.
  // An addable column also has an add button after its last card, once every card is loaded. Each add
  // button opens the title box where it is, and the new card lands there.
  const body = ({ add: headerAdd, endAdd, box }: AddParts) => (
    <>
      <div
        className={cn(
          'flex items-center gap-2 px-3 pt-3',
          grid ? 'mb-1.5 border-b pb-3' : 'pb-2',
        )}
      >
        {pill ? (
          <h2 className="flex min-w-0 items-center gap-1.5 rounded-full bg-(--column-hover) px-2 py-0.5 text-sm font-medium text-(--column-text)">
            {dot}
            {glyph}
            <span className="truncate">{label}</span>
          </h2>
        ) : (
          <>
            {dot}
            {glyph}
            <h2 className="truncate text-sm font-medium">{label}</h2>
          </>
        )}
        <span className="text-sm text-muted-foreground group-data-tinted/column:text-(--column-quiet)">
          {board.totalOf(columnId)}
        </span>
        <div className="ml-auto flex items-center">
          {onToggle && (
            <Tip label={`${labels.collapse} ${label}`}>
              <Button
                variant="ghost"
                size="icon-sm"
                className={TINTED_HOVER}
                ref={toggleRef}
                aria-label={`${labels.collapse} ${label}`}
                onClick={toggle}
              >
                <FoldHorizontal />
              </Button>
            </Tip>
          )}
          {headerAdd}
          {actions && (
            <DropdownMenu>
              <Tip label={labels.columnActions}>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className={TINTED_HOVER}
                      aria-label={`${labels.columnActions} ${label}`}
                    />
                  }
                >
                  <MoreHorizontal />
                </DropdownMenuTrigger>
              </Tip>
              <DropdownMenuContent align="end">{actions}</DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      {box?.at === 'top' && <div className="px-3 pb-1">{box.node}</div>}
      <div
        ref={listRef}
        className={cn(
          // The board cannot know the height it has, so the list has a limit that suits a page
          // with a header and a row of filters over the board.
          'max-h-[calc(100svh-16rem)] min-h-0 scroll-fade-y space-y-3 overflow-y-auto px-3 pt-1.5 pb-3',
          // An empty column stays tall enough to drop on. The add button gives it that height already.
          !addable && 'min-h-16',
        )}
      >
        {cards.map((card) => (
          <CardShell
            key={board.keyOf(card.id)}
            board={board}
            card={card}
            canMove={canMove}
          >
            {renderCard(card)}
          </CardShell>
        ))}
        {board.hasMore(columnId) ? (
          board.hasFailed(columnId) ? (
            <p className="py-2 text-xs text-muted-foreground group-data-tinted/column:text-(--column-quiet)">
              {labels.loadFailed}{' '}
              <Button
                variant="link"
                // A link in the line of text: no box of its own, the text's size and the column's text tone.
                className="h-auto p-0 text-xs text-foreground group-data-tinted/column:text-(--column-text)"
                onClick={() => void board.loadMore(columnId)}
              >
                {labels.retry}
              </Button>
            </p>
          ) : (
            <MoreSentinel
              root={listRef}
              loading={board.isLoading(columnId)}
              loaded={cards.length}
              label={labels.loading}
              onVisible={() => void board.loadMore(columnId)}
            />
          )
        ) : box?.at === 'end' ? (
          box.node
        ) : (
          board.canAddAtEnd(columnId) && endAdd
        )}
      </div>
    </>
  )

  return (
    <div
      ref={ref}
      data-tinted={tinted || undefined}
      // The content has the full width from the start, so the growing column uncovers its cards
      // instead of stretching them.
      className={cn(
        COLUMN_WIDTHS[typeof width === 'number' ? 'custom' : width],
        'w-(--column-width) *:w-(--column-width)',
        frame,
      )}
      style={tint}
    >
      {add ? (
        <ColumnAdd
          add={add}
          columnId={columnId}
          column={label}
          failed={labels.addFailed}
          atEnd={labels.addAtEnd}
        >
          {body}
        </ColumnAdd>
      ) : (
        body({ add: null, endAdd: null, box: null })
      )}
    </div>
  )
}

/** What `ColumnAdd` hands the column to place: its two add buttons, and the title box while it is open. */
type AddParts = {
  /** The header's add button. */
  add: ReactNode
  /** The add button after the last card. Null while the box is open there. */
  endAdd: ReactNode
  /** The open title box, and the add button it opened from. Null while it is closed. */
  box: { at: Place; node: ReactNode } | null
}

/**
 * The add buttons of a column, in its header and after its last card. The column places them. In the
 * `form` mode a click opens the page's form. In the `title` mode it opens the title box in the button's
 * own place: Enter, or the box's button, closes the box and saves the card where the box was. The add
 * buttons are disabled until the save settles. A failed save opens the box again, in the same place,
 * focused, with the title, whatever focus did meanwhile. Focus leaving the open box closes it and clears
 * the title.
 */
function ColumnAdd<TColumnId extends string>({
  add,
  columnId,
  column,
  failed,
  atEnd,
  children,
}: {
  add: BoardAdd<TColumnId>
  columnId: TColumnId
  /** The column's name, so each add button names its column. */
  column: string
  /** The error when the new card is not saved. */
  failed: string
  /** Ends the end button's name, so it differs from the header one. */
  atEnd: string
  /** Draws the column with the parts in it. */
  children: (parts: AddParts) => ReactNode
}) {
  const { label } = add
  // Where the box is open, or null while it is closed.
  const [open, setOpen] = useState<Place | null>(null)
  const [title, setTitle] = useState('')
  // The add buttons wait for the create, so a second card cannot be typed while one is saving.
  const [submitting, setSubmitting] = useState(false)
  // The place of the add button whose form is opening, while the page readies it.
  const [opening, setOpening] = useState<Place | null>(null)
  // A box closed by Escape or a save takes the focus with it, so the add button it opened from gets it
  // back once it is enabled. A blur closes the box too, but focus has gone elsewhere then, so it stays.
  const topRef = useRef<HTMLButtonElement>(null)
  const endRef = useRef<HTMLButtonElement>(null)
  const refocus = useRef<Place | null>(null)
  useEffect(() => {
    const at = refocus.current
    if (open !== null || submitting || at === null) return
    refocus.current = null
    // Focus the visitor moved while the save ran stays where they put it.
    const active = document.activeElement
    if (active === null || active === document.body) {
      ;(at === 'top' ? topRef : endRef).current?.focus()
    }
  }, [open, submitting])

  function close() {
    setOpen(null)
    setTitle('')
  }

  async function submit(at: Place) {
    const trimmed = title.trim()
    if (trimmed === '' || submitting || add.mode !== 'title') return
    setSubmitting(true)
    // The pending card shows at once, so the box closes at once too.
    refocus.current = at
    close()
    try {
      // The box is closed while the save runs, so no blur can clear the title. A failed save opens it again
      // with the title, to try again, and the box focuses as it opens.
      if (!(await add.onSave(columnId, trimmed, at))) {
        refocus.current = null
        setTitle(trimmed)
        setOpen(at)
        toast.error(failed)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function start(at: Place) {
    if (add.mode === 'title') {
      setOpen(at)
      return
    }
    const opened = add.onOpen(columnId, at)
    if (opened === undefined) return
    // The form waits for the keys the cards need. A second click meanwhile would key its card before them.
    setOpening(at)
    void opened.finally(() => setOpening(null))
  }

  const headerAdd = (
    <Tip label={label}>
      <Button
        ref={topRef}
        variant="ghost"
        size="icon-sm"
        className={TINTED_HOVER}
        aria-label={`${label} ${column}`}
        disabled={submitting || opening !== null}
        onClick={() => start('top')}
      >
        {opening === 'top' ? <Spinner /> : <Plus />}
      </Button>
    </Tip>
  )

  const endAdd = (
    <Tip label={label}>
      <Button
        ref={endRef}
        variant="ghost"
        // A dashed outline with no surface: an empty place for a card, not a card. The line is the cards'
        // own, in colour and in place: the card's ring is outside its box, and so is an outline.
        className={cn(
          'w-full outline-1 outline-foreground/10 outline-dashed group-data-tinted/column:outline-(--column-line)',
          TINTED_HOVER,
        )}
        aria-label={`${label} ${column}, ${atEnd}`}
        disabled={submitting || opening !== null}
        onClick={() => start('end')}
      >
        {opening === 'end' ? <Spinner /> : <Plus />}
      </Button>
    </Tip>
  )

  if (open === null || add.mode !== 'title') {
    return children({ add: headerAdd, endAdd, box: null })
  }

  const at = open
  return children({
    add: headerAdd,
    endAdd: at === 'end' ? null : endAdd,
    box: {
      at,
      node: (
        <Card
          size="sm"
          onBlur={(event) => {
            // Focus moving to the box's own buttons is not leaving it.
            if (!event.currentTarget.contains(event.relatedTarget)) close()
          }}
        >
          <CardContent>
            {/* A bare textarea, not the kit's field: the card around it is the field's frame. It starts
                one line tall and grows as the title wraps. A browser without field sizing, such as
                Firefox, keeps it one line and scrolls it. */}
            <textarea
              autoFocus
              rows={1}
              value={title}
              aria-label={label}
              placeholder={add.placeholder ?? 'Title'}
              className="block field-sizing-content w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => {
                // A key that picks or drops a word in an input method is the input method's. Safari sends
                // that Enter after the word is done, with only the 229 code to tell it apart.
                if (event.nativeEvent.isComposing || event.keyCode === 229) return
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void submit(at)
                } else if (event.key === 'Escape') {
                  refocus.current = at
                  close()
                }
              }}
            />
            <div className="mt-2 flex justify-end">
              <Button
                variant="secondary"
                size="xs"
                disabled={title.trim() === ''}
                // Keeps focus in the box, so the click is not a blur that closes it first.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void submit(at)}
              >
                {add.saveLabel ?? 'Add'}
                {/* The Enter key does the same. */}
                <CornerDownLeft data-icon="inline-end" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ),
    },
  })
}

/** The draggable frame around one card, and the line where a card dragged over it would land. */
function CardShell<
  TColumnId extends string,
  TCard extends BoardCard<TColumnId>,
>({
  board,
  card,
  canMove,
  children,
}: {
  board: KanbanBoardState<TColumnId, TCard>
  card: TCard
  canMove: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [edge, setEdge] = useState<Edge | null>(null)
  const busy = board.isBusy(card.id)
  const ordered = board.ordered
  const latestBusy = useRef(busy)
  useEffect(() => {
    latestBusy.current = busy
  })

  useEffect(() => {
    const element = ref.current
    if (element === null) return
    return combine(
      draggable({
        element,
        canDrag: () => canMove && !latestBusy.current,
        getInitialData: () => ({ cardId: card.id }),
        onDragStart: () => setDragging(true),
        onDrop: () => setDragging(false),
      }),
      dropTargetForElements({
        element,
        canDrop: ({ source }) => typeof source.data.cardId === 'string',
        getDropEffect: () => 'move',
        getData: ({ input }) =>
          attachClosestEdge(
            { type: 'card', cardId: card.id, columnId: card.columnId },
            { element, input, allowedEdges: ['top', 'bottom'] },
          ),
        onDrag: ({ self, source }) => {
          if (!ordered) return
          setEdge(
            source.data.cardId === card.id
              ? null
              : extractClosestEdge(self.data),
          )
        },
        onDragLeave: () => setEdge(null),
        onDrop: () => setEdge(null),
      }),
    )
  }, [card.id, card.columnId, ordered, canMove])

  return (
    <Card
      ref={ref}
      size="sm"
      className={cn(
        // Fades in once, when the card first shows in a column. Motion only for visitors who have not
        // asked for less. Visible overflow keeps the drop line, which sits just outside the card, in view.
        'relative overflow-visible motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300',
        // The keyboard's focus on a card that opens shows around the full card, as on the theme's controls.
        'has-[[data-card-open]:focus-visible]:ring-3 has-[[data-card-open]:focus-visible]:ring-ring/50',
        busy ? 'opacity-60' : canMove && 'cursor-grab',
        dragging && 'cursor-grabbing opacity-40',
      )}
    >
      <CardContent>{children}</CardContent>
      {edge && (
        <div
          className={cn(
            // A tinted column draws the line in its colour, as its drop ring.
            'absolute inset-x-0 h-0.5 rounded bg-primary group-data-tinted/column:bg-(--column-color)',
            edge === 'top' ? '-top-1.5' : '-bottom-1.5',
          )}
        />
      )}
    </Card>
  )
}

/**
 * The foot of a column that has more. It asks for the next page when it scrolls into view, and again
 * after each page lands while it is still in view: a new observer reports the current state at once.
 */
function MoreSentinel({
  root,
  loading,
  loaded,
  label,
  onVisible,
}: {
  root: RefObject<HTMLDivElement | null>
  loading: boolean
  loaded: number
  /** Shown while the next page loads. */
  label: string
  onVisible: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef(onVisible)
  useEffect(() => {
    latest.current = onVisible
  })

  useEffect(() => {
    const element = ref.current
    if (element === null || loading) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) latest.current()
      },
      { root: root.current },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [root, loading, loaded])

  return (
    // The next card's shape shows where the cards will come. A screen reader hears the label instead.
    <div ref={ref} role="status" className="min-h-1">
      {loading && (
        <>
          <Card size="sm">
            <CardContent>
              <Skeleton className="h-8" />
            </CardContent>
          </Card>
          <span className="sr-only">{label}</span>
        </>
      )}
    </div>
  )
}
