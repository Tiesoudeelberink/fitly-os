import { useState } from 'react'
import { defineVisibility, isAuthorized, useCurrentUser } from '@softr/sdk'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText } from '#/lib/field-values.ts'
import { FIELDS, itemsQuery } from '#/server/leadmaanden.ts'
// With a self-link the drawer imports this file back. The cycle resolves only while both exports are
// function declarations and no module-level code reads the other.
import { LeadmaandenRecordDrawer } from '#/components/LeadmaandenDrawer.tsx'
import { RelatedRecords, useLoaded } from '#/components/kit/related.tsx'
import type { RelatedRecord } from '#/components/kit/related.tsx'

/**
 * The leadmaanden that belong to a record of another entity, as a read-only section under that record's
 * fields: each row opens in the leadmaand drawer over that view. There is no Add, the rows come from
 * the FITLY OS sync.
 */

/** The links a leadmaand holds into another entity, under its field name. */
const LINKS = {
  klant: { who: () => '', person: false },
} satisfies Record<string, { who: () => string; person: boolean }>

/** The name of the link a section reads the leadmaanden through. */
type Via = keyof typeof LINKS

/** The leadmaanden linked to one record through `via`, the latest month first. */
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
    const link = LINKS[via]
    // isOneOf, not is: on a link to many records `is` takes the whole set.
    const { records } = await ds
      .list(itemsQuery)
      .where((q) => q[via].isOneOf([data.recordId]))
      .limit(100)
      .orderBy((q) => q['maand'].desc)
    return records.map((record): RelatedRecord => ({
      id: record.id,
      key: '',
      text: fieldText(record.fields[FIELDS.title.name]),
      status: '',
      statusColor: null,
      done: false,
      when: dateText(record.fields['maand']),
      overdue: false,
      who: link.who(),
    }))
  })

/** The leadmaanden of one record, under its fields: each opens in its drawer over that view. */
export function LeadmaandenRecords({
  recordId,
  via,
}: {
  recordId: string
  title?: string
  via: Via
}) {
  const link = LINKS[via]
  const load = useServerFn(listLinkedItems)
  const reads = isAuthorized(defineVisibility(itemsQuery.permissions), {
    user: useCurrentUser(),
  })
  const rows = useLoaded<RelatedRecord[]>(
    () => (reads ? load({ data: { recordId, via } }) : Promise.resolve([])),
    recordId,
    [],
    'Kon de leadmaanden niet laden',
  )
  /** The leadmaand open in its drawer, over the view. */
  const [open, setOpen] = useState<string | null>(null)
  if (!reads) return null
  return (
    <>
      <RelatedRecords
        label="Leadmaanden"
        plural="leadmaanden"
        rows={rows.value}
        loading={rows.loading}
        tabs={false}
        person={link.person}
        onOpen={setOpen}
      />
      <LeadmaandenRecordDrawer recordId={open} onClose={() => setOpen(null)} />
    </>
  )
}
