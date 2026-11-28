import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, idsOf, linkId, linksOf } from '#/lib/field-values.ts'
import { todayIn } from '#/lib/today.ts'

/**
 * The klantupdates table as the app reads and writes it: its fields, its query and its mutations, the
 * server functions every view calls, and the one row shape they all hold a klantupdate in. A view
 * imports what it shows from here and declares no query or write of its own, so a field added to
 * klantupdates is added here first — FIELDS or the extras, the query, the mutations, the validators —
 * and then shown where it belongs.
 *
 * The query also reads the roles a board's card shows: the owner, the due date, the priority, the
 * records it belongs to and the owner's picture. No mutation writes them. Writes are the title, the
 * status and the extras.
 */

export const FIELDS = {
  title: { name: 'Titel', id: 'LXDsI' } as const,
  recordKey: null as { name: never; id: never } | null,
  recordCreated: { name: 'Created', id: 'ms3LM' } as {
    name: 'Created'
    id: 'ms3LM'
  } | null,
  status: { name: 'Status', id: 'c21UV' } as {
    name: 'Status'
    id: 'c21UV'
  } | null,
  start: null as { name: never; id: never } | null,
  owner: null as { name: never; id: never } | null,
  end: null as { name: never; id: never } | null,
  priority: null as { name: never; id: never } | null,
  belongsTo: null as { name: never; id: never } | null,
  ownerPicture: null as { name: never; id: never } | null,
}

/** The Status choices of an update: it starts as Concept and becomes Verstuurd once it was sent by hand. */
export const STATUS_CONCEPT = '687946c0-c5e5-4e99-9c79-97e831ee4874'
export const STATUS_VERSTUURD = '1db4079a-d89f-4de2-8539-1bd45b5bfaba'

/** Rows per page of a list. */
export const PAGE_SIZE = 50

/** Cards per page of one board column: its first read, and each one it asks for as it scrolls. */
export const COLUMN_PAGE_SIZE = 25

