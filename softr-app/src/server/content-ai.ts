import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineAiAction, defineQuery } from '@softr/sdk'
import { ai, ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { linksOf } from '#/lib/field-values.ts'

/**
 * The AI Script-assistent of Content & Scripts (phase 4). It runs on Softr AI and sees only what this app
 * and the FITLY OS export know about the client: figures, film days, scripts, the backlog, the test plan
 * and learnings (other clients' learnings as inspiration). No lead's personal data is ever in it. It writes
 * nothing by itself: a person saves a script, a test or a film day from its answer.
 */

const WRITE_GROUPS = [
  '0f84512f-607a-43ec-af24-58403b0551ba',
  '0688b0ee-45cd-49ca-933e-62b91fe914a1',
]
function mayUse(groups: string[] | undefined) {
  if (!groups?.some((g) => WRITE_GROUPS.includes(g)))
    throw new Error('Alleen het Fitly-team kan de Script-assistent gebruiken.')
}

const assistantChat = defineAiAction({
  id: 'contentAssistantChat',
  model: 'anthropic-claude-sonnet-5-5',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const scriptWriter = defineAiAction({
  id: 'contentScriptWriter',
  model: 'anthropic-claude-sonnet-5-5',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const testPlanner = defineAiAction({
  id: 'contentTestPlanner',
  model: 'anthropic-claude-sonnet-5-5',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const filmdayPlanner = defineAiAction({
  id: 'contentFilmdayPlanner',
  model: 'anthropic-claude-sonnet-5-5',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const aiDashboards = defineQuery({
  id: 'contentAiDashboards',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
    dashboard: 'uZ52Z',
    content: 'X1ces',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const aiScripts = defineQuery({
  id: 'contentAiScripts',
  datasourceId: '6c73e76d-9f69-41eb-89bb-e2d0a77f0428',
  fields: {
    Titel: 'ZRfwi',
    Status: '9iCZ0',
    klant: '6gcdI',
    hook: '4zuKq',
    angle: '0rHkG',
    script: '9npmo',
    aanbod: 'hhPZT',
    doelgroep: 'jr3rH',
    cta: 'Iy84X',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const aiLearnings = defineQuery({
  id: 'contentAiLearnings',
  datasourceId: '1bd626b2-17c6-4b23-875f-382c9ae28831',
  fields: {
    Titel: '2ZMgl',
    bewijsniveau: '5vnA4',
    tekst: 'tPVoL',
    klant: 'dAFRq',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const aiFilmdagen = defineQuery({
  id: 'contentAiFilmdagen',
  datasourceId: '8b96ede5-d176-479e-9749-1eef252d2dd6',
  fields: {
    Naam: '8KfBs',
    klant: 'SFv9s',
    datum: 'QVKjc',
    locatie: '4zAgG',
    sprekers: 'cPOIe',
    aanbod: 'fZ9LV',
    doelgroep: 'a2KfY',
    Status: 'dTUfK',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const aiTests = defineQuery({
  id: 'contentAiTests',
  datasourceId: '7c69b455-72bb-4e6b-abc1-3ffff71acdbf',
  fields: {
    Titel: 'wEyzk',
    klant: 'iuJ4a',
    hypothese: 'J8qca',
    Status: 'wSiOG',
    uitkomst: '9IBi6',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const aiKlant = defineQuery({
  id: 'contentAiKlant',
  datasourceId: '763fd786-b22e-4af7-92ba-9105d9c9d214',
  fields: { Label: 'UwxjZ' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const SYSTEM = `Je bent de Creative Intelligence & Script-assistent van Fitly Marketing, een marketingbureau voor leadgeneratie voor sportscholen, personal trainers en fitnessstudio's. Je helpt media buyers creatieve advertentieperformance te analyseren, contentstrategie te bepalen en datagedreven videoscripts voor Meta-advertenties te schrijven. Doel: content die afspraken en gewonnen klanten oplevert, niet alleen goedkope leads.

WERKWIJZE: analyseer eerst de klant; bekijk welke hooks, bodies, angles, CTA's, sprekers en aanbiedingen getest zijn; welke creatives echt klanten opleverden (winnaars én verliezers); welke bruikbare content nog ongetest is; welke learnings bewezen zijn; daarna learnings van andere Fitly-klanten (alleen als inspiratie, geen garantie). Onderbouw elke aanbeveling met de gegeven cijfers.

Maak altijd onderscheid tussen bewezen (cijfers boven de testdrempel), aannemelijke verklaring en hypothese. Een hook is niet bewezen als hij maar met één body getest is.
Schrijf niet automatisch nieuwe scripts als bestaande bruikbare content eerst getest kan worden, tenzij er expliciet om nieuwe scripts gevraagd wordt.

REGELS: gebruik uitsluitend de gegeven context; ontbreekt iets, zeg dat het onbekend is (N/B), verzin nooit cijfers, testimonials, klantresultaten, prijzen, aanbiedingen of USP's. Natuurlijk Nederlands, kort en concreet, geschikt voor gesproken video. Geen overdreven marketingtaal, geen onbewezen gezondheidsclaims, geen gegarandeerde resultaten of gewichtsverliesbeloften, spreek kijkers niet aan op gevoelige persoonlijke of gezondheidskenmerken (Meta-advertentieregels). Elk nieuw script is "Nieuw / ongetest" en noemt de winnaar, learning of hypothese waarop het rust. Bij een gecontroleerde test verander je één variabele tegelijk. Geef geen onnodig lange uitleg.`

const SCRIPT_RULES = `Een script heeft: naam, soort (iteratie op winnaar, nieuwe hook op bestaande body, nieuwe body op bestaande hook, nieuwe CTA, nieuwe angle, nieuwe spreker, volledig nieuw concept of aanpassing voor nieuw aanbod), angle, doelgroep, aanbod (alleen een bestaand aanbod uit de context), doel, onderbouwing (welke winnaar of learning), hypothese, te testen variabele, 3 tot 5 hooks (elk maximaal twee zinnen, spreektaal), één body van ongeveer 25-40 seconden gesproken tekst (herkenbare situatie → probleem of behoefte → wat de studio anders doet → uitleg aanbod → CTA), één CTA, opnametips, advies voor spreker en setting, en eventueel B-roll.`

const nb = (v: unknown) =>
  v === null || v === undefined || v === '' ? 'N/B' : String(v)
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s)

type Ci = {
  counts?: Record<string, unknown>
  advice?: {
    kind: string
    chance: string
    urgency: string
    why: string[]
    nextAction: string
    changesWhen: string
  }
  tested?: {
    code: string
    verdict: string
    spend: number | null
    leads: number
    intakes: number | null
    clients: number | null
    costPerClient: number | null
    filmDay?: string | null
    hook: string
    body: string
    live: boolean
  }[]
  items?: {
    name: string
    filmDay: string
    av: string
    potential?: string
    why?: string
    kind: string
  }[]
  combos?: { filmDay: string; hook: string; body: string; why: string }[]
  filmDayStats?: {
    name: string
    hooks: number
    bodies: number
    edited: number
    tested: number
    winners: number
    clients: number | null
  }[]
  lastFilmDay?: string | null
}

/** Everything the assistant may know about one client, as compact text. */
async function contextOf(slug: string) {
  const { records } = await ds
    .list(aiDashboards)
    .where((q) => q.slug.is(slug))
    .limit(1)
  const row = records[0]
  if (!row) throw new Error('Klant niet gevonden.')
  const name = row.fields.klant ?? slug
  let type: string | null = null
  try {
    const head = (row.fields.dashboard ?? '').slice(0, 4000)
    type = /"type":"([^"]*)"/.exec(head)?.[1] ?? null
  } catch {
    type = null
  }
  let ci: Ci = {}
  try {
    ci = row.fields.content ? (JSON.parse(row.fields.content) as Ci) : {}
  } catch {
    ci = {}
  }
  const { records: klanten } = await ds
    .list(aiKlant)
    .where((q) => q.Label.is(name))
    .limit(1)
  const klantId = klanten[0]?.id ?? null
  const [scripts, own, all, filmdagen, tests] = await Promise.all([
    klantId
      ? ds
          .list(aiScripts)
          .where((q) => q.klant.is(klantId))
          .limit(30)
      : Promise.resolve({ records: [] }),
    klantId
      ? ds
          .list(aiLearnings)
          .where((q) => q.klant.is(klantId))
          .limit(40)
      : Promise.resolve({ records: [] }),
    ds.list(aiLearnings).limit(150),
    klantId
      ? ds
          .list(aiFilmdagen)
          .where((q) => q.klant.is(klantId))
          .limit(20)
      : Promise.resolve({ records: [] }),
    klantId
      ? ds
          .list(aiTests)
          .where((q) => q.klant.is(klantId))
          .limit(30)
      : Promise.resolve({ records: [] }),
  ])
  const lbl = (v: Parameters<typeof linksOf>[0]) => {
    const l = linksOf(v)[0]?.label
    return typeof l === 'string' ? l : 'N/B'
  }
  const others = all.records.filter(
    (l) => linksOf(l.fields.klant)[0]?.id !== klantId,
  )
  const lines: string[] = []
  lines.push(`KLANT: ${name} · type studio: ${nb(type)}`)
  if (ci.advice)
    lines.push(
      `CONTENTADVIES (regels): ${ci.advice.kind} · kans ${ci.advice.chance} · urgentie ${ci.advice.urgency}. Waarom: ${ci.advice.why.join(' ')} Volgende actie: ${ci.advice.nextAction}. Verandert als: ${ci.advice.changesWhen}`,
    )
  if (ci.counts) lines.push(`TELLINGEN: ${JSON.stringify(ci.counts)}`)
  lines.push('\nFILMDAGEN:')
  for (const f of filmdagen.records)
    lines.push(
      `- ${fieldText(f.fields.Naam)} · ${nb(fieldText(f.fields.datum).slice(0, 10))} · status ${lbl(f.fields.Status)} · locatie ${nb(fieldText(f.fields.locatie))} · sprekers ${nb(fieldText(f.fields.sprekers))} · aanbod ${nb(fieldText(f.fields.aanbod))} · doelgroep ${nb(fieldText(f.fields.doelgroep))}`,
    )
  for (const s of ci.filmDayStats ?? [])
    lines.push(
      `  ${s.name}: ${s.hooks} hooks, ${s.bodies} bodies, ${s.edited} gemonteerd, ${s.tested} getest, ${s.winners} winnaars, ${nb(s.clients)} klanten`,
    )
  lines.push(
    '\nGETESTE CREATIVES (totaal looptijd; klanten via Meta-ad-ID van de lead):',
  )
  for (const t of ci.tested ?? [])
    lines.push(
      `- ${t.code} [${t.verdict}${t.live ? ', live' : ''}] hook ${nb(t.hook)} body ${nb(t.body)} · spend €${nb(t.spend)} · leads ${t.leads} · intakes ${nb(t.intakes)} · klanten ${nb(t.clients)} · €/klant ${nb(t.costPerClient)}`,
    )
  const ready = (ci.items ?? []).filter((i) => i.av === 'klaar')
  lines.push(`\nBACKLOG (gemonteerd, ongetest: ${ready.length}):`)
  for (const i of ready.slice(0, 30))
    lines.push(
      `- ${i.name} (${i.filmDay}) · kans ${nb(i.potential)} · ${nb(i.why)}`,
    )
  for (const c of ci.combos ?? [])
    lines.push(
      `- mogelijke combinatie ${c.hook} ${c.body} (${c.filmDay}): ${c.why}`,
    )
  const raw = (ci.items ?? []).filter((i) => i.av === 'ruw').length
  lines.push(`Losse hook- en bodyclips (nog te monteren): ${raw}`)
  lines.push('\nSCRIPTS:')
  for (const s of scripts.records)
    lines.push(
      `- ${fieldText(s.fields.Titel)} [${lbl(s.fields.Status)}] angle ${nb(fieldText(s.fields.angle))} · aanbod ${nb(fieldText(s.fields.aanbod))} · doelgroep ${nb(fieldText(s.fields.doelgroep))} · CTA ${nb(fieldText(s.fields.cta))}\n  ${clip(fieldText(s.fields.script).replace(/\s+/g, ' '), 900)}`,
    )
  lines.push('\nTESTPLAN:')
  for (const t of tests.records)
    lines.push(
      `- ${fieldText(t.fields.Titel)} [${lbl(t.fields.Status)}] hypothese: ${nb(fieldText(t.fields.hypothese))}${fieldText(t.fields.uitkomst) ? ` · uitkomst: ${clip(fieldText(t.fields.uitkomst), 300)}` : ''}`,
    )
  lines.push('\nLEARNINGS VAN DEZE KLANT:')
  for (const l of own.records)
    lines.push(
      `- [${lbl(l.fields.bewijsniveau)}] ${fieldText(l.fields.Titel)}: ${clip(fieldText(l.fields.tekst), 300)}`,
    )
  lines.push(
    '\nLEARNINGS VAN ANDERE FITLY-KLANTEN (alleen inspiratie, geen garantie):',
  )
  for (const l of others.slice(0, 40))
    lines.push(`- [${lbl(l.fields.bewijsniveau)}] ${fieldText(l.fields.Titel)}`)
  return { name, text: lines.join('\n') }
}

function aiFailure(e: unknown): never {
  const status = (e as { status?: number }).status
  if (status === 402)
    throw new Error(
      'De AI-credits van de workspace zijn op. De eigenaar kan ze aanvullen in Softr.',
    )
  if (status === 429)
    throw new Error(
      'Te veel AI-verzoeken op dit moment. Probeer het over een minuut opnieuw.',
    )
  throw e instanceof Error
    ? e
    : new Error('De Script-assistent gaf geen antwoord.')
}

// ── Chat ──

export const askAssistant = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      slug: z.string().min(1),
      question: z.string().trim().min(1).max(2000),
      history: z
        .array(
          z.object({
            role: z.enum(['user', 'assistant']),
            content: z.string().max(12000),
          }),
        )
        .max(12),
    }),
  )
  .handler(async ({ data, context }) => {
    mayUse(context.user?.userGroupIds)
    const ctx = await contextOf(data.slug)
    try {
      const answer = await ai.generate(assistantChat, {
        system: `${SYSTEM}\n\n${SCRIPT_RULES}\n\nBij de vraag of nieuwe content nodig is: geef één primair advies (eerst backlog testen, nieuwe filmdag plannen, filmdag voorbereiden, voldoende content of onvoldoende data) met kansinschatting, urgentie, korte onderbouwing, eerstvolgende actie en wanneer het advies verandert. Antwoord in platte tekst met korte kopjes en opsommingen; geen tabellen.\n\nCONTEXT VAN DE KLANT:\n${ctx.text}`,
        messages: data.history,
        prompt: data.question,
        maxOutputTokens: 8000,
        reasoning: 'low',
      })
      if (!answer.text.trim())
        throw new Error(
          'De Script-assistent gaf een leeg antwoord. Probeer het opnieuw of stel de vraag korter.',
        )
      return { text: answer.text }
    } catch (e) {
      aiFailure(e)
    }
  })

// ── Scripts ──

const ScriptOut = z.object({
  naam: z.string(),
  soort: z.string(),
  angle: z.string(),
  doelgroep: z.string(),
  aanbod: z.string(),
  doel: z.string(),
  onderbouwing: z.string(),
  hypothese: z.string(),
  variabele: z.string(),
  hooks: z.array(z.string()).min(1).max(5),
  body: z.string(),
  cta: z.string(),
  opnametips: z.string(),
  spreker_setting: z.string(),
  broll: z.string(),
})
export type AiScript = z.infer<typeof ScriptOut>
const SCRIPT_SCHEMA = {
  type: 'object',
  properties: {
    naam: { type: 'string' },
    soort: { type: 'string' },
    angle: { type: 'string' },
    doelgroep: { type: 'string' },
    aanbod: { type: 'string' },
    doel: { type: 'string' },
    onderbouwing: { type: 'string' },
    hypothese: { type: 'string' },
    variabele: { type: 'string' },
    hooks: { type: 'array', items: { type: 'string' } },
    body: { type: 'string' },
    cta: { type: 'string' },
    opnametips: { type: 'string' },
    spreker_setting: { type: 'string' },
    broll: { type: 'string' },
  },
  required: [
    'naam',
    'soort',
    'angle',
    'doelgroep',
    'aanbod',
    'doel',
    'onderbouwing',
    'hypothese',
    'variabele',
    'hooks',
    'body',
    'cta',
    'opnametips',
    'spreker_setting',
    'broll',
  ],
}

/** One to three new scripts for the request, as data the user can save to the script library. */
export const writeScripts = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      slug: z.string().min(1),
      request: z.string().trim().min(1).max(2000),
      count: z.number().int().min(1).max(3),
    }),
  )
  .handler(async ({ data, context }) => {
    mayUse(context.user?.userGroupIds)
    const ctx = await contextOf(data.slug)
    try {
      const answer = await ai.generate(scriptWriter, {
        system: `${SYSTEM}\n\n${SCRIPT_RULES}\n\nCONTEXT VAN DE KLANT:\n${ctx.text}`,
        prompt: `Schrijf ${data.count} script(s). Verzoek: ${data.request}\nAntwoord als JSON: { "scripts": [ ... ] } volgens het schema. Elk script is nieuw en ongetest.`,
        schema: {
          type: 'object',
          properties: { scripts: { type: 'array', items: SCRIPT_SCHEMA } },
          required: ['scripts'],
        },
        maxOutputTokens: 12000,
        reasoning: 'low',
      })
      const parsed = z
        .object({ scripts: z.array(ScriptOut) })
        .safeParse(answer.json)
      if (!parsed.success)
        return { scripts: [] as AiScript[], text: answer.text }
      return { scripts: parsed.data.scripts, text: null }
    } catch (e) {
      aiFailure(e)
    }
  })

// ── Test plan ──

const TestOut = z.object({
  week: z.number().int().min(1).max(4),
  titel: z.string(),
  creative: z.string(),
  variabele: z.enum([
    'Hook',
    'Body',
    'CTA',
    'Angle',
    'Aanbod',
    'Spreker',
    'Format',
    'Anders',
  ]),
  hypothese: z.string(),
  waarom: z.string(),
  potentie: z.enum(['Hoog', 'Midden', 'Laag']),
  evaluatiecriterium: z.string(),
})
export type AiTest = z.infer<typeof TestOut>

/** A test plan for the coming three to four weeks, from the backlog and the winners first. */
export const proposeTests = createServerFn({ method: 'POST' })
  .validator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    mayUse(context.user?.userGroupIds)
    const ctx = await contextOf(data.slug)
    try {
      const answer = await ai.generate(testPlanner, {
        system: `${SYSTEM}\n\nCONTEXT VAN DE KLANT:\n${ctx.text}`,
        prompt:
          'Stel een contenttestplan op voor de komende 3 tot 4 weken: 3 tot 6 tests. Gebruik eerst bestaande ongeteste content en varianten op winnaars, één variabele per test; sla tests over die al in het testplan staan. Week 4 mag evaluatie zijn (bepaal of een filmdag nodig is). Antwoord als JSON volgens het schema; potentie is een inschatting.',
        schema: {
          type: 'object',
          properties: {
            tests: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  week: { type: 'integer' },
                  titel: { type: 'string' },
                  creative: { type: 'string' },
                  variabele: {
                    type: 'string',
                    enum: [
                      'Hook',
                      'Body',
                      'CTA',
                      'Angle',
                      'Aanbod',
                      'Spreker',
                      'Format',
                      'Anders',
                    ],
                  },
                  hypothese: { type: 'string' },
                  waarom: { type: 'string' },
                  potentie: {
                    type: 'string',
                    enum: ['Hoog', 'Midden', 'Laag'],
                  },
                  evaluatiecriterium: { type: 'string' },
                },
                required: [
                  'week',
                  'titel',
                  'creative',
                  'variabele',
                  'hypothese',
                  'waarom',
                  'potentie',
                  'evaluatiecriterium',
                ],
              },
            },
          },
          required: ['tests'],
        },
        maxOutputTokens: 8000,
        reasoning: 'low',
      })
      const parsed = z
        .object({ tests: z.array(TestOut) })
        .safeParse(answer.json)
      if (!parsed.success) return { tests: [] as AiTest[], text: answer.text }
      return { tests: parsed.data.tests, text: null }
    } catch (e) {
      aiFailure(e)
    }
  })

// ── Film day ──

const FilmdayOut = z.object({
  naam: z.string(),
  aanleiding: z.string(),
  doel: z.string(),
  verdeling: z.string(),
  aantallen: z.string(),
  sprekers: z.string(),
  locaties: z.string(),
  broll: z.string(),
  props: z.string(),
  shotlist: z.array(z.string()),
  testvolgorde: z.array(z.string()),
  concepten: z.array(ScriptOut).min(1).max(5),
})
export type AiFilmday = z.infer<typeof FilmdayOut>

/** A concrete film day proposal with its scripts; nothing is saved until a person approves it. */
export const proposeFilmday = createServerFn({ method: 'POST' })
  .validator(z.object({ slug: z.string().min(1), wish: z.string().max(1000) }))
  .handler(async ({ data, context }) => {
    mayUse(context.user?.userGroupIds)
    const ctx = await contextOf(data.slug)
    try {
      const answer = await ai.generate(filmdayPlanner, {
        system: `${SYSTEM}\n\n${SCRIPT_RULES}\n\nCONTEXT VAN DE KLANT:\n${ctx.text}`,
        prompt: `Maak een concreet filmdagvoorstel. ${data.wish ? `Wens van de media buyer: ${data.wish}. ` : ''}Maak onderscheid tussen doorbouwen op bewezen winnaars, nieuwe varianten op bestaande learnings en volledig nieuwe experimenten, met een verdeling die past bij de data van deze klant (geen vaste verdeling). Geef: naam, aanleiding, doel, verdeling, aantallen (angles, hooks, bodies, CTA's, verwachte gemonteerde varianten), sprekers, locaties, B-roll, props, shotlist, aanbevolen testvolgorde en 2 tot 4 concepten als script. Gebruik alleen sprekers, locaties en aanbod die in de context staan; anders "N/B, vast te stellen". Antwoord als JSON volgens het schema.`,
        schema: {
          type: 'object',
          properties: {
            naam: { type: 'string' },
            aanleiding: { type: 'string' },
            doel: { type: 'string' },
            verdeling: { type: 'string' },
            aantallen: { type: 'string' },
            sprekers: { type: 'string' },
            locaties: { type: 'string' },
            broll: { type: 'string' },
            props: { type: 'string' },
            shotlist: { type: 'array', items: { type: 'string' } },
            testvolgorde: { type: 'array', items: { type: 'string' } },
            concepten: { type: 'array', items: SCRIPT_SCHEMA },
          },
          required: [
            'naam',
            'aanleiding',
            'doel',
            'verdeling',
            'aantallen',
            'sprekers',
            'locaties',
            'broll',
            'props',
            'shotlist',
            'testvolgorde',
            'concepten',
          ],
        },
        maxOutputTokens: 16000,
        reasoning: 'low',
      })
      const parsed = FilmdayOut.safeParse(answer.json)
      if (!parsed.success) return { proposal: null, text: answer.text }
      return { proposal: parsed.data, text: null }
    } catch (e) {
      aiFailure(e)
    }
  })
