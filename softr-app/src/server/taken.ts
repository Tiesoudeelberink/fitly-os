import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { todayIn } from '#/lib/today.ts'
import { dateText, idsOf, linkId, linksOf } from '#/lib/field-values.ts'

/**
 * The taken table as the app reads and writes it: its fields, its query and its mutations, the
 * server functions every view calls, and the one row shape they all hold a taken in. A view
 * imports what it shows from here and declares no query or write of its own, so a field added to
 * taken is added here first — FIELDS or the extras, the query, the mutations, the validators —
 * and then shown where it belongs.
 *
 * The query also reads the roles a board's card shows: the owner, the due date, the priority, the
 * records it belongs to and the owner's picture. No mutation writes them. Writes are the title, the
 * status and the extras.
 */

export const FIELDS = {
  title: { name: 'Titel', id: 'eSQU1' } as const,
  recordKey: null as { name: never; id: never } | null,
  recordCreated: { name: 'Created', id: 'hX7bb' } as {
    name: 'Created'
    id: 'hX7bb'
  } | null,
  status: { name: 'Status', id: 'HvkA3' } as {
    name: 'Status'
    id: 'HvkA3'
  } | null,
  start: null as { name: never; id: never } | null,
  owner: null as { name: never; id: never } | null,
  end: null as { name: never; id: never } | null,
  priority: null as { name: never; id: never } | null,
  belongsTo: null as { name: never; id: never } | null,
  ownerPicture: null as { name: never; id: never } | null,
}

/** The Status choices a task moves between: ticking a task done writes Klaar, unticking writes Open. */
export const STATUS_OPEN = '19384e2b-123f-43eb-95f7-0bc1a421519e'
export const STATUS_DONE = '097062b5-833b-41e6-a1ae-40fc0bca85b5'

/** Rows per page of a list. */
export const PAGE_SIZE = 50

/** Cards per page of one board column: its first read, and each one it asks for as it scrolls. */
export const COLUMN_PAGE_SIZE = 25

