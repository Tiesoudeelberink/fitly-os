/**
 * VOORBEELDDATA – NIET ECHT. Four made-up accounts that fill Performance Overview during the Balans Studio
 * trial, so the page can be judged with several rows. They are not clients of Fitly, they are marked
 * "Voorbeeld" everywhere and never count in totals. Delete this file (and its import) to remove them.
 */

export type DemoPeriod = 'vorige_week' | '14d' | '30d' | 'start'

type Base = {
  id: string
  name: string
  buyer: string
  type: string
  spend: number
  leads: number
  locBookings: number
  clients: number
  callRate: number
  medianFirstCallMin: number
  cpm: number
  ctr: number
  frequency: number
  activeAds: number
  dealValue: number
  status:
    | 'Actie nodig'
    | 'Klantactie nodig'
    | 'Evalueren'
    | 'Gezond'
    | 'Onvoldoende data'
  action: string
  why: string
  /** Change against the previous period, as a fraction (0.1 = +10%). */
  trend: number
}

const BASE: Base[] = [
  {
    id: 'demo-fitlab',
    name: 'Voorbeeld · FitLab Utrecht',
    buyer: 'Liam',
    type: 'Personal training',
    spend: 296,
    leads: 6,
    locBookings: 1,
    clients: 0,
    callRate: 0.33,
    medianFirstCallMin: 521,
    cpm: 14.2,
    ctr: 0.009,
    frequency: 2.6,
    activeAds: 4,
    dealValue: 0,
    status: 'Actie nodig',
    action: 'CPL onderzoeken',
    why: 'CPL ruim boven het doel en geen nieuwe klanten in de periode; creatives draaien al 5 weken.',
    trend: 0.18,
  },
  {
    id: 'demo-core',
    name: 'Voorbeeld · Core Studio Breda',
    buyer: 'Olaf',
    type: 'Small group training',
    spend: 64,
    leads: 19,
    locBookings: 4,
    clients: 1,
    callRate: 0.48,
    medianFirstCallMin: 362,
    cpm: 6.1,
    ctr: 0.021,
    frequency: 1.7,
    activeAds: 3,
    dealValue: 890,
    status: 'Klantactie nodig',
    action: 'Opvolging verbeteren',
    why: 'Goedkope leads, maar minder dan de helft wordt gebeld en de eerste belpoging duurt uren.',
    trend: -0.05,
  },
  {
    id: 'demo-pulse',
    name: 'Voorbeeld · Pulse PT Zwolle',
    buyer: 'Thijs',
    type: 'Personal training',
    spend: 114,
    leads: 9,
    locBookings: 2,
    clients: 1,
    callRate: 0.88,
    medianFirstCallMin: 74,
    cpm: 9.4,
    ctr: 0.014,
    frequency: 1.9,
    activeAds: 5,
    dealValue: 1240,
    status: 'Evalueren',
    action: 'Evalueren',
    why: 'Nieuwe hooks staan sinds 6 dagen live; eerst de evaluatiedatum afwachten.',
    trend: 0.04,
  },
  {
    id: 'demo-move',
    name: 'Voorbeeld · Move Fysio Arnhem',
    buyer: 'Olaf',
    type: 'Fysiotherapie',
    spend: 113,
    leads: 17,
    locBookings: 7,
    clients: 3,
    callRate: 0.96,
    medianFirstCallMin: 33,
    cpm: 8.2,
    ctr: 0.017,
    frequency: 1.5,
    activeAds: 4,
    dealValue: 2670,
    status: 'Gezond',
    action: 'Geen actie nodig',
    why: 'Kosten per klant onder het doel, snelle opvolging; wijzigen zou de leerfase onnodig resetten.',
    trend: -0.12,
  },
]

const FACTOR: Record<DemoPeriod, number> = {
  vorige_week: 1,
  '14d': 2.1,
  '30d': 4.3,
  start: 12,
}

export type DemoRow = Base & {
  demo: true
  prev: { spend: number; leads: number; locBookings: number; clients: number }
}

export function demoRows(period: DemoPeriod): DemoRow[] {
  const f = FACTOR[period]
  return BASE.map((b) => {
    const cur = {
      spend: Math.round(b.spend * f * 100) / 100,
      leads: Math.round(b.leads * f),
      locBookings: Math.round(b.locBookings * f),
      clients: Math.round(b.clients * f),
    }
    const back = 1 / (1 + b.trend)
    return {
      ...b,
      ...cur,
      dealValue: Math.round(b.dealValue * f),
      demo: true as const,
      prev: {
        spend: Math.round(cur.spend * back * 100) / 100,
        leads: Math.round(cur.leads * back),
        locBookings: Math.round(cur.locBookings * back),
        clients: Math.round(cur.clients * back),
      },
    }
  })
}

type DemoWeek = { n: number; since: string; until: string; complete: boolean }

/** Made-up weekly history on the same week grid as the real account, with a fixed (not random) wobble. */
export function demoHistory(weeks: DemoWeek[]) {
  return BASE.map((b, i) => ({
    id: b.id,
    name: b.name,
    buyer: b.buyer,
    weeks: weeks.map((w) => {
      const f = 1 + 0.3 * Math.sin(w.n * 0.9 + i * 1.7)
      const ramp = Math.min(1, 0.55 + w.n * 0.08)
      const leads = Math.max(0, Math.round(b.leads * f * ramp))
      return {
        ...w,
        spend:
          Math.round(b.spend * ramp * (1 + 0.1 * Math.cos(w.n + i)) * 100) /
          100,
        leads,
        locBookings: Math.min(leads, Math.round(b.locBookings * f)),
        clients: Math.min(leads, Math.round(b.clients * f * ramp)),
        signed: Math.round(b.clients * (1 + 0.4 * Math.sin(w.n * 1.3 + i))),
        signedValue: Math.round(
          b.dealValue * (1 + 0.4 * Math.sin(w.n * 1.3 + i)),
        ),
      }
    }),
  }))
}
