import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, idsOf, linkId, linksOf } from '#/lib/field-values.ts'

/**
 * The content table as the app reads and writes it: its fields, its query and its mutations, the
 * server functions every view calls, and the one row shape they all hold a content in. A view
 * imports what it shows from here and declares no query or write of its own, so a field added to
 * content is added here first — FIELDS or the extras, the query, the mutations, the validators —
 * and then shown where it belongs.
 *
 * The query also reads the roles a board's card shows: the owner, the due date, the priority, the
 * records it belongs to and the owner's picture. No mutation writes them. Writes are the title, the
 * status and the extras.
 */

export const FIELDS = {
  title: { name: 'Titel', id: 'ZRfwi' } as const,
  recordKey: null as { name: never; id: never } | null,
  recordCreated: { name: 'Created', id: 'fH4sB' } as { name: 'Created'; id: 'fH4sB' } | null,
  status: { name: 'Status', id: '9iCZ0' } as { name: 'Status'; id: '9iCZ0' } | null,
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
  return trimmed === '' || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

/** Rows per page of a list. */
export const PAGE_SIZE = 50

/** Cards per page of one board column: its first read, and each one it asks for as it scrolls. */
export const COLUMN_PAGE_SIZE = 25

export const itemsQuery = defineQuery({
  id: 'readContent',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  fields: {
    'Titel': 'ZRfwi',
    'Created': 'fH4sB',
    'Status': '9iCZ0',
    'klant': '6gcdI',
    'hook': '4zuKq',
    'angle': '0rHkG',
    'script': '9npmo',
    'filmdatum': 'go9kc',
    'advertentie': 'GT6Vv',
    'driveLink': 'ecw4y',
    'created': 'fH4sB',
    'lastModified': 'zJnnY',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'], customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba', '0688b0ee-45cd-49ca-933e-62b91fe914a1', '369b8300-9d6b-4cbd-8173-92ebe829557d'] },
})

export const createMutation = defineMutation({
  id: 'addContent',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  operation: 'create',
  fields: {
    'Titel': 'ZRfwi',
    'Status': '9iCZ0',
    'klant': '6gcdI',
    'hook': '4zuKq',
    'angle': '0rHkG',
    'script': '9npmo',
    'filmdatum': 'go9kc',
    'advertentie': 'GT6Vv',
    'driveLink': 'ecw4y',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'], customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba', '0688b0ee-45cd-49ca-933e-62b91fe914a1'] },
})

export const updateMutation = defineMutation({
  id: 'updateContent',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  operation: 'update',
  fields: {
    'Titel': 'ZRfwi',
    'Status': '9iCZ0',
    'klant': '6gcdI',
    'hook': '4zuKq',
    'angle': '0rHkG',
    'script': '9npmo',
    'filmdatum': 'go9kc',
    'advertentie': 'GT6Vv',
    'driveLink': 'ecw4y',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'], customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba', '0688b0ee-45cd-49ca-933e-62b91fe914a1'] },
})

export const deleteMutation = defineMutation({
  id: 'deleteContent',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  operation: 'delete',
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'], customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba', '0688b0ee-45cd-49ca-933e-62b91fe914a1'] },
})

/**
 * What each control picks from, by field: the status's and every SELECT's choices as the field holds them
 * now, and the rows each linked field can point at. Read once by a page and handed to its controls.
 */
export type Options = Record<string, Array<{ id: string; label: string; color?: string | null }> | undefined>

/** The rows Klant can point at, for the control that sets it. */
const klantOptionsQuery = defineQuery({
  id: 'readContentKlantOptions',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  fields: {
    'Label': 'UwxjZ',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'], customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba', '0688b0ee-45cd-49ca-933e-62b91fe914a1', '369b8300-9d6b-4cbd-8173-92ebe829557d'] },
})

