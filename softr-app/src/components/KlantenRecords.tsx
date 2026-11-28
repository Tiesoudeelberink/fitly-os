import { useState } from 'react'
import { defineVisibility, isAuthorized, useCurrentUser } from '@softr/sdk'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText } from '#/lib/field-values.ts'
import { FIELDS, createMutation, itemsQuery, loadOptions } from '#/server/klanten.ts'
import type { Loaded, Options } from '#/server/klanten.ts'
import { KlantenCreateDialog } from '#/components/KlantenCreateDialog.tsx'
import type { DialogDefaults } from '#/components/KlantenCreateDialog.tsx'
// With a self-link the drawer imports this file back. The cycle resolves only while both exports are
// function declarations and no module-level code reads the other.
import { KlantenRecordDrawer } from '#/components/KlantenDrawer.tsx'
import { RelatedRecords, useLoaded } from '#/components/kit/related.tsx'
import type { RelatedRecord } from '#/components/kit/related.tsx'
import { lastChoice } from '#/lib/status.ts'

/**
 * The klanten that belong to a record of another entity, as a section under that record's fields in
 * its drawer or on its page: each row its key, its status and its text, opening in the klanten
 * drawer over that view. Where the klanten dialog takes the link, an Add opens it with the link back
 * filled in.
 *
 * Written once, beside the drawer and the dialog it mounts. A view over another entity imports it and
 * names the link it reads the klanten through, so every section over this table is this component.
 */

/** A klanten as the module reads it: what a row's facts are read from. */
type Fields = Loaded['fields']

/** A link as the Add dialog takes it: the record the section is under. */
type Link = { id: string; label: string }

/** What a section needs of the link it reads through: what Add fills in, and the one other record a row names. */
type Section = {
  defaults?: (link: Link) => DialogDefaults
  who: (fields: Fields) => string
  /** True when `who` names a person, shown as initials. */
  person: boolean
}

/** Each link a klanten holds into another entity, under its field name. */
const LINKS = {
  mediaBuyer: { defaults: link => ({ mediaBuyer: link }), who: () => '', person: false },
  resultaten: { defaults: link => ({ resultaten: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
  creatives: { defaults: link => ({ creatives: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
  leadmaanden: { defaults: link => ({ leadmaanden: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
  taken: { defaults: link => ({ taken: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
  logboek: { defaults: link => ({ logboek: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
  klantupdates: { defaults: link => ({ klantupdates: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
  content: { defaults: link => ({ content: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
  learnings: { defaults: link => ({ learnings: [link] }), who: fields => fieldText(fields['mediaBuyer']), person: true },
} satisfies Record<string, Section>

/** The name of the link a section reads the klanten through. */
type Via = keyof typeof LINKS

/** The klanten linked to one record through `via`, in their choices' order, the earliest first. */
const listLinkedItems = createServerFn()
  .validator(
    z.object({
      recordId: z.string(),
      via: z.custom<Via>(value => typeof value === 'string' && Object.hasOwn(LINKS, value)),
    }),
  )
  .handler(async call => {
    const { data } = call
    const { via } = data
    const link: Section = LINKS[via]
    const status = FIELDS.status
    // isOneOf, not is: on a link to many records `is` takes the whole set.
    const list = ds.list(itemsQuery).where(q => q[via].isOneOf([data.recordId])).limit(100)
    const ordered = list.orderBy(q => q['Created'].asc)
    const [{ records }, choices] = await Promise.all([ordered, status ? ds.choices(itemsQuery, status.name) : []])
    const rows = records.map((record): RelatedRecord & { rank: number } => {
      const label = status ? fieldText(record.fields[status.name]) : ''
      const rank = choices.findIndex(choice => choice.label === label)
      const done = label !== '' && label === lastChoice(choices)?.label
      const when = dateText(record.fields['contractStart'])
      const overdue = false
      return {
        id: record.id,
        key: FIELDS.recordKey ? fieldText(record.fields[FIELDS.recordKey.name]) : '',
        text: fieldText(record.fields[FIELDS.title.name]),
        status: label,
        statusColor: choices[rank]?.color ?? null,
        done,
        rank,
        when,
        overdue,
        who: link.who(record.fields),
      }
    })
    // In the choices' order, the earliest first, so the rows read as the work does.
    return rows.sort((a, b) => a.rank - b.rank)
  })

/** The klanten of one record, under its fields: each opens in its drawer over that view. */
export function KlantenRecords({ recordId, title, via }: { recordId: string; title: string; via: Via }) {
  const link: Section = LINKS[via]
  const load = useServerFn(listLinkedItems)
  const loadPickerRows = useServerFn(loadOptions)
  // The section is for whoever the module's read is for, and Add for whoever its create is for. A view of
  // another entity mounts it for its own visitors, who may be neither.
  const user = useCurrentUser()
  const reads = isAuthorized(defineVisibility(itemsQuery.permissions), { user })
  const adds = reads && isAuthorized(defineVisibility(createMutation.permissions), { user })
  const rows = useLoaded<RelatedRecord[]>(() => (reads ? load({ data: { recordId, via } }) : Promise.resolve([])), recordId, [], 'Could not load the klanten')
  /** The rows the dialog's pickers choose from, read once. */
  const options = useLoaded<Options>(() => (adds && link.defaults ? loadPickerRows() : Promise.resolve({})), '', {})
  /** The klanten open in its drawer, over the view. */
  const [open, setOpen] = useState<string | null>(null)
  if (!reads) return null
  return (
    <>
      <RelatedRecords
        label="Klanten"
        plural="klanten"
        rows={rows.value}
        loading={rows.loading}
        tabs={FIELDS.status !== null}
        person={link.person}
        action={
          adds && link.defaults && (
            <KlantenCreateDialog
              options={options.value}
              defaults={link.defaults({ id: recordId, label: title })}
              trigger="secondary"
              onCreated={rows.reload}
            />
          )
        }
        onOpen={setOpen}
      />
      <KlantenRecordDrawer
        recordId={open}
        onClose={changed => {
          setOpen(null)
          if (changed) rows.reload()
        }}
      />
    </>
  )
}
