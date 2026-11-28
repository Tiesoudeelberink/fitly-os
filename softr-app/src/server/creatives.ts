import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import {
  dateText,
  idsOf,
  linkId,
  linksOf,
  numberOf,
} from '#/lib/field-values.ts'

/**
 * The creatives table as the app reads it. The data comes from FITLY OS (Meta + GoHighLevel via the
 * Meta ad id), so this module has no create, update or delete: the app only reads.
 */

export const FIELDS = {
  title: { name: 'Naam', id: 'biwAY' } as const,
  recordKey: null as { name: never; id: never } | null,
  recordCreated: { name: 'Created', id: 'ERo9D' } as {
    name: 'Created'
    id: 'ERo9D'
  } | null,
  status: { name: 'Status', id: 'IR0gW' } as {
    name: 'Status'
    id: 'IR0gW'
  } | null,
}

/** Rows per page of a list. */
export const PAGE_SIZE = 50

export const itemsQuery = defineQuery({
  id: 'readCreatives',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  fields: {
    Naam: 'biwAY',
    Created: 'ERo9D',
    Status: 'IR0gW',
    klant: 'GQYcH',
    vorm: 'BQcjc',
    headline: 'ProEG',
    hook: '88UrK',
    tekst: 'UDOxV',
    knop: 'MFXFl',
    bestemming: 'RBhxk',
    campagne: 'tZ7mg',
    gestart: 'XeLSk',
    spend: 'uSkxW',
    metaLeads: 'f3Rnv',
    cPL: 'EEyM2',
    cTR: 'gDGyX',
    gHLLeads: 'JRwbJ',
    intakes: 'brbSX',
    klanten: 'IpTiB',
    kostenPerKlant: '5DA6Z',
    dealwaarde: 'jtPF7',
    getest: 'vuUf2',
    advies: 'FuJ6C',
    adviesReden: '9jHFc',
    metaAdID: 's3aaS',
    created: 'ERo9D',
    lastModified: 'PNOZL',
    logboek: 'IYZCk',
    content: '2MrWL',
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

/** What each filter picks from, by field: the live choices and the rows Klant can point at. */
export type Options = Record<
  string,
  Array<{ id: string; label: string; color?: string | null }> | undefined
>

/** The rows Klant can point at, for the filter. */
const klantOptionsQuery = defineQuery({
  id: 'readCreativesKlantOptions',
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

/** Every list a filter picks from, read at once. */
export const loadOptions = createServerFn().handler(
  async (): Promise<Options> => {
    const lists = {
      status: ds.choices(itemsQuery, 'Status'),
      klant: ds
        .options(klantOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      vorm: ds.choices(itemsQuery, 'vorm'),
      advies: ds.choices(itemsQuery, 'advies'),
    }
    return Object.fromEntries(
      await Promise.all(
        Object.entries(lists).map(
          async ([key, list]) => [key, await list] as const,
        ),
      ),
    )
  },
)

/** What the list reads with: each of its search params and where to start. */
export const ListFilters = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  sort: z.string().optional(),
  dir: z.enum(['asc', 'desc']).optional(),
  klant: z.string().optional(),
  vorm: z.string().optional(),
  advies: z.string().optional(),
  /** Hall of Fame: tested creatives with at least 2 clients, cheapest cost per client first. */
  hof: z.boolean().optional(),
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
})

/** One page of creatives, filtered and sorted as the list's search params say. */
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
    const statusIds = idsOf(data.status)
    if (statusIds.length > 0) {
      list = list.where((q) => q['Status'].isOneOf(statusIds))
    }
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where((q) => q['klant'].isOneOf(klantIds))
    }
    const vormIds = idsOf(data.vorm)
    if (vormIds.length > 0) {
      list = list.where((q) => q['vorm'].isOneOf(vormIds))
    }
    const adviesIds = idsOf(data.advies)
    if (adviesIds.length > 0) {
      list = list.where((q) => q['advies'].isOneOf(adviesIds))
    }
    if (data.hof === true) {
      list = list
        .where((q) => q['getest'].is(true))
        .where((q) => q['klanten'].gte(2))
    }
    if (data.sort !== undefined) {
      const { sort, dir } = data
      list = list.orderBy((q) => {
        // A stale URL can name a field the query no longer has, so the lookup is one that can miss.
        const field = (q as Partial<typeof q>)[sort as keyof typeof q]
        // Unknown field (stale URL): fall back to title sort rather than crashing.
        if (!field)
          return dir === 'desc'
            ? q[FIELDS.title.name].desc
            : q[FIELDS.title.name].asc
        return dir === 'desc' ? field.desc : field.asc
      })
    } else if (data.hof === true) {
      list = list.orderBy((q) => q['kostenPerKlant'].asc)
    }
    list = list.orderBy((q) => q['spend'].desc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/** One creative by its id, or null when there is none. */
export const loadRecord = createServerFn()
  .validator(z.object({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    return await ds.get(itemsQuery, { id: data.recordId })
  })

/** A creative as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A creative as every view holds it. An empty number is null: unknown, never 0. */
export type Row = {
  id: string
  title: string
  status: string | null
  statusLabel: string
  klant: { id: string; label: string } | null
  vorm: { id: string; label: string } | null
  headline: string
  hook: string
  tekst: string
  knop: string
  bestemming: string
  campagne: string
  gestart: string | null
  spend: number | null
  metaLeads: number | null
  cPL: number | null
  cTR: number | null
  gHLLeads: number | null
  intakes: number | null
  klanten: number | null
  kostenPerKlant: number | null
  dealwaarde: number | null
  getest: boolean
  advies: { id: string; label: string } | null
  adviesReden: string
  metaAdID: string
}

/** A creative as read, as a row. */
export function toRow(record: Loaded): Row {
  return {
    id: record.id,
    title: fieldText(record.fields['Naam']),
    status: linkId(record.fields['Status']),
    statusLabel: fieldText(record.fields['Status']),
    klant: linksOf(record.fields['klant'])[0] ?? null,
    vorm: linksOf(record.fields['vorm'])[0] ?? null,
    headline: fieldText(record.fields['headline']),
    hook: fieldText(record.fields['hook']),
    tekst: fieldText(record.fields['tekst']),
    knop: fieldText(record.fields['knop']),
    bestemming: fieldText(record.fields['bestemming']),
    campagne: fieldText(record.fields['campagne']),
    gestart: dateText(record.fields['gestart']),
    spend: numberOf(record.fields['spend']),
    metaLeads: numberOf(record.fields['metaLeads']),
    cPL: numberOf(record.fields['cPL']),
    cTR: numberOf(record.fields['cTR']),
    gHLLeads: numberOf(record.fields['gHLLeads']),
    intakes: numberOf(record.fields['intakes']),
    klanten: numberOf(record.fields['klanten']),
    kostenPerKlant: numberOf(record.fields['kostenPerKlant']),
    dealwaarde: numberOf(record.fields['dealwaarde']),
    getest: record.fields['getest'] === true,
    advies: linksOf(record.fields['advies'])[0] ?? null,
    adviesReden: fieldText(record.fields['adviesReden']),
    metaAdID: fieldText(record.fields['metaAdID']),
  }
}
