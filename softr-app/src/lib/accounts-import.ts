import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'

/**
 * Weekly import of the accounts overview (ClickUp) and the week figures (Meta), as CSV or JSON rows.
 * Accounts are updated on their name (Klant), never created twice. Week updates are keyed on the Meta
 * account ID plus the week, so a week is never counted twice, and linked to the accounts that share that
 * Meta account. The team's own note (Eigen notitie) is never overwritten by an import. Managers only.
 */

const MANAGERS = '0f84512f-607a-43ec-af24-58403b0551ba'

const accountsQuery = defineQuery({
  id: 'importAccountsRead',
  datasourceId: '57c86006-fa8c-4137-ba63-2ae6860b1fcc',
  fields: { klant: '1lcj0', status: 'ZZqCT', metaIds: 'k2g31' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const createAccount = defineMutation({
  id: 'importAccountsCreate',
  datasourceId: '57c86006-fa8c-4137-ba63-2ae6860b1fcc',
  operation: 'create',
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
    metaIds: 'k2g31',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const updateAccount = defineMutation({
  id: 'importAccountsUpdate',
  datasourceId: '57c86006-fa8c-4137-ba63-2ae6860b1fcc',
  operation: 'update',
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
    metaIds: 'k2g31',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const weeksQuery = defineQuery({
  id: 'importWeeksRead',
  datasourceId: '5ad15ade-af1a-4eaa-88d5-c8a900bc1b97',
  fields: { sleutel: 'hWNk4', notitie: 'ws5D9' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const createWeek = defineMutation({
  id: 'importWeeksCreate',
  datasourceId: '5ad15ade-af1a-4eaa-88d5-c8a900bc1b97',
  operation: 'create',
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
    sleutel: 'hWNk4',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const updateWeek = defineMutation({
  id: 'importWeeksUpdate',
  datasourceId: '5ad15ade-af1a-4eaa-88d5-c8a900bc1b97',
  operation: 'update',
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
    sleutel: 'hWNk4',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const usersQuery = defineQuery({
  id: 'importUsersRead',
  datasourceId: '1fb6ef66-e03f-450f-8f29-993a814256ed',
  fields: { email: 'loNrG' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const STATUS: Record<string, string> = {
  Live: '7ac5579f-d63b-4341-b3a1-427bc02adf1d',
  Onboarding: '677bf82b-9fa1-461c-9847-53999ce684e4',
  Coaching: '259de256-c133-458d-9807-cbda31aab75f',
  'On hold': '9816c36c-2d09-482c-b2fe-bd567fa16fe7',
  Gestopt: '60be5597-9d4d-42f2-9cde-1264099e3e51',
  'Onbekend (geen ClickUp-kaart)': '27cc54ef-3a80-49a7-a308-b978b6882503',
}
const ARCHIEF: Record<string, string> = {
  Klaar: '27832ba7-3d5f-40cb-9423-06c9194bef8d',
  'Komt nog': 'f52e2222-dcda-43d2-91aa-a81e8bcedf38',
  Ontbreekt: 'b0d45cdc-4d32-4505-9530-2985c6cff852',
}
const META: Record<string, string> = {
  Ja: '3ae96ee5-5816-41d5-8372-1bea5b0af643',
  Nee: 'bc8542d5-ac1f-4a1d-8629-834cf4114e12',
  Geblokkeerd: 'fddc1df3-89cf-4693-9da7-2a45fa5d0424',
}
const GESTOPT = STATUS['Gestopt']

/** Empty or missing is unknown (null), never 0. Accepts numbers and CSV text (also with a comma). */
const num = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined) return null
    if (typeof v === 'number') return Number.isFinite(v) ? v : null
    const t = v.trim().replace(',', '.')
    if (t === '') return null
    const n = Number(t)
    return Number.isFinite(n) ? n : null
  })
const text = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) =>
    v === null || v === undefined || v.trim() === '' ? null : v.trim(),
  )

const accountIn = z.object({
  klant: z.string().trim().min(1),
  status: z.string().trim(),
  media_buyer: text,
  archief: z.string().trim(),
  archief_reden: text,
  meta_toegang: z.string().trim(),
  meta_account: text,
  ghl_subaccount: text,
  rapport_link: text,
})
const weekIn = z.object({
  klant: z.string().trim().min(1),
  meta_account: z.string().trim().min(1),
  week: z.string().trim().min(1),
  vorige_week: text,
  spend: num,
  leads: num,
  kosten_per_lead: num,
  spend_vorige_week: num,
  leads_vorige_week: num,
  kosten_per_lead_vorige_week: num,
  cpl_verschil_pct: num,
  ctr_pct: num,
  ctr_vorige_week_pct: num,
  cpm: num,
  cpm_vorige_week: num,
  wijzigingen_in_account: text,
  eigen_notitie: text,
})

const MONTHS: Record<string, string> = {
  jan: '01',
  feb: '02',
  mrt: '03',
  mar: '03',
  apr: '04',
  mei: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  okt: '10',
  oct: '10',
  nov: '11',
  dec: '12',
}

/** "21–27 nov 2026" or "28 nov–4 dec 2026" gives the first day, 2026-11-21, for sorting and the week picker. */
export function weekStart(week: string): string | null {
  const m =
    /^(\d{1,2})(?:\s+([a-z]{3})[a-z]*)?\s*[–-]\s*\d{1,2}\s+([a-z]{3})[a-z]*\s+(\d{4})/i.exec(
      week.trim(),
    )
  if (m === null) return null
  const [, day = '', firstMonth, lastMonth = '', yearText = ''] = m
  const month = MONTHS[(firstMonth ?? lastMonth).toLowerCase()]
  if (month === undefined || day === '') return null
  let year = Number(yearText)
  // "28 dec–3 jan 2027" starts in the year before.
  if (
    firstMonth !== undefined &&
    MONTHS[firstMonth.toLowerCase()] === '12' &&
    MONTHS[lastMonth.toLowerCase()] === '01'
  )
    year -= 1
  return `${year}-${month}-${day.padStart(2, '0')}`
}

const metaIdsOf = (s: string | null) =>
  [...(s ?? '').matchAll(/\((\d{8,})\)/g)].map((m) => m[1])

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

export const importAccountsAndWeeks = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      accounts: z.array(z.unknown()).max(1000).optional(),
      weekupdates: z.array(z.unknown()).max(1000).optional(),
      url: z.string().url().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!context.user?.userGroupIds.includes(MANAGERS))
      throw new Error('Alleen managers mogen importeren.')
    let rawAccounts = data.accounts ?? []
    let rawWeeks = data.weekupdates ?? []
    if (data.url !== undefined) {
      // Only the private FITLY OS storage, through a short-lived signed link.
      const url = new URL(data.url)
      if (
        url.protocol !== 'https:' ||
        url.hostname !== 'vezhygmrvbvmysbqsayp.supabase.co'
      )
        throw new Error('Onbekende bron')
      const res = await fetch(url)
      if (!res.ok) throw new Error(`Bestand niet op te halen (${res.status})`)
      const body = z
        .object({
          accounts: z.array(z.unknown()).optional(),
          weekupdates: z.array(z.unknown()).optional(),
        })
        .parse(await res.json())
      rawAccounts = body.accounts ?? []
      rawWeeks = body.weekupdates ?? []
    }
    const problems: string[] = []

    // Accounts ---------------------------------------------------------------------------------------
    const accounts = rawAccounts.flatMap((raw, i) => {
      const p = accountIn.safeParse(raw)
      if (!p.success) {
        problems.push(
          `Account rij ${i + 1}: ${p.error.issues[0]?.message ?? 'ongeldig'}`,
        )
        return []
      }
      const a = p.data
      const status = STATUS[a.status]
      const archief = ARCHIEF[a.archief]
      const meta = META[a.meta_toegang]
      if (!status || !archief || !meta) {
        problems.push(
          `${a.klant}: onbekende waarde voor status, archief of meta_toegang`,
        )
        return []
      }
      return [{ a, status, archief, meta }]
    })
    const existing = await readAll((offset) =>
      ds.list(accountsQuery).limit(100).offset(offset),
    )
    // Exact name: 'BODY20 Hoeilaart' and 'Body20 Hoeilaart' are two different ClickUp cards.
    const byName = new Map(
      existing.map((r) => [(r.fields.klant ?? '').trim(), r.id]),
    )
    let accCreated = 0
    let accUpdated = 0
    const seen = new Set<string>()
    for (const { a, status, archief, meta } of accounts) {
      const key = a.klant
      if (seen.has(key)) {
        problems.push(
          `${a.klant}: staat dubbel in het bestand, tweede rij overgeslagen`,
        )
        continue
      }
      seen.add(key)
      const values = {
        klant: a.klant,
        status: { id: status },
        mediaBuyer: a.media_buyer,
        archief: { id: archief },
        archiefReden: a.archief_reden,
        metaToegang: { id: meta },
        metaAccount: a.meta_account,
        ghl: a.ghl_subaccount,
        rapport: a.rapport_link,
        metaIds: metaIdsOf(a.meta_account).join(', ') || null,
      }
      const id = byName.get(key)
      if (id) {
        await ds.update(updateAccount, { id, data: values })
        accUpdated++
      } else {
        const created = await ds.create(createAccount, { data: values })
        byName.set(key, created.id)
        accCreated++
      }
    }

    // Week updates -----------------------------------------------------------------------------------
    const allAccounts = rawWeeks.length
      ? await readAll((offset) =>
          ds.list(accountsQuery).limit(100).offset(offset),
        )
      : []
    const weeks = await readAll((offset) =>
      ds.list(weeksQuery).limit(100).offset(offset),
    )
    const weekByKey = new Map(weeks.map((w) => [w.fields.sleutel ?? '', w]))
    const email = context.user.email
    const me = email
      ? ((
          await ds
            .list(usersQuery)
            .where((q) => q.email.is(email))
            .limit(1)
        ).records[0]?.id ?? null)
      : null
    let weekCreated = 0
    let weekUpdated = 0
    const unlinked: string[] = []
    for (const [i, raw] of rawWeeks.entries()) {
      const p = weekIn.safeParse(raw)
      if (!p.success) {
        problems.push(
          `Weekupdate rij ${i + 1}: ${p.error.issues[0]?.message ?? 'ongeldig'}`,
        )
        continue
      }
      const w = p.data
      const metaId = metaIdsOf(w.meta_account)[0] ?? null
      // Link through the Meta account ID; several accounts can share one Meta account. Stopped
      // accounts are left out when a running one shares it. Without an ID, the exact name.
      let linked = metaId
        ? allAccounts.filter((r) =>
            (r.fields.metaIds ?? '').split(', ').includes(metaId),
          )
        : allAccounts.filter(
            (r) =>
              (r.fields.klant ?? '').trim().toLowerCase() ===
              w.klant.toLowerCase(),
          )
      const running = linked.filter((r) => r.fields.status?.id !== GESTOPT)
      if (running.length > 0) linked = running
      if (linked.length === 0) unlinked.push(w.klant)
      const key = `${metaId ?? w.klant.toLowerCase()}|${w.week}`
      const values = {
        naam: w.klant,
        accounts: linked.map((r) => ({ id: r.id })),
        metaAccount: w.meta_account,
        week: w.week,
        weekStart: weekStart(w.week),
        vorigeWeek: w.vorige_week,
        spend: w.spend,
        leads: w.leads,
        // No leads means no cost per lead: unknown, never 0.
        kpl: w.leads ? w.kosten_per_lead : null,
        spendVw: w.spend_vorige_week,
        leadsVw: w.leads_vorige_week,
        kplVw: w.leads_vorige_week ? w.kosten_per_lead_vorige_week : null,
        cplVerschil: w.cpl_verschil_pct,
        ctr: w.ctr_pct,
        ctrVw: w.ctr_vorige_week_pct,
        cpm: w.cpm,
        cpmVw: w.cpm_vorige_week,
        wijzigingen: w.wijzigingen_in_account,
        sleutel: key,
      }
      const found = weekByKey.get(key)
      if (found) {
        // The team's note stays; a note in the file only fills an empty one.
        const keepNote = (found.fields.notitie ?? '').trim() !== ''
        await ds.update(updateWeek, {
          id: found.id,
          data:
            keepNote || w.eigen_notitie === null
              ? values
              : { ...values, notitie: w.eigen_notitie },
        })
        weekUpdated++
      } else {
        await ds.create(createWeek, {
          data: {
            ...values,
            notitie: w.eigen_notitie,
            gemaaktDoor: me ? { id: me } : null,
          },
        })
        weekCreated++
      }
    }

    return {
      accounts: { created: accCreated, updated: accUpdated },
      weekupdates: { created: weekCreated, updated: weekUpdated, unlinked },
      problems,
    }
  })
