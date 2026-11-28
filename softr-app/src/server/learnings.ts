import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, idsOf, linkId, linksOf } from '#/lib/field-values.ts'

/**
 * The learnings table as the app reads and writes it: its fields, its query and its mutations, the
 * server functions every view calls, and the one row shape they all hold a learning in. A view
 * imports what it shows from here and declares no query or write of its own, so a field added to
 * learnings is added here first — FIELDS or the extras, the query, the mutations, the validators —
 * and then shown where it belongs.
 *
 * The query also reads the roles a board's card shows: the owner, the due date, the priority, the
 * records it belongs to and the owner's picture. No mutation writes them. Writes are the title, the
 * status and the extras.
 */

export const FIELDS = {
  title: { name: 'Titel', id: '2ZMgl' } as const,
  recordKey: null as { name: never; id: never } | null,
  recordCreated: { name: 'Created', id: 'SpUxs' } as {
    name: 'Created'
    id: 'SpUxs'
  } | null,
  status: null as { name: never; id: never } | null,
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
  id: 'readLearnings',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  fields: {
    Titel: '2ZMgl',
    Created: 'SpUxs',
    soort: 'hqY9o',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
    tags: 'MfhL1',
    link: 'iR8qF',
    fITLYOSID: '7ObKk',
    created: 'SpUxs',
    lastModified: 'YL8ZE',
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
  id: 'addLearnings',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  operation: 'create',
  fields: {
    Titel: '2ZMgl',
    soort: 'hqY9o',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
    tags: 'MfhL1',
    link: 'iR8qF',
    fITLYOSID: '7ObKk',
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
  id: 'updateLearnings',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  operation: 'update',
  fields: {
    Titel: '2ZMgl',
    soort: 'hqY9o',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
    tags: 'MfhL1',
    link: 'iR8qF',
    fITLYOSID: '7ObKk',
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
  id: 'deleteLearnings',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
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
  id: 'readLearningsKlantOptions',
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
      soort: ds.choices(itemsQuery, 'soort'),
      bewijsniveau: ds.choices(itemsQuery, 'bewijsniveau'),
      klant: ds
        .options(klantOptionsQuery, { label: 'Label', limit: 200 })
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
  soort: z.string().optional(),
  bewijsniveau: z.string().optional(),
  klant: z.string().optional(),
  // Load more sends `nextOffset` back as is: a row position, also as a numeric string, or the
  // datasource's own cursor, which is any other string.
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
  /** A board column's choice id: only the rows with that status, a column's page at a time. */
  column: z.string().optional(),
})

/** One page of learnings, or of one board column, filtered and sorted as the list's search params say. */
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
    const search = data.q?.trim()
    if (search !== undefined && search !== '') {
      list = list.where((q) =>
        q.$or(
          q[FIELDS.title.name].contains(search),
          q['tekst'].contains(search),
          q['tags'].contains(search),
        ),
      )
    }
    const soortIds = idsOf(data.soort)
    if (soortIds.length > 0) {
      list = list.where((q) => q['soort'].isOneOf(soortIds))
    }
    const bewijsniveauIds = idsOf(data.bewijsniveau)
    if (bewijsniveauIds.length > 0) {
      list = list.where((q) => q['bewijsniveau'].isOneOf(bewijsniveauIds))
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
        // Unknown field (stale URL): fall back to title sort rather than crashing.
        if (!field)
          return dir === 'desc'
            ? q[FIELDS.title.name].desc
            : q[FIELDS.title.name].asc
        return dir === 'desc' ? field.desc : field.asc
      })
    }
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/**
 * One learning by its id, or null when there is none. Given the list's search params, it is null too when
 * they leave the learning out: a board reads an edited card this way to learn whether it still belongs.
 */
export const loadRecord = createServerFn()
  .validator(ListFilters.extend({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    let list = ds.get(itemsQuery, { id: data.recordId })
    const search = data.q?.trim()
    if (search !== undefined && search !== '') {
      list = list.where((q) =>
        q.$or(
          q[FIELDS.title.name].contains(search),
          q['tekst'].contains(search),
          q['tags'].contains(search),
        ),
      )
    }
    const soortIds = idsOf(data.soort)
    if (soortIds.length > 0) {
      list = list.where((q) => q['soort'].isOneOf(soortIds))
    }
    const bewijsniveauIds = idsOf(data.bewijsniveau)
    if (bewijsniveauIds.length > 0) {
      list = list.where((q) => q['bewijsniveau'].isOneOf(bewijsniveauIds))
    }
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where((q) => q['klant'].isOneOf(klantIds))
    }
    return await list
  })

