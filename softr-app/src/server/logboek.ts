import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { auth, ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, idsOf, linkId, linksOf } from '#/lib/field-values.ts'
import { todayIn } from '#/lib/today.ts'

/**
 * The logboek table as the app reads and writes it: its fields, its query and its mutations, the
 * server functions every view calls, and the one row shape they all hold a logboek in. A view
 * imports what it shows from here and declares no query or write of its own, so a field added to
 * logboek is added here first — FIELDS or the extras, the query, the mutations, the validators —
 * and then shown where it belongs.
 *
 * The query also reads the roles a board's card shows: the owner, the due date, the priority, the
 * records it belongs to and the owner's picture. No mutation writes them. Writes are the title, the
 * status and the extras.
 */

export const FIELDS = {
  title: { name: 'Titel', id: '9BgUG' } as const,
  recordKey: null as { name: never; id: never } | null,
  recordCreated: { name: 'Created', id: 'CXZJh' } as {
    name: 'Created'
    id: 'CXZJh'
  } | null,
  status: null as { name: never; id: never } | null,
  start: null as { name: never; id: never } | null,
  owner: null as { name: never; id: never } | null,
  end: null as { name: never; id: never } | null,
  priority: null as { name: never; id: never } | null,
  belongsTo: null as { name: never; id: never } | null,
  ownerPicture: null as { name: never; id: never } | null,
}

/** The visitor's own Users row, as the link each new logboek is owned by. Without one, nothing is created. */
function ownerOf(row: { id: string } | null): { id: string } {
  if (row === null)
    throw new Error(
      'Your account has no row in Users, so it cannot own this logboek',
    )
  return { id: row.id }
}

/** The Soort choice "Beslissing": only a log line of this kind carries a Beslissing. */
export const SOORT_BESLISSING = '56bebf67-97bf-46e1-b702-ab4167a93757'

/** Rows per page of a list. */
export const PAGE_SIZE = 50

/** Cards per page of one board column: its first read, and each one it asks for as it scrolls. */
export const COLUMN_PAGE_SIZE = 25

