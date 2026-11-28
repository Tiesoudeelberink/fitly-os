import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Combobox as ComboboxPrimitive } from '@base-ui/react'
import { format, parseISO } from 'date-fns'
import { CalendarIcon, Check, ChevronDown } from 'lucide-react'
import { FormattedDate, useFormatting } from '@softr/sdk'
import { cn } from '#/lib/utils.ts'
import { todayIn } from '#/lib/today.ts'
import { weekStartOf } from '#/components/kit/calendar-dates.ts'
import { calendarNames } from '#/components/fields/calendar-options.ts'
import { ChoicePopup } from '#/components/kit/choice-popup.tsx'
import { ChoiceDot } from '#/components/kit/choice-dot.tsx'
import { Person } from '#/components/kit/person.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Calendar } from '#/components/ui/calendar.tsx'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '#/components/ui/combobox.tsx'
import { FieldError } from '#/components/ui/field.tsx'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover.tsx'
import { Spinner } from '#/components/ui/spinner.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'

/**
 * Editing in place, as an issue tracker does it: every value reads as plain text and becomes its
 * control on click, with no Edit mode and no Save button. Text saves on blur or Enter (Ctrl or ⌘ +
 * Enter in long text) and Escape puts the saved value back; a picker saves on pick.
 */

/** One choice or linked row as the page loads them: its id, its label and, for a choice, its colour. */
// Pages import the dot from here as well as from its own file.
export { ChoiceDot }

export type Choice = { id: string; label: string; color?: string | null }

/**
 * The wrapper that makes a control read as text: no border and no fill at rest, a muted fill on hover,
 * and the select's chevron only on hover. A focused or open control is left to its shadcn part, so it
 * looks like every other field. The classes sit here, not on the part, so the theme can override them
 * through `[data-kit=inline-text]`, `[data-kit=inline-select]`, `[data-kit=inline-link]` and `[data-kit=inline-date]`.
 */
const inlineEdit = cn(
  '[&>button]:font-normal',
  '[&>[data-slot]:not(:focus-visible,[data-popup-open])]:border-transparent',
  '[&>[data-slot]:not(:focus-visible,[data-popup-open])]:bg-transparent',
  '[&>[data-slot]:not(:focus-visible,[data-popup-open]):hover]:bg-muted',
  '[&>[data-slot]:not(:focus-visible,[data-popup-open],:hover)>svg:last-child]:opacity-0',
)

/** Width and alignment of a control inside the wrapper: the whole row, its text from the left. */
const fill = 'w-full min-w-0 justify-start'

const NONE = '__none'