export const itemsQuery = defineQuery({
  id: 'readTaken',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  fields: {
    Titel: 'eSQU1',
    Created: 'hX7bb',
    Status: 'HvkA3',
    details: 'inD5G',
    klant: 'ssYHz',
    toegewezenAan: 'Lx5R8',
    deadline: '6FU1b',
    prioriteit: 'yKBCu',
    created: 'hX7bb',
    lastModified: 'sqz8E',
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
  id: 'addTaken',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  operation: 'create',
  fields: {
    Titel: 'eSQU1',
    Status: 'HvkA3',
    details: 'inD5G',
    klant: 'ssYHz',
    toegewezenAan: 'Lx5R8',
    deadline: '6FU1b',
    prioriteit: 'yKBCu',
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

export const updateMutation = defineMutation({
  id: 'updateTaken',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  operation: 'update',
  fields: {
    Titel: 'eSQU1',
    Status: 'HvkA3',
    details: 'inD5G',
    klant: 'ssYHz',
    toegewezenAan: 'Lx5R8',
    deadline: '6FU1b',
    prioriteit: 'yKBCu',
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

export const deleteMutation = defineMutation({
  id: 'deleteTaken',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  operation: 'delete',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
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
  id: 'readTakenKlantOptions',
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

/** The rows Toegewezen aan can point at, for the control that sets it. */
const toegewezenAanOptionsQuery = defineQuery({
  id: 'readTakenToegewezenAanOptions',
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

/** The Users row the signed-in visitor is: a link holds a row id and the session an account, so the row is found by email. */
const visitorQuery = defineQuery({
  id: 'readTakenVisitor',
  datasourceId: '1fb6ef66-e03f-450f-8f29-993a814256ed',
  fields: {
    Email: 'loNrG',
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

/** The Users row id of the signed-in visitor, or null when they have none: the default for Toegewezen aan. */
export const loadVisitor = createServerFn().handler(
  async (call): Promise<string | null> => {
    const email = call.context.user?.email
    if (email === undefined) return null
    const { records } = await ds
      .list(visitorQuery)
      .where((q) => q['Email'].is(email))
      .limit(1)
    return records[0]?.id ?? null
  },
)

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
      toegewezenAan: ds
        .options(toegewezenAanOptionsQuery, { label: 'Label', limit: 200 })
        .then((page) => page.options),
      prioriteit: ds.choices(itemsQuery, 'prioriteit'),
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
  toegewezenAan: z.string().optional(),
  prioriteit: z.string().optional(),
  mine: z.boolean().optional(),
  overdue: z.boolean().optional(),
  // Load more sends `nextOffset` back as is: a row position, also as a numeric string, or the
  // datasource's own cursor, which is any other string.
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
  /** A board column's choice id: only the rows with that status, a column's page at a time. */
  column: z.string().optional(),
})

/** One page of taken, or of one board column, filtered and sorted as the list's search params say. */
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
    const toegewezenAanIds = idsOf(data.toegewezenAan)
    if (toegewezenAanIds.length > 0) {
      list = list.where((q) => q['toegewezenAan'].isOneOf(toegewezenAanIds))
    }
    const prioriteitIds = idsOf(data.prioriteit)
    if (prioriteitIds.length > 0) {
      list = list.where((q) => q['prioriteit'].isOneOf(prioriteitIds))
    }
    if (data.mine === true) {
      const email = call.context.user?.email
      const { records: own } =
        email === undefined
          ? { records: [] }
          : await ds
              .list(visitorQuery)
              .where((q) => q['Email'].is(email))
              .limit(1)
      // A visitor with no row of their own is linked from nothing, which an id no row has says.
      const mine = own[0]?.id ?? 'nobody'
      list = list.where((q) => q['toegewezenAan'].isOneOf([mine]))
    }
    if (data.overdue === true) {
      const today = todayIn(call.context.formatting.timeZone).day
      // Overdue is a deadline before today on a task that is still Open.
      list = list
        .where((q) => q['deadline'].lt(today))
        .where((q) => q['Status'].is('19384e2b-123f-43eb-95f7-0bc1a421519e'))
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
    list = list.orderBy((q) => q['deadline'].asc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/**
 * One taken by its id, or null when there is none. Given the list's search params, it is null too when
 * they leave the taken out: a board reads an edited card this way to learn whether it still belongs.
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
    const toegewezenAanIds = idsOf(data.toegewezenAan)
    if (toegewezenAanIds.length > 0) {
      list = list.where((q) => q['toegewezenAan'].isOneOf(toegewezenAanIds))
    }
    const prioriteitIds = idsOf(data.prioriteit)
    if (prioriteitIds.length > 0) {
      list = list.where((q) => q['prioriteit'].isOneOf(prioriteitIds))
    }
    if (data.mine === true) {
      const email = call.context.user?.email
      const { records: own } =
        email === undefined
          ? { records: [] }
          : await ds
              .list(visitorQuery)
              .where((q) => q['Email'].is(email))
              .limit(1)
      // A visitor with no row of their own is linked from nothing, which an id no row has says.
      const mine = own[0]?.id ?? 'nobody'
      list = list.where((q) => q['toegewezenAan'].isOneOf([mine]))
    }
    if (data.overdue === true) {
      const today = todayIn(call.context.formatting.timeZone).day
      list = list
        .where((q) => q['deadline'].lt(today))
        .where((q) => q['Status'].is('19384e2b-123f-43eb-95f7-0bc1a421519e'))
    }
    return await list
  })

/** A taken as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A taken as every view holds it: the title as text, the status as its choice id, each field as its control takes it. */
export type Row = {
  id: string
  title: string
  status: string | null
  /** The key the datasource names it by, as BUG-12, when it computes one; '' otherwise. A board's card has none. */
  recordKey?: string
  /** When it was made, with a created-at stamp; null otherwise. A board's card has none. */
  recordCreated?: string | null
  details: string
  klant: { id: string; label: string } | null
  toegewezenAan: { id: string; label: string } | null
  deadline: string | null
  prioriteit: { id: string; label: string } | null
  lastModified?: unknown
}

/** What a save changed on a row: the shape a drawer's `onSaved` hands the view behind it. */
export type Patch = Partial<Omit<Row, 'id'>>

/** A taken as read, as a row. */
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
    details: fieldText(record.fields['details']),
    klant: linksOf(record.fields['klant'])[0] ?? null,
    toegewezenAan: linksOf(record.fields['toegewezenAan'])[0] ?? null,
    deadline: dateText(record.fields['deadline']),
    prioriteit: linksOf(record.fields['prioriteit'])[0] ?? null,
    lastModified: record.fields['lastModified'],
  }
}

/** Makes a taken, and answers with it as read. */
export const createItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      title: z.string().trim().min(1, 'A name is required'),
      status: z.string().nullable(),
      details: z.string().optional(),
      klant: z.string().nullable().optional(),
      toegewezenAan: z.string().nullable().optional(),
      deadline: z.string().nullable().optional(),
      prioriteit: z.string().nullable().optional(),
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
        ...(data.details === undefined ? {} : { details: data.details }),
        ...(data.klant === undefined
          ? {}
          : { klant: data.klant === null ? null : { id: data.klant } }),
        ...(data.toegewezenAan === undefined
          ? {}
          : {
              toegewezenAan:
                data.toegewezenAan === null ? null : { id: data.toegewezenAan },
            }),
        ...(data.deadline === undefined ? {} : { deadline: data.deadline }),
        ...(data.prioriteit === undefined
          ? {}
          : {
              prioriteit:
                data.prioriteit === null
                  ? null
                  : choiceIn(
                      await ds.choices(createMutation, 'prioriteit'),
                      data.prioriteit,
                    ),
            }),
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
      details: z.string().optional(),
      klant: z.string().nullable().optional(),
      toegewezenAan: z.string().nullable().optional(),
      deadline: z.string().nullable().optional(),
      prioriteit: z.string().nullable().optional(),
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
        ...(data.details === undefined ? {} : { details: data.details }),
        ...(data.klant === undefined
          ? {}
          : { klant: data.klant === null ? null : { id: data.klant } }),
        ...(data.toegewezenAan === undefined
          ? {}
          : {
              toegewezenAan:
                data.toegewezenAan === null ? null : { id: data.toegewezenAan },
            }),
        ...(data.deadline === undefined ? {} : { deadline: data.deadline }),
        ...(data.prioriteit === undefined
          ? {}
          : {
              prioriteit:
                data.prioriteit === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, 'prioriteit'),
                      data.prioriteit,
                    ),
            }),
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