export const itemsQuery = defineQuery({
  id: 'readLogboek',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  fields: {
    Titel: '9BgUG',
    Created: 'CXZJh',
    klant: 'eyhyu',
    soort: '6debc',
    beslissing: '5svK0',
    advertentie: 'WpgvA',
    details: 'flnTp',
    datum: 'jXtof',
    door: 'JKSmJ',
    created: 'CXZJh',
    lastModified: '2tozq',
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
  id: 'addLogboek',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  operation: 'create',
  fields: {
    Titel: '9BgUG',
    klant: 'eyhyu',
    soort: '6debc',
    beslissing: '5svK0',
    advertentie: 'WpgvA',
    details: 'flnTp',
    datum: 'jXtof',
    door: 'JKSmJ',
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
  id: 'updateLogboek',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  operation: 'update',
  fields: {
    Titel: '9BgUG',
    klant: 'eyhyu',
    soort: '6debc',
    beslissing: '5svK0',
    advertentie: 'WpgvA',
    details: 'flnTp',
    datum: 'jXtof',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

export const deleteMutation = defineMutation({
  id: 'deleteLogboek',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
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
  id: 'readLogboekKlantOptions',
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

/** The rows Advertentie can point at, for the control that sets it. */
const advertentieOptionsQuery = defineQuery({
  id: 'readLogboekAdvertentieOptions',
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

/** The creatives of one klant, to narrow the Advertentie picker. */
const creativesOfKlantQuery = defineQuery({
  id: 'readLogboekCreativesOfKlant',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  fields: {
    Label: 'biwAY',
    Klant: 'GQYcH',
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

/** The creatives that belong to one klant, as picker options. */
export const loadAdvertentiesOfKlant = createServerFn()
  .validator(z.object({ klantId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { klantId } = data
    const { records } = await ds
      .list(creativesOfKlantQuery)
      .where((q) => q['Klant'].is(klantId))
      .limit(100)
    return records.map((record) => ({
      id: record.id,
      label: fieldText(record.fields['Label']),
    }))
  })

/** The Users row the signed-in visitor is: a link holds a row id and the session an account, so the row is found by email. */
const visitorQuery = defineQuery({
  id: 'readLogboekVisitor',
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
      beslissing: ds.choices(itemsQuery, 'beslissing'),
      advertentie: ds
        .options(advertentieOptionsQuery, { label: 'Label', limit: 200 })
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
  klant: z.string().optional(),
  soort: z.string().optional(),
  beslissing: z.string().optional(),
  mine: z.boolean().optional(),
  // Load more sends `nextOffset` back as is: a row position, also as a numeric string, or the
  // datasource's own cursor, which is any other string.
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
  /** A board column's choice id: only the rows with that status, a column's page at a time. */
  column: z.string().optional(),
})

/** One page of logboek, or of one board column, filtered and sorted as the list's search params say. */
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
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where((q) => q['klant'].isOneOf(klantIds))
    }
    const soortIds = idsOf(data.soort)
    if (soortIds.length > 0) {
      list = list.where((q) => q['soort'].isOneOf(soortIds))
    }
    const beslissingIds = idsOf(data.beslissing)
    if (beslissingIds.length > 0) {
      list = list.where((q) => q['beslissing'].isOneOf(beslissingIds))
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
      list = list.where((q) => q['door'].isOneOf([mine]))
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
    list = list.orderBy((q) => q['datum'].desc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/**
 * One logboek by its id, or null when there is none. Given the list's search params, it is null too when
 * they leave the logboek out: a board reads an edited card this way to learn whether it still belongs.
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
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where((q) => q['klant'].isOneOf(klantIds))
    }
    const soortIds = idsOf(data.soort)
    if (soortIds.length > 0) {
      list = list.where((q) => q['soort'].isOneOf(soortIds))
    }
    const beslissingIds = idsOf(data.beslissing)
    if (beslissingIds.length > 0) {
      list = list.where((q) => q['beslissing'].isOneOf(beslissingIds))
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
      list = list.where((q) => q['door'].isOneOf([mine]))
    }
    return await list
  })

/** A logboek as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A logboek as every view holds it: the title as text, the status as its choice id, each field as its control takes it. */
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
  beslissing: { id: string; label: string } | null
  advertentie: { id: string; label: string } | null
  details: string
  datum: string | null
  door: { id: string; label: string } | null
  lastModified?: unknown
}

/** What a save changed on a row: the shape a drawer's `onSaved` hands the view behind it. */
export type Patch = Partial<Omit<Row, 'id'>>

/** A logboek as read, as a row. */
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
    beslissing: linksOf(record.fields['beslissing'])[0] ?? null,
    advertentie: linksOf(record.fields['advertentie'])[0] ?? null,
    details: fieldText(record.fields['details']),
    datum: dateText(record.fields['datum']),
    door: linksOf(record.fields['door'])[0] ?? null,
    lastModified: record.fields['lastModified'],
  }
}

/** Makes a logboek, and answers with it as read. */
export const createItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      title: z.string().trim().min(1, 'A name is required'),
      status: z.string().nullable(),
      klant: z.string().nullable().optional(),
      soort: z.string().nullable().optional(),
      beslissing: z.string().nullable().optional(),
      advertentie: z.string().nullable().optional(),
      details: z.string().optional(),
      datum: z.string().nullable().optional(),
    }),
  )
  .handler(async (call) => {
    const { data, context } = call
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
        ...(data.beslissing === undefined
          ? {}
          : {
              beslissing:
                data.beslissing === null
                  ? null
                  : choiceIn(
                      await ds.choices(createMutation, 'beslissing'),
                      data.beslissing,
                    ),
            }),
        ...(data.advertentie === undefined
          ? {}
          : {
              advertentie:
                data.advertentie === null ? null : { id: data.advertentie },
            }),
        ...(data.details === undefined ? {} : { details: data.details }),
        // A log line is dated: today in the app's time zone when no date is given.
        datum: data.datum ?? todayIn(context.formatting.timeZone).day,
        door: ownerOf(
          await auth.currentUserRow(context.user, visitorQuery, 'Email'),
        ),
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
      beslissing: z.string().nullable().optional(),
      advertentie: z.string().nullable().optional(),
      details: z.string().optional(),
      datum: z.string().nullable().optional(),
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
        ...(data.beslissing === undefined
          ? {}
          : {
              beslissing:
                data.beslissing === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, 'beslissing'),
                      data.beslissing,
                    ),
            }),
        ...(data.advertentie === undefined
          ? {}
          : {
              advertentie:
                data.advertentie === null ? null : { id: data.advertentie },
            }),
        ...(data.details === undefined ? {} : { details: data.details }),
        ...(data.datum === undefined ? {} : { datum: data.datum }),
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