/** A learning as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A learning as every view holds it: the title as text, the status as its choice id, each field as its control takes it. */
export type Row = {
  id: string
  title: string
  status: string | null
  /** The key the datasource names it by, as BUG-12, when it computes one; '' otherwise. A board's card has none. */
  recordKey?: string
  /** When it was made, with a created-at stamp; null otherwise. A board's card has none. */
  recordCreated?: string | null
  soort: { id: string; label: string } | null
  bewijsniveau: { id: string; label: string } | null
  tekst: string
  klant: { id: string; label: string } | null
  tags: string
  link: string
  fITLYOSID: string
  lastModified?: unknown
}

/** What a save changed on a row: the shape a drawer's `onSaved` hands the view behind it. */
export type Patch = Partial<Omit<Row, 'id'>>

/** A learning as read, as a row. */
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
    soort: linksOf(record.fields['soort'])[0] ?? null,
    bewijsniveau: linksOf(record.fields['bewijsniveau'])[0] ?? null,
    tekst: fieldText(record.fields['tekst']),
    klant: linksOf(record.fields['klant'])[0] ?? null,
    tags: fieldText(record.fields['tags']),
    link: fieldText(record.fields['link']),
    fITLYOSID: fieldText(record.fields['fITLYOSID']),
    lastModified: record.fields['lastModified'],
  }
}

/** Makes a learning, and answers with it as read. */
export const createItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      title: z.string().trim().min(1, 'A name is required'),
      status: z.string().nullable(),
      soort: z.string().nullable().optional(),
      bewijsniveau: z.string().nullable().optional(),
      tekst: z.string().optional(),
      klant: z.string().nullable().optional(),
      tags: z.string().optional(),
      link: z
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
    }),
  )
  .handler(async (call) => {
    const { data } = call
    const status = FIELDS.status
    // Bewijsniveau is required for a Learning: the dialog asks for it, and the server does not trust the dialog.
    if (
      data.soort === 'b9804423-7cdb-427a-9440-5a5a0b06bc8f' &&
      !data.bewijsniveau
    ) {
      throw new Error('Bewijsniveau is verplicht bij een learning')
    }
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
        ...(data.bewijsniveau === undefined
          ? {}
          : {
              bewijsniveau:
                data.bewijsniveau === null
                  ? null
                  : choiceIn(
                      await ds.choices(createMutation, 'bewijsniveau'),
                      data.bewijsniveau,
                    ),
            }),
        ...(data.tekst === undefined ? {} : { tekst: data.tekst }),
        ...(data.klant === undefined
          ? {}
          : { klant: data.klant === null ? null : { id: data.klant } }),
        ...(data.tags === undefined ? {} : { tags: data.tags }),
        ...(data.link === undefined ? {} : { link: withScheme(data.link) }),
        ...(data.fITLYOSID === undefined ? {} : { fITLYOSID: data.fITLYOSID }),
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
      soort: z.string().nullable().optional(),
      bewijsniveau: z.string().nullable().optional(),
      tekst: z.string().optional(),
      klant: z.string().nullable().optional(),
      tags: z.string().optional(),
      link: z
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
        ...(data.bewijsniveau === undefined
          ? {}
          : {
              bewijsniveau:
                data.bewijsniveau === null
                  ? null
                  : choiceIn(
                      await ds.choices(updateMutation, 'bewijsniveau'),
                      data.bewijsniveau,
                    ),
            }),
        ...(data.tekst === undefined ? {} : { tekst: data.tekst }),
        ...(data.klant === undefined
          ? {}
          : { klant: data.klant === null ? null : { id: data.klant } }),
        ...(data.tags === undefined ? {} : { tags: data.tags }),
        ...(data.link === undefined ? {} : { link: withScheme(data.link) }),
        ...(data.fITLYOSID === undefined ? {} : { fITLYOSID: data.fITLYOSID }),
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
