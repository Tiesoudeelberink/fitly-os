import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { auth, ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, linkId, linksOf } from '#/lib/field-values.ts'
import { todayIn } from '#/lib/today.ts'

/**
 * Weekly Intelligence: the overview of all clients for the Monday review, and one client's week
 * workspace (weeks, archive, tasks, draft updates, notes). Figures come from the FITLY OS export in
 * Klantdashboards; tasks, draft updates and notes are this app's own tables. Nothing here changes Meta
 * or GoHighLevel and nothing is sent to a client.
 */

const TEAM = [
  '0f84512f-607a-43ec-af24-58403b0551ba',
  '0688b0ee-45cd-49ca-933e-62b91fe914a1',
]

const dashboardsQuery = defineQuery({
  id: 'weeklyDashboards',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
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

const tasksQuery = defineQuery({
  id: 'weeklyTasks',
  datasourceId: '284ccc58-4c9e-449d-8792-42ede4b7c333',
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
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

const updatesQuery = defineQuery({
  id: 'weeklyUpdates',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  fields: {
    Titel: 'LXDsI',
    Status: 'c21UV',
    klant: 'RvzlB',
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
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
})

const notesQuery = defineQuery({
  id: 'weeklyNotes',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  fields: {
    Titel: '9BgUG',
    klant: 'eyhyu',
    soort: '6debc',
    details: 'flnTp',
    datum: 'jXtof',
    door: 'JKSmJ',
    notitietype: 'aAIRp',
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

const noteCreate = defineMutation({
  id: 'weeklyNoteCreate',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  operation: 'create',
  fields: {
    Titel: '9BgUG',
    klant: 'eyhyu',
    soort: '6debc',
    details: 'flnTp',
    datum: 'jXtof',
    door: 'JKSmJ',
    notitietype: 'aAIRp',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const klantQuery = defineQuery({
  id: 'weeklyKlant',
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

const usersQuery = defineQuery({
  id: 'weeklyUsers',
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

const TAKEN_OPEN = '19384e2b-123f-43eb-95f7-0bc1a421519e'
const UPDATE_SENT = '1db4079a-d89f-4de2-8539-1bd45b5bfaba'

/** Note kinds and types, as the Logboek fields hold them. */
export const NOTE_SOORT = {
  'b0e22ff9-f6a5-406c-ac6d-623662263985': 'Klantcontact',
  'c9ddc463-51aa-4f28-bd87-3ac7b8ab437d': 'Activiteit',
  '82042893-afa0-44df-8de5-6dcee1ac7b24': 'Campagnewijziging',
} as const
export const NOTE_TYPE = {
  'a148728f-5bf2-4550-8812-e5633c2ec866': 'Bevestigd feit',
  '5b2f808a-5246-4355-8e14-34afd2451b14': 'Observatie',
  'd5f6ba4a-66a2-47ae-bbe6-7547bb148cc4': 'Hypothese',
} as const

const docOf = (f: {
  dashboard?: string | null
  dashboard2?: string | null
  dashboard3?: string | null
}) => `${f.dashboard ?? ''}${f.dashboard2 ?? ''}${f.dashboard3 ?? ''}`

type N = number | null
type DocLite = {
  name?: string
  mediaBuyer?: string | null
  week?: N
  historical?: boolean
  dataEnd?: string | null
  contract?: { end: string | null } | null
  dataQuality?: { level: string }
  periods?: {
    key: string
    kpi?: {
      spend: N
      metaLeads: N
      cpl: N
      shows: N
      clients: N
      costPerClient: N
      telIntakes?: N
      locIntakes?: N
    }
    decision?: {
      decision: string
      label: string
      basis: string
      diagnosis: string
      actions: { title: string }[]
    }
  }[]
  weekly?: {
    weeks: {
      n: number
      since: string
      until: string
      complete: boolean
      update: { status: string } | null
    }[]
  } | null
}

export type WeeklyRow = {
  slug: string
  name: string
  mediaBuyer: string | null
  week: N
  weeksLeft: N
  historical: boolean
  dataEnd: string | null
  quality: string | null
  spend: N
  metaLeads: N
  cpl: N
  telIntakes: N
  locIntakes: N
  shows: N
  clients: N
  costPerClient: N
  decision: string | null
  decisionLabel: string | null
  basis: string | null
  insight: string | null
  recommendation: string | null
  urgency: number
  reportWeek: number | null
  updateStatus: 'Verstuurd' | 'Concept' | 'Nog niet gegenereerd' | 'Onbekend'
  openTasks: number
}

const URGENCY: Record<string, number> = {
  recovery: 4,
  optimaliseren: 3,
  monitoren: 2,
  onvoldoende_data: 1,
  behouden: 0,
  opschaling_onderzoeken: 0,
}

/** Every client with an imported dashboard, with this week's figures, advice and open work. */
export const loadWeeklyOverview = createServerFn().handler(
  async (): Promise<WeeklyRow[]> => {
    const [{ records: dashes }, { records: tasks }, { records: updates }] =
      await Promise.all([
        ds.list(dashboardsQuery).limit(100),
        ds
          .list(tasksQuery)
          .where((q) => q.Status.is(TAKEN_OPEN))
          .limit(500),
        ds.list(updatesQuery).limit(500),
      ])
    const openBy = new Map<string, number>()
    for (const t of tasks) {
      const k = linksOf(t.fields.klant)[0]?.label
      if (k) openBy.set(k, (openBy.get(k) ?? 0) + 1)
    }
    return dashes
      .filter((r) => (r.fields.slug ?? '') !== '')
      .map((r) => {
        const name = r.fields.klant ?? r.fields.slug ?? ''
        let doc: DocLite = {}
        try {
          doc = JSON.parse(docOf(r.fields)) as DocLite
        } catch {
          doc = {}
        }
        const p = doc.periods?.find((x) => x.key === '7d')
        const k = p?.kpi
        const dc = p?.decision
        const weeks = doc.weekly?.weeks ?? []
        const report = [...weeks].reverse().find((w) => w.complete) ?? null
        const draft = report
          ? updates.find(
              (u) =>
                linksOf(u.fields.klant)[0]?.label === name &&
                dateText(u.fields.periodeVan) === report.since,
            )
          : undefined
        const updateStatus: WeeklyRow['updateStatus'] = !report
          ? 'Onbekend'
          : report.update?.status === 'verstuurd'
            ? 'Verstuurd'
            : draft
              ? linkId(draft.fields.Status) === UPDATE_SENT
                ? 'Verstuurd'
                : 'Concept'
              : 'Nog niet gegenereerd'
        const end = doc.contract?.end ?? null
        const ref = doc.dataEnd ?? null
        const weeksLeft =
          end && ref
            ? Math.max(
                0,
                Math.ceil(
                  (Date.parse(end) - Date.parse(ref)) / (7 * 86_400_000),
                ),
              )
            : null
        return {
          slug: r.fields.slug ?? '',
          name,
          mediaBuyer: doc.mediaBuyer ?? null,
          week: doc.week ?? null,
          weeksLeft,
          historical: doc.historical ?? true,
          dataEnd: doc.dataEnd ?? null,
          quality: doc.dataQuality?.level ?? null,
          spend: k?.spend ?? null,
          metaLeads: k?.metaLeads ?? null,
          cpl: k?.cpl ?? null,
          telIntakes: k?.telIntakes ?? null,
          locIntakes: k?.locIntakes ?? null,
          shows: k?.shows ?? null,
          clients: k?.clients ?? null,
          costPerClient: k?.costPerClient ?? null,
          decision: dc?.decision ?? null,
          decisionLabel: dc?.label ?? null,
          basis: dc?.basis ?? null,
          insight: dc?.diagnosis ?? null,
          recommendation: dc?.actions[0]?.title ?? null,
          urgency: dc ? (URGENCY[dc.decision] ?? 1) : -1,
          reportWeek: report?.n ?? null,
          updateStatus,
          openTasks: openBy.get(name) ?? 0,
        }
      })
      .sort((a, b) => b.urgency - a.urgency || a.name.localeCompare(b.name, 'nl'))
  },
)

export type WeeklyTask = {
  id: string
  title: string
  details: string
  open: boolean
  deadline: string | null
  owner: string | null
}
export type WeeklyDraft = {
  id: string
  title: string
  sent: boolean
  since: string | null
  until: string | null
  text: string
  sentOn: string | null
}
export type WeeklyNote = {
  id: string
  title: string
  details: string
  date: string | null
  soort: string | null
  type: string | null
  by: string | null
}

/** One client's week workspace: the dashboard document plus this app's tasks, drafts and notes. */
export const loadWeeklyClient = createServerFn()
  .validator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { records } = await ds
      .list(dashboardsQuery)
      .where((q) => q.slug.is(data.slug))
      .limit(1)
    const row = records[0]
    if (!row?.fields.dashboard) return null
    const name = row.fields.klant ?? ''
    const { records: klanten } = await ds
      .list(klantQuery)
      .where((q) => q.Label.is(name))
      .limit(1)
    const klantId = klanten[0]?.id ?? null
    const [tasks, drafts, notes] = klantId
      ? await Promise.all([
          ds
            .list(tasksQuery)
            .where((q) => q.klant.is(klantId))
            .orderBy((q) => q.deadline.asc)
            .limit(100),
          ds
            .list(updatesQuery)
            .where((q) => q.klant.is(klantId))
            .orderBy((q) => q.periodeVan.desc)
            .limit(60),
          ds
            .list(notesQuery)
            .where((q) => q.klant.is(klantId))
            .orderBy((q) => q.datum.desc)
            .limit(100),
        ])
      : [{ records: [] }, { records: [] }, { records: [] }]
    return {
      klantId,
      dashboard: docOf(row.fields),
      tasks: tasks.records.map(
        (t): WeeklyTask => ({
          id: t.id,
          title: fieldText(t.fields.Titel),
          details: fieldText(t.fields.details),
          open: linkId(t.fields.Status) === TAKEN_OPEN,
          deadline: dateText(t.fields.deadline),
          owner: linksOf(t.fields.toegewezenAan)[0]?.label ?? null,
        }),
      ),
      drafts: drafts.records.map(
        (u): WeeklyDraft => ({
          id: u.id,
          title: fieldText(u.fields.Titel),
          sent: linkId(u.fields.Status) === UPDATE_SENT,
          since: dateText(u.fields.periodeVan),
          until: dateText(u.fields.periodeTotEnMet),
          text: fieldText(u.fields.tekst),
          sentOn: dateText(u.fields.verstuurdOp),
        }),
      ),
      notes: notes.records.map(
        (n): WeeklyNote => ({
          id: n.id,
          title: fieldText(n.fields.Titel),
          details: fieldText(n.fields.details),
          date: dateText(n.fields.datum),
          soort: linksOf(n.fields.soort)[0]?.label ?? null,
          type: linksOf(n.fields.notitietype)[0]?.label ?? null,
          by: linksOf(n.fields.door)[0]?.label ?? null,
        }),
      ),
    }
  })

/** A note in the client's log: what the team knows that Meta and GoHighLevel do not. */
export const addWeeklyNote = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      klantId: z.string().min(1),
      title: z.string().trim().min(1).max(200),
      details: z.string().max(4000),
      soort: z.enum([
        'b0e22ff9-f6a5-406c-ac6d-623662263985',
        'c9ddc463-51aa-4f28-bd87-3ac7b8ab437d',
        '82042893-afa0-44df-8de5-6dcee1ac7b24',
      ]),
      type: z.enum([
        'a148728f-5bf2-4550-8812-e5633c2ec866',
        '5b2f808a-5246-4355-8e14-34afd2451b14',
        'd5f6ba4a-66a2-47ae-bbe6-7547bb148cc4',
      ]),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!context.user?.userGroupIds.some((g) => TEAM.includes(g)))
      throw new Error('Alleen managers en media buyers mogen notities toevoegen.')
    const owner = await auth.currentUserRow(context.user, usersQuery, 'Email')
    if (!owner) throw new Error('Je account staat niet in Users.')
    const created = await ds.create(noteCreate, {
      data: {
        Titel: data.title,
        klant: { id: data.klantId },
        soort: { id: data.soort },
        details: data.details,
        datum: todayIn(context.formatting.timeZone).day,
        door: { id: owner.id },
        notitietype: { id: data.type },
      },
    })
    return { id: created.id }
  })
