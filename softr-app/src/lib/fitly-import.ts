import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineMutation, defineQuery } from '@softr/sdk'
import { ds } from '@softr/sdk/server'

/**
 * Loads the creatives from a FITLY OS export file (a short-lived signed link to the private
 * Supabase storage of FITLY OS) and makes the Creatives table match it exactly: one row per
 * Meta ad ID, updated in place, duplicates and unknown rows removed. Managers only.
 */

const creatives = defineQuery({
  id: 'fitlyImportCreatives',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  fields: { metaAdId: 's3aaS', naam: 'biwAY' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const createCreative = defineMutation({
  id: 'fitlyImportCreateCreative',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  operation: 'create',
  fields: {
    naam: 'biwAY',
    klant: 'GQYcH',
    status: 'IR0gW',
    vorm: 'BQcjc',
    headline: 'ProEG',
    hook: '88UrK',
    tekst: 'UDOxV',
    knop: 'MFXFl',
    bestemming: 'RBhxk',
    campagne: 'tZ7mg',
    gestart: 'XeLSk',
    spend: 'uSkxW',
    metaLeads: 'f3Rnv',
    cpl: 'EEyM2',
    ctr: 'gDGyX',
    ghlLeads: 'JRwbJ',
    intakes: 'brbSX',
    klanten: 'IpTiB',
    kostenPerKlant: '5DA6Z',
    dealwaarde: 'jtPF7',
    getest: 'vuUf2',
    advies: 'FuJ6C',
    adviesReden: '9jHFc',
    metaAdId: 's3aaS',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const updateCreative = defineMutation({
  id: 'fitlyImportUpdateCreative',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  operation: 'update',
  fields: {
    naam: 'biwAY',
    klant: 'GQYcH',
    status: 'IR0gW',
    vorm: 'BQcjc',
    headline: 'ProEG',
    hook: '88UrK',
    tekst: 'UDOxV',
    knop: 'MFXFl',
    bestemming: 'RBhxk',
    campagne: 'tZ7mg',
    gestart: 'XeLSk',
    spend: 'uSkxW',
    metaLeads: 'f3Rnv',
    cpl: 'EEyM2',
    ctr: 'gDGyX',
    ghlLeads: 'JRwbJ',
    intakes: 'brbSX',
    klanten: 'IpTiB',
    kostenPerKlant: '5DA6Z',
    dealwaarde: 'jtPF7',
    getest: 'vuUf2',
    advies: 'FuJ6C',
    adviesReden: '9jHFc',
    metaAdId: 's3aaS',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const deleteCreative = defineMutation({
  id: 'fitlyImportDeleteCreative',
  datasourceId: '0b5c4fc6-3c49-43b9-b362-c181626fcece',
  operation: 'delete',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: ['0f84512f-607a-43ec-af24-58403b0551ba'],
  },
})

const choice = z.object({ id: z.string() })
const row = z.object({
  key: z.string().min(1),
  data: z.object({
    naam: z.string(),
    klant: choice,
    status: choice,
    vorm: choice,
    headline: z.string().nullable(),
    hook: z.string().nullable(),
    tekst: z.string().nullable(),
    knop: z.string().nullable(),
    bestemming: z.string().nullable(),
    campagne: z.string().nullable(),
    gestart: z.string().nullable(),
    spend: z.number().nullable(),
    metaLeads: z.number().nullable(),
    cpl: z.number().nullable(),
    ctr: z.number().nullable(),
    ghlLeads: z.number().nullable(),
    intakes: z.number().nullable(),
    klanten: z.number().nullable(),
    kostenPerKlant: z.number().nullable(),
    dealwaarde: z.number().nullable(),
    getest: z.boolean(),
    advies: choice.nullable(),
    adviesReden: z.string().nullable(),
    metaAdId: z.string(),
  }),
})
const file = z.object({ generatedAt: z.string(), creatives: z.array(row) })

export const importCreativesFromFitly = createServerFn({ method: 'POST' })
  .validator(z.object({ url: z.string().url() }))
  .handler(async ({ data, context }) => {
    if (
      !context.user?.userGroupIds.includes(
        '0f84512f-607a-43ec-af24-58403b0551ba',
      )
    ) {
      throw new Error('Alleen managers')
    }
    // Only the FITLY OS storage: never fetch an arbitrary address.
    const url = new URL(data.url)
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'vezhygmrvbvmysbqsayp.supabase.co'
    ) {
      throw new Error('Onbekende bron')
    }
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Bestand niet op te halen (${res.status})`)
    const parsed = file.parse(await res.json())

    const existing: { id: string; key: string }[] = []
    let offset: number | string | undefined = undefined
    for (let page = 0; page < 20; page++) {
      let query = ds.list(creatives).limit(100)
      if (offset !== undefined) query = query.offset(offset)
      const result = await query
      for (const r of result.records)
        existing.push({ id: r.id, key: r.fields.metaAdId ?? '' })
      if (result.nextOffset === null || result.records.length === 0) break
      offset = result.nextOffset
    }

    const wanted = new Map(parsed.creatives.map((c) => [c.key, c]))
    const kept = new Map<string, string>()
    let deleted = 0
    for (const e of existing) {
      if (!wanted.has(e.key) || kept.has(e.key)) {
        await ds.delete(deleteCreative, { id: e.id })
        deleted++
      } else {
        kept.set(e.key, e.id)
      }
    }

    let created = 0
    let updated = 0
    for (const c of parsed.creatives) {
      const id = kept.get(c.key)
      if (id) {
        await ds.update(updateCreative, { id, data: c.data })
        updated++
      } else {
        const clean = Object.fromEntries(
          Object.entries(c.data).filter(([, v]) => v !== null),
        )
        await ds.create(createCreative, { data: clean })
        created++
      }
    }
    return {
      source: parsed.generatedAt,
      rows: parsed.creatives.length,
      existing: existing.length,
      created,
      updated,
      deleted,
    }
  })