export const itemsQuery = defineQuery({
  id: 'readKlantupdates',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  fields: {
    Titel: 'LXDsI',
    Created: 'ms3LM',
    Status: 'c21UV',
    klant: 'RvzlB',
    soort: 'C2Ij5',
    periodeVan: '6h7mX',
    periodeTotEnMet: 'Prrwd',
    tekst: 'gQL7K',
    verstuurdOp: 'PPBXB',
    created: 'ms3LM',
    lastModified: 'sx46V',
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
  id: 'addKlantupdates',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  operation: 'create',
  fields: {
    Titel: 'LXDsI',
    Status: 'c21UV',
    klant: 'RvzlB',
    soort: 'C2Ij5',
    periodeVan: '6h7mX',
    periodeTotEnMet: 'Prrwd',
    tekst: 'gQL7K',
    verstuurdOp: 'PPBXB',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

export const updateMutation = defineMutation({
  id: 'updateKlantupdates',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  operation: 'update',
  fields: {
    Titel: 'LXDsI',
    Status: 'c21UV',
    klant: 'RvzlB',
    soort: 'C2Ij5',
    periodeVan: '6h7mX',
    periodeTotEnMet: 'Prrwd',
    tekst: 'gQL7K',
    verstuurdOp: 'PPBXB',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

export const deleteMutation = defineMutation({
  id: 'deleteKlantupdates',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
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

/** The rows Klant can point at, for the control that sets it. */
const klantOptionsQuery = defineQuery({
  id: 'readKlantupdatesKlantOptions',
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
      klant: ds
        .options(klantOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      soort: ds.choices(itemsQuery, 'soort'),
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
  klant: z.string().optional(),
  soort: z.string().optional(),
  // Load more sends `nextOffset` back as is: a row position, also as a numeric string, or the
  // datasource's own cursor, which is any other string.
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
  /** A board column's choice id: only the rows with that status, a column's page at a time. */
  column: z.string().optional(),
})

/** One page of klantupdates, or of one board column, filtered and sorted as the list's search params say. */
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
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where((q) => q['klant'].isOneOf(klantIds))
    }
    const soortIds = idsOf(data.soort)
    if (soortIds.length > 0) {
      list = list.where((q) => q['soort'].isOneOf(soortIds))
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
    list = list.orderBy((q) => q['periodeVan'].desc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/**
 * One klantupdate by its id, or null when there is none. Given the list's search params, it is null too when
 * they leave the klantupdate out: a board reads an edited card this way to learn whether it still belongs.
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
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where((q) => q['klant'].isOneOf(klantIds))
    }
    const soortIds = idsOf(data.soort)
    if (soortIds.length > 0) {
      list = list.where((q) => q['soort'].isOneOf(soortIds))
    }
    return await list
  })

/** A klantupdate as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A klantupdate as every view holds it: the title as text, the status as its choice id, each field as its control takes it. */
export type Row = {
  id: string
  title: string
  status: string | null
  /** The key the datasource names it by, as BUG-12, when it computes one; '' otherwise. A board's card has none. */
  recordKey?: string
  /** When it was made, with a created-at stamp; null otherwise. A board's card has none. */
  recordCreated?: string | null
  klant: { id: string; label: string } | null
  soort: { id: string; label: string } | null
  periodeVan: string | null
  periodeTotEnMet: string | null
  tekst: string
  verstuurdOp: string | null
  lastModified?: unknown
}

/** What a save changed on a row: the shape a drawer's `onSaved` hands the view behind it. */
export type Patch = Partial<Omit<Row, 'id'>>

/** A klantupdate as read, as a row. */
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
    klant: linksOf(record.fields['klant'])[0] ?? null,
    soort: linksOf(record.fields['soort'])[0] ?? null,
    periodeVan: dateText(record.fields['periodeVan']),
    periodeTotEnMet: dateText(record.fields['periodeTotEnMet']),
    tekst: fieldText(record.fields['tekst']),
    verstuurdOp: dateText(record.fields['verstuurdOp']),
    lastModified: record.fields['lastModified'],
  }
}

/** Makes a klantupdate, and answers with it as read. */
export const createItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      title: z.string().trim().min(1, 'A name is required'),
      status: z.string().nullable(),
      klant: z.string().nullable().optional(),
      soort: z.string().nullable().optional(),
      periodeVan: z.string().nullable().optional(),
      periodeTotEnMet: z.string().nullable().optional(),
      tekst: z.string().optional(),
      verstuurdOp: z.string().nullable().optional(),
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
        ...(data.klant === undefined
          ? {}
          : { klant: data.klant === null ? null : { id: data.klant } }),
        ...(data.soort === undefined
          ? {}
          : {
              soort:
                data.soort === null
                  ? null
                  : choiceIn(
                      await ds.choices(createMutation, 'soort'),
                      data.soort,
                    ),
            }),
        ...(data.periodeVan === undefined
          ? {}
          : { periodeVan: data.periodeVan }),
        ...(data.periodeTotEnMet === undefined
          ? {}
          : { periodeTotEnMet: data.periodeTotEnMet }),
        ...(data.tekst === undefined ? {} : { tekst: data.tekst }),
        ...(data.verstuurdOp === undefined
          ? {}
          : { verstuurdOp: data.verstuurdOp }),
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
      klant: z.string().nullable().optional(),
      soort: z.string().nullable().optional(),
      periodeVan: z.string().nullable().optional(),
      periodeTotEnMet: z.string().nullable().optional(),
      tekst: z.string().optional(),
      verstuurdOp: z.string().nullable().optional(),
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
        ...(data.klant === undefined
          ? {}
          : { klant: data.klant === null ? null : { id: data.klant } }),
        ...(data.soort === undefined
          ? {}
          : {
              soort:
                data.soort === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, 'soort'),
                      data.soort,
                    ),
            }),
        ...(data.periodeVan === undefined
          ? {}
          : { periodeVan: data.periodeVan }),
        ...(data.periodeTotEnMet === undefined
          ? {}
          : { periodeTotEnMet: data.periodeTotEnMet }),
        ...(data.tekst === undefined ? {} : { tekst: data.tekst }),
        ...(data.verstuurdOp === undefined
          ? {}
          : { verstuurdOp: data.verstuurdOp }),
      },
    })
    return updated
  })

/**
 * Marks an update as sent: Status Verstuurd and Verstuurd op today in the app's time zone. Nothing is
 * sent from here; this only records that someone sent it by hand. Answers with the date it wrote.
 */
export const markAsSent = createServerFn({ method: 'POST' })
  .validator(z.object({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    const today = todayIn(call.context.formatting.timeZone).day
    await ds.update(updateMutation, {
      id: data.recordId,
      data: {
        Status: choiceIn(
          await ds.choices(updateMutation, 'Status'),
          '1db4079a-d89f-4de2-8539-1bd45b5bfaba',
        ),
        verstuurdOp: today,
      },
    })
    return { verstuurdOp: today }
  })

export const removeItem = createServerFn({ method: 'POST' })
  .validator(z.object({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    await ds.delete(deleteMutation, { id: data.recordId })
  })
