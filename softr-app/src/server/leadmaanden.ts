import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, idsOf, linksOf, numberOf } from '#/lib/field-values.ts'

/**
 * The leadmaanden table as the app reads it: its query, the server functions every view calls, and the
 * one row shape they all hold a leadmaand in. The rows come from FITLY OS, refreshed by a sync, so the
 * app only reads them: there is no create, update or delete here.
 */

export const FIELDS = {
  title: { name: 'Naam', id: 'X7sfj' } as const,
}

/** Rows per page of a list. */
export const PAGE_SIZE = 50

export const itemsQuery = defineQuery({
  id: 'readLeadmaanden',
  datasourceId: '0e411d10-8559-4751-bfc3-0273e060a207',
  fields: {
    Naam: 'X7sfj',
    Created: 'VsyQ7',
    klant: 'jbffU',
    maand: 'iYuHD',
    spend: 'mc0cn',
    leads: 'CJ8ws',
    intakes: 'KL9dd',
    shows: 'bIjUS',
    klanten: 'XMxKM',
    kostenPerKlant: 'SZhuB',
    lopendeMaand: 'VdVI3',
    sleutel: 'w6sds',
    created: 'VsyQ7',
    lastModified: 'HTrBl',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

/** What each control picks from, by field. */
export type Options = Record<
  string,
  Array<{ id: string; label: string; color?: string | null }> | undefined
>

/** The rows Klant can be filtered on. */
const klantOptionsQuery = defineQuery({
  id: 'readLeadmaandenKlantOptions',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  fields: {
    Label: 'UwxjZ',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

/** The clients, read live beside the rows. */
export const loadOptions = createServerFn().handler(
  async (): Promise<Options> => {
    const klant = await ds
      .options(klantOptionsQuery, { label: 'Label', limit: 200 })
      .then((page) => page.options)
    return { klant }
  },
)

/** What the list reads with: each of its search params and where to start. */
export const ListFilters = z.object({
  q: z.string().optional(),
  sort: z.string().optional(),
  dir: z.enum(['asc', 'desc']).optional(),
  klant: z.string().optional(),
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
})

/** One page of leadmaanden, filtered and sorted as the list's search params say; the latest month first by default. */
export const listItems = createServerFn()
  .validator(ListFilters)
  .handler(async (call) => {
    const { data } = call
    let list = ds
      .list(itemsQuery)
      .limit(PAGE_SIZE)
      .offset(data.offset ?? null)
    const search = data.q
    if (search !== undefined && search !== '') {
      list = list.where((q) => q[FIELDS.title.name].contains(search))
    }
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where((q) => q['klant'].isOneOf(klantIds))
    }
    if (data.sort !== undefined) {
      const { sort, dir } = data
      list = list.orderBy((q) => {
        // A stale URL can name a field the query no longer has, so the lookup is one that can miss.
        const field = (q as Partial<typeof q>)[sort as keyof typeof q]
        if (!field) return q['maand'].desc
        return dir === 'asc' ? field.asc : field.desc
      })
    }
    list = list.orderBy((q) => q['maand'].desc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/** One leadmaand by its id, or null when there is none. */
export const loadRecord = createServerFn()
  .validator(z.object({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    return await ds.get(itemsQuery, { id: data.recordId })
  })

/** A leadmaand as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A leadmaand as every view holds it: an empty number is null (unknown), never 0. */
export type Row = {
  id: string
  title: string
  klant: { id: string; label: string } | null
  maand: string | null
  spend: number | null
  leads: number | null
  intakes: number | null
  shows: number | null
  klanten: number | null
  kostenPerKlant: number | null
  /** Klanten / Leads in percentage points; null when either is unknown or Leads is 0. */
  leadNaarKlant: number | null
  lopendeMaand: boolean
  lastModified: string | null
}

/** Lead to klant, in percentage points: only when both numbers are known and there are leads. */
export function leadNaarKlant(
  klanten: number | null,
  leads: number | null,
): number | null {
  if (klanten === null || leads === null || leads <= 0) return null
  return (klanten / leads) * 100
}

/** A leadmaand as read, as a row. */
export function toRow(record: Loaded): Row {
  const klanten = numberOf(record.fields['klanten'])
  const leads = numberOf(record.fields['leads'])
  return {
    id: record.id,
    title: fieldText(record.fields[FIELDS.title.name]),
    klant: linksOf(record.fields['klant'])[0] ?? null,
    maand: dateText(record.fields['maand']),
    spend: numberOf(record.fields['spend']),
    leads,
    intakes: numberOf(record.fields['intakes']),
    shows: numberOf(record.fields['shows']),
    klanten,
    kostenPerKlant: numberOf(record.fields['kostenPerKlant']),
    leadNaarKlant: leadNaarKlant(klanten, leads),
    lopendeMaand: record.fields['lopendeMaand'] === true,
    lastModified: dateText(record.fields['lastModified']),
  }
}
