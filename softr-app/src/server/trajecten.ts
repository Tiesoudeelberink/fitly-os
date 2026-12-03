import { createServerFn, createServerOnlyFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'

/**
 * Trajecten: per client the contract phases (first 3 months with a revenue guarantee, then extensions),
 * each with its own ad budget per month and guarantee. The clock runs on spend, not on calendar days:
 * one month's ad budget spent = one month done, so a client that pauses does not lose time.
 * Revenue = standard deal value of the clients won (GHL) since the start of the phase. Unknown stays null.
 */

const TEAM = [
  '0f84512f-607a-43ec-af24-58403b0551ba',
  '0688b0ee-45cd-49ca-933e-62b91fe914a1',
]

const trajectenQuery = defineQuery({
  id: 'trajecten',
  datasourceId: 'ae3dece3-30b6-49fc-ba9c-0a3200a81adf',
  fields: {
    naam: '8JqFD',
    slug: 'yHzKl',
    soort: 'Ixbnw',
    start: 'mkmLA',
    maanden: 'L4mu8',
    budget: '8osRg',
    garantie: '9hvcc',
    notitie: 'ujQoz',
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

const trajectCreate = defineMutation({
  id: 'trajectCreate',
  datasourceId: 'ae3dece3-30b6-49fc-ba9c-0a3200a81adf',
  operation: 'create',
  fields: {
    naam: '8JqFD',
    slug: 'yHzKl',
    soort: 'Ixbnw',
    start: 'mkmLA',
    maanden: 'L4mu8',
    budget: '8osRg',
    garantie: '9hvcc',
    notitie: 'ujQoz',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const trajectUpdate = defineMutation({
  id: 'trajectUpdate',
  datasourceId: 'ae3dece3-30b6-49fc-ba9c-0a3200a81adf',
  operation: 'update',
  fields: {
    naam: '8JqFD',
    slug: 'yHzKl',
    soort: 'Ixbnw',
    start: 'mkmLA',
    maanden: 'L4mu8',
    budget: '8osRg',
    garantie: '9hvcc',
    notitie: 'ujQoz',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const trajectDelete = defineMutation({
  id: 'trajectDelete',
  datasourceId: 'ae3dece3-30b6-49fc-ba9c-0a3200a81adf',
  operation: 'delete',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const SOORT = {
  eerste: '21b59918-53e2-44d2-b914-c778f16ec83a',
  verlenging: '94f705aa-dde5-4b25-83d5-eefd5d264b72',
} as const
export type Soort = keyof typeof SOORT

type N = number | null
export type Traject = {
  id: string
  slug: string
  naam: string
  soort: Soort
  start: string
  maanden: number
  budget: number
  garantie: N
  notitie: string
}

const num = (v: unknown): N =>
  typeof v === 'number' && Number.isFinite(v) ? v : null
const str = (v: unknown) => (typeof v === 'string' ? v : '')
function soortOf(v: unknown): Soort {
  const id: unknown =
    typeof v === 'object' && v !== null ? Reflect.get(v, 'id') : null
  return id === SOORT.verlenging ? 'verlenging' : 'eerste'
}

/** All trajecten of the given clients, oldest first per client. */
export const loadTrajecten = createServerOnlyFn(async (slugs: string[]): Promise<Traject[]> => {
  const { records } = await ds.list(trajectenQuery).limit(500)
  const out: Traject[] = []
  for (const r of records) {
    const slug = str(r.fields.slug)
    const start = str(r.fields.start).slice(0, 10)
    const maanden = num(r.fields.maanden)
    const budget = num(r.fields.budget)
    if (!slugs.includes(slug) || !start || !maanden || !budget) continue
    out.push({
      id: r.id,
      slug,
      naam: str(r.fields.naam) || 'Traject',
      soort: soortOf(r.fields.soort),
      start,
      maanden,
      budget,
      garantie: num(r.fields.garantie),
      notitie: str(r.fields.notitie),
    })
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
})

export type TrajectWeek = {
  since: string
  until: string
  complete: boolean
  spend: N
  clients: number
  dealValue: N
}

export type TrajectView = {
  id: string | null
  naam: string
  soort: Soort
  start: string
  maanden: number
  budget: number
  garantie: N
  /** Spend since the start of this phase (up to the next phase). */
  spent: N
  totalSpend: number
  totalWeeks: number
  /** Week of the phase on the spend clock, 1…totalWeeks. */
  week: N
  done: boolean
  clients: N
  revenue: N
  /** Target minus revenue: positive = still to go, negative = above the guarantee. */
  remaining: N
  timeShare: N
  revenueShare: N
  onTrack: boolean | null
  /** Expected end of the phase at the spend pace of the last 4 complete weeks. */
  expectedEnd: string | null
}

const addDays = (iso: string, d: number) => {
  const t = new Date(`${iso}T12:00:00Z`)
  t.setUTCDate(t.getUTCDate() + d)
  return t.toISOString().slice(0, 10)
}

/** The state of each phase of one client, from its weekly figures. Weeks are Monday–Sunday. */
export function trajectViews(
  trajecten: Traject[],
  weeks: TrajectWeek[],
  dataEnd: string | null,
): TrajectView[] {
  const complete = weeks.filter((w) => w.complete)
  const recent = complete.slice(-4)
  const pace =
    recent.length && recent.every((w) => w.spend !== null)
      ? recent.reduce((t, w) => t + (w.spend ?? 0), 0) / recent.length
      : null
  return trajecten.map((t, i) => {
    const next = trajecten.at(i + 1)?.start ?? null
    const inPhase = weeks.filter(
      (w) => w.since >= t.start && (next === null || w.since < next),
    )
    const known = inPhase.length > 0 && inPhase.every((w) => w.spend !== null)
    const spent = known ? inPhase.reduce((s, w) => s + (w.spend ?? 0), 0) : null
    const totalSpend = t.budget * t.maanden
    const totalWeeks = Math.round((t.maanden * 52) / 12)
    const weekly = totalSpend / totalWeeks
    const done = spent !== null && (spent >= totalSpend || next !== null)
    const week =
      spent === null
        ? null
        : Math.min(totalWeeks, Math.floor(spent / weekly) + 1)
    const revKnown = inPhase.every((w) => w.dealValue !== null)
    const revenue =
      inPhase.length && revKnown
        ? inPhase.reduce((s, w) => s + (w.dealValue ?? 0), 0)
        : null
    const clients = inPhase.length
      ? inPhase.reduce((s, w) => s + w.clients, 0)
      : null
    const timeShare =
      spent === null ? null : Math.min(1, spent / totalSpend)
    const revenueShare =
      revenue === null || !t.garantie ? null : revenue / t.garantie
    const left = spent === null ? null : Math.max(0, totalSpend - spent)
    const expectedEnd =
      done || left === null || !pace || !dataEnd
        ? null
        : addDays(dataEnd, Math.ceil((left / pace) * 7))
    return {
      id: t.id,
      naam: t.naam,
      soort: t.soort,
      start: t.start,
      maanden: t.maanden,
      budget: t.budget,
      garantie: t.garantie,
      spent,
      totalSpend,
      totalWeeks,
      week,
      done,
      clients,
      revenue,
      remaining:
        revenue === null || t.garantie === null ? null : t.garantie - revenue,
      timeShare,
      revenueShare,
      onTrack:
        timeShare === null || revenueShare === null
          ? null
          : revenueShare >= 1 || revenueShare >= timeShare,
      expectedEnd,
    }
  })
}

const trajectIn = z.object({
  id: z.string().optional(),
  slug: z.string().min(1),
  naam: z.string().min(1).max(80),
  soort: z.enum(['eerste', 'verlenging']),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maanden: z.number().int().min(1).max(24),
  budget: z.number().positive().max(100000),
  garantie: z.number().min(0).max(1000000).nullable(),
  notitie: z.string().max(1000),
})

function mayWrite(groups: string[] | undefined) {
  if (!groups?.some((g) => TEAM.includes(g)))
    throw new Error('Alleen het Fitly-team mag trajecten aanpassen.')
}

export const saveTraject = createServerFn({ method: 'POST' })
  .validator(trajectIn)
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const values = {
      naam: data.naam,
      slug: data.slug,
      soort: { id: SOORT[data.soort] },
      start: `${data.start}T00:00:00.000Z`,
      maanden: data.maanden,
      budget: data.budget,
      garantie: data.garantie,
      notitie: data.notitie,
    }
    if (data.id) {
      await ds.update(trajectUpdate, { id: data.id, data: values })
      return { id: data.id }
    }
    const created = await ds.create(trajectCreate, { data: values })
    return { id: created.id }
  })

export const deleteTraject = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    await ds.delete(trajectDelete, { id: data.id })
    return { ok: true }
  })
