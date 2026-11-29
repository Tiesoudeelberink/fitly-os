import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { auth, ds } from '@softr/sdk/server'
import { todayIn } from '#/lib/today.ts'

/**
 * The client dashboard per client, exactly as FITLY OS computes it (same KPI module, same decision
 * rules), stored as one JSON document per client with all periods. The Softr app only renders it.
 * Imported by managers from FITLY OS's export; never typed by hand.
 */

const MANAGERS = '0f84512f-607a-43ec-af24-58403b0551ba'

const listQuery = defineQuery({
  id: 'klantdashboardList',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
    status: 'RvTTV',
    bijgewerkt: 'h9aJk',
    datatm: '5PIBa',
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

const oneQuery = defineQuery({
  id: 'klantdashboardOne',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
    bijgewerkt: 'h9aJk',
    dashboard: 'uZ52Z',
    dashboard2: 'Sv3gu',
    dashboard3: 'l60ip',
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

/** A long-text field holds at most 64 kB; the document is cut in two parts on a character boundary. */
const PART_BYTES = 60_000
const PARTS = 3
function splitDocument(text: string): string[] {
  const enc = new TextEncoder()
  const parts: string[] = []
  let current = ''
  let bytes = 0
  for (const ch of text) {
    const b = enc.encode(ch).length
    if (bytes + b > PART_BYTES) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += b
  }
  parts.push(current)
  if (parts.length > PARTS)
    throw new Error('Dashboard te groot voor drie tekstvelden')
  while (parts.length < PARTS) parts.push('')
  return parts
}
const documentOf = (f: {
  dashboard?: string | null
  dashboard2?: string | null
  dashboard3?: string | null
}) => `${f.dashboard ?? ''}${f.dashboard2 ?? ''}${f.dashboard3 ?? ''}`

const createRow = defineMutation({
  id: 'klantdashboardCreate',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  operation: 'create',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
    status: 'RvTTV',
    bijgewerkt: 'h9aJk',
    datatm: '5PIBa',
    dashboard: 'uZ52Z',
    dashboard2: 'Sv3gu',
    dashboard3: 'l60ip',
    content: 'X1ces',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const updateRow = defineMutation({
  id: 'klantdashboardUpdate',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  operation: 'update',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
    status: 'RvTTV',
    bijgewerkt: 'h9aJk',
    datatm: '5PIBa',
    dashboard: 'uZ52Z',
    dashboard2: 'Sv3gu',
    dashboard3: 'l60ip',
    content: 'X1ces',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

export const loadKlantdashboards = createServerFn().handler(async () => {
  const { records } = await ds.list(listQuery).limit(100)
  return records
    .map((r) => ({
      id: r.id,
      klant: r.fields.klant ?? 'Zonder naam',
      slug: r.fields.slug ?? '',
      status: r.fields.status ?? null,
      bijgewerkt: r.fields.bijgewerkt ?? null,
      datatm: r.fields.datatm ?? null,
    }))
    .filter((r) => r.slug !== '')
    .sort((a, b) => a.klant.localeCompare(b.klant, 'nl'))
})

export const loadKlantdashboard = createServerFn()
  .validator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { records } = await ds
      .list(oneQuery)
      .where((q) => q.slug.is(data.slug))
      .limit(1)
    const row = records[0]
    if (!row?.fields.dashboard) return null
    // The document is produced by FITLY OS and passed on as text; the page parses it.
    return {
      bijgewerkt: row.fields.bijgewerkt ?? null,
      dashboard: documentOf(row.fields),
    }
  })

const clientIn = z
  .object({
    slug: z.string().min(1),
    name: z.string().min(1),
    status: z.string().nullable().optional(),
    dataEnd: z.string().nullable().optional(),
  })
  .passthrough()

/** Managers only. Reads the export from the private FITLY OS storage through a short-lived signed link. */
export const importKlantdashboards = createServerFn({ method: 'POST' })
  .validator(z.object({ url: z.string().url() }))
  .handler(async ({ data, context }) => {
    if (!context.user?.userGroupIds.includes(MANAGERS))
      throw new Error('Alleen managers mogen importeren.')
    const url = new URL(data.url)
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'vezhygmrvbvmysbqsayp.supabase.co'
    )
      throw new Error('Onbekende bron')
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Bestand niet op te halen (${res.status})`)
    const body = z
      .object({ generatedAt: z.string(), clients: z.array(clientIn) })
      .parse(await res.json())
    const { records } = await ds.list(listQuery).limit(100)
    const bySlug = new Map(records.map((r) => [r.fields.slug ?? '', r.id]))
    let created = 0
    let updated = 0
    for (const c of body.clients) {
      // Content & Scripts lives in its own field: the content pages read only that, the dashboard stays smaller.
      const { contentIntel, ...dashboardDoc } = c as typeof c & {
        contentIntel?: unknown
      }
      const content =
        contentIntel === undefined ? null : JSON.stringify(contentIntel)
      if (content !== null && new TextEncoder().encode(content).length > 64000)
        throw new Error(
          `Contentgegevens van ${c.name} zijn te groot voor het veld (${content.length} tekens).`,
        )
      const [part1 = '', part2 = '', part3 = ''] = splitDocument(
        JSON.stringify(dashboardDoc),
      )
      const values = {
        klant: c.name,
        slug: c.slug,
        status: c.status ?? null,
        bijgewerkt: body.generatedAt,
        datatm: c.dataEnd ?? null,
        dashboard: part1,
        dashboard2: part2 === '' ? null : part2,
        dashboard3: part3 === '' ? null : part3,
        content,
      }
      const id = bySlug.get(c.slug)
      if (id) {
        await ds.update(updateRow, { id, data: values })
        updated++
      } else {
        await ds.create(createRow, { data: values })
        created++
      }
    }
    return { created, updated, generatedAt: body.generatedAt }
  })

// ── Actions from the dashboard: advice → task, decision → log line, week figures → draft update ──
// Nothing here touches Meta or GoHighLevel and nothing is sent to the client.

const TEAM_WRITE = [
  '0f84512f-607a-43ec-af24-58403b0551ba',
  '0688b0ee-45cd-49ca-933e-62b91fe914a1',
]

const klantByName = defineQuery({
  id: 'klantdashboardKlantByName',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  fields: { Label: 'UwxjZ' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

const usersByEmail = defineQuery({
  id: 'klantdashboardVisitor',
  datasourceId: '1fb6ef66-e03f-450f-8f29-993a814256ed',
  fields: { Email: 'loNrG' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

const takenRead = defineQuery({
  id: 'klantdashboardTakenRead',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  fields: {
    Titel: 'eSQU1',
    Status: 'HvkA3',
    klant: 'ssYHz',
    deadline: '6FU1b',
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

const takenCreate = defineMutation({
  id: 'klantdashboardTakenCreate',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
  operation: 'create',
  fields: {
    Titel: 'eSQU1',
    Status: 'HvkA3',
    details: 'inD5G',
    klant: 'ssYHz',
    toegewezenAan: 'Lx5R8',
    deadline: '6FU1b',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const logRead = defineQuery({
  id: 'klantdashboardLogRead',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  fields: {
    Titel: '9BgUG',
    klant: 'eyhyu',
    soort: '6debc',
    details: 'flnTp',
    datum: 'jXtof',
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

const logCreate = defineMutation({
  id: 'klantdashboardLogCreate',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  operation: 'create',
  fields: {
    Titel: '9BgUG',
    klant: 'eyhyu',
    soort: '6debc',
    beslissing: '5svK0',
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

const updatesRead = defineQuery({
  id: 'klantdashboardUpdatesRead',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  fields: { Titel: 'LXDsI', klant: 'RvzlB', periodeVan: '6h7mX' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

const updatesCreate = defineMutation({
  id: 'klantdashboardUpdatesCreate',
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
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const TAKEN_OPEN = '19384e2b-123f-43eb-95f7-0bc1a421519e'
const LOG_BESLISSING = '56bebf67-97bf-46e1-b702-ab4167a93757'
const UPDATE_CONCEPT = '687946c0-c5e5-4e99-9c79-97e831ee4874'

function mayWrite(groups: string[] | undefined) {
  if (!groups?.some((g) => TEAM_WRITE.includes(g)))
    throw new Error('Alleen managers en media buyers mogen dit vastleggen.')
}

/** The client of a dashboard as a Klanten row id, found by the dashboard's client name. */
async function klantOf(slug: string): Promise<{ name: string; id: string }> {
  const { records } = await ds
    .list(oneQuery)
    .where((q) => q.slug.is(slug))
    .limit(1)
  const name = records[0]?.fields.klant
  if (!name) throw new Error('Onbekend klantdashboard')
  const { records: klanten } = await ds
    .list(klantByName)
    .where((q) => q.Label.is(name))
    .limit(1)
  const id = klanten[0]?.id
  if (!id) throw new Error(`Klant "${name}" staat niet in Klanten`)
  return { name, id }
}

/** Advice → an open task, owned by whoever clicks; the same open task twice is not made twice. */
export const createTaskFromAdvice = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      slug: z.string().min(1),
      title: z.string().trim().min(1).max(200),
      details: z.string().max(4000),
      deadline: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable(),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const klant = await klantOf(data.slug)
    const { records: open } = await ds
      .list(takenRead)
      .where((q) => q.klant.is(klant.id))
      .where((q) => q.Status.is(TAKEN_OPEN))
      .where((q) => q.Titel.is(data.title))
      .limit(1)
    if (open[0]) return { id: open[0].id, existing: true }
    const email = context.user?.email
    const { records: me } =
      email === undefined
        ? { records: [] }
        : await ds
            .list(usersByEmail)
            .where((q) => q.Email.is(email))
            .limit(1)
    const created = await ds.create(takenCreate, {
      data: {
        Titel: data.title,
        Status: { id: TAKEN_OPEN },
        details: data.details,
        klant: { id: klant.id },
        ...(me[0] ? { toegewezenAan: { id: me[0].id } } : {}),
        ...(data.deadline ? { deadline: data.deadline } : {}),
      },
    })
    return { id: created.id, existing: false }
  })

/** The marker a recorded decision carries in its details, so a later analysis can compare against it. */
const MARK =
  /\[beslissing ([a-z_]+) basis=([a-z_]+) evaluatie=(\d{4}-\d{2}-\d{2}|geen)\]/

/** Decisions recorded for this client, newest first: what the Decision Center must not contradict. */
export const loadDecisions = createServerFn()
  .validator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }) => {
    const klant = await klantOf(data.slug).catch(() => null)
    if (!klant) return []
    const { records } = await ds
      .list(logRead)
      .where((q) => q.klant.is(klant.id))
      .where((q) => q.soort.is(LOG_BESLISSING))
      .orderBy((q) => q.datum.desc)
      .limit(20)
    return records.flatMap((r) => {
      const m = MARK.exec(String(r.fields.details ?? ''))
      const [, decision, basis, evaluate] = m ?? []
      if (!decision || !basis || !evaluate) return []
      return [
        {
          title: String(r.fields.Titel ?? ''),
          decision,
          basis,
          evaluateOn: evaluate === 'geen' ? null : evaluate,
          decidedOn:
            typeof r.fields.datum === 'string'
              ? r.fields.datum.slice(0, 10)
              : null,
        },
      ]
    })
  })

/** Records the primary decision in the Logboek (kind Beslissing), with its evidence and evaluation date. */
export const recordDecision = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      slug: z.string().min(1),
      decision: z.enum([
        'behouden',
        'monitoren',
        'optimaliseren',
        'opschaling_onderzoeken',
        'recovery',
        'onvoldoende_data',
      ]),
      label: z.string().min(1).max(60),
      basis: z.string().regex(/^[a-z_]+$/),
      diagnosis: z.string().max(1000),
      evaluateOn: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable(),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const klant = await klantOf(data.slug)
    const owner = await auth.currentUserRow(context.user, usersByEmail, 'Email')
    if (!owner) throw new Error('Je account staat niet in Users.')
    // The Beslissing choice only when the log field knows the label; the decision itself is in the marker.
    const choices = await ds.choices(logCreate, 'beslissing')
    const choice = choices.find(
      (c) => c.label.toLowerCase() === data.label.toLowerCase(),
    )
    const created = await ds.create(logCreate, {
      data: {
        Titel: `Beslissing: ${data.label}`,
        klant: { id: klant.id },
        soort: { id: LOG_BESLISSING },
        ...(choice ? { beslissing: { id: choice.id } } : {}),
        details: `${data.diagnosis}\n[beslissing ${data.decision} basis=${data.basis} evaluatie=${data.evaluateOn ?? 'geen'}]`,
        datum: todayIn(context.formatting.timeZone).day,
        door: { id: owner.id },
      },
    })
    return { id: created.id }
  })

type WeekKpi = {
  spend: number | null
  metaLeads: number | null
  cpl: number | null
  intakes: number | null
  clients: number | null
  spendChange: number | null
  leadsChange: number | null
  cplChange: number | null
}

/**
 * A draft week update from the stored 7-day figures, as Concept: someone reads it and sends it by hand.
 * The same week twice gives the existing draft back.
 */
export const generateWeekupdate = createServerFn({ method: 'POST' })
  .validator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const klant = await klantOf(data.slug)
    const { records } = await ds
      .list(oneQuery)
      .where((q) => q.slug.is(data.slug))
      .limit(1)
    const doc = JSON.parse(
      records[0] ? documentOf(records[0].fields) : '{}',
    ) as {
      name: string
      guarantee: { target: number | null; revenue: number | null }
      periods: {
        key: string
        since: string | null
        until: string
        kpi: WeekKpi
        decision?: { actions: { title: string; action: string }[] }
      }[]
    }
    const w = doc.periods.find((p) => p.key === '7d')
    const since = w?.since
    if (!w || !since) throw new Error('Geen weekcijfers in dit dashboard')
    const { records: existing } = await ds
      .list(updatesRead)
      .where((q) => q.klant.is(klant.id))
      .where((q) => q.periodeVan.is(since))
      .limit(1)
    if (existing[0]) return { id: existing[0].id, existing: true }
    const eur = (v: number | null) =>
      v === null
        ? 'onbekend'
        : `€${v.toLocaleString('nl-NL', { maximumFractionDigits: v < 100 ? 2 : 0 })}`
    const n = (v: number | null) =>
      v === null ? 'onbekend' : v.toLocaleString('nl-NL')
    const ch = (v: number | null) =>
      v === null
        ? ''
        : ` (${v > 0 ? '+' : ''}${Math.round(v * 100)}% t.o.v. vorige week)`
    const k = w.kpi
    const d = (s: string) => s.split('-').reverse().join('-')
    const g = doc.guarantee
    const lines = [
      `Hoi! Hier de update van ${d(since)} t/m ${d(w.until)}:`,
      '',
      `• Advertentiebudget besteed: ${eur(k.spend)}${ch(k.spendChange)}`,
      `• Leads: ${n(k.metaLeads)}${ch(k.leadsChange)}`,
      `• Kosten per lead: ${eur(k.cpl)}${ch(k.cplChange)}`,
      `• Intakes ingepland: ${n(k.intakes)}`,
      `• Nieuwe klanten: ${n(k.clients)}`,
      ...(g.target !== null && g.revenue !== null
        ? [
            '',
            g.revenue >= g.target
              ? `Omzetgarantie behaald: ${eur(g.revenue)} van ${eur(g.target)}.`
              : `Omzetgarantie: ${eur(g.revenue)} van ${eur(g.target)}.`,
          ]
        : []),
      ...(w.decision?.actions[0]
        ? ['', `Focus komende week: ${w.decision.actions[0].action}`]
        : []),
    ]
    const choices = await ds.choices(updatesCreate, 'soort')
    const week = choices.find((c) => /week/i.test(c.label))
    const created = await ds.create(updatesCreate, {
      data: {
        Titel: `Weekupdate ${doc.name} ${d(since)}`,
        Status: { id: UPDATE_CONCEPT },
        klant: { id: klant.id },
        ...(week ? { soort: { id: week.id } } : {}),
        periodeVan: since,
        periodeTotEnMet: w.until,
        tekst: lines.join('\n'),
      },
    })
    return { id: created.id, existing: false }
  })