/** One property: a muted label with its icon on the left, the value's control on the right. */
export function PropertyRow({
  label,
  icon,
  error,
  className,
  children,
}: {
  label: string
  icon?: ReactNode
  /** The row shows it under the control, so the control does not show a FieldError of its own. */
  error?: string
  className?: string
  /**
   * The value's control. An inline control, such as InlineText or InlineLink, brings its own inset. A field
   * of its own, such as a picker or an input, sits in a `<div className="px-2 py-1">`, so every value
   * starts on one line. A value that is only shown, such as a computed date, is a ReadOnlyValue in a
   * `<div className="px-2">`: it has a field's height, so it lines up with its label.
   */
  children: ReactNode
}) {
  return (
    <div
      data-kit="property-row"
      className={cn('grid grid-cols-[8rem_minmax(0,1fr)] items-start gap-2', className)}
    >
      <div className="flex h-8 items-center gap-2 px-2 text-xs text-muted-foreground [&_svg]:size-3.5">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="min-w-0">
        {children}
        {error ? (
          <div className="px-2 pt-1">
            <FieldError>{error}</FieldError>
          </div>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Text edited where it reads: one line (Enter saves) or long text growing with its content (Ctrl or
 * ⌘ + Enter saves). Blur saves too; Escape restores the saved value.
 */
export function InlineText({
  value,
  onCommit,
  placeholder,
  multiline = false,
  required = false,
  filter,
  disabled,
  variant = 'default',
  className,
  'aria-label': ariaLabel,
}: {
  value: string
  onCommit: (next: string) => void
  placeholder?: string
  multiline?: boolean
  /** An empty draft is dropped rather than saved. */
  required?: boolean
  /** Turns the draft and what is typed into the next draft, such as `typedPhone` for a phone number. */
  filter?: (previous: string, next: string) => string
  disabled?: boolean
  /** `heading` sets the text as a title, such as a record's name at the top of its drawer. */
  variant?: 'default' | 'heading'
  /** Places the whole field. The text's look is `variant`. */
  className?: string
  'aria-label': string
}) {
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const [seen, setSeen] = useState(value)

  // A value changed from outside (a failed save put the old one back) shows unless the visitor is typing.
  if (value !== seen && !focused) {
    setSeen(value)
    setDraft(value)
  }

  function finish() {
    setFocused(false)
    if (cancelled) {
      setCancelled(false)
      setDraft(value)
      return
    }
    const next = multiline ? draft.replace(/\s+$/, '') : draft.trim()
    if (next === value || (required && next === '')) {
      setDraft(value)
      return
    }
    setDraft(next)
    onCommit(next)
  }

  return (
    <div data-kit="inline-text" className={cn('space-y-1', inlineEdit, className)}>
      <Textarea
        aria-label={ariaLabel}
        value={draft}
        rows={1}
        disabled={disabled}
        placeholder={placeholder}
        spellCheck
        onFocus={() => setFocused(true)}
        onChange={(event) => {
          const next = multiline
            ? event.target.value
            : event.target.value.replace(/\n/g, '')
          setDraft(filter === undefined ? next : filter(draft, next))
        }}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            // Keep the drawer open: Escape here only drops the edit.
            event.preventDefault()
            event.stopPropagation()
            const box = event.currentTarget
            setCancelled(true)
            setDraft(value)
            // Blur after the re-render, so the blur sees the cancel and saves nothing.
            requestAnimationFrame(() => box.blur())
          }
          if (
            event.key === 'Enter' &&
            (!multiline || event.metaKey || event.ctrlKey)
          ) {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }}
        className={cn(
          'min-h-0 resize-none px-2 py-1.5',
          variant === 'heading' && 'text-lg leading-snug font-semibold md:text-lg',
        )}
      />
      {multiline && focused ? (
        // A touch screen has neither key, and the field saves when it loses focus.
        <p className="px-2 text-xs text-muted-foreground pointer-coarse:hidden">
          Ctrl or ⌘ + Enter to save · Esc to cancel
        </p>
      ) : null}
    </div>
  )
}

/** One choice from the field's own list, shown with its colour, saving on pick. */
export function InlineSelect({
  value,
  choices,
  onChange,
  placeholder,
  noneLabel,
  disabled,
  className,
  'aria-label': ariaLabel,
}: {
  value: string | null
  choices: Choice[]
  onChange: (next: Choice | null) => void
  placeholder: string
  /** Offer a way back to no value, under this label. */
  noneLabel?: string
  disabled?: boolean
  className?: string
  'aria-label': string
}) {
  const current = choices.find((choice) => choice.id === value) ?? null
  const none: Choice = { id: NONE, label: noneLabel ?? '' }
  const items = noneLabel === undefined ? choices : [none, ...choices]

  return (
    <div data-kit="inline-select" className={cn(inlineEdit, className)}>
      <Combobox
        items={items}
        value={current ?? (noneLabel === undefined ? null : none)}
        disabled={disabled}
        itemToStringLabel={(item: Choice) => item.label}
        isItemEqualToValue={(a: Choice, b: Choice) => a.id === b.id}
        onValueChange={(next: Choice | null) => {
          const picked = next === null || next.id === NONE ? null : next
          if ((picked?.id ?? null) === (current?.id ?? null)) return
          onChange(picked)
        }}
      >
        <ComboboxPrimitive.Trigger
          aria-label={ariaLabel}
          render={<Button variant="outline" className={fill} />}
        >
          {current === null ? null : <ChoiceDot color={current.color} />}
          <span
            className={cn(
              'flex-1 truncate text-left',
              current === null && 'text-muted-foreground',
            )}
          >
            {current?.label ?? placeholder}
          </span>
          <ChevronDown className="text-muted-foreground" />
        </ComboboxPrimitive.Trigger>
        <ChoicePopup<Choice>>
          {(item) =>
            item.id === NONE ? (
              <span className="truncate text-muted-foreground">
                {item.label}
              </span>
            ) : (
              <>
                <ChoiceDot color={item.color} />
                <span className="truncate">{item.label}</span>
              </>
            )
          }
        </ChoicePopup>
      </Combobox>
    </div>
  )
}

/**
 * A linked record, a person or a project, picked from a searchable list that opens on click. The
 * first entry clears the link.
 */
export function InlineLink({
  value,
  options,
  onChange,
  placeholder,
  noneLabel,
  searchPlaceholder,
  person = false,
  disabled,
  className,
  'aria-label': ariaLabel,
}: {
  value: Choice | null
  options: Choice[]
  onChange: (next: Choice | null) => void
  placeholder: string
  noneLabel: string
  searchPlaceholder: string
  /** The rows are people: each shows with their initials. */
  person?: boolean
  disabled?: boolean
  className?: string
  'aria-label': string
}) {
  const none: Choice = { id: NONE, label: noneLabel }
  const items = [none, ...options]
  const face = (item: Choice) =>
    person ? (
      <Person name={item.label || 'Untitled'} />
    ) : (
      <span className="truncate">{item.label || 'Untitled'}</span>
    )

  return (
    <div data-kit="inline-link" className={cn(inlineEdit, className)}>
      <ComboboxPrimitive.Root
        items={items}
        value={value ?? none}
        disabled={disabled}
        itemToStringLabel={(item: Choice) => item.label}
        isItemEqualToValue={(a: Choice, b: Choice) => a.id === b.id}
        onValueChange={(next: Choice | null) => {
          const picked = next === null || next.id === NONE ? null : next
          if ((picked?.id ?? null) === (value?.id ?? null)) return
          onChange(picked)
        }}
      >
        <ComboboxPrimitive.Trigger
          aria-label={ariaLabel}
          render={<Button variant="ghost" className={fill} />}
        >
          {value === null ? (
            <span className="truncate text-muted-foreground">
              {placeholder}
            </span>
          ) : (
            face(value)
          )}
        </ComboboxPrimitive.Trigger>
        <ComboboxContent className="w-64">
          <ComboboxInput showTrigger={false} placeholder={searchPlaceholder} />
          <ComboboxEmpty>No matches</ComboboxEmpty>
          <ComboboxList>
            {(item: Choice) => (
              <ComboboxItem key={item.id} value={item}>
                {item.id === NONE ? (
                  <span className="text-muted-foreground">{item.label}</span>
                ) : (
                  face(item)
                )}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </ComboboxPrimitive.Root>
    </div>
  )
}

/** A calendar day ('yyyy-MM-dd') picked from a calendar, with Today and Clear shortcuts. */
export function InlineDate({
  value,
  onChange,
  placeholder,
  disabled,
  className,
  'aria-label': ariaLabel,
}: {
  value: string | null
  onChange: (next: string | null) => void
  placeholder: string
  disabled?: boolean
  className?: string
  'aria-label': string
}) {
  const [open, setOpen] = useState(false)
  const formatting = useFormatting()
  const selected = value === null ? undefined : parseISO(value)

  function pick(next: string | null) {
    setOpen(false)
    if (next !== value) onChange(next)
  }

  return (
    <div data-kit="inline-date" className={cn(inlineEdit, className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              disabled={disabled}
              aria-label={ariaLabel}
              className={fill}
            />
          }
        >
          <CalendarIcon className="text-muted-foreground" />
          {value === null ? (
            <span className="text-muted-foreground">{placeholder}</span>
          ) : (
            <span className="truncate">
              <FormattedDate value={value} dateStyle="medium" />
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-auto" align="start">
          <Calendar
            mode="single"
            weekStartsOn={weekStartOf(formatting)}
            formatters={calendarNames(formatting.dateLocale)}
            selected={selected}
            defaultMonth={selected}
            onSelect={(day) =>
              pick(day === undefined ? null : format(day, 'yyyy-MM-dd'))
            }
          />
          <div className="flex items-center justify-between gap-2 border-t p-2">
            <Button
              variant="ghost"
              size="sm"
              // Today in the app's time zone, the day the app shows as today.
              onClick={() => pick(todayIn(formatting.timeZone).day)}
            >
              Today
            </Button>
            {value === null ? null : (
              <Button variant="ghost" size="sm" onClick={() => pick(null)}>
                Clear
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

/**
 * Whether the record's latest change is being written, has landed, or failed. It keeps its width while
 * idle, so the header does not reflow when a word appears.
 */
export function SaveIndicator({
  state,
  className,
}: {
  state: 'idle' | 'saving' | 'saved' | 'error'
  className?: string
}) {
  return (
    <span
      data-kit="save-indicator"
      role="status"
      className={cn(
        'flex min-w-16 items-center justify-end gap-1 text-xs',
        state === 'error' ? 'text-destructive' : 'text-muted-foreground',
        className,
      )}
    >
      {state === 'idle' ? null : state === 'saving' ? (
        <>
          <Spinner className="size-3" />
          Saving…
        </>
      ) : state === 'saved' ? (
        <>
          <Check className="size-3" />
          Saved
        </>
      ) : (
        'Not saved'
      )}
    </span>
  )
}

/**
 * The saves a drawer makes one field at a time: which field is writing, the message under the one whose
 * last write failed, and for a moment the one whose write just landed. `commit` is one optimistic save:
 * show the new value, write it, and put the old one back when the write fails. It answers true only when
 * the write landed, so a caller holding a saved copy knows to move it. `check` can refuse a value
 * before the write, and names the problem it shows.
 *
 * `onSaved` fires before the write, and again with the old value when it fails, so a page's rows move
 * with the drawer. The patch is built by a callback, so it is typed against the entity's own Patch at
 * the call site. A delete sets `pending` to 'delete', which the indicator does not read as a save.
 */
export function useFieldSaves<Patch>(onSaved: (patch: Patch) => void) {
  const [pending, setPending] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [savedKey, setSavedKey] = useState<string | null>(null)

  useEffect(() => {
    if (savedKey === null) return
    const timer = setTimeout(() => setSavedKey(null), 1500)
    return () => clearTimeout(timer)
  }, [savedKey])

  async function commit<T>(
    key: string,
    previous: T,
    next: T,
    apply: (value: T) => void,
    patch: (value: T) => Patch,
    write: (value: T) => Promise<unknown>,
    message: string,
    check?: (value: T) => string | undefined,
  ): Promise<boolean> {
    const clear = () =>
      setErrors((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([field]) => field !== key),
        ),
      )
    // Back to the saved value, as after a refused one: nothing to write and no problem left.
    if (next === previous) {
      apply(next)
      clear()
      return false
    }
    // A refused value is shown with its problem but not written. It goes into the state, so a return
    // to the saved value is a change the control reports, and that clears the problem.
    const problem = check?.(next)
    if (problem !== undefined) {
      apply(next)
      setErrors((current) => ({ ...current, [key]: problem }))
      return false
    }
    apply(next)
    setPending(key)
    clear()
    onSaved(patch(next))
    try {
      await write(next)
      setSavedKey(key)
      return true
    } catch {
      apply(previous)
      onSaved(patch(previous))
      setErrors((current) => ({ ...current, [key]: message }))
      return false
    } finally {
      setPending(null)
    }
  }

  const indicator: 'idle' | 'saving' | 'saved' | 'error' =
    pending !== null && pending !== 'delete'
      ? 'saving'
      : Object.keys(errors).length > 0
        ? 'error'
        : savedKey !== null
          ? 'saved'
          : 'idle'

  return { pending, setPending, errors, commit, indicator }
}
