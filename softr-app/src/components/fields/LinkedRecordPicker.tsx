import { Fragment, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { ChevronDown } from 'lucide-react'
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from '#/components/ui/combobox.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'

export type LinkOption = { id: string; label: string }
export type LoadOptions<T extends LinkOption = LinkOption> = (query: string, offset: number) => Promise<{ options: T[]; nextOffset: number | null }>

// The id of the row `noneLabel` adds. No record has it.
const NONE = '__none'

/**
 * Rows of another table, loaded a page at a time as the list scrolls. With `searchable`, typing asks the
 * server to filter on the row's label. Without it the label cannot be searched (a number, a date), so
 * the list only pages.
 *
 * The value is always an array. A single link is a 0- or 1-element array, which the form maps.
 *
 * A page shapes it without a copy of its own. An option can carry more than `id` and `label`, such as a
 * city or a status: `load` returns those fields and `renderOption` draws a row from them. `header` and
 * `footer` sit above and below the options, and `labels` change the fixed texts.
 *
 * The field is an input, which the theme styles. A page that needs another button, such as a pill with
 * an avatar, passes `trigger`. The search then moves into the list.
 */
export function LinkedRecordPicker<T extends LinkOption = LinkOption>({
  id,
  multiple,
  value,
  onChange,
  onBlur,
  load,
  searchable,
  renderOption,
  renderValue,
  renderSelection,
  renderLoading,
  trigger,
  header,
  footer,
  noneLabel,
  placeholder = 'Choose…',
  labels,
  disabled,
  onOpen,
  className,
  'aria-invalid': invalid,
}: {
  id: string
  multiple: boolean
  value: T[]
  onChange: (value: T[]) => void
  onBlur?: () => void
  load: LoadOptions<T>
  searchable: boolean
  /** An option's row. The picker keeps the highlight, the check mark and the keys. The search reads `label`. */
  renderOption?: (option: T) => ReactNode
  /**
   * A picked record in a chip or in `trigger`. The input of a single pick shows the `label`.
   * Keep it on one line, such as the name, so the chip or the pill keeps the height of the controls beside it.
   */
  renderValue?: (option: T) => ReactNode
  /** With `multiple`, all picked records at once, such as "+2 more", in place of the chips. */
  renderSelection?: (options: T[]) => ReactNode
  /** A loading row in the shape `renderOption` draws, so the list keeps its size when the options arrive. */
  renderLoading?: () => ReactNode
  /**
   * A button in place of the field, such as a pill. The page owns its look. The search moves into the list.
   * The picker fills it with the pick and a chevron, as a `FilterMenu` is filled.
   * A single pick clears when the viewer picks the same record again. For a row such as "Everyone", pass
   * `noneLabel`, not a button in `header` or `footer`.
   * Beside other pills, give it the same `size` as theirs, such as the size of a `PillSelect` next to it.
   */
  trigger?: ReactElement
  /** Above the options, outside their scroll, such as a caption. Not a choice: the keys do not reach it. */
  header?: ReactNode
  /** Below the options, outside their scroll, such as an "Add company" button. */
  footer?: ReactNode
  /**
   * With `trigger` and a single pick, the first row, which clears the pick, such as "Everyone" for an
   * optional filter. The trigger shows it while nothing is picked, as a `PillSelect` does.
   */
  noneLabel?: string
  placeholder?: string
  labels?: {
    /** The placeholder of the search input in the list, with `trigger`. */
    search?: string
    empty?: string
    error?: string
    loading?: string
    /** Shown for an option with an empty `label`. */
    untitled?: string
  }
  disabled?: boolean
  /** With several links, a chip's label opens that record, by its id. */
  onOpen?: (id: string) => void
  className?: string
  'aria-invalid'?: boolean
}) {
  // Per key, so a label passed as `undefined` keeps its default too.
  const texts = {
    search: labels?.search ?? 'Search',
    empty: labels?.empty ?? 'No matches',
    error: labels?.error ?? 'Could not load options',
    loading: labels?.loading ?? 'Loading…',
    untitled: labels?.untitled ?? 'Untitled',
  }
  const anchor = useComboboxAnchor()
  const [open, setOpen] = useState(false)
  // null while the input shows the selection (or is empty), a string once the viewer starts typing.
  const [search, setSearch] = useState<string | null>(null)
  const [options, setOptions] = useState<T[]>([])
  const [nextOffset, setNextOffset] = useState<number | null>(0)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  // The query the shown options answer. Until it matches the typed one, a search is on its way.
  const [answered, setAnswered] = useState<string | null>(null)
  // The query a response answers, so a slow earlier response never overwrites a newer one.
  const latest = useRef('')
  // Read at call time, so a caller passing a new `load` each render does not restart the search.
  const loadFirst = useEffectEvent((term: string) => load(term, 0))

  useEffect(() => {
    if (!open) return
    const term = searchable ? (search ?? '').trim() : ''
    latest.current = term
    const timer = setTimeout(() => {
      setLoading(true)
      setLoadError(false)
      loadFirst(term)
        .then(page => {
          if (latest.current !== term) return
          setOptions(page.options)
          setNextOffset(page.nextOffset)
          setAnswered(term)
        })
        .catch(() => {
          if (latest.current !== term) return
          setOptions([])
          setNextOffset(null)
          setLoadError(true)
          setAnswered(term)
        })
        .finally(() => setLoading(false))
    }, 300)
    return () => clearTimeout(timer)
  }, [open, search, searchable])

  function loadMore() {
    if (nextOffset === null || nextOffset === 0 || loading) return
    const term = latest.current
    setLoading(true)
    load(term, nextOffset)
      .then(page => {
        if (latest.current !== term) return
        setOptions(current => [...current, ...page.options.filter(option => !current.some(c => c.id === option.id))])
        setNextOffset(page.nextOffset)
      })
      .catch(() => {
        if (latest.current !== term) return
        setNextOffset(null)
        setLoadError(true)
      })
      .finally(() => setLoading(false))
  }

  // Busy from the first keystroke, not only once the debounced request starts, so "No matches" never flashes.
  const busy = loading || (open && answered !== (searchable ? (search ?? '').trim() : ''))

  // Not actively typing: the field shows the selected label (single) or nothing (chips show the selection).
  // With `trigger`, the input is the list's search box and holds only what is typed.
  const inputText = search ?? (multiple || trigger !== undefined ? '' : (value[0]?.label ?? ''))

  // The label, or the untitled text for an empty one. `name` mutes that text, as a placeholder is, so it
  // does not read as the record's name. `shown` is a pick as the page draws it.
  const plain = (option: T) => option.label || texts.untitled
  const name = (option: T) => (option.label ? option.label : <span className="text-muted-foreground">{plain(option)}</span>)
  const shown = (option: T) => (renderValue ? renderValue(option) : plain(option))

  // The row that clears a single pick. It leads the list while no search is typed, also while the options
  // load or fail, so the viewer can always clear the pick.
  const none = noneLabel !== undefined && trigger !== undefined && !multiple ? { id: NONE, label: noneLabel } : null
  const items: LinkOption[] = none !== null && !search?.trim() ? [none, ...options] : options
  const isRecord = (option: LinkOption): option is T => option.id !== NONE

  const shared = {
    items,
    open,
    onOpenChange: (next: boolean) => {
      setOpen(next)
      // Opening or closing always drops a stale typed term, back to the selection/empty text.
      setSearch(null)
      if (!next) onBlur?.()
    },
    disabled,
    // The server filters; the combobox must not filter again on the label.
    filter: null,
    itemToStringLabel: (option: LinkOption) => option.label,
    isItemEqualToValue: (a: LinkOption, b: LinkOption) => a.id === b.id,
    inputValue: searchable ? inputText : undefined,
    onInputValueChange: searchable
      ? (next: string, details: { reason: string }) => {
          // Base UI also fires this to echo a pick's label back into the input; only typing is a search.
          if (details.reason === 'input-change' || details.reason === 'input-paste') setSearch(next)
        }
      : undefined,
  }

  // A loading row: the page's own shape, or a spinner. Rows of the page's shape take an option's padding,
  // so the list keeps its size when the options arrive.
  const loadingRows = (count: number) =>
    renderLoading ? (
      <div className="flex w-full flex-col">
        <span className="sr-only">{texts.loading}</span>
        {Array.from({ length: count }, (_, row) => (
          <div key={row} className="py-1 pr-8 pl-1.5 text-left">
            {renderLoading()}
          </div>
        ))}
      </div>
    ) : (
      <span className="flex items-center gap-2">
        <Spinner />
        {texts.loading}
      </span>
    )

  const list = (
    // A column, so the list gives up height to the search, the header and the footer before any of them
    // is cut off. With `trigger`, the list has a least width, so it stays readable under a narrow button.
    <ComboboxContent anchor={multiple && trigger === undefined ? anchor : undefined} className={trigger === undefined ? 'flex flex-col' : 'flex min-w-56 flex-col'}>
      {trigger !== undefined && searchable ? <ComboboxInput showTrigger={false} placeholder={texts.search} /> : null}
      {header ? <div className="shrink-0 px-1.5 pt-2 pb-1">{header}</div> : null}
      <ComboboxEmpty>{busy ? loadingRows(3) : loadError ? texts.error : texts.empty}</ComboboxEmpty>
      <ComboboxList
        onScroll={event => {
          const el = event.currentTarget
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) loadMore()
        }}
      >
        {(option: LinkOption) => (
          <ComboboxItem key={option.id} value={option}>
            {!isRecord(option) ? (
              <span className="text-muted-foreground">{option.label}</span>
            ) : renderOption ? (
              renderOption(option)
            ) : (
              name(option)
            )}
          </ComboboxItem>
        )}
      </ComboboxList>
      {/* With rows in the list, `ComboboxEmpty` does not show, so the loading and error texts go below them. */}
      {busy && items.length > 0 ? (
        renderLoading ? (
          <div className="px-1">{loadingRows(1)}</div>
        ) : (
          <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
            <Spinner className="size-3.5" />
            {texts.loading}
          </div>
        )
      ) : null}
      {loadError && items.length > 0 ? <p className="px-2 py-1 text-xs text-destructive">{texts.error}</p> : null}
      {footer ? <div className="shrink-0 border-t p-1.5">{footer}</div> : null}
    </ComboboxContent>
  )

  // With nothing picked, the field shows only its placeholder, as `trigger` does.
  const chips = (chosen: T[]) => {
    if (chosen.length === 0) return null
    if (renderSelection) return renderSelection(chosen)
    return chosen.map(option => (
      <ComboboxChip key={option.id} className="max-w-full">
        {onOpen ? (
          // A button, so the box does not open its list on the press. It stays clickable while the
          // picker is disabled, as a record opens read-only.
          <button
            type="button"
            aria-label={`Open ${plain(option)}`}
            className="pointer-events-auto truncate underline-offset-4 hover:underline"
            onClick={() => onOpen(option.id)}
          >
            {shown(option)}
          </button>
        ) : (
          <span className="truncate">{shown(option)}</span>
        )}
      </ComboboxChip>
    ))
  }

  const first = value[0]
  const triggerContent = () => {
    if (first === undefined) return <span className="truncate text-muted-foreground">{none?.label ?? placeholder}</span>
    if (!multiple) return renderValue ? renderValue(first) : <span className="truncate">{name(first)}</span>
    if (renderSelection) return renderSelection(value)
    return (
      <span className="truncate">
        {value.map((option, index) => (
          <Fragment key={option.id}>
            {index > 0 ? ', ' : null}
            {shown(option)}
          </Fragment>
        ))}
      </span>
    )
  }

  // Every mode puts the name on a wrapper, so `[data-kit=linked-record-picker] > *` reaches the box.
  const field =
    trigger !== undefined ? (
      <div data-kit="linked-record-picker" className={className}>
        <ComboboxPrimitive.Trigger id={id} aria-invalid={invalid} render={trigger}>
          {/* Grows, so the pick stays at the start and the chevron at the end when the page sets a width. */}
          <span className="flex min-w-0 grow">{triggerContent()}</span>
          <ChevronDown className="text-muted-foreground" />
        </ComboboxPrimitive.Trigger>
      </div>
    ) : multiple ? (
      <div data-kit="linked-record-picker" className={className}>
        <ComboboxChips ref={anchor} aria-invalid={invalid}>
          <ComboboxValue>
            {(chosen: T[]) => (
              <Fragment>
                {chips(chosen)}
                <ComboboxChipsInput id={id} disabled={disabled} readOnly={!searchable} placeholder={chosen.length === 0 ? placeholder : undefined} />
              </Fragment>
            )}
          </ComboboxValue>
        </ComboboxChips>
      </div>
    ) : (
      // ComboboxInput gives its extra props to the input inside its box, so the name sits on a wrapper.
      <div data-kit="linked-record-picker" className={className}>
        <ComboboxInput id={id} disabled={disabled} aria-invalid={invalid} readOnly={!searchable} placeholder={placeholder} showClear />
      </div>
    )

  if (multiple) {
    return (
      <Combobox
        multiple
        {...shared}
        value={value}
        onValueChange={(next: T[]) => {
          // A pick commits base-ui's own input text; drop our typed term too. A chip removal doesn't
          // touch the input, so keep the term the viewer is still filtering by.
          if (next.length > value.length) setSearch(null)
          onChange(next)
        }}
      >
        {field}
        {list}
      </Combobox>
    )
  }

  return (
    <Combobox
      {...shared}
      value={first ?? none}
      onValueChange={(next: LinkOption | null) => {
        // A pick (or a clear) also commits base-ui's own input text; drop our typed term too.
        setSearch(null)
        // `trigger` has no clear button, so a press on the picked record clears it.
        const picked = next === null || !isRecord(next) || (trigger !== undefined && next.id === first?.id) ? [] : [next]
        // A press on the selected row, such as the none row while nothing is picked, changes nothing.
        if (picked[0]?.id !== first?.id) onChange(picked)
      }}
    >
      {field}
      {list}
    </Combobox>
  )
}
