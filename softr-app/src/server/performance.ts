import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { demoRows } from '#/lib/demo-accounts.ts'

/**
 * Performance Overview – Live Performance. One row per account with the same columns for every account.
 * Trial: only Balans Studio carries real data (from the FITLY OS export); four "Voorbeeld" accounts with
 * made-up figures fill the page and never count in totals. Unknown is null (N/B), never 0.
 */

const perfDashboards = defineQuery({
  id: 'performanceDashboards',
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

/** The trial: real data for these accounts only. */
export const TRIAL_SLUGS = ['balans-studio-oisterwijk']
/** Media buyer per trial account until ClickUp is connected. */
export const BUYER: Record<string, string> = {
  'balans-studio-oisterwijk': 'Ties',
}

export const PERIODS = {
  vorige_week: 'Vorige week',
  '14d': 'Afgelopen 14 dagen',
  '30d': 'Afgelopen 30 dagen',
  start: 'Sinds start samenwerking',
} as const
export type Period = keyof typeof PERIODS

export const CATEGORIES = [
  'Actie nodig',
  'Klantactie nodig',
  'Evalueren',
  'Gezond',
  'Onvoldoende data',
] as const
export type Category = (typeof CATEGORIES)[number]

type N = number | null
export type Row = {
  id: string
  slug: string | null
  name: string
  demo: boolean
  buyer: string | null
  type: string | null
  category: Category
  spend: N
  leads: N
  locBookings: N
  clients: N
  callRate: N
  medianFirstCallMin: N
  cpm: N
  ctr: N
  frequency: N
  activeAds: N
  dealValue: N
  prev: { spend: N; leads: N; locBookings: N; clients: N }
  action: string
  why: string
  facts: string[]
  evaluateOn: string | null
  basisNote: string
}

type Kpi = {
  spend: N
  metaLeads: N
  locIntakes?: N
  clients: N
  spendChange?: N
  leadsChange?: N
  locIntakesChange?: N
  clientsChange?: N
}
type Period0 = {
  key: string
  since: string | null
  until: string
  kpi: Kpi
  followUp?: { callRate: N; medianFirstCallMinutes: N; calledLeads?: number }
  decision?: {
    decision: string
    label: string
    basis: string
    facts: string[]
    actions: { title: string; why: string; evaluateOn: string | null }[]
  }
}
type Doc = {
  name: string
  type: string | null
  dataEnd: string | null
  periods: Period0[]
  weekly?: {
    weeks: {
      n: number
      since: string
      until: string
      complete: boolean
      spend: N
      metaLeads: N
      activity: { locBooked: number; won: number; dealValue: N }
    }[]
  } | null
}

const before = (v: N, change: N | undefined) =>
  v === null || change === null || change === undefined || change <= -1
    ? null
    : Math.round((v / (1 + change)) * 100) / 100

function category(d: Period0['decision']): Category {
  if (!d) return 'Onvoldoende data'
  if (d.decision === 'onvoldoende_data') return 'Onvoldoende data'
  if (d.decision === 'behouden') return 'Gezond'
  if (d.decision === 'monitoren') return 'Evalueren'
  if (d.basis === 'opvolging' || d.basis === 'sales') return 'Klantactie nodig'
  return 'Actie nodig'
}

function balansRow(
  slug: string,
  doc: Doc,
  period: Period,
): { row: Row; since: string | null; until: string | null } {
  const key =
    period === 'vorige_week' ? '7d' : period === 'start' ? 'lifetime' : period
  const p = doc.periods.find((x) => x.key === key)
  const p14 = doc.periods.find((x) => x.key === '14d')
  const decision = p?.decision
  const action = decision?.actions[0]
  const base = {
    id: slug,
    slug,
    name: doc.name,
    demo: false,
    buyer: BUYER[slug] ?? null,
    type: doc.type,
    category: category(decision),
    callRate: p14?.followUp?.callRate ?? null,
    medianFirstCallMin: p14?.followUp?.medianFirstCallMinutes ?? null,
    cpm: null,
    ctr: null,
    frequency: null,
    activeAds: null,
    action:
      decision?.decision === 'behouden'
        ? 'Geen actie nodig'
        : (action?.title ?? 'N/B'),
    why: action?.why ?? 'Geen beslisregel van toepassing.',
    facts: decision?.facts ?? [],
    evaluateOn: action?.evaluateOn ?? null,
  }
  if (period === 'vorige_week') {
    // The last complete Monday–Sunday week; bookings and clients made in that week.
    const weeks = (doc.weekly?.weeks ?? []).filter((w) => w.complete)
    const w = weeks.at(-1)
    const prev = weeks.at(-2)
    return {
      since: w?.since ?? null,
      until: w?.until ?? null,
      row: {
        ...base,
        spend: w?.spend ?? null,
        leads: w?.metaLeads ?? null,
        locBookings: w ? w.activity.locBooked : null,
        clients: w ? w.activity.won : null,
        dealValue: w?.activity.dealValue ?? null,
        prev: {
          spend: prev?.spend ?? null,
          leads: prev?.metaLeads ?? null,
          locBookings: prev ? prev.activity.locBooked : null,
          clients: prev ? prev.activity.won : null,
        },
        basisNote:
          'Kalenderweek ma–zo: boekingen en klanten die in die week zijn gemaakt. Belpercentage: afgelopen 14 dagen.',
      },
    }
  }
  const k = p?.kpi
  return {
    since: p?.since ?? null,
    until: p?.until ?? null,
    row: {
      ...base,
      spend: k?.spend ?? null,
      leads: k?.metaLeads ?? null,
      locBookings: k?.locIntakes ?? null,
      clients: k?.clients ?? null,
      dealValue: null,
      prev: {
        spend: before(k?.spend ?? null, k?.spendChange),
        leads: before(k?.metaLeads ?? null, k?.leadsChange),
        locBookings: before(k?.locIntakes ?? null, k?.locIntakesChange),
        clients: before(k?.clients ?? null, k?.clientsChange),
      },
      basisNote:
        'Cohort: locatieboekingen en klanten uit de leads van deze periode (kunnen nog groeien). Belpercentage: afgelopen 14 dagen.',
    },
  }
}

export const loadPerformance = createServerFn()
  .validator(
    z.object({ period: z.enum(['vorige_week', '14d', '30d', 'start']) }),
  )
  .handler(async ({ data }) => {
    const { records } = await ds.list(perfDashboards).limit(100)
    const rows: Row[] = []
    let since: string | null = null
    let until: string | null = null
    let dataEnd: string | null = null
    for (const r of records) {
      const slug = r.fields.slug ?? ''
      if (!TRIAL_SLUGS.includes(slug) || !r.fields.dashboard) continue
      const doc = JSON.parse(
        `${r.fields.dashboard}${r.fields.dashboard2 ?? ''}${r.fields.dashboard3 ?? ''}`,
      ) as Doc
      const b = balansRow(slug, doc, data.period)
      rows.push(b.row)
      since ??= b.since
      until ??= b.until
      dataEnd ??= doc.dataEnd
    }
    for (const d of demoRows(data.period))
      rows.push({
        id: d.id,
        slug: null,
        name: d.name,
        demo: true,
        buyer: d.buyer,
        type: d.type,
        category: d.status,
        spend: d.spend,
        leads: d.leads,
        locBookings: d.locBookings,
        clients: d.clients,
        callRate: d.callRate,
        medianFirstCallMin: d.medianFirstCallMin,
        cpm: d.cpm,
        ctr: d.ctr,
        frequency: d.frequency,
        activeAds: d.activeAds,
        dealValue: d.dealValue,
        prev: d.prev,
        action: d.action,
        why: d.why,
        facts: [
          'Voorbeelddata: deze cijfers zijn verzonnen om de pagina te vullen.',
        ],
        evaluateOn: null,
        basisNote: 'Voorbeelddata – niet echt.',
      })
    return {
      period: data.period,
      label: PERIODS[data.period],
      since,
      until,
      dataEnd,
      rows,
    }
  })
