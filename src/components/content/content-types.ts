/**
 * The Content & Scripts JSON from the FITLY OS export (lib/content-intel.ts there), as the app reads it.
 * Unknown is null, never 0.
 */

export type N = number | null

export type Tested = {
  code: string
  hook: string
  body: string
  ads: number
  names: string[]
  live: boolean
  startedOn: string | null
  daysLive: N
  spend: N
  leads: number
  cpl: N
  intakes: N
  clients: N
  costPerClient: N
  verdict: string
  lowCplFewClients: boolean
  thumb: string | null
  filmDay?: string | null
  driveFileId?: string | null
  metaAdIds?: string[]
  /** "bevestigd": through a confirmed Drive video; "advertentienaam": grouped on the ad name only. */
  attribution?: string
  /** Per Monday week: [monday, spend, Meta leads, intakes, clients] (clients by lead week). */
  weeks?: [string, number, number, number, number][] | null
}

export type Item = {
  id: string
  name: string
  filmDay: string
  folder?: string
  kind: 'combo' | 'hook' | 'body' | 'onetake' | 'video'
  hook?: string
  body?: string
  av: 'getest' | 'klaar' | 'ruw'
  potential?: 'Hoog' | 'Midden' | 'Laag'
  why?: string
  archived?: boolean
}

export type MatrixCell = {
  body: string
  status: string
  clients?: number
  spend?: number
}

export type Ci = {
  settings: {
    minSpend: number
    minDays: number
    backlogTestMin: number
    filmDayMax: number
  }
  counts: {
    filmed: number
    tested: number
    testedAds: number
    backlog: number
    backlogReady?: number
    rawClips?: number
    possibleCombos?: number
    backlogIsUpperBound: boolean
    live: number
    liveAds: number
    winners: number
    losers: number
    tooLittleData: number
    filmDays: number
    plannedFilmDays: number
  }
  advice: {
    kind: string
    chance: string
    urgency: string
    why: string[]
    nextAction: string
    changesWhen: string
    rule: string
    caveat: string | null
  }
  filmDays: {
    name: string
    date: string
    notes: string | null
    driveUrl: string | null
    files: number
    confirmedTested: number
    proposedLinks: number
    groups: { group: string; count: number }[]
  }[]
  tested: Tested[]
  backlog: {
    group: string
    count: number
    examples: string[]
    driveUrl: string | null
  }[]
  untestedBodiesForWinner: { code: string; untested: string[] }[]
  lastFilmDay: string | null
  items?: Item[]
  components?: {
    filmDay: string
    hooks: string[]
    bodies: string[]
    matrix: { hook: string; cells: MatrixCell[] }[]
  }[]
  combos?: {
    filmDay: string
    hook: string
    body: string
    availability: string
    potential: string
    why: string
  }[]
  filmDayStats?: {
    name: string
    hooks: number
    bodies: number
    edited: number
    tested: number
    untestedReady: number
    winners: number
    clients: N
  }[]
}

export const driveFile = (id: string) =>
  `https://drive.google.com/file/d/${id}/view`

export const eur = (v: N) =>
  v === null
    ? 'N/B'
    : `€${v.toLocaleString('nl-NL', { maximumFractionDigits: v < 100 ? 2 : 0 })}`
export const num = (v: N | undefined) =>
  v === null || v === undefined ? 'N/B' : v.toLocaleString('nl-NL')
export const date = (v: string | null | undefined) =>
  v ? v.slice(0, 10).split('-').reverse().join('-') : 'N/B'

export const VERDICT_TONE: Record<string, string> = {
  Winnaar: 'border-positive/25 bg-positive-soft text-positive',
  'Potentiële winnaar': 'border-ai/25 bg-ai-soft text-ai-strong',
  Verliezer: 'border-destructive/25 bg-destructive-soft text-destructive',
  'Te weinig data': 'border-border bg-unknown-soft text-muted-foreground',
  'Te vroeg': 'border-border bg-unknown-soft text-muted-foreground',
  Onbewezen: 'border-border bg-unknown-soft text-muted-foreground',
}
export const POTENTIAL_TONE: Record<string, string> = {
  Hoog: 'border-positive/25 bg-positive-soft text-positive',
  Midden: 'border-ai/25 bg-ai-soft text-ai-strong',
  Laag: 'border-border bg-unknown-soft text-muted-foreground',
}
export const EVIDENCE_TONE: Record<string, string> = {
  Bevestigd: 'border-positive/25 bg-positive-soft text-positive',
  'Bewezen met data': 'border-positive/25 bg-positive-soft text-positive',
  Aannemelijk: 'border-ai/25 bg-ai-soft text-ai-strong',
  'Mogelijke verklaring': 'border-ai/25 bg-ai-soft text-ai-strong',
  Voorlopig: 'border-warning/30 bg-warning-soft text-warning-strong',
  Hypothese: 'border-warning/30 bg-warning-soft text-warning-strong',
  Weerlegd: 'border-destructive/25 bg-destructive-soft text-destructive',
}
export const CELL_TONE: Record<string, string> = {
  Winnaar: 'bg-positive-soft text-positive border-positive/30',
  'Potentiële winnaar': 'bg-ai-soft text-ai-strong border-ai/30',
  Verliezer: 'bg-destructive-soft text-destructive border-destructive/30',
  'Te weinig data': 'bg-unknown-soft text-muted-foreground',
  'Te vroeg': 'bg-unknown-soft text-muted-foreground',
  Onbewezen: 'bg-unknown-soft text-muted-foreground',
  'Gemonteerd, ongetest':
    'bg-warning-soft text-warning-strong border-warning/30',
  'Montage mogelijk': 'bg-card text-muted-foreground border-dashed',
  'Nieuwe opname nodig': 'bg-card text-muted-foreground/60 border-dashed',
}
