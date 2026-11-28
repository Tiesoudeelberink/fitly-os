import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, idsOf, linksOf, numberOf } from '#/lib/field-values.ts'

/**
 * The resultaten table as the app reads it: its fields, its query, the server functions every view
 * calls, and the one row shape they all hold a resultaten in. The rows come from FITLY OS, refreshed by
 * a sync, so the app only reads them: there is no create, update or delete here.
 */

export const FIELDS = {
  title: { name: 'Naam', id: 'ZpawE' } as const,
}

/** Rows per page of a list. */
export const PAGE_SIZE = 50

export const itemsQuery = defineQuery({
  id: 'readResultaten',
  datasourceId: '43ada7e5-703b-4544-82e8-c5c879acba78',
  fields: {
    Naam: 'ZpawE',
    Created: 'zONLv',
    klant: 'uehra',
    periode: '8g7HA',
    van: 'cAdj3',
    totEnMet: 'MtWEi',
    spend: 'NOsxl',
    metaLeads: 'JtLw4',
    cPL: 'l0Fp6',
    cTR: 'hxClm',
    gHLLeads: '0uW0V',
    intakes: 'KiWLo',
    shows: 'fLVUe',
    noShows: 'SJGpU',
    klanten: 'vzV7M',
    kostenPerKlant: 'p1NLH',
    leadNaarKlant: 'OSoFY',
    dealwaarde: 'hjCT9',
    klantenZonderDealwaarde: '560I8',
    openLeads: 'aSSzB',
    actieveAds: 'NqTQy',
    bron: 'PzRBT',
    sleutel: 'T9PXo',
    created: 'zONLv',
    lastModified: 'h0m6N',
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
  id: 'readResultatenKlantOptions',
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

/** The period choices and the clients, read live beside the rows. */
export const loadOptions = createServerFn().handler(
  async (): Promise<Options> => {
    const lists = {
      klant: ds
        .options(klantOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      periode: ds.choices(itemsQuery, 'periode'),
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

/** The URL's readable name for a period: "30 dagen" is "30-dagen". */
export function periodeSlug(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, '-')
}

/**
 * The period choice a ?periode= value names: its id or its readable name. A missing or unknown value
 * reads as the default, "30 dagen".
 */
export function resolvePeriode(
  input: string | undefined,
  choices: Options[string],
): string | undefined {
  if (choices === undefined || choices.length === 0) return undefined
  const wanted = input?.split(',')[0]?.trim().toLowerCase()
  const hit = wanted
    ? choices.find(
        (choice) =>
          choice.id.toLowerCase() === wanted ||
          periodeSlug(choice.label) === wanted,
      )
    : undefined
  return (
    hit ??
    choices.find((choice) => choice.label === '30 dagen') ??
    choices[0]
  )?.id
}

/** What the list reads with: each of its search params and where to start. */
export const ListFilters = z.object({
  q: z.string().optional(),
  sort: z.string().optional(),
  dir: z.enum(['asc', 'desc']).optional(),
  periode: z.string().optional(),
  klant: z.string().optional(),
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
})

/** One page of resultaten, filtered and sorted as the list's search params say; Spend, highest first, by default. */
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
    const periodeIds = idsOf(data.periode)
    if (periodeIds.length > 0) {
      list = list.where((q) => q['periode'].isOneOf(periodeIds))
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
        if (!field) return q['spend'].desc
        return dir === 'asc' ? field.asc : field.desc
      })
    }
    list = list.orderBy((q) => q['spend'].desc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/** The totals of one period over every client row, with how many clients are unknown for each. */
export type Totals = {
  rows: number
  spend: number | null
  metaLeads: number | null
  cpl: number | null
  klanten: number | null
  kostenPerKlant: number | null
  /** Clients with no spend or no Meta-leads: left out of the sums, never counted as 0. */
  unknownMeta: number
  /** Clients with no Klanten figure: left out of the sums, never counted as 0. */
  unknownKlanten: number
  /** The latest time a row of this period was written by the sync. */
  lastSync: string | null
}

/**
 * Totals for the chosen period, read over every matching row (not one page). Only known values are
 * summed. CPL is spend / Meta-leads over clients where both are known. Kosten per klant is the spend of
 * clients with a known Klanten figure over their Klanten.
 */
export const loadTotals = createServerFn()
  .validator(
    z.object({
      q: z.string().optional(),
      periode: z.string().optional(),
      klant: z.string().optional(),
    }),
  )
  .handler(async (call): Promise<Totals> => {
    const { data } = call
    let rows = 0
    let spendSum = 0
    let spendCount = 0
    let leadsSum = 0
    let leadsCount = 0
    let bothSpend = 0
    let bothLeads = 0
    let klantenSum = 0
    let klantenCount = 0
    let kpkSpend = 0
    let unknownMeta = 0
    let unknownKlanten = 0
    let lastSync: string | null = null
    let offset: number | string | null = null
    const search = data.q
    const periodeIds = idsOf(data.periode)
    const klantIds = idsOf(data.klant)
    for (let guard = 0; guard < 50; guard += 1) {
      let list = ds.list(itemsQuery).limit(100).offset(offset)
      if (search !== undefined && search !== '') {
        list = list.where((q) => q[FIELDS.title.name].contains(search))
      }
      if (periodeIds.length > 0) {
        list = list.where((q) => q['periode'].isOneOf(periodeIds))
      }
      if (klantIds.length > 0) {
        list = list.where((q) => q['klant'].isOneOf(klantIds))
      }
      const page = await list
      for (const record of page.records) {
        rows += 1
        const spend = numberOf(record.fields['spend'])
        const leads = numberOf(record.fields['metaLeads'])
        const klanten = numberOf(record.fields['klanten'])
        if (spend === null || leads === null) unknownMeta += 1
        if (klanten === null) unknownKlanten += 1
        if (spend !== null) {
          spendSum += spend
          spendCount += 1
        }
        if (leads !== null) {
          leadsSum += leads
          leadsCount += 1
        }
        if (spend !== null && leads !== null) {
          bothSpend += spend
          bothLeads += leads
        }
        if (klanten !== null) {
          klantenSum += klanten
          klantenCount += 1
          if (spend !== null) kpkSpend += spend
        }
        const modified = dateText(record.fields['lastModified'])
        if (modified !== null && (lastSync === null || modified > lastSync))
          lastSync = modified
      }
      if (page.nextOffset === null) break
      offset = page.nextOffset
    }
    return {
      rows,
      spend: spendCount > 0 ? spendSum : null,
      metaLeads: leadsCount > 0 ? leadsSum : null,
      cpl: bothLeads > 0 ? bothSpend / bothLeads : null,
      klanten: klantenCount > 0 ? klantenSum : null,
      kostenPerKlant: klantenSum > 0 ? kpkSpend / klantenSum : null,
      unknownMeta,
      unknownKlanten,
      lastSync,
    }
  })

/** One resultaten by its id, or null when there is none. */
export const loadRecord = createServerFn()
  .validator(z.object({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    return await ds.get(itemsQuery, { id: data.recordId })
  })

/** A resultaten as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A resultaten as every view holds it: an empty number is null (unknown), never 0. */
export type Row = {
  id: string
  title: string
  klant: { id: string; label: string } | null
  periode: { id: string; label: string } | null
  van: string | null
  totEnMet: string | null
  spend: number | null
  metaLeads: number | null
  cPL: number | null
  cTR: number | null
  gHLLeads: number | null
  intakes: number | null
  shows: number | null
  noShows: number | null
  klanten: number | null
  kostenPerKlant: number | null
  leadNaarKlant: number | null
  dealwaarde: number | null
  klantenZonderDealwaarde: number | null
  openLeads: number | null
  actieveAds: number | null
  bron: string
  lastModified: string | null
}

/** A resultaten as read, as a row. */
export function toRow(record: Loaded): Row {
  return {
    id: record.id,
    title: fieldText(record.fields[FIELDS.title.name]),
    klant: linksOf(record.fields['klant'])[0] ?? null,
    periode: linksOf(record.fields['periode'])[0] ?? null,
    van: dateText(record.fields['van']),
    totEnMet: dateText(record.fields['totEnMet']),
    spend: numberOf(record.fields['spend']),
    metaLeads: numberOf(record.fields['metaLeads']),
    cPL: numberOf(record.fields['cPL']),
    cTR: numberOf(record.fields['cTR']),
    gHLLeads: numberOf(record.fields['gHLLeads']),
    intakes: numberOf(record.fields['intakes']),
    shows: numberOf(record.fields['shows']),
    noShows: numberOf(record.fields['noShows']),
    klanten: numberOf(record.fields['klanten']),
    kostenPerKlant: numberOf(record.fields['kostenPerKlant']),
    leadNaarKlant: numberOf(record.fields['leadNaarKlant']),
    dealwaarde: numberOf(record.fields['dealwaarde']),
    klantenZonderDealwaarde: numberOf(record.fields['klantenZonderDealwaarde']),
    openLeads: numberOf(record.fields['openLeads']),
    actieveAds: numberOf(record.fields['actieveAds']),
    bron: fieldText(record.fields['bron']),
    lastModified: dateText(record.fields['lastModified']),
  }
}