/** The rows Advertentie can point at, for the control that sets it. */
const advertentieOptionsQuery = defineQuery({
  id: 'readContentAdvertentieOptions',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  fields: {
    'Label': 'biwAY',
  },
  permissions: { userGroupTypes: ['LOGGED_IN_USERS'], customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba', '0688b0ee-45cd-49ca-933e-62b91fe914a1', '369b8300-9d6b-4cbd-8173-92ebe829557d'] },
})

/**
 * Every list a control picks from, for a loader to hand its page, its drawer and its Add dialog. Choices
 * are read live, so one added in Studio shows without a new build. Each list is a request of its own, so
 * all of them are read at once.
 */
export const loadOptions = createServerFn().handler(async (): Promise<Options> => {
  const lists = {
    ...(FIELDS.status ? { status: ds.choices(itemsQuery, FIELDS.status.name) } : {}),
    // Under the role's field name, so an extra named priority keeps its own.
    ...(FIELDS.priority ? { [FIELDS.priority.name]: ds.choices(itemsQuery, FIELDS.priority.name) } : {}),
    klant: ds.options(klantOptionsQuery, { label: 'Label', limit: 200 }).then(page => page.options),
    advertentie: ds.options(advertentieOptionsQuery, { label: 'Label', limit: 200 }).then(page => page.options),
  }
  return Object.fromEntries(await Promise.all(Object.entries(lists).map(async ([key, list]) => [key, await list] as const)))
})

/**
 * A choice id as a SELECT write takes it, once it is one of `choices`, the field's own now. Softr adds a
 * choice for an id it does not know, so a stale or forged id is refused rather than written.
 */
export function choiceIn(choices: Array<{ id: string }>, id: string): { id: string } {
  if (!choices.some(choice => choice.id === id)) throw new Error(`No choice with id "${id}"`)
  return { id }
}

/** What the list reads with: each of its search params, where to start, and the one board column it reads, if any. */
export const ListFilters = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  sort: z.string().optional(),
  dir: z.enum(['asc', 'desc']).optional(),
  klant: z.string().optional(),
  // Load more sends `nextOffset` back as is: a row position, also as a numeric string, or the
  // datasource's own cursor, which is any other string.
  offset: z.union([z.coerce.number().int().min(0), z.string()]).optional(),
  /** A board column's choice id: only the rows with that status, a column's page at a time. */
  column: z.string().optional(),
})

/** One page of content, or of one board column, filtered and sorted as the list's search params say. */
export const listItems = createServerFn()
  .validator(ListFilters)
  // The call whole, not its data alone: a Mine filter reads the visitor off `call.context`.
  .handler(async (call) => {
    const { data } = call
    // Declared inside the handler, never beside it: a function at module level that calls `ds` stays in the
    // browser bundle with its server-only import, and the build refuses the page.
    let list = ds.list(itemsQuery).limit(data.column === undefined ? PAGE_SIZE : COLUMN_PAGE_SIZE).offset(data.offset ?? null)
    const search = data.q
    if (search !== undefined && search !== '') {
      list = list.where(q => q[FIELDS.title.name].contains(search))
    }
    if (FIELDS.status) {
      const status = FIELDS.status
      const statusIds = idsOf(data.status)
      if (statusIds.length > 0) {
        list = list.where(q => q[status.name].isOneOf(statusIds))
      }
      // One board column: only the rows with its status.
      const column = data.column
      if (column !== undefined) {
        list = list.where(q => q[status.name].is(column))
      }
    }
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where(q => q['klant'].isOneOf(klantIds))
    }
    if (data.sort !== undefined) {
      const { sort, dir } = data
      list = list.orderBy(q => {
        // A stale URL can name a field the query no longer has, so the lookup is one that can miss.
        const field = (q as Partial<typeof q>)[sort as keyof typeof q]
        // Unknown field (stale URL): fall back to title sort rather than crashing.
        if (!field) return dir === 'desc' ? q[FIELDS.title.name].desc : q[FIELDS.title.name].asc
        return dir === 'desc' ? field.desc : field.asc
      })
    }
    list = list.orderBy(q => q['filmdatum'].asc)
    const { records, total, nextOffset } = await list
    return { records, total, nextOffset }
  })

/**
 * One content by its id, or null when there is none. Given the list's search params, it is null too when
 * they leave the content out: a board reads an edited card this way to learn whether it still belongs.
 */
export const loadRecord = createServerFn()
  .validator(ListFilters.extend({ recordId: z.string() }))
  .handler(async (call) => {
    const { data } = call
    let list = ds.get(itemsQuery, { id: data.recordId })
    const search = data.q
    if (search !== undefined && search !== '') {
      list = list.where(q => q[FIELDS.title.name].contains(search))
    }
    if (FIELDS.status) {
      const status = FIELDS.status
      const statusIds = idsOf(data.status)
      if (statusIds.length > 0) {
        list = list.where(q => q[status.name].isOneOf(statusIds))
      }
      // One board column: only the rows with its status.
      const column = data.column
      if (column !== undefined) {
        list = list.where(q => q[status.name].is(column))
      }
    }
    const klantIds = idsOf(data.klant)
    if (klantIds.length > 0) {
      list = list.where(q => q['klant'].isOneOf(klantIds))
    }
    return await list
  })

/** A content as the datasource answers with it. */
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadRecord>>>

