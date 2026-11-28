import { useState } from 'react'
import { defineVisibility, isAuthorized, useCurrentUser } from '@softr/sdk'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText } from '#/lib/field-values.ts'
import { FIELDS, itemsQuery } from '#/server/creatives.ts'
import type { Loaded } from '#/server/creatives.ts'
// With a self-link the drawer imports this file back. The cycle resolves only while both exports are
// function declarations and no module-level code reads the other.
import { CreativesRecordDrawer } from '#/components/CreativesDrawer.tsx'
import { RelatedRecords, useLoaded } from '#/components/kit/related.tsx'
import type { RelatedRecord } from '#/components/kit/related.tsx'
import { lastChoice } from '#/lib/status.ts'

/**
 * The creatives that belong to a record of another entity, as a section under that record's fields in
 * its drawer or on its page: each row its key, its status and its text, opening in the creative
 * drawer over that view. Where the creative dialog takes the link, an Add opens it with the link back
 * filled in.
 *
 * Written once, beside the drawer and the dialog it mounts. A view over another entity imports it and
 * names the link it reads the creatives through, so every section over this table is this component.
 */

/** A creative as the module reads it: what a row's facts are read from. */
type Fields = Loaded['fields']

/** What a section needs of the link it reads through: the one other record a row names. */
type Section = {
  who: (fields: Fields) => string
  /** True when `who` names a person, shown as initials. */
  person: boolean
}

/** Each link a creative holds into another entity, under its field name. */
const LINKS = {
  klant: { who: () => '', person: false },
  logboek: { who: (fields) => fieldText(fields['klant']), person: false },
  content: { who: (fields) => fieldText(fields['klant']), person: false },
} satisfies Record<string, Section>

/** The name of the link a section reads the creatives through. */
type Via = keyof typeof LINKS

/** The creatives linked to one record through `via`, in their choices' order, the earliest first. */
const listLinkedItems = createServerFn()
  .validator(
    z.object({
      recordId: z.string(),
      via: z.custom<Via>(
        (value) => typeof value === 'string' && Object.hasOwn(LINKS, value),
      ),
    }),
  )
  .handler(async (call) => {
    const { data } = call
    const { via } = data
    const link: Section = LINKS[via]
    const status = FIELDS.status
    // isOneOf, not is: on a link to many records `is` takes the whole set.
    const list = ds
      .list(itemsQuery)
      .where((q) => q[via].isOneOf([data.recordId]))
      .limit(100)
    const ordered = list.orderBy((q) => q['Created'].asc)
    const [{ records }, choices] = await Promise.all([
      ordered,
      status ? ds.choices(itemsQuery, status.name) : [],
    ])
    const rows = records.map((record): RelatedRecord & { rank: number } => {
      const label = status ? fieldText(record.fields[status.name]) : ''
      const rank = choices.findIndex((choice) => choice.label === label)
      const done = label !== '' && label === lastChoice(choices)?.label
      const when = dateText(record.fields['gestart'])
      const overdue = false
      return {
        id: record.id,
        key: FIELDS.recordKey
          ? fieldText(record.fields[FIELDS.recordKey.name])
          : '',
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

/** The creatives of one record, under its fields: each opens in its drawer over that view. */
export function CreativesRecords({
  recordId,
  via,
}: {
  recordId: string
  title?: string
  via: Via
}) {
  const load = useServerFn(listLinkedItems)
  // The section is for whoever the module's read is for.
  const user = useCurrentUser()
  const reads = isAuthorized(defineVisibility(itemsQuery.permissions), { user })
  const rows = useLoaded<RelatedRecord[]>(
    () => (reads ? load({ data: { recordId, via } }) : Promise.resolve([])),
    recordId,
    [],
    'Could not load the creatives',
  )
  /** The creative open in its drawer, over the view. */
  const [open, setOpen] = useState<string | null>(null)
  if (!reads) return null
  return (
    <>
      <RelatedRecords
        label="Creatives"
        plural="creatives"
        rows={rows.value}
        loading={rows.loading}
        tabs={FIELDS.status !== null}
        person={LINKS[via].person}
        onOpen={setOpen}
      />
      <CreativesRecordDrawer
        recordId={open}
        onClose={(changed) => {
          setOpen(null)
          if (changed) rows.reload()
        }}
      />
    </>
  )
}
