import { useEffect, useEffectEvent, useState } from 'react'
import type { ReactNode } from 'react'
import { FormattedDate } from '@softr/sdk'
import { toast } from 'sonner'
import { Person } from '#/components/kit/person.tsx'
import { Button } from '#/components/ui/button.tsx'
import { Card, CardContent } from '#/components/ui/card.tsx'
import { Item } from '#/components/ui/item.tsx'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '#/components/ui/tabs.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { cn } from '#/lib/utils.ts'

/**
 * The sections under a record for the rows of another table that link to it: records of their own, each
 * opening in its entity's drawer, or a thread of signed notes. The view declares the query and the
 * server function that reads the rows; these draw them.
 */

/**
 * A value a server function reads for a key, such as a record id: read on mount and whenever the key
 * changes, and again on `reload`, keeping the last value while the next one comes. The loader is an
 * effect event, so an inline closure needs no memo.
 */
export function useLoaded<T>(
  load: () => Promise<T>,
  key: string,
  initial: T,
  error?: string,
): { value: T; loading: boolean; reload: () => void } {
  const read = useEffectEvent(load)
  const [value, setValue] = useState(initial)
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    void read()
      .then((next) => {
        if (active) setValue(next)
      })
      .catch(() => {
        if (active && error !== undefined) toast.error(error)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [key, version, error])

  return {
    value,
    loading,
    reload: () => setVersion((current) => current + 1),
  }
}

function SectionHeading({
  label,
  count,
  action,
}: {
  label: string
  count: number
  action?: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
        {count > 0 ? ` · ${count}` : ''}
      </p>
      {action}
    </div>
  )
}

function Placeholder({ rows, height }: { rows: number; height: string }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }, (_, row) => (
        <Skeleton key={row} className={height} />
      ))}
    </div>
  )
}

/** One related record as its section shows it: its status with the colour the field gives it now, done on the last choice. */
export type RelatedRecord = {
  id: string
  key: string
  text: string
  status: string
  statusColor: string | null
  done: boolean
  when: string | null
  overdue: boolean
  who: string
}

/** One record on one line: its key, its status as a dot, its text, then its date and who it names. */
function RecordRow({
  row,
  person,
  onOpen,
}: {
  row: RelatedRecord
  person: boolean
  onOpen: () => void
}) {
  return (
    <li>
      <Item
        variant="outline"
        size="sm"
        className="flex-nowrap text-left"
        render={<button type="button" />}
        onClick={onOpen}
      >
        {row.key === '' ? null : (
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {row.key}
          </span>
        )}
        {row.statusColor === null ? null : (
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: row.statusColor }}
            title={row.status}
          />
        )}
        <span className="min-w-0 flex-1 truncate font-medium">
          {row.text === '' ? 'Zonder naam' : row.text}
        </span>
        {row.when === null ? null : (
          <span
            className={
              row.overdue
                ? 'shrink-0 text-xs font-medium text-destructive'
                : 'shrink-0 text-xs text-muted-foreground'
            }
          >
            <FormattedDate value={row.when} dateStyle="medium" />
          </span>
        )}
        {row.who === '' ? null : person ? (
          <Person name={row.who} compact />
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground">
            {row.who}
          </span>
        )}
      </Item>
    </li>
  )
}

/**
 * The rows of another table that link to this record, each opening where `onOpen` says, with the
 * section's own action beside its heading. With `tabs`, the rows split into Open and Done.
 */
export function RelatedRecords({
  label,
  plural,
  rows,
  loading,
  tabs = false,
  person = false,
  action,
  onOpen,
  className,
}: {
  label: string
  /** The rows' noun in the plural, for the empty line: 'bugs'. */
  plural: string
  rows: RelatedRecord[]
  loading: boolean
  /** True when the rows have a status, so Open and Done are tabs. */
  tabs?: boolean
  /** True when a row's `who` is a person, shown as initials. */
  person?: boolean
  action?: ReactNode
  onOpen: (id: string) => void
  className?: string
}) {
  const list = (shown: RelatedRecord[], empty: string) =>
    shown.length === 0 ? (
      <p className="px-1 py-2 text-sm text-muted-foreground">{empty}</p>
    ) : (
      // Rows open a drawer, so they read as clickable. The look sits on this list, not on Item,
      // so the theme can override it through [data-kit=related-records].
      <ul className="space-y-1 [&_[data-slot=item]:hover]:bg-muted">
        {shown.map((row) => (
          <RecordRow
            key={row.id}
            row={row}
            person={person}
            onOpen={() => onOpen(row.id)}
          />
        ))}
      </ul>
    )
  return (
    <section
      data-kit="related-records"
      className={cn('mt-6 space-y-3 border-t pt-6', className)}
    >
      <SectionHeading label={label} count={rows.length} action={action} />
      {loading ? (
        <Placeholder rows={3} height="h-9" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nog niets ({plural}).</p>
      ) : tabs ? (
        <Tabs defaultValue="open">
          <TabsList>
            <TabsTrigger value="open">
              Lopend · {rows.filter((row) => !row.done).length}
            </TabsTrigger>
            <TabsTrigger value="done">
              Afgerond · {rows.filter((row) => row.done).length}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="open">
            {list(
              rows.filter((row) => !row.done),
              'Niets lopend.',
            )}
          </TabsContent>
          <TabsContent value="done">
            {list(
              rows.filter((row) => row.done),
              'Nog niets afgerond.',
            )}
          </TabsContent>
        </Tabs>
      ) : (
        list(rows, `Nog niets (${plural}).`)
      )}
    </section>
  )
}

/** One note in a thread: who wrote it, when, and the text. */
export type ThreadRow = {
  id: string
  text: string
  author: string
  created: string | null
}

/** A thread of notes, oldest first, and the box that adds one on Ctrl or ⌘ + Enter. */
export function RelatedThread({
  label,
  noun,
  rows,
  loading,
  canAdd = true,
  onAdd,
  className,
}: {
  label: string
  /** The rows' noun: 'comment'. */
  noun: string
  rows: ThreadRow[]
  loading: boolean
  /** False hides the box, for a visitor who may not write. */
  canAdd?: boolean
  onAdd: (text: string) => Promise<void>
  className?: string
}) {
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)

  async function post() {
    const text = draft.trim()
    if (text === '') return
    setPosting(true)
    try {
      await onAdd(text)
      setDraft('')
    } catch {
      toast.error(`Toevoegen lukte niet (${noun})`)
    } finally {
      setPosting(false)
    }
  }

  return (
    <section
      data-kit="related-thread"
      className={cn('mt-6 space-y-3 border-t pt-6', className)}
    >
      <SectionHeading label={label} count={rows.length} />
      {loading ? (
        <Placeholder rows={2} height="h-20" />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nog niets geschreven.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id}>
              <Card size="sm">
                <CardContent>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {row.author || 'Onbekend'}
                    </span>
                    <span>
                      {row.created === null ? (
                        ''
                      ) : (
                        <FormattedDate
                          value={row.created}
                          time
                          dateStyle="medium"
                        />
                      )}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{row.text}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault()
            void post()
          }}
        >
          <Textarea
            aria-label="Schrijf een bericht"
            value={draft}
            rows={3}
            placeholder="Schrijf een bericht"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault()
                void post()
              }
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Ctrl of ⌘ + Enter om te versturen
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={posting || draft.trim() === ''}
            >
              {posting ? 'Bezig…' : 'Toevoegen'}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
