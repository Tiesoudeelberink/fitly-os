/**
 * Weekupdate Generator 2.0 (Weekly Intelligence), the rules part. The figures of a reporting week are
 * worked out here, in code, from the client document: which numbers may appear in Basic and which only
 * in Plus is a rule, not a wish to the model. The model writes only the free text around those numbers;
 * the result is checked again before it is saved. Pure and testable.
 */
export const HEADER = '𝙒𝙚𝙚𝙠 𝙐𝙥𝙙𝙖𝙩𝙚 💪'
export const GREETING =
  'Goedendag team, hierbij de wekelijkse update en resultaten! 🎯'
export const CLOSING = 'Maak er een mooie week van! 🫡'

// ── Facts of a reporting week ──

type N = number | null
export type Week = {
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
export type Doc = {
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
export const nlDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('-')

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
  _prev: Week | null,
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

/** Put the update together in Fitly's fixed structure around Betsy's free text. */
export function compose(p: {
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
