import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import {
  dateText,
  idsOf,
  linkId,
  linksOf,
  numberOf,
} from '#/lib/field-values.ts'
import { itemsQuery as resultatenReadQuery } from '#/server/resultaten.ts'

/**
 * The klanten table as the app reads and writes it: its fields, its query and its mutations, the
 * server functions every view calls, and the one row shape they all hold a klanten in. A view
 * imports what it shows from here and declares no query or write of its own, so a field added to
 * klanten is added here first — FIELDS or the extras, the query, the mutations, the validators —
 * and then shown where it belongs.
 *
 * The query also reads the roles a board's card shows: the owner, the due date, the priority, the
 * records it belongs to and the owner's picture. No mutation writes them. Writes are the title, the
 * status and the extras.
 */

export const FIELDS = {
  title: { name: 'Naam', id: 'UwxjZ' } as const,
  recordKey: null as { name: never; id: never } | null,
  recordCreated: { name: 'Created', id: 'v1qPe' } as {
    name: 'Created'
    id: 'v1qPe'
  } | null,
  status: { name: 'Status', id: 'KwdTs' } as {
    name: 'Status'
    id: 'KwdTs'
  } | null,
  start: null as { name: never; id: never } | null,
  owner: null as { name: never; id: never } | null,
  end: null as { name: never; id: never } | null,
  priority: null as { name: never; id: never } | null,
  belongsTo: null as { name: never; id: never } | null,
  ownerPicture: null as { name: never; id: never } | null,
}

