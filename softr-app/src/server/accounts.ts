import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'

/**
 * The accounts overview (one row per client from ClickUp) and the weekly figures per live account.
 * Both tables are small (a few hundred rows), so the page reads every row through all pages and every
 * count is exact, not a count of one page. Unknown stays null, never 0.
 */

const MANAGERS = '0f84512f-607a-43ec-af24-58403b0551ba'
const MEDIA_BUYERS = '0688b0ee-45cd-49ca-933e-62b91fe914a1'

const accountsQuery = defineQuery({
  id: 'dashAccounts',
  datasourceId: '57c86006-fa8c-4137-ba63-2ae6860b1fcc',
  fields: {
    klant: '1lcj0',
    status: 'ZZqCT',
    mediaBuyer: '6phI5',
    archief: 'rJ7E0',
    archiefReden: 'FvBZB',
    metaToegang: 'f9yI4',
    metaAccount: '7e2Ts',
    ghl: 'cBBBb',
    rapport: '3q4p3',
    lastModified: 'tYqad',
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

const weeksQuery = defineQuery({
  id: 'dashWeeks',
  datasourceId: '5ad15ade-af1a-4eaa-88d5-c8a900bc1b97',
  fields: {
    naam: 'hNfow',
    accounts: 'cgWIE',
    metaAccount: 'EbcGO',
    week: 'N11jH',
    weekStart: 'rtOjg',
    vorigeWeek: 'KRn2S',
    spend: 'Xjzdd',
    leads: 'NwzH1',
    kpl: 'N8vMO',
    spendVw: 'gEZ4g',
    leadsVw: 'R4vzn',
    kplVw: 'en4Nz',
    cplVerschil: 'U0d09',
    ctr: '69JOe',
    ctrVw: '7GwYU',
    cpm: 'BD7Wt',
    cpmVw: 'eNdFX',
    wijzigingen: '5UA2X',
    notitie: 'ws5D9',
    gemaaktDoor: '9KgGG',
    created: '8kgws',
    lastModified: 'ynb2i',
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

const updateNote = defineMutation({
  id: 'weekNoteUpdate',
  datasourceId: '5ad15ade-af1a-4eaa-88d5-c8a900bc1b97',
  operation: 'update',
  fields: { notitie: 'ws5D9' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

async function readAll<T>(
  read: (
    offset: number | string | null,
  ) => Promise<{ records: T[]; nextOffset: number | string | null }>,
) {
  const out: T[] = []
  let offset: number | string | null = null
  for (let page = 0; page < 50; page++) {
    const result = await read(offset)
    out.push(...result.records)
    if (result.nextOffset === null || result.records.length === 0) break
    offset = result.nextOffset
  }
  return out
}

const text = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null
const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null
const label = (v: unknown): string | null =>
  v !== null &&
  typeof v === 'object' &&
  'label' in v &&
  typeof v.label === 'string'
    ? v.label
    : null

export type Account = {
  id: string
  klant: string
  status: string | null
  mediaBuyer: string | null
  archief: string | null
  archiefReden: string | null
  metaToegang: string | null
  metaAccount: string | null
  ghl: string | null
  rapport: string | null
}

export type Week = {
  id: string
  naam: string
  accountIds: string[]
  metaAccount: string | null
  week: string
  weekStart: string | null
  vorigeWeek: string | null
  spend: number | null
  leads: number | null
  kpl: number | null
  spendVw: number | null
  leadsVw: number | null
  kplVw: number | null
  cplVerschil: number | null
  ctr: number | null
  ctrVw: number | null
  cpm: number | null
  cpmVw: number | null
  wijzigingen: string | null
  notitie: string | null
  gemaaktDoor: string | null
  gemaaktOp: string | null
}

async function readWeeks(): Promise<Week[]> {
  const rows = await readAll((offset) =>
    ds.list(weeksQuery).limit(100).offset(offset),
  )
  return rows.map((r) => {
    const f = r.fields
    const kpl = num(f.kpl)
    const kplVw = num(f.kplVw)
    // The change in cost per lead, from the file or, when it is missing, from the two known figures.
    const verschil =
      num(f.cplVerschil) ??
      (kpl !== null && kplVw !== null && kplVw > 0
        ? Math.round(((kpl - kplVw) / kplVw) * 100)
        : null)
    return {
      id: r.id,
      naam: text(f.naam) ?? 'Zonder naam',
      accountIds: Array.isArray(f.accounts) ? f.accounts.map((a) => a.id) : [],
      metaAccount: text(f.metaAccount),
      week: text(f.week) ?? '–',
      weekStart: text(f.weekStart),
      vorigeWeek: text(f.vorigeWeek),
      spend: num(f.spend),
      leads: num(f.leads),
      kpl,
      spendVw: num(f.spendVw),
      leadsVw: num(f.leadsVw),
      kplVw,
      cplVerschil: verschil,
      ctr: num(f.ctr),
      ctrVw: num(f.ctrVw),
      cpm: num(f.cpm),
      cpmVw: num(f.cpmVw),
      wijzigingen: text(f.wijzigingen),
      notitie: text(f.notitie),
      gemaaktDoor: label(f.gemaaktDoor),
      gemaaktOp: text(f.created),
    }
  })
}

export const loadAccountsDashboard = createServerFn().handler(async () => {
  const [rows, statusChoices, weeks] = await Promise.all([
    readAll((offset) => ds.list(accountsQuery).limit(100).offset(offset)),
    ds.choices(accountsQuery, 'status'),
    readWeeks(),
  ])
  const accounts: Account[] = rows.map((r) => ({
    id: r.id,
    klant: text(r.fields.klant) ?? 'Zonder naam',
    status: label(r.fields.status),
    mediaBuyer: text(r.fields.mediaBuyer),
    archief: label(r.fields.archief),
    archiefReden: text(r.fields.archiefReden),
    metaToegang: label(r.fields.metaToegang),
    metaAccount: text(r.fields.metaAccount),
    ghl: text(r.fields.ghl),
    rapport: text(r.fields.rapport),
  }))
  const updated =
    rows
      .map((r) => text(r.fields.lastModified))
      .filter((v): v is string => v !== null)
      .sort()
      .at(-1) ?? null
  return { accounts, statusChoices, weeks, updated }
})

export const loadWeekupdates = createServerFn().handler(async ({ context }) => {
  const weeks = await readWeeks()
  const groups = context.user?.userGroupIds ?? []
  return {
    weeks,
    canEdit: groups.includes(MANAGERS) || groups.includes(MEDIA_BUYERS),
  }
})

export const saveWeekNote = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1), notitie: z.string().max(5000) }))
  .handler(async ({ data, context }) => {
    const groups = context.user?.userGroupIds ?? []
    if (!groups.includes(MANAGERS) && !groups.includes(MEDIA_BUYERS))
      throw new Error(
        'Alleen managers en media buyers mogen notities aanpassen.',
      )
    const notitie = data.notitie.trim()
    await ds.update(updateNote, {
      id: data.id,
      data: { notitie: notitie === '' ? null : notitie },
    })
    return { ok: true }
  })
