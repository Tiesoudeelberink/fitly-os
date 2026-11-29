import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, linksOf } from '#/lib/field-values.ts'

/**
 * Content & Scripts: the content state of every client (overview) and of one client (dashboard). The
 * figures and the content advice come from the FITLY OS export (lib/content-intel.ts); scripts and
 * learnings are this app's own Content and Learnings tables.
 */

const dashboardsQuery = defineQuery({
  id: 'contentDashboards',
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

const scriptsQuery = defineQuery({
  id: 'contentScripts',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  fields: {
    Titel: 'ZRfwi',
    Status: '9iCZ0',
    klant: '6gcdI',
    hook: '4zuKq',
    angle: '0rHkG',
    script: '9npmo',
    filmdatum: 'go9kc',
    driveLink: 'ecw4y',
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

const learningsQuery = defineQuery({
  id: 'contentLearnings',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  fields: {
    Titel: '2ZMgl',
    Created: 'SpUxs',
    soort: 'hqY9o',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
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

const klantQuery = defineQuery({
  id: 'contentKlant',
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

const docOf = (f: {
  dashboard?: string | null
  dashboard2?: string | null
  dashboard3?: string | null
}) => `${f.dashboard ?? ''}${f.dashboard2 ?? ''}${f.dashboard3 ?? ''}`

/** A script still to film or edit: anything not yet filmed, live or archived. */
const DONE = /gefilmd|live|gearchiveerd|afgerond|gemonteerd/i

export type ContentRow = {
  slug: string
  name: string
  type: string | null
  status: string | null
  mediaBuyer: string | null
  hasData: boolean
  lastFilmDay: string | null
  filmed: number | null
  tested: number | null
  backlog: number | null
  backlogUpper: boolean
  winners: number | null
  advice: string | null
  urgency: string | null
  nextAction: string | null
  plannedFilmDays: number
  openScripts: number
}

type CiLite = {
  counts: {
    filmed: number
    tested: number
    backlog: number
    backlogIsUpperBound: boolean
    winners: number
    plannedFilmDays: number
  }
  advice: { kind: string; urgency: string; nextAction: string }
  lastFilmDay: string | null
}

/** Every client with its content state, for the Content Intelligence overview. */
export const loadContentOverview = createServerFn().handler(
  async (): Promise<ContentRow[]> => {
    const [{ records: dashes }, { records: scripts }] = await Promise.all([
      ds.list(dashboardsQuery).limit(100),
      ds.list(scriptsQuery).limit(500),
    ])
    const openBy = new Map<string, number>()
    for (const s of scripts) {
      const k = linksOf(s.fields.klant)[0]?.label
      const st = linksOf(s.fields.Status)[0]?.label ?? ''
      if (k && !DONE.test(st)) openBy.set(k, (openBy.get(k) ?? 0) + 1)
    }
    return dashes
      .filter((r) => (r.fields.slug ?? '') !== '')
      .map((r): ContentRow => {
        const name = r.fields.klant ?? r.fields.slug ?? ''
        let doc: {
          type?: string | null
          status?: string | null
          mediaBuyer?: string | null
          contentIntel?: CiLite
        } = {}
        try {
          doc = JSON.parse(docOf(r.fields)) as typeof doc
        } catch {
          doc = {}
        }
        const ci = doc.contentIntel
        return {
          slug: r.fields.slug ?? '',
          name,
          type: doc.type ?? null,
          status: doc.status ?? null,
          mediaBuyer: doc.mediaBuyer ?? null,
          hasData: ci !== undefined,
          lastFilmDay: ci?.lastFilmDay ?? null,
          filmed: ci?.counts.filmed ?? null,
          tested: ci?.counts.tested ?? null,
          backlog: ci?.counts.backlog ?? null,
          backlogUpper: ci?.counts.backlogIsUpperBound ?? false,
          winners: ci?.counts.winners ?? null,
          advice: ci?.advice.kind ?? null,
          urgency: ci?.advice.urgency ?? null,
          nextAction: ci?.advice.nextAction ?? null,
          plannedFilmDays: ci?.counts.plannedFilmDays ?? 0,
          openScripts: openBy.get(name) ?? 0,
        }
      })
      .sort((a, b) => {
        const rank = (x: ContentRow) =>
          x.urgency === 'hoog' ? 0 : x.urgency === 'midden' ? 1 : x.hasData ? 2 : 3
        return rank(a) - rank(b) || a.name.localeCompare(b.name, 'nl')
      })
  },
)

export type ScriptRow = {
  id: string
  title: string
  status: string | null
  hook: string
  angle: string
  script: string
  filmDate: string | null
  driveLink: string
}
export type LearningRow = {
  id: string
  title: string
  text: string
  evidence: string | null
  kind: string | null
  created: string | null
}

/** One client's content dashboard: the export document plus scripts and learnings. */
export const loadContentClient = createServerFn()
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
    const [scripts, learnings] = klantId
      ? await Promise.all([
          ds
            .list(scriptsQuery)
            .where((q) => q.klant.is(klantId))
            .limit(200),
          ds
            .list(learningsQuery)
            .where((q) => q.klant.is(klantId))
            .orderBy((q) => q.Created.desc)
            .limit(100),
        ])
      : [{ records: [] }, { records: [] }]
    return {
      klantId,
      dashboard: docOf(row.fields),
      scripts: scripts.records.map(
        (s): ScriptRow => ({
          id: s.id,
          title: fieldText(s.fields.Titel),
          status: linksOf(s.fields.Status)[0]?.label ?? null,
          hook: fieldText(s.fields.hook),
          angle: fieldText(s.fields.angle),
          script: fieldText(s.fields.script),
          filmDate: dateText(s.fields.filmdatum),
          driveLink: fieldText(s.fields.driveLink),
        }),
      ),
      learnings: learnings.records.map(
        (l): LearningRow => ({
          id: l.id,
          title: fieldText(l.fields.Titel),
          text: fieldText(l.fields.tekst),
          evidence: linksOf(l.fields.bewijsniveau)[0]?.label ?? null,
          kind: linksOf(l.fields.soort)[0]?.label ?? null,
          created: dateText(l.fields.Created),
        }),
      ),
    }
  })