/** A content as every view holds it: the title as text, the status as its choice id, each field as its control takes it. */
export type Row = {
  id: string
  title: string
  status: string | null
  /** The key the datasource names it by, as BUG-12, when it computes one; '' otherwise. A board's card has none. */
  recordKey?: string
  /** When it was made, with a created-at stamp; null otherwise. A board's card has none. */
  recordCreated?: string | null
  klant: { id: string; label: string } | null
  hook: string
  angle: string
  script: string
  filmdatum: string | null
  advertentie: { id: string; label: string } | null
  driveLink: string
  lastModified?: unknown
}

/** What a save changed on a row: the shape a drawer's `onSaved` hands the view behind it. */
export type Patch = Partial<Omit<Row, 'id'>>

/** A content as read, as a row. */
export function toRow(record: Loaded): Row {
  return {
    id: record.id,
    title: fieldText(record.fields[FIELDS.title.name]),
    status: FIELDS.status ? linkId(record.fields[FIELDS.status.name]) : null,
    recordKey: FIELDS.recordKey ? fieldText(record.fields[FIELDS.recordKey.name]) : '',
    recordCreated: FIELDS.recordCreated ? dateText(record.fields[FIELDS.recordCreated.name]) : null,
    klant: linksOf(record.fields['klant'])[0] ?? null,
    hook: fieldText(record.fields['hook']),
    angle: fieldText(record.fields['angle']),
    script: fieldText(record.fields['script']),
    filmdatum: dateText(record.fields['filmdatum']),
    advertentie: linksOf(record.fields['advertentie'])[0] ?? null,
    driveLink: fieldText(record.fields['driveLink']),
    lastModified: record.fields['lastModified'],
  }
}

/** Makes a content, and answers with it as read. */
export const createItem = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      title: z.string().trim().min(1, 'A name is required'),
      status: z.string().nullable(),
      klant: z.string().nullable().optional(),
      hook: z.string().optional(),
      angle: z.string().optional(),
      script: z.string().optional(),
      filmdatum: z.string().nullable().optional(),
      advertentie: z.string().nullable().optional(),
      driveLink: z.string().trim().pipe(z.union([z.literal(''), z.string().regex(/^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/, 'Enter a valid web address')])).optional(),
    }),
  )
  .handler(async (call) => {
    const { data } = call
    const status = FIELDS.status
    const created = await ds.create(createMutation, {
      data: {
        [FIELDS.title.name]: data.title,
        ...(status && data.status !== null ? { [status.name]: choiceIn(await ds.choices(createMutation, status.name), data.status) } : {}),
        ...(data.klant === undefined ? {} : { 'klant': data.klant === null ? null : { id: data.klant } }),
        ...(data.hook === undefined ? {} : { 'hook': data.hook }),
        ...(data.angle === undefined ? {} : { 'angle': data.angle }),
        ...(data.script === undefined ? {} : { 'script': data.script }),
        ...(data.filmdatum === undefined ? {} : { 'filmdatum': data.filmdatum }),
        ...(data.advertentie === undefined ? {} : { 'advertentie': data.advertentie === null ? null : { id: data.advertentie } }),
        ...(data.driveLink === undefined ? {} : { 'driveLink': withScheme(data.driveLink) }),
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
      hook: z.string().optional(),
      angle: z.string().optional(),
      script: z.string().optional(),
      filmdatum: z.string().nullable().optional(),
      advertentie: z.string().nullable().optional(),
      driveLink: z.string().trim().pipe(z.union([z.literal(''), z.string().regex(/^(https?:\/\/)?([^\s./?#@:]+\.)+[^\s./?#@:\d]{2,}(:\d{1,5})?([/?#]\S*)?$/, 'Enter a valid web address')])).optional(),
    }),
  )
  .handler(async (call) => {
    const { data } = call
    const status = FIELDS.status
    const updated = await ds.update(updateMutation, {
      id: data.recordId,
      data: {
        ...(data.title === undefined ? {} : { [FIELDS.title.name]: data.title }),
        ...(status && data.status !== undefined
          ? { [status.name]: data.status === null ? null : choiceIn(await ds.choices(updateMutation, status.name), data.status) }
          : {}),
        ...(data.klant === undefined ? {} : { 'klant': data.klant === null ? null : { id: data.klant } }),
        ...(data.hook === undefined ? {} : { 'hook': data.hook }),
        ...(data.angle === undefined ? {} : { 'angle': data.angle }),
        ...(data.script === undefined ? {} : { 'script': data.script }),
        ...(data.filmdatum === undefined ? {} : { 'filmdatum': data.filmdatum }),
        ...(data.advertentie === undefined ? {} : { 'advertentie': data.advertentie === null ? null : { id: data.advertentie } }),
        ...(data.driveLink === undefined ? {} : { 'driveLink': withScheme(data.driveLink) }),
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
