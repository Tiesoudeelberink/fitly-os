import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'
import { demoHistory, demoRows } from '#/lib/demo-accounts.ts'
import { loadTrajecten, trajectViews } from '#/server/trajecten.ts'
import type { Traject, TrajectView } from '#/server/trajecten.ts'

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
  /** The current phase on the spend clock; null = no traject entered. */
  traject: TrajectView | null
  trajecten: TrajectView[]
  /** The entered trajecten, for editing (real accounts only). */
  trajectRecords: Traject[]
}

type Kpi = {
  spend: N
  metaLeads: N
  locIntakes?: N
  clients: N
  revenue?: N
  locIntakesChange?: N
}
type Meta = { cpm: N; ctr: N; frequency: N; adsWithSpend: number } | null
type Period0 = {
  key: string
  since: string | null
  until: string
  kpi: Kpi
  meta?: Meta
  prev?: { spend: N; metaLeads: N; clients: N } | null
  followUp?: { callRate: N; medianFirstCallMinutes: N } | null
  decision?: {
    decision: string
    label: string
    basis: string
    facts: string[]
    actions: { title: string; why: string; evaluateOn: string | null }[]
  }
}
type Week = {
  n: number
  since: string
  until: string
  complete: boolean
  spend: N
  metaLeads: N
  activity: { won: number; dealValue: N }
  cohort: { leads: number; locIntakes: number; clients: number }
}
type Doc = {
  name: string
  type: string | null
  dataEnd: string | null
  periods: Period0[]
  lastWeek?: Period0 | null
  weekly?: { weeks: Week[] } | null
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

const BASIS_NOTE =
  'Cohort: locatieboekingen, nieuwe klanten en dealwaarde uit de leads van deze periode (kunnen nog groeien). Gebeld en eerste belpoging: leads van deze periode. CPM, CTR en frequentie: Meta, frequentie = gemiddelde dagfrequentie.'

function balansRow(
  slug: string,
  doc: Doc,
  period: Period,
): { row: Row; since: string | null; until: string | null } {
  const key =
    period === 'start'
      ? 'lifetime'
      : period === '14d' || period === '30d'
        ? period
        : null
  const p = key
    ? doc.periods.find((x) => x.key === key)
    : (doc.lastWeek ?? undefined)
  const decision = p?.decision
  const action = decision?.actions[0]
  const k = p?.kpi
  const m = p?.meta ?? null
  return {
    since: p?.since ?? null,
    until: p?.until ?? null,
    row: {
      id: slug,
      slug,
      name: doc.name,
      demo: false,
      buyer: BUYER[slug] ?? null,
      type: doc.type,
      category: category(decision),
      spend: k?.spend ?? null,
      leads: k?.metaLeads ?? null,
      locBookings: k?.locIntakes ?? null,
      clients: k?.clients ?? null,
      callRate: p?.followUp?.callRate ?? null,
      medianFirstCallMin: p?.followUp?.medianFirstCallMinutes ?? null,
      cpm: m?.cpm ?? null,
      ctr: m?.ctr ?? null,
      frequency: m?.frequency ?? null,
      activeAds: m ? m.adsWithSpend : null,
      dealValue: k?.revenue ?? null,
      prev: {
        spend: p?.prev?.spend ?? null,
        leads: p?.prev?.metaLeads ?? null,
        locBookings: before(k?.locIntakes ?? null, k?.locIntakesChange),
        clients: p?.prev?.clients ?? null,
      },
      action:
        decision?.decision === 'behouden'
          ? 'Geen actie nodig'
          : (action?.title ?? 'N/B'),
      why: action?.why ?? 'Geen beslisregel van toepassing.',
      facts: decision?.facts ?? [],
      evaluateOn: action?.evaluateOn ?? null,
      basisNote: BASIS_NOTE,
      traject: null,
      trajecten: [],
      trajectRecords: [],
    },
  }
}

async function trialDocs() {
  const { records } = await ds.list(perfDashboards).limit(100)
  const docs: { slug: string; doc: Doc }[] = []
  for (const r of records) {
    const slug = r.fields.slug ?? ''
    if (!TRIAL_SLUGS.includes(slug) || !r.fields.dashboard) continue
    docs.push({
      slug,
      doc: JSON.parse(
        `${r.fields.dashboard}${r.fields.dashboard2 ?? ''}${r.fields.dashboard3 ?? ''}`,
      ) as Doc,
    })
  }
  return docs
}

/** Made-up phases for the Voorbeeld accounts (never real, never in totals). */
function demoTraject(id: string): TrajectView | null {
  const base = {
    id: null,
    start: '2026-09-01',
    maanden: 3,
    budget: 500,
    totalSpend: 1500,
    totalWeeks: 13,
    expectedEnd: null,
  }
  const make = (
    naam: string,
    soort: TrajectView['soort'],
    week: number,
    garantie: number,
    revenue: number,
    clients: number,
  ): TrajectView => {
    const spent = Math.round((week - 0.5) * (1500 / 13))
    const timeShare = spent / 1500
    const revenueShare = revenue / garantie
    return {
      ...base,
      naam,
      soort,
      garantie,
      spent,
      week,
      done: false,
      clients,
      revenue,
      remaining: garantie - revenue,
      timeShare,
      revenueShare,
      onTrack: revenueShare >= 1 || revenueShare >= timeShare,
    }
  }
  if (id === 'demo-fitlab') return make('Traject 1', 'eerste', 9, 6000, 2100, 3)
  if (id === 'demo-core') return make('Traject 1', 'eerste', 11, 5000, 3900, 5)
  if (id === 'demo-pulse') return make('Verlenging 1', 'verlenging', 4, 3000, 1240, 1)
  if (id === 'demo-move') return make('Traject 1', 'eerste', 12, 6000, 8010, 9)
  return null
}

export const loadPerformance = createServerFn()
  .validator(
    z.object({ period: z.enum(['vorige_week', '14d', '30d', 'start']) }),
  )
  .handler(async ({ data }) => {
    const rows: Row[] = []
    let since: string | null = null
    let until: string | null = null
    let dataEnd: string | null = null
    const trajecten = await loadTrajecten(TRIAL_SLUGS)
    for (const { slug, doc } of await trialDocs()) {
      const b = balansRow(slug, doc, data.period)
      const own = trajecten.filter((t) => t.slug === slug)
      const views = trajectViews(
        own,
        (doc.weekly?.weeks ?? []).map((w) => ({
          since: w.since,
          until: w.until,
          complete: w.complete,
          spend: w.spend,
          clients: w.activity.won,
          dealValue: w.activity.dealValue,
        })),
        doc.dataEnd,
      )
      const end = doc.dataEnd ?? ''
      b.row.trajecten = views
      b.row.trajectRecords = own
      b.row.traject = views.filter((v) => v.start <= end).at(-1) ?? null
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
        traject: demoTraject(d.id),
        trajecten: [],
        trajectRecords: [],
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

export type HistoryWeek = {
  n: number
  since: string
  until: string
  complete: boolean
  spend: N
  leads: N
  locBookings: N
  clients: N
  signed: N
  signedValue: N
}
export type HistoryAccount = {
  id: string
  slug: string | null
  name: string
  demo: boolean
  buyer: string | null
  weeks: HistoryWeek[]
}

/** Historical Performance: per account the reporting weeks since the start (Balans) or made-up weeks (Voorbeeld). */
export const loadHistory = createServerFn().handler(async () => {
  const accounts: HistoryAccount[] = []
  let dataEnd: string | null = null
  for (const { slug, doc } of await trialDocs()) {
    dataEnd ??= doc.dataEnd
    accounts.push({
      id: slug,
      slug,
      name: doc.name,
      demo: false,
      buyer: BUYER[slug] ?? null,
      weeks: (doc.weekly?.weeks ?? []).map((w) => ({
        n: w.n,
        since: w.since,
        until: w.until,
        complete: w.complete,
        spend: w.spend,
        leads: w.metaLeads,
        locBookings: w.cohort.locIntakes,
        clients: w.cohort.clients,
        signed: w.activity.won,
        signedValue: w.activity.dealValue,
      })),
    })
  }
  const real = accounts[0]?.weeks ?? []
  for (const d of demoHistory(
    real.map((w) => ({
      n: w.n,
      since: w.since,
      until: w.until,
      complete: w.complete,
    })),
  ))
    accounts.push({ ...d, slug: null, demo: true })
  return { dataEnd, accounts }
})