/** A web address as typed, trimmed, with https:// in front when it came without a scheme. */
function withScheme(url: string): string {
  const trimmed = url.trim()
  return trimmed === '' || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`
}

/** Rows per page of a list. */
export const PAGE_SIZE = 50

/** Cards per page of one board column: its first read, and each one it asks for as it scrolls. */
export const COLUMN_PAGE_SIZE = 25

export const itemsQuery = defineQuery({
  id: 'readKlanten',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  fields: {
    Naam: 'UwxjZ',
    Created: 'v1qPe',
    Status: 'KwdTs',
    type: 'NMFk5',
    plaats: '1UJMx',
    mediaBuyer: 'LBewe',
    contractStart: 'Sn4OD',
    contractEind: '3RDoy',
    contractwaarde: 'dO0tO',
    adbudget: '5UsMi',
    standaardDealwaarde: 'DiLLY',
    garantie: 'm0pmn',
    aanbod: 'nFnv5',
    verlenging: 'Rv8jL',
    risico: 'Y4Rgy',
    risicoscore: 'HbsON',
    risicoRedenen: 'ULXIJ',
    signalen: 'KCG8J',
    datagaten: 'pPots',
    metaDataTM: 'CzM60',
    gHLDataTM: 'XJJCI',
    notities: 'kUGep',
    driveMap: 'p04PJ',
    fITLYOSID: 'Qi7at',
    created: 'v1qPe',
    lastModified: '3T4q2',
    resultaten: 'uIxMe',
    creatives: 'fB49a',
    leadmaanden: '63VAB',
    taken: 'qo1aU',
    logboek: 'aG9g6',
    klantupdates: 'ltsuA',
    content: 'UrDuo',
    learnings: 'DsnXS',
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

export const createMutation = defineMutation({
  id: 'addKlanten',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  operation: 'create',
  fields: {
    Naam: 'UwxjZ',
    Status: 'KwdTs',
    type: 'NMFk5',
    plaats: '1UJMx',
    mediaBuyer: 'LBewe',
    contractStart: 'Sn4OD',
    contractEind: '3RDoy',
    contractwaarde: 'dO0tO',
    adbudget: '5UsMi',
    standaardDealwaarde: 'DiLLY',
    garantie: 'm0pmn',
    aanbod: 'nFnv5',
    verlenging: 'Rv8jL',
    risico: 'Y4Rgy',
    risicoscore: 'HbsON',
    risicoRedenen: 'ULXIJ',
    signalen: 'KCG8J',
    datagaten: 'pPots',
    metaDataTM: 'CzM60',
    gHLDataTM: 'XJJCI',
    notities: 'kUGep',
    driveMap: 'p04PJ',
    fITLYOSID: 'Qi7at',
    resultaten: 'uIxMe',
    creatives: 'fB49a',
    leadmaanden: '63VAB',
    taken: 'qo1aU',
    logboek: 'aG9g6',
    klantupdates: 'ltsuA',
    content: 'UrDuo',
    learnings: 'DsnXS',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

export const updateMutation = defineMutation({
  id: 'updateKlanten',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  operation: 'update',
  fields: {
    Naam: 'UwxjZ',
    Status: 'KwdTs',
    type: 'NMFk5',
    plaats: '1UJMx',
    mediaBuyer: 'LBewe',
    contractStart: 'Sn4OD',
    contractEind: '3RDoy',
    contractwaarde: 'dO0tO',
    adbudget: '5UsMi',
    standaardDealwaarde: 'DiLLY',
    garantie: 'm0pmn',
    aanbod: 'nFnv5',
    verlenging: 'Rv8jL',
    risico: 'Y4Rgy',
    risicoscore: 'HbsON',
    risicoRedenen: 'ULXIJ',
    signalen: 'KCG8J',
    datagaten: 'pPots',
    metaDataTM: 'CzM60',
    gHLDataTM: 'XJJCI',
    notities: 'kUGep',
    driveMap: 'p04PJ',
    fITLYOSID: 'Qi7at',
    resultaten: 'uIxMe',
    creatives: 'fB49a',
    leadmaanden: '63VAB',
    taken: 'qo1aU',
    logboek: 'aG9g6',
    klantupdates: 'ltsuA',
    content: 'UrDuo',
    learnings: 'DsnXS',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

export const deleteMutation = defineMutation({
  id: 'deleteKlanten',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  operation: 'delete',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

/**
 * What each control picks from, by field: the status's and every SELECT's choices as the field holds them
 * now, and the rows each linked field can point at. Read once by a page and handed to its controls.
 */
export type Options = Record<
  string,
  Array<{ id: string; label: string; color?: string | null }> | undefined
>

/** The rows Media buyer can point at, for the control that sets it. */
const mediaBuyerOptionsQuery = defineQuery({
  id: 'readKlantenMediaBuyerOptions',
  datasourceId: '1fb6ef66-e03f-450f-8f29-993a814256ed',
  fields: {
    Label: 'OjOLC',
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

/** The rows Resultaten can point at, for the control that sets it. */
const resultatenOptionsQuery = defineQuery({
  id: 'readKlantenResultatenOptions',
  datasourceId: '43ada7e5-703b-4544-82e8-c5c879acba78',
  fields: {
    Label: 'ZpawE',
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

/** The rows Creatives can point at, for the control that sets it. */
const creativesOptionsQuery = defineQuery({
  id: 'readKlantenCreativesOptions',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  fields: {
    Label: 'biwAY',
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

/** The rows Leadmaanden can point at, for the control that sets it. */
const leadmaandenOptionsQuery = defineQuery({
  id: 'readKlantenLeadmaandenOptions',
  datasourceId: '0e411d10-8559-4751-bfc3-0273e060a207',
  fields: {
    Label: 'X7sfj',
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

/** The rows Taken can point at, for the control that sets it. */
const takenOptionsQuery = defineQuery({
  id: 'readKlantenTakenOptions',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  fields: {
    Label: 'eSQU1',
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

/** The rows Logboek can point at, for the control that sets it. */
const logboekOptionsQuery = defineQuery({
  id: 'readKlantenLogboekOptions',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  fields: {
    Label: '9BgUG',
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

/** The rows Klantupdates can point at, for the control that sets it. */
const klantupdatesOptionsQuery = defineQuery({
  id: 'readKlantenKlantupdatesOptions',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  fields: {
    Label: 'LXDsI',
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

/** The rows Content can point at, for the control that sets it. */
const contentOptionsQuery = defineQuery({
  id: 'readKlantenContentOptions',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  fields: {
    Label: 'ZRfwi',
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

/** The rows Learnings can point at, for the control that sets it. */
const learningsOptionsQuery = defineQuery({
  id: 'readKlantenLearningsOptions',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  fields: {
    Label: '2ZMgl',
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

/**
 * Every list a control picks from, for a loader to hand its page, its drawer and its Add dialog. Choices
 * are read live, so one added in Studio shows without a new build. Each list is a request of its own, so
 * all of them are read at once.
 */
export const loadOptions = createServerFn().handler(
  async (): Promise<Options> => {
    const lists = {
      ...(FIELDS.status
        ? { status: ds.choices(itemsQuery, FIELDS.status.name) }
        : {}),
      // Under the role's field name, so an extra named priority keeps its own.
      ...(FIELDS.priority
        ? {
            [FIELDS.priority.name]: ds.choices(
              itemsQuery,
              FIELDS.priority.name,
            ),
          }
        : {}),
      type: ds.choices(itemsQuery, 'type'),
      mediaBuyer: ds
        .options(mediaBuyerOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      verlenging: ds.choices(itemsQuery, 'verlenging'),
      risico: ds.choices(itemsQuery, 'risico'),
      resultaten: ds
        .options(resultatenOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      creatives: ds
        .options(creativesOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      leadmaanden: ds
        .options(leadmaandenOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      taken: ds
        .options(takenOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      logboek: ds
        .options(logboekOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      klantupdates: ds
        .options(klantupdatesOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      content: ds
        .options(contentOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      learnings: ds
        .options(learningsOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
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

/**
 * A choice id as a SELECT write takes it, once it is one of `choices`, the field's own now. Softr adds a
 * choice for an id it does not know, so a stale or forged id is refused rather than written.
 */
export function choiceIn(
  choices: Array<{ id: string }>,
  id: string,
): { id: string } {
  if (!choices.some((choice) => choice.id === id))
    throw new Error(`No choice with id "${id}"`)
  return { id }
}

/** What the list reads with: each of its search params, where to start, and the one board column it reads, if any. */
export const ListFilters = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  sort: z.string().optional(),
  dir: z.enum(['asc', 'desc']).optional(),
  type: z.string().optional(),
  risico: z.string().optional(),
  verlenging: z.string().optional(),
  mediaBuyer: z.string().optional(),
  // Load more sends `nextOffset` back as is: a row position, also as a numeric string, or the
  // datasource's own cursor, which is any other string.
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
  /** A board column's choice id: only the rows with that status, a column's page at a time. */
  column: z.string().optional(),
})

/** One page of klanten, or of one board column, filtered and sorted as the list's search params say. */
export const listItems = createServerFn()
  .validator(ListFilters)
  // The call whole, not its data alone: a Mine filter reads the visitor off `call.context`.
  .handler(async (call) => {
    const { data } = call
    // Declared inside the handler, never beside it: a function at module level that calls `ds` stays in the
    // browser bundle with its server-only import, and the build refuses the page.
    let list = ds
      .list(itemsQuery)
      .limit(data.column === undefined ? PAGE_SIZE : COLUMN_PAGE_SIZE)
      .offset(data.offset ?? null)
    const search = data.q
    if (search !== undefined && search !== '') {
      list = list.where((q) => q[FIELDS.title.name].contains(search))
    }
    if (FIELDS.status) {
      const status = FIELDS.status
      const statusIds = idsOf(data.status)
      if (statusIds.length > 0) {
        list = list.where((q) => q[status.name].isOneOf(statusIds))
      }
      // One board column: only the rows with its status.
      const column = data.column
      if (column !== undefined) {
        list = list.where((q) => q[status.name].is(column))
      }
    }
    const typeIds = idsOf(data.type)
    if (typeIds.length > 0) {
      list = list.where((q) => q['type'].isOneOf(typeIds))
    }
    const risicoIds = idsOf(data.risico)
    if (risicoIds.length > 0) {
      list = list.where((q) => q['risico'].isOneOf(risicoIds))
    }
    const verlengingIds = idsOf(data.verlenging)
    if (verlengingIds.length > 0) {
      list = list.where((q) => q['verlenging'].isOneOf(verlengingIds))
    }
    const mediaBuyerIds = idsOf(data.mediaBuyer)
    if (mediaBuyerIds.length > 0) {
      list = list.where((q) => q['mediaBuyer'].isOneOf(mediaBuyerIds))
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
    }
    list = list.orderBy((q) => q['risicoscore'].desc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/**
 * One klanten by its id, or null when there is none. Given the list's search params, it is null too when
 * they leave the klanten out: a board reads an edited card this way to learn whether it still belongs.
 */
export const loadRecord = createServerFn()
  .validator(ListFilters.extend({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    let list = ds.get(itemsQuery, { id: data.recordId })
    const search = data.q
    if (search !== undefined && search !== '') {
      list = list.where((q) => q[FIELDS.title.name].contains(search))
    }
    if (FIELDS.status) {
      const status = FIELDS.status
      const statusIds = idsOf(data.status)
      if (statusIds.length > 0) {
        list = list.where((q) => q[status.name].isOneOf(statusIds))
      }
      // One board column: only the rows with its status.
      const column = data.column
      if (column !== undefined) {
        list = list.where((q) => q[status.name].is(column))
      }
    }
    const typeIds = idsOf(data.type)
    if (typeIds.length > 0) {
      list = list.where((q) => q['type'].isOneOf(typeIds))
    }
    const risicoIds = idsOf(data.risico)
    if (risicoIds.length > 0) {
      list = list.where((q) => q['risico'].isOneOf(risicoIds))
    }
    const verlengingIds = idsOf(data.verlenging)
    if (verlengingIds.length > 0) {
      list = list.where((q) => q['verlenging'].isOneOf(verlengingIds))
    }
    const mediaBuyerIds = idsOf(data.mediaBuyer)
    if (mediaBuyerIds.length > 0) {
      list = list.where((q) => q['mediaBuyer'].isOneOf(mediaBuyerIds))
    }
    return await list
  })

/** A klanten as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/**
 * The most recent Meta data t/m over all klanten: the date the list's figures are current to. Null
 * when no klant has one, which the page shows as N/B.
 */
export const loadSyncDate = createServerFn().handler(
  async (): Promise<string | null> => {
    const { records } = await ds
      .list(itemsQuery)
      .orderBy((q) => q['metaDataTM'].desc)
      .limit(100)
    let latest: string | null = null
    for (const record of records) {
      const date = dateText(record.fields['metaDataTM'])
      if (date !== null && date !== '' && (latest === null || date > latest))
        latest = date
    }
    return latest
  },
)

/**
 * The figures of one klant per Periode, read from the Resultaten table through its own query. An empty
 * figure stays null (unknown), a real 0 stays 0. Null rows come back as an empty list when the klant is
 * not one the visitor may read.
 */
export const loadKlantResultaten = createServerFn()
  .validator(z.object({ recordId: z.string() }))
  .handler(async (call) => {
    const { recordId } = call.data
    const klant = await loadRecord({ data: { recordId } })
    if (klant === null) return []
    const { records } = await ds
      .list(resultatenReadQuery)
      .where((q) => q['klant'].isOneOf([recordId]))
      .limit(20)
    return records.map((record) => ({
      id: record.id,
      periode: linksOf(record.fields['periode'])[0]?.label ?? '',
      spend: numberOf(record.fields['spend']),
      metaLeads: numberOf(record.fields['metaLeads']),
      cPL: numberOf(record.fields['cPL']),
      gHLLeads: numberOf(record.fields['gHLLeads']),
      intakes: numberOf(record.fields['intakes']),
      klanten: numberOf(record.fields['klanten']),
      kostenPerKlant: numberOf(record.fields['kostenPerKlant']),
      dealwaarde: numberOf(record.fields['dealwaarde']),
      openLeads: numberOf(record.fields['openLeads']),
      bron: fieldText(record.fields['bron']),
    }))
  })

/** One Periode's figures of a klant, as the record page's Resultaten section shows them. */
export type KlantResultaat = Awaited<
  ReturnType<typeof loadKlantResultaten>
>[number]

/** A klanten as every view holds it: the title as text, the status as its choice id, each field as its control takes it. */
export type Row = {
  id: string
  title: string
  status: string | null
  /** The key the datasource names it by, as BUG-12, when it computes one; '' otherwise. A board's card has none. */
  recordKey?: string
  /** When it was made, with a created-at stamp; null otherwise. A board's card has none. */
  recordCreated?: string | null
  type: { id: string; label: string } | null
  plaats: string
  mediaBuyer: { id: string; label: string } | null
  contractStart: string | null
  contractEind: string | null
  contractwaarde: number | null
  adbudget: number | null
  standaardDealwaarde: number | null
  garantie: string
  aanbod: string
  verlenging: { id: string; label: string } | null
  risico: { id: string; label: string } | null
  risicoscore: number | null
  risicoRedenen: string
  signalen: string
  datagaten: string
  metaDataTM: string | null
  gHLDataTM: string | null
  notities: string
  driveMap: string
  fITLYOSID: string
  resultaten: Array<{ id: string; label: string }>
  creatives: Array<{ id: string; label: string }>
  leadmaanden: Array<{ id: string; label: string }>
  taken: Array<{ id: string; label: string }>
  logboek: Array<{ id: string; label: string }>
  klantupdates: Array<{ id: string; label: string }>
  content: Array<{ id: string; label: string }>
  learnings: Array<{ id: string; label: string }>
  lastModified?: unknown
}

/** What a save changed on a row: the shape a drawer's `onSaved` hands the view behind it. */
export type Patch = Partial<Omit<Row, 'id'>>

/** A klanten as read, as a row. */
export function toRow(record: Loaded): Row {
  return {
    id: record.id,
    title: fieldText(record.fields[FIELDS.title.name]),
    status: FIELDS.status ? linkId(record.fields[FIELDS.status.name]) : null,
    recordKey: FIELDS.recordKey
      ? fieldText(record.fields[FIELDS.recordKey.name])
      : '',
    recordCreated: FIELDS.recordCreated
      ? dateText(record.fields[FIELDS.recordCreated.name])
      : null,
    type: linksOf(record.fields['type'])[0] ?? null,
    plaats: fieldText(record.fields['plaats']),
    mediaBuyer: linksOf(record.fields['mediaBuyer'])[0] ?? null,
    contractStart: dateText(record.fields['contractStart']),
    contractEind: dateText(record.fields['contractEind']),
    contractwaarde: numberOf(record.fields['contractwaarde']),
    adbudget: numberOf(record.fields['adbudget']),
    standaardDealwaarde: numberOf(record.fields['standaardDealwaarde']),
    garantie: fieldText(record.fields['garantie']),
    aanbod: fieldText(record.fields['aanbod']),
    verlenging: linksOf(record.fields['verlenging'])[0] ?? null,
    risico: linksOf(record.fields['risico'])[0] ?? null,
    risicoscore: numberOf(record.fields['risicoscore']),
    risicoRedenen: fieldText(record.fields['risicoRedenen']),
    signalen: fieldText(record.fields['signalen']),
    datagaten: fieldText(record.fields['datagaten']),
    metaDataTM: dateText(record.fields['metaDataTM']),
    gHLDataTM: dateText(record.fields['gHLDataTM']),
    notities: fieldText(record.fields['notities']),
    driveMap: fieldText(record.fields['driveMap']),
    fITLYOSID: fieldText(record.fields['fITLYOSID']),
    resultaten: linksOf(record.fields['resultaten']),
    creatives: linksOf(record.fields['creatives']),
    leadmaanden: linksOf(record.fields['leadmaanden']),
    taken: linksOf(record.fields['taken']),
    logboek: linksOf(record.fields['logboek']),
    klantupdates: linksOf(record.fields['klantupdates']),
    content: linksOf(record.fields['content']),
    learnings: linksOf(record.fields['learnings']),
    lastModified: record.fields['lastModified'],
  }
}

/** Makes a klanten, and answers with it as read. */
export const createItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      title: z.string().trim().min(1, 'A name is required'),
      status: z.string().nullable(),
      type: z.string().nullable().optional(),
      plaats: z.string().optional(),
      mediaBuyer: z.string().nullable().optional(),
      contractStart: z.string().nullable().optional(),
      contractEind: z.string().nullable().optional(),
      contractwaarde: z.number().nullable().optional(),
      adbudget: z.number().nullable().optional(),
      standaardDealwaarde: z.number().nullable().optional(),
      garantie: z.string().optional(),
      aanbod: z.string().optional(),
      verlenging: z.string().nullable().optional(),
      risico: z.string().nullable().optional(),
      risicoscore: z.number().nullable().optional(),
      risicoRedenen: z.string().optional(),
      signalen: z.string().optional(),
      datagaten: z.string().optional(),
      metaDataTM: z.string().nullable().optional(),
      gHLDataTM: z.string().nullable().optional(),
      notities: z.string().optional(),
      driveMap: z
        .string()
        .trim()
        .pipe(
          z.union([
            z.literal(''),
            z
              .string()
              .regex(
                /^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/,
                'Enter a valid web address',
              ),
          ]),
        )
        .optional(),
      fITLYOSID: z.string().optional(),
      resultaten: z.array(z.string()).optional(),
      creatives: z.array(z.string()).optional(),
      leadmaanden: z.array(z.string()).optional(),
      taken: z.array(z.string()).optional(),
      logboek: z.array(z.string()).optional(),
      klantupdates: z.array(z.string()).optional(),
      content: z.array(z.string()).optional(),
      learnings: z.array(z.string()).optional(),
    }),
  )
  .handler(async (call) => {
    const { data } = call
    const status = FIELDS.status
    const created = await ds.create(createMutation, {
      data: {
        [FIELDS.title.name]: data.title,
        ...(status && data.status !== null
          ? {
              [status.name]: choiceIn(
                await ds.choices(createMutation, status.name),
                data.status,
              ),
            }
          : {}),
        ...(data.type === undefined
          ? {}
          : {
              type:
                data.type === null
                  ? null
                  : choiceIn(
                      await ds.choices(createMutation, 'type'),
                      data.type,
                    ),
            }),
        ...(data.plaats === undefined ? {} : { plaats: data.plaats }),
        ...(data.mediaBuyer === undefined
          ? {}
          : {
              mediaBuyer:
                data.mediaBuyer === null ? null : { id: data.mediaBuyer },
            }),
        ...(data.contractStart === undefined
          ? {}
          : { contractStart: data.contractStart }),
        ...(data.contractEind === undefined
          ? {}
          : { contractEind: data.contractEind }),
        ...(data.contractwaarde === undefined
          ? {}
          : { contractwaarde: data.contractwaarde }),
        ...(data.adbudget === undefined ? {} : { adbudget: data.adbudget }),
        ...(data.standaardDealwaarde === undefined
          ? {}
          : { standaardDealwaarde: data.standaardDealwaarde }),
        ...(data.garantie === undefined ? {} : { garantie: data.garantie }),
        ...(data.aanbod === undefined ? {} : { aanbod: data.aanbod }),
        ...(data.verlenging === undefined
          ? {}
          : {
              verlenging:
                data.verlenging === null
                  ? null
                  : choiceIn(
                      await ds.choices(createMutation, 'verlenging'),
                      data.verlenging,
                    ),
            }),
        ...(data.risico === undefined
          ? {}
          : {
              risico:
                data.risico === null
                  ? null
                  : choiceIn(
                      await ds.choices(createMutation, 'risico'),
                      data.risico,
                    ),
            }),
        ...(data.risicoscore === undefined
          ? {}
          : { risicoscore: data.risicoscore }),
        ...(data.risicoRedenen === undefined
          ? {}
          : { risicoRedenen: data.risicoRedenen }),
        ...(data.signalen === undefined ? {} : { signalen: data.signalen }),
        ...(data.datagaten === undefined ? {} : { datagaten: data.datagaten }),
        ...(data.metaDataTM === undefined
          ? {}
          : { metaDataTM: data.metaDataTM }),
        ...(data.gHLDataTM === undefined ? {} : { gHLDataTM: data.gHLDataTM }),
        ...(data.notities === undefined ? {} : { notities: data.notities }),
        ...(data.driveMap === undefined
          ? {}
          : { driveMap: withScheme(data.driveMap) }),
        ...(data.fITLYOSID === undefined ? {} : { fITLYOSID: data.fITLYOSID }),
        ...(data.resultaten === undefined
          ? {}
          : { resultaten: data.resultaten.map((id) => ({ id })) }),
        ...(data.creatives === undefined
          ? {}
          : { creatives: data.creatives.map((id) => ({ id })) }),
        ...(data.leadmaanden === undefined
          ? {}
          : { leadmaanden: data.leadmaanden.map((id) => ({ id })) }),
        ...(data.taken === undefined
          ? {}
          : { taken: data.taken.map((id) => ({ id })) }),
        ...(data.logboek === undefined
          ? {}
          : { logboek: data.logboek.map((id) => ({ id })) }),
        ...(data.klantupdates === undefined
          ? {}
          : { klantupdates: data.klantupdates.map((id) => ({ id })) }),
        ...(data.content === undefined
          ? {}
          : { content: data.content.map((id) => ({ id })) }),
        ...(data.learnings === undefined
          ? {}
          : { learnings: data.learnings.map((id) => ({ id })) }),
      },
    })
    return created
  })

/**
 * Writes the fields given and leaves the rest: one field from a drawer, the whole form from an Edit
 * dialog, the status from a board's move. Each value is checked by its field's own rule.
 */
export const updateItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      recordId: z.string(),
      title: z.string().trim().min(1, 'A name is required').optional(),
      status: z.string().nullable().optional(),
      type: z.string().nullable().optional(),
      plaats: z.string().optional(),
      mediaBuyer: z.string().nullable().optional(),
      contractStart: z.string().nullable().optional(),
      contractEind: z.string().nullable().optional(),
      contractwaarde: z.number().nullable().optional(),
      adbudget: z.number().nullable().optional(),
      standaardDealwaarde: z.number().nullable().optional(),
      garantie: z.string().optional(),
      aanbod: z.string().optional(),
      verlenging: z.string().nullable().optional(),
      risico: z.string().nullable().optional(),
      risicoscore: z.number().nullable().optional(),
      risicoRedenen: z.string().optional(),
      signalen: z.string().optional(),
      datagaten: z.string().optional(),
      metaDataTM: z.string().nullable().optional(),
      gHLDataTM: z.string().nullable().optional(),
      notities: z.string().optional(),
      driveMap: z
        .string()
        .trim()
        .pipe(
          z.union([
            z.literal(''),
            z
              .string()
              .regex(
                /^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/,
                'Enter a valid web address',
              ),
          ]),
        )
        .optional(),
      fITLYOSID: z.string().optional(),
      resultaten: z.array(z.string()).optional(),
      creatives: z.array(z.string()).optional(),
      leadmaanden: z.array(z.string()).optional(),
      taken: z.array(z.string()).optional(),
      logboek: z.array(z.string()).optional(),
      klantupdates: z.array(z.string()).optional(),
      content: z.array(z.string()).optional(),
      learnings: z.array(z.string()).optional(),
    }),
  )
  .handler(async (call) => {
    const { data } = call
    const status = FIELDS.status
    const updated = await ds.update(updateMutation, {
      id: data.recordId,
      data: {
        ...(data.title === undefined
          ? {}
          : { [FIELDS.title.name]: data.title }),
        ...(status && data.status !== undefined
          ? {
              [status.name]:
                data.status === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, status.name),
                      data.status,
                    ),
            }
          : {}),
        ...(data.type === undefined
          ? {}
          : {
              type:
                data.type === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, 'type'),
                      data.type,
                    ),
            }),
        ...(data.plaats === undefined ? {} : { plaats: data.plaats }),
        ...(data.mediaBuyer === undefined
          ? {}
          : {
              mediaBuyer:
                data.mediaBuyer === null ? null : { id: data.mediaBuyer },
            }),
        ...(data.contractStart === undefined
          ? {}
          : { contractStart: data.contractStart }),
        ...(data.contractEind === undefined
          ? {}
          : { contractEind: data.contractEind }),
        ...(data.contractwaarde === undefined
          ? {}
          : { contractwaarde: data.contractwaarde }),
        ...(data.adbudget === undefined ? {} : { adbudget: data.adbudget }),
        ...(data.standaardDealwaarde === undefined
          ? {}
          : { standaardDealwaarde: data.standaardDealwaarde }),
        ...(data.garantie === undefined ? {} : { garantie: data.garantie }),
        ...(data.aanbod === undefined ? {} : { aanbod: data.aanbod }),
        ...(data.verlenging === undefined
          ? {}
          : {
              verlenging:
                data.verlenging === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, 'verlenging'),
                      data.verlenging,
                    ),
            }),
        ...(data.risico === undefined
          ? {}
          : {
              risico:
                data.risico === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, 'risico'),
                      data.risico,
                    ),
            }),
        ...(data.risicoscore === undefined
          ? {}
          : { risicoscore: data.risicoscore }),
        ...(data.risicoRedenen === undefined
          ? {}
          : { risicoRedenen: data.risicoRedenen }),
        ...(data.signalen === undefined ? {} : { signalen: data.signalen }),
        ...(data.datagaten === undefined ? {} : { datagaten: data.datagaten }),
        ...(data.metaDataTM === undefined
          ? {}
          : { metaDataTM: data.metaDataTM }),
        ...(data.gHLDataTM === undefined ? {} : { gHLDataTM: data.gHLDataTM }),
        ...(data.notities === undefined ? {} : { notities: data.notities }),
        ...(data.driveMap === undefined
          ? {}
          : { driveMap: withScheme(data.driveMap) }),
        ...(data.fITLYOSID === undefined ? {} : { fITLYOSID: data.fITLYOSID }),
        ...(data.resultaten === undefined
          ? {}
          : { resultaten: data.resultaten.map((id) => ({ id })) }),
        ...(data.creatives === undefined
          ? {}
          : { creatives: data.creatives.map((id) => ({ id })) }),
        ...(data.leadmaanden === undefined
          ? {}
          : { leadmaanden: data.leadmaanden.map((id) => ({ id })) }),
        ...(data.taken === undefined
          ? {}
          : { taken: data.taken.map((id) => ({ id })) }),
        ...(data.logboek === undefined
          ? {}
          : { logboek: data.logboek.map((id) => ({ id })) }),
        ...(data.klantupdates === undefined
          ? {}
          : { klantupdates: data.klantupdates.map((id) => ({ id })) }),
        ...(data.content === undefined
          ? {}
          : { content: data.content.map((id) => ({ id })) }),
        ...(data.learnings === undefined
          ? {}
          : { learnings: data.learnings.map((id) => ({ id })) }),
      },
    })
    return updated
  })

export const removeItem = createServerFn({ method: 'POST' })
  .validator(z.object({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    await ds.delete(deleteMutation, { id: data.recordId })
  })
