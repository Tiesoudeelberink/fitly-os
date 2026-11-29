import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { defineAiAction, defineMutation, defineQuery } from '@softr/sdk'
import { ai, ds } from '@softr/sdk/server'
import { fieldText } from '#/lib/field-text.ts'
import { dateText, linksOf } from '#/lib/field-values.ts'

/**
 * Weekupdate Generator 2.0 (Weekly Intelligence). The figures of a reporting week are worked out here, in
 * code, from the FITLY OS export: which numbers may appear in Basic and which only in Plus is a rule, not
 * a wish to the model. Betsy (Softr AI) writes the text around those numbers in Fitly's style, using the
 * media buyer's own input; the result is checked again before it is saved. Every generation is a new
 * version: an edited concept is never overwritten, a sent update never changes. Nothing is sent to the
 * client by the app.
 */

const WRITE_GROUPS = [
  '0f84512f-607a-43ec-af24-58403b0551ba',
  '0688b0ee-45cd-49ca-933e-62b91fe914a1',
]
function mayWrite(groups: string[] | undefined) {
  if (!groups?.some((g) => WRITE_GROUPS.includes(g)))
    throw new Error('Alleen het Fitly-team kan weekupdates maken.')
}

const writer = defineAiAction({
  id: 'weekupdateWriter',
  model: 'anthropic-claude-sonnet-5-5',
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const wuDashboards = defineQuery({
  id: 'weekupdateDashboards',
  datasourceId: '49100f09-9e1f-42f5-af06-03fae647c9bf',
  fields: {
    klant: 'aNHDE',
    slug: 'l3LS8',
    dashboard: 'uZ52Z',
    dashboard2: 'Sv3gu',
    dashboard3: 'l60ip',
    content: 'X1ces',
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
const wuKlant = defineQuery({
  id: 'weekupdateKlant',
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
const wuUpdates = defineQuery({
  id: 'weekupdateVersions',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  fields: {
    Titel: 'LXDsI',
    klant: 'RvzlB',
    periodeVan: '6h7mX',
    periodeTotEnMet: 'Prrwd',
    tekst: 'gQL7K',
    Status: 'c21UV',
    verstuurdOp: 'PPBXB',
    format: 'z2XJQ',
    week: 'dioYD',
    versie: 'TZG1f',
    aiConcept: '6U5qC',
    kpis: 'iKeMI',
    bronnen: 'rffia',
    input: 'YdS3V',
    klantacties: 'InKHS',
    mediaBuyer: 'zkv2V',
    goedgekeurdOp: 'rYycT',
    taken: '6Z95q',
    Created: 'ms3LM',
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
const wuCreate = defineMutation({
  id: 'weekupdateCreate',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  operation: 'create',
  fields: {
    Titel: 'LXDsI',
    klant: 'RvzlB',
    soort: 'C2Ij5',
    periodeVan: '6h7mX',
    periodeTotEnMet: 'Prrwd',
    tekst: 'gQL7K',
    Status: 'c21UV',
    format: 'z2XJQ',
    week: 'dioYD',
    versie: 'TZG1f',
    aiConcept: '6U5qC',
    kpis: 'iKeMI',
    bronnen: 'rffia',
    input: 'YdS3V',
    klantacties: 'InKHS',
    mediaBuyer: 'zkv2V',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const wuUpdate = defineMutation({
  id: 'weekupdateUpdate',
  datasourceId: '72171196-dd6a-43c4-b358-fcbeaedb1037',
  operation: 'update',
  fields: {
    tekst: 'gQL7K',
    Status: 'c21UV',
    verstuurdOp: 'PPBXB',
    mediaBuyer: 'zkv2V',
    goedgekeurdOp: 'rYycT',
    taken: '6Z95q',
  },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})
const wuNotes = defineQuery({
  id: 'weekupdateNotes',
  datasourceId: 'b0d6eacd-579a-44a7-a77f-8e4152cdf0c8',
  fields: {
    Titel: '9BgUG',
    klant: 'eyhyu',
    details: 'flnTp',
    datum: 'jXtof',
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
const wuTasks = defineQuery({
  id: 'weekupdateTasks',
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
    ],
  },
})
const wuTaskCreate = defineMutation({
  id: 'weekupdateTaskCreate',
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
const wuUsers = defineQuery({
  id: 'weekupdateUsers',
  datasourceId: '1fb6ef66-e03f-450f-8f29-993a814256ed',
  fields: { Email: 'loNrG' },
  permissions: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
    ],
  },
})

const STATUS = {
  Concept: '687946c0-c5e5-4e99-9c79-97e831ee4874',
  'Te controleren': '2a0aa528-d3d4-423f-be17-bac1256cb22d',
  Goedgekeurd: '3623a165-9bd3-4634-88b3-f715d104c652',
  Verstuurd: '1db4079a-d89f-4de2-8539-1bd45b5bfaba',
} as const
const FORMAT = {
  Basic: 'd4239079-7e2a-46c5-8af3-921b1f0a5982',
  Plus: '3380d456-fafa-4b8d-a989-bbd3dc6179aa',
} as const
const SOORT_WEEK = 'd9bff8b8-08f0-4a38-91d2-ee1571fc2156'
const TAKEN_OPEN = '19384e2b-123f-43eb-95f7-0bc1a421519e'

export const HEADER = '𝙒𝙚𝙚𝙠 𝙐𝙥𝙙𝙖𝙩𝙚 💪'
const GREETING =
  'Goedendag team, hierbij de wekelijkse update en resultaten! 🎯'
const CLOSING = 'Maak er een mooie week van! 🫡'

// ── Facts of a reporting week ──

type N = number | null
type Week = {
  n: number
  since: string
  until: string
  complete: boolean
  spend: N
  metaLeads: N
  cpl: N
  activity: {
    telBooked: number
    locBooked: number
    shows: number
    noShows: number
    won: number
    wonFromEarlierWeeks: number
    dealValue: N
  }
  cohort: {
    leads: number
    telIntakes: number
    locIntakes: number
    clients: number
  }
  update: { number: N; body: string } | null
  changes: { kind: string; title: string; date: string }[]
}
type Doc = {
  name?: string
  type?: string | null
  city?: string | null
  mediaBuyer?: string | null
  dataEnd?: string | null
  guarantee?: { target: N; revenue: N; achievedOn: string | null } | null
  weekly?: { weeks: Week[] } | null
  periods?: {
    key: string
    journeys?: {
      phone?: { openWithoutNextStep?: number }
      location?: {
        unknown?: number
        coverage?: N
        future?: number
        noShows?: number
        booked?: number
      }
    }
  }[]
}

export const eurNl = (v: number) =>
  `€${v.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const nlDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('-')

export type Fact = {
  key: string
  plusOnly: boolean
  sentence: string
  usable: boolean
  why: string
}

/**
 * The numbers a week's update may use, each as a ready Dutch sentence. Basic uses only the first fact;
 * Plus may add the others that are usable. Unusable facts say why (shown to the media buyer, not sent).
 */
export function weekFacts(
  w: Week,
  prev: Week | null,
  guarantee: Doc['guarantee'],
): Fact[] {
  const facts: Fact[] = []
  const known = w.spend !== null && w.metaLeads !== null
  facts.push({
    key: 'basis',
    plusOnly: false,
    usable: known,
    why: known ? '' : 'Spend of leads van deze week onbekend (N/B).',
    sentence: known
      ? `Van maandag t/m zondag is er ${eurNl(w.spend ?? 0)} besteed en zijn er ${w.metaLeads} leads gegenereerd.${w.metaLeads ? ` Dit betekent dat de kost per lead uitkwam op ${eurNl((w.spend ?? 0) / w.metaLeads)}.` : ''}`
      : '',
  })
  const bookings = w.activity.telBooked + w.activity.locBooked
  facts.push({
    key: 'boekingen',
    plusOnly: true,
    usable: bookings > 0 && w.spend !== null,
    why: bookings > 0 ? '' : 'Geen intakes ingepland in deze week.',
    sentence:
      bookings > 0 && w.spend !== null
        ? `Daarnaast zijn er ${bookings} intakes bijgekomen${w.activity.telBooked && w.activity.locBooked ? ` (${w.activity.telBooked} telefonisch en ${w.activity.locBooked} op locatie)` : ''}. Dit betekent dat de kost per boeking uitkwam op ${eurNl(w.spend / bookings)}.`
        : '',
  })
  facts.push({
    key: 'klanten',
    plusOnly: true,
    usable: w.activity.won >= 3,
    why:
      w.activity.won >= 3
        ? ''
        : `${w.activity.won} nieuwe klant(en) deze week: pas vanaf 3 in de externe update (intern wel zichtbaar).`,
    sentence:
      w.activity.won >= 3
        ? `Ook zijn er afgelopen week ${w.activity.won} nieuwe klanten bijgekomen.`
        : '',
  })
  // A booking percentage only from the week's own leads (same cohort), for a complete week with enough leads.
  const cohortBooked = w.cohort.telIntakes + w.cohort.locIntakes
  const pctOk = w.complete && w.cohort.leads >= 10
  facts.push({
    key: 'boekingspercentage',
    plusOnly: true,
    usable: pctOk && cohortBooked > 0,
    why: pctOk
      ? cohortBooked > 0
        ? ''
        : 'Geen intakes uit de leads van deze week.'
      : `Te weinig leads (${w.cohort.leads}) of week niet compleet: geen betrouwbaar boekingspercentage.`,
    sentence:
      pctOk && cohortBooked > 0
        ? `Van de ${w.cohort.leads} nieuwe leads van deze week hebben er tot nu toe ${cohortBooked} een intake ingepland (${Math.round((cohortBooked / w.cohort.leads) * 100)}%).`
        : '',
  })
  const g = guarantee
  const milestone =
    g?.achievedOn && g.achievedOn >= w.since && g.achievedOn <= w.until
  facts.push({
    key: 'omzetgarantie',
    plusOnly: true,
    usable: Boolean(milestone),
    why: milestone ? '' : 'Geen omzetmijlpaal in deze week.',
    sentence:
      milestone && g.target
        ? `Daarmee is de omzetgarantie van ${eurNl(g.target)} behaald.`
        : '',
  })
  void prev
  return facts
}

export type Advice = { format: 'Basic' | 'Plus'; why: string; focus: string[] }

/** Betsy's format advice and up to two focus points for the client, from the data only. */
export function adviseFormat(w: Week, prev: Week | null, doc: Doc): Advice {
  const bookings = w.activity.telBooked + w.activity.locBooked
  const higherCpl =
    w.cpl !== null && prev?.cpl ? w.cpl > prev.cpl * 1.15 : false
  let format: Advice['format'] = 'Basic'
  let why =
    w.n <= 4
      ? 'De samenwerking zit nog in de beginfase. Een normale weekupdate met de resultaten en vervolgstappen is voldoende.'
      : 'De campagne loopt stabiel en extra cijfers voegen nu weinig toe. Een normale weekupdate (Basic) is voldoende.'
  if (w.activity.won >= 3) {
    format = 'Plus'
    why = `Er zijn deze week ${w.activity.won} nieuwe klanten bijgekomen. Weekupdate Plus laat dat zien.`
  } else if (
    bookings >= 3 &&
    (higherCpl || (w.metaLeads !== null && bookings >= w.metaLeads * 0.5))
  ) {
    format = 'Plus'
    why = higherCpl
      ? `De CPL ligt hoger dan vorige week, maar er zijn ${bookings} intakes bijgekomen. Weekupdate Plus geeft de klant beter inzicht in de boekingsresultaten.`
      : `Er zijn relatief veel intakes ingepland (${bookings} bij ${w.metaLeads} leads). Weekupdate Plus geeft dat beter weer.`
  } else if (
    doc.guarantee?.achievedOn &&
    doc.guarantee.achievedOn >= w.since &&
    doc.guarantee.achievedOn <= w.until
  ) {
    format = 'Plus'
    why =
      'De omzetgarantie is deze week behaald: een mijlpaal die de klant mag zien.'
  }
  const j =
    (doc.periods ?? []).find((p) => p.key === '30d')?.journeys ??
    (doc.periods ?? []).at(-1)?.journeys
  const focus: string[] = []
  if ((j?.phone?.openWithoutNextStep ?? 0) >= 3)
    focus.push(
      `Er staan ${j?.phone?.openWithoutNextStep} leads open zonder vervolgstap. Een actiepunt over opnieuw bellen kan relevant zijn.`,
    )
  if ((j?.location?.unknown ?? 0) >= 5 || (j?.location?.coverage ?? 1) < 0.8)
    focus.push(
      `Van ${j?.location?.unknown ?? 'N/B'} locatie-intakes is de uitkomst niet bijgewerkt in GoHighLevel. Een actiepunt over uitkomsten bijhouden kan relevant zijn.`,
    )
  if ((j?.location?.future ?? 0) >= 2 && focus.length < 2)
    focus.push(
      `Er staan ${j?.location?.future} intakes gepland. Vooraf persoonlijk bevestigen kan no-shows beperken.`,
    )
  return { format, why, focus: focus.slice(0, 2) }
}

async function load(slug: string) {
  const { records } = await ds
    .list(wuDashboards)
    .where((q) => q.slug.is(slug))
    .limit(1)
  const row = records[0]
  if (!row?.fields.dashboard)
    throw new Error('Klant niet gevonden of nog niet ingelezen.')
  const doc = JSON.parse(
    `${row.fields.dashboard}${row.fields.dashboard2 ?? ''}${row.fields.dashboard3 ?? ''}`,
  ) as Doc
  const name = row.fields.klant ?? slug
  const { records: kl } = await ds
    .list(wuKlant)
    .where((q) => q.Label.is(name))
    .limit(1)
  let contentAdvice: string | null = null
  try {
    const ci = row.fields.content
      ? (JSON.parse(row.fields.content) as {
          advice?: { kind: string; nextAction: string }
        })
      : null
    contentAdvice = ci?.advice
      ? `${ci.advice.kind}: ${ci.advice.nextAction}`
      : null
  } catch {
    contentAdvice = null
  }
  return { doc, name, klantId: kl[0]?.id ?? null, contentAdvice }
}

function weekOf(doc: Doc, n: number) {
  const weeks = doc.weekly?.weeks ?? []
  const i = weeks.findIndex((x) => x.n === n)
  const w = weeks[i]
  if (i < 0 || !w) throw new Error(`Rapportageweek ${n} niet gevonden.`)
  return { w, prev: weeks[i - 1] ?? null, weeks }
}

export type Version = {
  id: string
  version: number | null
  status: string | null
  format: string | null
  text: string
  aiText: string
  edited: boolean
  kpis: string
  sources: string
  input: string
  clientActions: string
  tasks: string
  mediaBuyer: string
  approvedOn: string | null
  sentOn: string | null
  created: string | null
}

async function versionsOf(klantId: string, n: number): Promise<Version[]> {
  const { records } = await ds
    .list(wuUpdates)
    .where((q) => q.klant.is(klantId))
    .where((q) => q.week.is(n))
    .limit(50)
  return records
    .map((r): Version => {
      const text = fieldText(r.fields.tekst)
      const aiText = fieldText(r.fields.aiConcept)
      return {
        id: r.id,
        version: typeof r.fields.versie === 'number' ? r.fields.versie : null,
        status: linksOf(r.fields.Status)[0]?.label ?? null,
        format: linksOf(r.fields.format)[0]?.label ?? null,
        text,
        aiText,
        edited: aiText !== '' && aiText !== text,
        kpis: fieldText(r.fields.kpis),
        sources: fieldText(r.fields.bronnen),
        input: fieldText(r.fields.input),
        clientActions: fieldText(r.fields.klantacties),
        tasks: fieldText(r.fields.taken),
        mediaBuyer: fieldText(r.fields.mediaBuyer),
        approvedOn: dateText(r.fields.goedgekeurdOp),
        sentOn: dateText(r.fields.verstuurdOp),
        created: dateText(r.fields.Created),
      }
    })
    .sort((a, b) => (b.version ?? 0) - (a.version ?? 0))
}

/** Everything the generator shows before writing: the week's facts, Betsy's advice and earlier versions. */
export const loadWeekupdateBrief = createServerFn()
  .validator(
    z.object({ slug: z.string().min(1), week: z.number().int().min(1) }),
  )
  .handler(async ({ data }) => {
    const { doc, klantId } = await load(data.slug)
    const { w, prev } = weekOf(doc, data.week)
    const users = await ds.list(wuUsers).limit(50)
    return {
      week: w.n,
      since: w.since,
      until: w.until,
      complete: w.complete,
      dataEnd: doc.dataEnd ?? null,
      facts: weekFacts(w, prev, doc.guarantee ?? null),
      internal: {
        spend: w.spend,
        leads: w.metaLeads,
        bookings: w.activity.telBooked + w.activity.locBooked,
        won: w.activity.won,
        wonFromEarlierWeeks: w.activity.wonFromEarlierWeeks,
        cohortLeads: w.cohort.leads,
        cohortClients: w.cohort.clients,
      },
      advice: adviseFormat(w, prev, doc),
      versions: klantId ? await versionsOf(klantId, w.n) : [],
      users: users.records
        .map((u) => ({ id: u.id, email: fieldText(u.fields.Email) }))
        .filter((u) => u.email),
    }
  })

// ── Generating ──

const TaskOut = z.object({
  titel: z.string(),
  eigenaar: z.enum(['Fitly', 'Klant']),
  deadline: z.string().nullable(),
  toelichting: z.string(),
})
export type TaskProposal = z.infer<typeof TaskOut>

const Out = z.object({
  optimalisaties: z.string(),
  focus: z.string(),
  afsluiting: z.string(),
  extra_resultaten: z.string(),
  taken: z.array(TaskOut),
  afwijkingen: z.array(z.string()),
})

/** Remove the "Focus vanuit jullie" part of an update, keeping everything else as it is. */
export function withoutFocus(text: string) {
  return text
    .replace(
      /\n*🤝 Focus vanuit jullie:[\s\S]*?(?=\n\n(?:Maak er een mooie week van|Wij kijken uit)|$)/u,
      '',
    )
    .trim()
}

/** Rules the code checks after Betsy wrote: forbidden numbers in Basic, client counts under 3 in Plus. */
export function checkUpdate(
  text: string,
  format: 'Basic' | 'Plus',
  won: number,
  facts: Fact[],
): string[] {
  const issues: string[] = []
  const body = text.toLowerCase()
  if (!text.startsWith(HEADER))
    issues.push('De kop "Week Update" ontbreekt of is aangepast.')
  const basis = facts.find((f) => f.key === 'basis')
  if (basis?.usable && !text.includes(basis.sentence.split('.')[0] ?? ''))
    issues.push('De zin met spend en leads wijkt af van de data.')
  if (format === 'Basic') {
    if (
      /kost(en)? per boeking|intakes? (bij|ingepland|bijgekomen)|\d+\s+(nieuwe\s+)?klanten|boekingspercentage|closing/.test(
        body,
      )
    )
      issues.push(
        'Basic bevat cijfers die alleen in Plus horen (boekingen, klanten of percentages).',
      )
  }
  if (won < 3 && /\d+\s+nieuwe klant|nieuwe klanten bijgekomen/.test(body))
    issues.push(
      'Nieuwe klanten genoemd terwijl er minder dan 3 bij zijn gekomen.',
    )
  return issues
}

const SYSTEM = `Je bent Betsy, de AI-assistent van Fitly Marketing. Je schrijft de wekelijkse WhatsApp-update van een media buyer aan een fitnessklant (studio-eigenaar, personal trainer of coach). Het moet klinken alsof de media buyer hem zelf schreef: persoonlijk, natuurlijk, kort, in doorlopende alinea's, zonder opsommingstekens of extra tussenkopjes, zonder overdreven marketingtaal. Spreek de klant aan met "jullie".

Je schrijft ALLEEN de vrije delen; kop, begroeting, cijfers en kopjes zet de app zelf. Noem in "optimalisaties" GEEN cijfers (geen spend, leads, CPL, intakes, boekingen, klanten, percentages): die staan al in het resultatenblok. Beschrijf wat afgelopen week is gedaan, wat opviel en wat we komende week doen (of bewust niet aanpassen). Verklaringen zijn observaties of hypotheses ("misschien", "we zien"), geen bewezen oorzaken.

De persoonlijke input van de media buyer is intern: neem de inhoud over in klantvriendelijke woorden, nooit letterlijk interne opmerkingen, twijfels of namen van collega's. Verzin niets wat niet in de data of de input staat (geen campagnes, lanceringen, aanbiedingen of resultaten). Plannen voor komende week (nieuwe content, tests, lanceringen) noem je alleen als de media buyer ze in de input of de notities noemt; het contentadvies en de focuspunten zijn achtergrond, geen toezegging aan de klant.

Focus vanuit jullie: alleen als gevraagd én er een concreet, onderbouwd punt is: maximaal één of twee positief en samenwerkingsgericht geformuleerde actiepunten voor de klant (bijv. leads opnieuw bellen, uitkomsten van intakes bijwerken in de software, intakes vooraf bevestigen). Geen verwijten. Anders leeg laten.

Taken: haal uit de persoonlijke input concrete werkzaamheden met een dag of datum (bijv. "dinsdag nieuwe campagne live", "donderdag resultaten evalueren"); eigenaar "Fitly" voor werk van het bureau, "Klant" voor actiepunten van de klant; deadline als JJJJ-MM-DD als die uit de input en de planweek af te leiden is, anders null. Geen taken verzinnen.

Afwijkingen: als de persoonlijke input iets zegt dat niet klopt met de data (bijv. "veel leads" terwijl het er weinig zijn), noem het kort. Cijfers uit de input gebruik je nooit in plaats van de data.`

/** Put the update together in Fitly's fixed structure around Betsy's free text. */
function compose(p: {
  format: 'Basic' | 'Plus'
  facts: Fact[]
  extra: string
  optimalisaties: string
  focus: string
  closing: string
}) {
  const basis = p.facts.find((f) => f.key === 'basis')
  const plus =
    p.format === 'Plus'
      ? p.facts.filter((f) => f.plusOnly && f.usable).map((f) => f.sentence)
      : []
  const results = [
    basis?.usable
      ? basis.sentence
      : 'Van maandag t/m zondag: cijfers nog niet volledig beschikbaar (N/B).',
    ...(plus.length ? [plus.join(' ')] : []),
    ...(p.format === 'Plus' && p.extra.trim() ? [p.extra.trim()] : []),
  ]
  const parts = [
    `${HEADER}\n${GREETING}`,
    `📊 Resultaten van vorige week:\n${results.join('\n\n')}`,
    `🚀 Optimalisaties en vervolgstappen:\n${p.optimalisaties.trim()}`,
  ]
  if (p.focus.trim()) parts.push(`🤝 Focus vanuit jullie:\n${p.focus.trim()}`)
  parts.push(p.closing.trim() || CLOSING)
  return parts.join('\n\n')
}

export const generateWeekupdate2 = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      slug: z.string().min(1),
      week: z.number().int().min(1),
      format: z.enum(['Basic', 'Plus']),
      focus: z.boolean(),
      input: z.string().max(8000),
      mode: z.enum([
        'nieuw',
        'korter',
        'persoonlijker',
        'focus_toevoegen',
        'focus_verwijderen',
      ]),
      baseText: z.string().max(8000).nullable(),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const { doc, klantId, name, contentAdvice } = await load(data.slug)
    if (!klantId) throw new Error('Klant niet gevonden in Klanten.')
    const { w, prev, weeks } = weekOf(doc, data.week)
    const facts = weekFacts(w, prev, doc.guarantee ?? null)
    const advice = adviseFormat(w, prev, doc)
    const versions = await versionsOf(klantId, w.n)
    const editor =
      context.user?.fullName.trim() || context.user?.email || 'onbekend'

    let text: string
    let tasks: TaskProposal[] = []
    let deviations: string[] = []
    if (data.mode === 'focus_verwijderen') {
      if (!data.baseText) throw new Error('Geen tekst om aan te passen.')
      text = withoutFocus(data.baseText)
    } else {
      const history = weeks
        .filter((x) => x.update?.body && x.n < w.n)
        .slice(-4)
        .map((x) => `--- Weekupdate #${x.n} ---\n${x.update?.body ?? ''}`)
        .join('\n\n')
      const { records: notes } = await ds
        .list(wuNotes)
        .where((q) => q.klant.is(klantId))
        .orderBy((q) => q.datum.desc)
        .limit(15)
      const recentNotes = notes
        .filter((n) => (dateText(n.fields.datum) ?? '') >= w.since)
        .map(
          (n) =>
            `- ${nlDate(dateText(n.fields.datum) ?? '')} ${fieldText(n.fields.Titel)}: ${fieldText(n.fields.details).slice(0, 300)}`,
        )
        .join('\n')
      const changes = w.changes
        .map((c) => `- ${nlDate(c.date)} ${c.kind}: ${c.title}`)
        .join('\n')
      const ctxText = [
        `KLANT: ${name} (${doc.type ?? 'type N/B'}${doc.city ? `, ${doc.city}` : ''})`,
        `RAPPORTAGEWEEK: weekupdate #${w.n}, maandag ${nlDate(w.since)} t/m zondag ${nlDate(w.until)}${w.complete ? '' : ' (week nog niet compleet: cijfers voorlopig)'}. De update gaat over deze week en plant de week erna.`,
        `CIJFERS (alleen ter info, niet herhalen in optimalisaties): spend ${w.spend ?? 'N/B'}, leads ${w.metaLeads ?? 'N/B'}, intakes ingepland ${w.activity.telBooked + w.activity.locBooked}, nieuwe klanten ${w.activity.won} (waarvan ${w.activity.wonFromEarlierWeeks} uit leads van eerdere weken). Vorige week: spend ${prev?.spend ?? 'N/B'}, leads ${prev?.metaLeads ?? 'N/B'}.`,
        `WIJZIGINGEN IN DE CAMPAGNE (logboek):\n${changes || 'geen vastgelegd'}`,
        `NOTITIES VAN HET TEAM:\n${recentNotes || 'geen'}`,
        `CONTENT: ${contentAdvice ?? 'N/B'}`,
        `MOGELIJKE FOCUSPUNTEN (data): ${advice.focus.join(' ') || 'geen'}`,
        `EERDERE WEEKUPDATES (schrijfstijl; de cijfers daarin horen bij die weken):\n${history || 'geen'}`,
      ].join('\n\n')
      const task =
        data.mode === 'korter'
          ? `Maak de vrije delen van deze update korter, zelfde inhoud en toon. Laat taken en afwijkingen leeg:\n${data.baseText ?? ''}`
          : data.mode === 'persoonlijker'
            ? `Maak de vrije delen van deze update persoonlijker en natuurlijker, alsof de media buyer hem zelf typte. Laat taken en afwijkingen leeg:\n${data.baseText ?? ''}`
            : data.mode === 'focus_toevoegen'
              ? `Schrijf voor deze update een "Focus vanuit jullie" (één of twee actiepunten, onderbouwd met de data); houd optimalisaties gelijk aan:\n${data.baseText ?? ''}`
              : 'Schrijf de vrije delen van een nieuwe weekupdate.'
      try {
        const answer = await ai.generate(writer, {
          system: SYSTEM,
          prompt: `${ctxText}\n\nFORMAT: ${data.format}${data.format === 'Plus' ? ' (extra_resultaten: hooguit één korte zin die de toegestane extra cijfers duidt, zonder nieuwe cijfers; mag leeg)' : ' (extra_resultaten leeg)'}\nFOCUS VANUIT JULLIE: ${data.focus || data.mode === 'focus_toevoegen' ? 'gevraagd' : 'niet gevraagd (leeg laten)'}\n\nPERSOONLIJKE INPUT VAN DE MEDIA BUYER (intern):\n${data.input.trim() || 'geen'}\n\nOPDRACHT: ${task}\nafsluiting: één zin zoals in eerdere updates, standaard "${CLOSING}".\nAntwoord als JSON volgens het schema.`,
          schema: {
            type: 'object',
            properties: {
              optimalisaties: { type: 'string' },
              focus: { type: 'string' },
              afsluiting: { type: 'string' },
              extra_resultaten: { type: 'string' },
              taken: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    titel: { type: 'string' },
                    eigenaar: { type: 'string', enum: ['Fitly', 'Klant'] },
                    deadline: { type: ['string', 'null'] },
                    toelichting: { type: 'string' },
                  },
                  required: ['titel', 'eigenaar', 'deadline', 'toelichting'],
                },
              },
              afwijkingen: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'optimalisaties',
              'focus',
              'afsluiting',
              'extra_resultaten',
              'taken',
              'afwijkingen',
            ],
          },
          maxOutputTokens: 8000,
          reasoning: 'low',
        })
        const parsed = Out.safeParse(answer.json)
        if (!parsed.success)
          throw new Error(
            'Betsy gaf geen bruikbaar antwoord. Probeer opnieuw te genereren.',
          )
        const o = parsed.data
        text = compose({
          format: data.format,
          facts,
          extra: o.extra_resultaten,
          optimalisaties: o.optimalisaties,
          focus: data.focus || data.mode === 'focus_toevoegen' ? o.focus : '',
          closing: o.afsluiting,
        })
        tasks = o.taken.filter((t) => t.titel.trim())
        deviations = o.afwijkingen.filter((x) => x.trim())
      } catch (e) {
        const status = (e as { status?: number }).status
        if (status === 402)
          throw new Error(
            'De AI-credits van de workspace zijn op. De eigenaar kan ze aanvullen in Softr.',
          )
        if (status === 429)
          throw new Error(
            'Te veel AI-verzoeken op dit moment. Probeer het over een minuut opnieuw.',
          )
        throw e
      }
    }
    const issues = checkUpdate(text, data.format, w.activity.won, facts)
    const kpis = [
      facts.find((f) => f.key === 'basis')?.usable
        ? 'spend, leads, CPL'
        : 'spend/leads N/B',
      ...(data.format === 'Plus'
        ? facts.filter((f) => f.plusOnly && f.usable).map((f) => f.key)
        : []),
    ].join(', ')
    const version = Math.max(0, ...versions.map((v) => v.version ?? 0)) + 1
    const created = await ds.create(wuCreate, {
      data: {
        Titel: `Weekupdate #${w.n} ${name} · v${version}`,
        klant: { id: klantId },
        soort: { id: SOORT_WEEK },
        periodeVan: w.since,
        periodeTotEnMet: w.until,
        tekst: text,
        aiConcept: text,
        Status: {
          id:
            issues.length || deviations.length
              ? STATUS['Te controleren']
              : STATUS.Concept,
        },
        format: { id: FORMAT[data.format] },
        week: w.n,
        versie: version,
        kpis,
        bronnen: `Meta Ads t/m ${doc.dataEnd ?? 'N/B'}; GoHighLevel; eerdere weekupdates; logboek en notities; contentadvies${data.input.trim() ? '; persoonlijke input media buyer' : ''}`,
        input: data.input.trim() || null,
        klantacties: (() => {
          const m = /🤝 Focus vanuit jullie:\n([\s\S]*?)(?:\n\n|$)/u.exec(text)
          return m?.[1]?.trim() ?? null
        })(),
        mediaBuyer: editor,
      },
    })
    return { id: created.id, version, text, issues, deviations, tasks, advice }
  })

// ── Editing and status ──

async function current(id: string) {
  const v = await ds.get(wuUpdates, { id })
  if (!v) throw new Error('Weekupdate niet gevonden.')
  if (linksOf(v.fields.Status)[0]?.label === 'Verstuurd')
    throw new Error(
      'Deze weekupdate is verstuurd en blijft ongewijzigd in het archief.',
    )
  return v
}

/** Save a hand-edited text on the same version; the AI concept stays as it was. */
export const saveWeekupdateText = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.string().min(1),
      text: z.string().trim().min(1).max(8000),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    await current(data.id)
    await ds.update(wuUpdate, { id: data.id, data: { tekst: data.text } })
    return { ok: true }
  })

export const approveWeekupdate = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    await current(data.id)
    await ds.update(wuUpdate, {
      id: data.id,
      data: {
        Status: { id: STATUS.Goedgekeurd },
        goedgekeurdOp: new Date().toISOString(),
        mediaBuyer:
          context.user?.fullName.trim() || context.user?.email || 'onbekend',
      },
    })
    return { ok: true }
  })

/** The media buyer sent it on WhatsApp: the app never sends anything itself. */
export const markWeekupdateSent = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const v = await current(data.id)
    if (linksOf(v.fields.Status)[0]?.label !== 'Goedgekeurd')
      throw new Error('Keur de weekupdate eerst goed.')
    await ds.update(wuUpdate, {
      id: data.id,
      data: {
        Status: { id: STATUS.Verstuurd },
        verstuurdOp: new Date().toISOString().slice(0, 10),
      },
    })
    return { ok: true }
  })

// ── Tasks from the personal input ──

/** An approved task proposal into the central task list, once (same title for the client: no duplicate). */
export const addWeekTask = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      slug: z.string().min(1),
      updateId: z.string().nullable(),
      title: z.string().trim().min(1).max(200),
      owner: z.enum(['Fitly', 'Klant']),
      details: z.string().max(2000),
      deadline: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .nullable(),
      assigneeId: z.string().nullable(),
    }),
  )
  .handler(async ({ data, context }) => {
    mayWrite(context.user?.userGroupIds)
    const { klantId } = await load(data.slug)
    if (!klantId) throw new Error('Klant niet gevonden.')
    const title =
      data.owner === 'Klant'
        ? `[Klant] ${data.title}`.slice(0, 200)
        : data.title
    const { records } = await ds
      .list(wuTasks)
      .where((q) => q.klant.is(klantId))
      .where((q) => q.Status.is(TAKEN_OPEN))
      .limit(500)
    const same = records.find(
      (r) =>
        fieldText(r.fields.Titel).trim().toLowerCase() === title.toLowerCase(),
    )
    if (same) return { id: same.id, existing: true }
    const created = await ds.create(wuTaskCreate, {
      data: {
        Titel: title,
        Status: { id: TAKEN_OPEN },
        details:
          `${data.owner === 'Klant' ? 'Actiepunt vanuit de klant (opvolgen door Fitly).' : 'Werkzaamheid vanuit Fitly.'} Uit de weekupdate.\n${data.details}`.trim(),
        klant: { id: klantId },
        ...(data.assigneeId ? { toegewezenAan: { id: data.assigneeId } } : {}),
        ...(data.deadline ? { deadline: data.deadline } : {}),
      },
    })
    if (data.updateId) {
      const v = await ds.get(wuUpdates, { id: data.updateId })
      if (v) {
        const prior = fieldText(v.fields.taken)
        await ds.update(wuUpdate, {
          id: data.updateId,
          data: {
            taken: `${prior ? `${prior}\n` : ''}${title}${data.deadline ? ` (deadline ${nlDate(data.deadline)})` : ''}`,
          },
        })
      }
    }
    return { id: created.id, existing: false }
  })
