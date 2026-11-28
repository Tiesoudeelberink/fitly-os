import { useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  CalendarCheck,
  Check,
  Film,
  Info,
  Link2,
  ListPlus,
  MapPin,
  Phone,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { cn } from '#/lib/utils.ts'
import { createTaskFromAdvice } from '#/server/klantdashboard.ts'

/**
 * The three intake drawers of the client dashboard: telephone intakes, location intakes and new clients.
 * Every figure comes from FITLY OS (lib/intake-journeys.ts), per unique lead in the period's cohort.
 * Unknown stays N/B. Clients are shown by code (KL-001), never by name.
 */

type N = number | null
type Route = 'campagne' | 'opvolglink' | 'overig' | 'onbekend' | 'alleen_fase'
type InsightItem = { kind: 'feit' | 'hypothese' | 'advies'; text: string }
type Insight = {
  headline: string
  items: InsightItem[]
  task: { title: string; details: string } | null
} | null

export type Journeys = {
  phone: {
    booked: number
    viaCalendar: number
    viaStageOnly: number
    performed: N
    noShows: N
    pastNotCancelled: number
    cancelledOnly: number
    future: number
    stageOnly: number
    locationBooked: number
    locationShowed: number
    won: number
    dealValue: N
    toLocation: N
    toClient: N
    locRoutes: Record<string, number>
    openWithoutNextStep: number
  } | null
  location: {
    booked: number
    shows: number
    showsMinimum: boolean
    noShows: number
    cancelled: number
    future: number
    unknown: number
    coverage: N
    showRate: N
    won: number
    closingRate: N
    intakeToClient: N
    afterPhone: number
    withoutPhone: number
    mappingVerified: boolean
    routes: {
      route: Route
      label: string
      verified: boolean
      calendars: string[]
      intakes: number
      shows: number
      noShows: number
      unknown: number
      showRate: N
      coverage: N
      won: number
      intakeToClient: N
      dealValue: N
    }[]
  } | null
  clients: {
    won: number
    dealValue: N
    avgDeal: N
    costPerClient: N
    leadToClient: N
    journeys: Record<string, number>
    withPhoneIntake: number
    personallyCalled: number
    viaFollowUpLink: number
    sources: {
      creative: string
      creativeKey: string | null
      clients: number
      dealValue: N
      spend: N
      cpa: N
    }[]
    rows: {
      code: string
      clientDate: string | null
      campaign: string | null
      creative: string | null
      creativeKey: string | null
      phoneIntake: boolean
      called: boolean
      route: Route | 'zonder_locatie'
      followUpLink: boolean | null
      showMarked: boolean
      dealValue: N
    }[]
  } | null
  insights: { phone: Insight; location: Insight; clients: Insight } | null
}

const eur = (v: N | undefined) =>
  v === null || v === undefined
    ? 'N/B'
    : `€${v.toLocaleString('nl-NL', { maximumFractionDigits: 0 })}`
const num = (v: N | undefined) =>
  v === null || v === undefined ? 'N/B' : v.toLocaleString('nl-NL')
const pct = (v: N | undefined) =>
  v === null || v === undefined ? 'N/B' : `${Math.round(v * 100)}%`
const share = (part: number, whole: number) => (whole ? part / whole : null)
const date = (v: string | null) =>
  v ? v.split('-').reverse().join('-') : 'N/B'

const ROUTE_TONE: Record<string, string> = {
  campagne: 'bg-ai',
  opvolglink: 'bg-positive',
  overig: 'bg-warning',
  onbekend: 'bg-unknown',
  alleen_fase: 'bg-unknown',
  zonder_locatie: 'bg-unknown-soft',
}
const JOURNEY_LABEL: Record<string, string> = {
  campagne: 'Direct vanuit campagne',
  opvolglink: 'Via opvolg-agenda (opvolglink)',
  overig: 'Overige bevestigde route',
  onbekend: 'Reguliere agenda (herkomst onbekend)',
  alleen_fase: 'Alleen pipelinefase (route onbekend)',
  zonder_locatie: 'Zonder locatie-intake',
}

function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: string
  sub?: string
  tone?: 'good' | 'warn' | 'bad' | 'unknown'
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-card px-3 py-2">
      <p className="truncate text-[11px] text-muted-foreground">{label}</p>
      <p
        className={cn(
          'text-xl font-semibold tabular-nums',
          value === 'N/B' && 'text-base text-unknown',
        )}
      >
        {value}
      </p>
      {sub ? (
        <p
          className={cn(
            'text-[11px] font-medium',
            tone === 'good'
              ? 'text-positive'
              : tone === 'warn'
                ? 'text-warning-strong'
                : tone === 'bad'
                  ? 'text-destructive'
                  : 'text-muted-foreground',
          )}
        >
          {sub}
        </p>
      ) : null}
    </div>
  )
}

function Step({
  icon: Icon,
  label,
  value,
  of,
  unknown,
  note,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: N
  of: number
  unknown?: boolean
  note?: string
}) {
  const p = value === null ? null : share(value, of)
  return (
    <div>
      <div className="flex items-center gap-2 text-sm">
        <Icon className="size-4 shrink-0 text-ai" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <span className="font-semibold tabular-nums">{num(value)}</span>
        <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
          {pct(p)}
        </span>
      </div>
      <div className="mt-1 ml-6 h-1.5 overflow-hidden rounded-full bg-unknown-soft">
        <div
          className={cn(
            'h-full rounded-full',
            unknown ? 'bg-unknown' : 'bg-ai',
          )}
          style={{ width: `${Math.round((p ?? 0) * 100)}%` }}
        />
      </div>
      {note ? (
        <p className="mt-0.5 ml-6 text-[10px] text-muted-foreground">{note}</p>
      ) : null}
    </div>
  )
}

function Split({
  rows,
  total,
}: {
  rows: { key: string; label: string; value: number; sub?: string }[]
  total: number
}) {
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={cn(
                'size-2 shrink-0 rounded-full',
                ROUTE_TONE[r.key] ?? 'bg-ai',
              )}
            />
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="font-semibold tabular-nums">{r.value}</span>
            <span className="w-9 text-right text-muted-foreground tabular-nums">
              {pct(share(r.value, total))}
            </span>
          </div>
          {r.sub ? (
            <p className="ml-4 truncate text-[10px] text-muted-foreground">
              {r.sub}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

const KIND = {
  feit: ['Feit', 'border-border bg-card'],
  hypothese: [
    'Hypothese',
    'border-warning/30 bg-warning-soft text-warning-strong',
  ],
  advies: ['Advies', 'border-ai/25 bg-ai-soft text-ai-strong'],
} as const

function Betsy({
  insight,
  slug,
  period,
}: {
  insight: Insight
  slug: string
  period: string
}) {
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!insight) return null
  const task = insight.task
  const make = async () => {
    if (!task) return
    setBusy(true)
    try {
      const r = await createTaskFromAdvice({
        data: {
          slug,
          title: task.title,
          details: `${task.details}\n\nBron: Master Client Dashboard (${period}).`,
          deadline: null,
        },
      })
      setMsg(r.existing ? 'Deze taak staat al open.' : 'Taak aangemaakt.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Taak aanmaken mislukt.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="rounded-xl border border-ai/25 bg-ai-soft/60 p-3">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-ai-strong">
        <Sparkles className="size-4" /> Betsy — analyse
      </p>
      <p className="mt-1 text-sm font-medium">{insight.headline}</p>
      <ul className="mt-2 space-y-1">
        {insight.items.map((it, i) => (
          <li key={i} className="flex gap-1.5 text-xs">
            <span
              className={cn(
                'h-fit shrink-0 rounded-md border px-1.5 py-px text-[10px] font-semibold',
                KIND[it.kind][1],
              )}
            >
              {KIND[it.kind][0]}
            </span>
            <span>{it.text}</span>
          </li>
        ))}
      </ul>
      {task ? (
        <div className="mt-2 flex items-center gap-2">
          <Button size="sm" disabled={busy} onClick={() => void make()}>
            <ListPlus className="size-3.5" /> Maak taak
          </Button>
          {msg ? (
            <span className="text-xs font-medium" role="status">
              {msg}
            </span>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

function Missing({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
      {children}
    </p>
  )
}

function Head({
  icon: Icon,
  sub,
  period,
}: {
  icon: React.ComponentType<{ className?: string }>
  sub: string
  period: string
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-6 shrink-0 text-ai" />
      <p className="min-w-0 flex-1 text-xs text-muted-foreground">{sub}</p>
      <span className="shrink-0 rounded-lg border px-2 py-0.5 text-xs text-muted-foreground">
        {period}
      </span>
    </div>
  )
}

export function PhoneDrawer({
  j,
  slug,
  period,
}: {
  j: Journeys
  slug: string
  period: string
}) {
  const p = j.phone
  if (!p || p.booked === 0)
    return <Missing>Geen telefonische intakes in deze periode.</Missing>
  return (
    <div className="space-y-4">
      <Head
        icon={Phone}
        sub="Eerste stap in de klantreis: van telefonische intake naar locatie-intake en klant. Per unieke lead."
        period={period}
      />
      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="Geboekt"
          value={num(p.booked)}
          sub={`${p.viaCalendar} via agenda`}
        />
        <Stat
          label="Uitgevoerd"
          value={num(p.performed)}
          sub={p.performed === null ? 'niet geregistreerd' : undefined}
          tone="unknown"
        />
        <Stat
          label="No-show"
          value={num(p.noShows)}
          sub={p.noShows === null ? 'niet geregistreerd' : undefined}
          tone="unknown"
        />
        <Stat
          label="Geannuleerd"
          value={num(p.cancelledOnly)}
          sub={pct(share(p.cancelledOnly, p.booked))}
        />
        <Stat label="Toekomstig" value={num(p.future)} />
        <Stat
          label="Verstreken, status onbekend"
          value={num(p.pastNotCancelled)}
          sub="niet geannuleerd"
          tone="unknown"
        />
      </div>
      <section className="space-y-2.5">
        <p className="text-sm font-semibold">
          Klantreis vanaf telefonische intake
        </p>
        <Step
          icon={Phone}
          label="Telefonische intake geboekt"
          value={p.booked}
          of={p.booked}
        />
        <Step
          icon={Phone}
          label="Telefonisch gesproken"
          value={p.performed}
          of={p.booked}
          unknown
          note="Niet geregistreerd in GHL: onbekend, niet 0."
        />
        <Step
          icon={MapPin}
          label="Locatie-intake geboekt"
          value={p.locationBooked}
          of={p.booked}
        />
        <Step
          icon={CalendarCheck}
          label="Verschenen op locatie (minimaal)"
          value={p.locationShowed}
          of={p.booked}
          note="Shows zijn niet volledig gemarkeerd; dit is een ondergrens."
        />
        <Step
          icon={UserPlus}
          label="Gewonnen klant"
          value={p.won}
          of={p.booked}
        />
      </section>
      <div className="grid grid-cols-3 gap-2">
        <Stat
          label="Telefoon → locatieboeking"
          value={pct(p.toLocation)}
          sub={`${p.locationBooked} van ${p.booked}`}
        />
        <Stat
          label="Telefoon → klant"
          value={pct(p.toClient)}
          sub={`${p.won} van ${p.booked}`}
        />
        <Stat label="Dealwaarde klanten" value={eur(p.dealValue)} />
      </div>
      <section>
        <p className="mb-1.5 text-sm font-semibold">
          Hoe werd de locatie-intake geboekt?
        </p>
        <Split
          total={p.locationBooked}
          rows={Object.entries(p.locRoutes).map(([k, v]) => ({
            key: k,
            label: JOURNEY_LABEL[k] ?? k,
            value: v,
          }))}
        />
        <p className="mt-1.5 text-xs text-muted-foreground">
          {p.openWithoutNextStep} lead(s) met een telefonische intake hebben
          (nog) geen locatie-intake en zijn geen klant.
        </p>
      </section>
      <Betsy insight={j.insights?.phone ?? null} slug={slug} period={period} />
    </div>
  )
}

const TABS = {
  overzicht: 'Overzicht',
  routes: 'Boekingsroutes',
  automatisering: 'Automatiseringen',
} as const
type Tab = keyof typeof TABS

export function LocationDrawer({
  j,
  slug,
  period,
}: {
  j: Journeys
  slug: string
  period: string
}) {
  const [tab, setTab] = useState<Tab>('overzicht')
  const l = j.location
  if (!l || l.booked === 0)
    return <Missing>Geen locatie-intakes in deze periode.</Missing>
  const link = l.routes.find((r) => r.route === 'opvolglink')
  return (
    <div className="space-y-4">
      <Head
        icon={MapPin}
        sub="Boekingsroutes, show-up en conversie naar klant. Per unieke lead."
        period={period}
      />
      <div
        className="flex gap-1 rounded-lg border p-0.5 text-xs"
        role="tablist"
      >
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              'flex-1 rounded-md px-2 py-1',
              tab === t
                ? 'bg-ai font-semibold text-white'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {TABS[t]}
          </button>
        ))}
      </div>

      {tab === 'overzicht' ? (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            <Stat label="Geboekt" value={num(l.booked)} />
            <Stat
              label={l.showsMinimum ? 'Shows (min.)' : 'Shows'}
              value={l.showsMinimum ? `≥ ${l.shows}` : num(l.shows)}
              tone="good"
              sub={pct(share(l.shows, l.booked))}
            />
            <Stat
              label="No-show"
              value={num(l.noShows)}
              tone="bad"
              sub={pct(share(l.noShows, l.booked))}
            />
            <Stat
              label="Geannuleerd"
              value={num(l.cancelled)}
              tone="warn"
              sub={pct(share(l.cancelled, l.booked))}
            />
            <Stat label="Toekomstig" value={num(l.future)} />
            <Stat
              label="Uitkomst onbekend"
              value={num(l.unknown)}
              tone="unknown"
              sub="niet gemarkeerd"
            />
          </div>
          <section className="space-y-2.5">
            <p className="text-sm font-semibold">Funnel: locatie-intake</p>
            <Step
              icon={MapPin}
              label="Locatie-intake geboekt"
              value={l.booked}
              of={l.booked}
            />
            <Step
              icon={CalendarCheck}
              label={
                l.showsMinimum ? 'Verschenen (minimaal)' : 'Verschenen (show)'
              }
              value={l.shows}
              of={l.booked}
              note={
                l.showsMinimum
                  ? `${pct(l.coverage)} van de verstreken intakes is als show of no-show gemarkeerd.`
                  : undefined
              }
            />
            <Step
              icon={UserPlus}
              label="Gewonnen klant"
              value={l.won}
              of={l.booked}
            />
          </section>
          <div className="grid grid-cols-3 gap-2">
            <Stat
              label="Show-up rate"
              value={pct(l.showRate)}
              sub={
                l.showRate === null
                  ? `registratie ${pct(l.coverage)} (< 80%)`
                  : undefined
              }
              tone="unknown"
            />
            <Stat
              label="Closing rate"
              value={pct(l.closingRate)}
              sub={l.closingRate === null ? 'shows onvolledig' : undefined}
              tone="unknown"
            />
            <Stat
              label="Intake → klant"
              value={pct(l.intakeToClient)}
              sub={`${l.won} van ${l.booked}`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat
              label="Na een telefonische intake"
              value={num(l.afterPhone)}
              sub={pct(share(l.afterPhone, l.booked))}
            />
            <Stat
              label="Zonder telefonische intake"
              value={num(l.withoutPhone)}
              sub={pct(share(l.withoutPhone, l.booked))}
            />
          </div>
        </>
      ) : null}

      {tab === 'routes' ? (
        <>
          {!l.mappingVerified ? (
            <p className="flex gap-1.5 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning-strong">
              <AlertTriangle className="size-4 shrink-0" />
              Agenda-indeling nog niet bevestigd. De reguliere
              proefsessie-agenda kan zowel directe campagneboekingen als
              handmatige boekingen bevatten; daarom staat die als herkomst
              onbekend en niet als &quot;direct vanuit campagne&quot;.
            </p>
          ) : null}
          <Split
            total={l.booked}
            rows={l.routes.map((r) => ({
              key: r.route,
              label: JOURNEY_LABEL[r.route] ?? r.label,
              value: r.intakes,
              sub: r.calendars.length
                ? `Agenda: ${r.calendars.join(', ')}`
                : undefined,
            }))}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-xs">
              <thead className="text-left whitespace-nowrap text-muted-foreground">
                <tr>
                  <th className="py-1">Boekingsroute</th>
                  <th className="py-1 text-right">Intakes</th>
                  <th className="py-1 text-right">Shows</th>
                  <th className="py-1 text-right">No-shows</th>
                  <th className="py-1 text-right">Onbekend</th>
                  <th className="py-1 text-right">Show-up</th>
                  <th className="py-1 text-right">Klanten</th>
                  <th className="py-1 text-right">Intake → klant</th>
                  <th className="py-1 text-right">Dealwaarde</th>
                </tr>
              </thead>
              <tbody>
                {l.routes.map((r) => (
                  <tr key={r.route} className="border-t">
                    <td className="py-1.5 pr-2">
                      {JOURNEY_LABEL[r.route] ?? r.label}
                      {!r.verified && r.route !== 'alleen_fase' ? (
                        <span className="block text-[10px] text-muted-foreground">
                          niet bevestigd
                        </span>
                      ) : null}
                    </td>
                    <td className="text-right tabular-nums">{r.intakes}</td>
                    <td className="text-right tabular-nums">{r.shows}</td>
                    <td className="text-right tabular-nums">{r.noShows}</td>
                    <td className="text-right tabular-nums">{r.unknown}</td>
                    <td
                      className="text-right tabular-nums"
                      title={`Registratie ${pct(r.coverage)}`}
                    >
                      {pct(r.showRate)}
                    </td>
                    <td className="text-right tabular-nums">{r.won}</td>
                    <td className="text-right tabular-nums">
                      {pct(r.intakeToClient)}
                    </td>
                    <td className="text-right tabular-nums">
                      {eur(r.dealValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Route per lead: de eerste niet-geannuleerde locatieafspraak. Show-up
            per route alleen bij minstens 80% gemarkeerde uitkomsten; anders
            N/B.
          </p>
        </>
      ) : null}

      {tab === 'automatisering' ? (
        <section className="space-y-2 text-sm">
          <div className="flex items-center gap-2 rounded-lg border px-3 py-2">
            <Link2 className="size-4 text-positive" />
            <span className="flex-1">
              Geboekt via opvolg-agenda (opvolglink)
            </span>
            <span className="font-semibold tabular-nums">
              {link
                ? `${link.intakes} van ${l.booked} (${pct(share(link.intakes, l.booked))})`
                : 'N/B'}
            </span>
          </div>
          {[
            'Opvolglinkgebruik bij geschikte, door de studio opgevolgde boekingen',
            'Bevestigingsworkflow gestart / bevestiging verstuurd',
            'Reminderworkflow gestart / reminder verstuurd / afgeleverd',
          ].map((t) => (
            <div
              key={t}
              className="flex items-center gap-2 rounded-lg border px-3 py-2"
            >
              <Info className="size-4 text-unknown" />
              <span className="flex-1">{t}</span>
              <span className="font-semibold text-unknown">N/B</span>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            De Workflow API van GoHighLevel is voor dit subaccount niet
            beschikbaar (WORKFLOW_API_NOT_ENABLED_FOR_LOCATION). Of
            bevestigingen en reminders zijn verstuurd, is daardoor nog niet te
            meten. Mogelijke bronnen: berichtstatussen in Conversations, tags of
            custom fields die de workflow zet, of een webhook. Het tweede
            opvolglinkpercentage (alleen geschikte boekingen) kan pas als de
            herkomst van de reguliere agenda vaststaat.
          </p>
        </section>
      ) : null}

      <Betsy
        insight={j.insights?.location ?? null}
        slug={slug}
        period={period}
      />
    </div>
  )
}

export function ClientsDrawer({
  j,
  slug,
  period,
  thumbOf,
  openCreative,
}: {
  j: Journeys
  slug: string
  period: string
  thumbOf: (key: string | null) => string | null
  openCreative: (key: string) => void
}) {
  const [all, setAll] = useState(false)
  const c = j.clients
  if (!c || c.won === 0)
    return <Missing>Geen nieuwe klanten in deze periode.</Missing>
  const order = [
    'campagne',
    'opvolglink',
    'overig',
    'onbekend',
    'alleen_fase',
    'zonder_locatie',
  ]
  const rows = all ? c.rows : c.rows.slice(0, 8)
  const traits: [string, number][] = [
    ['Telefonische intake vooraf', c.withPhoneIntake],
    ['Persoonlijk gebeld', c.personallyCalled],
    ['Via opvolg-agenda', c.viaFollowUpLink],
  ]
  return (
    <div className="space-y-4">
      <Head
        icon={UserPlus}
        sub="Herkomst, klantreis en dealwaarde van gewonnen klanten uit dit leadcohort."
        period={period}
      />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <Stat label="Klanten" value={num(c.won)} />
        <Stat label="Dealwaarde" value={eur(c.dealValue)} />
        <Stat label="Gem. dealwaarde" value={eur(c.avgDeal)} />
        <Stat label="Kosten per klant" value={eur(c.costPerClient)} />
        <Stat label="Lead → klant" value={pct(c.leadToClient)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <section>
          <p className="mb-1.5 text-sm font-semibold">
            Klantreis (elke klant één keer)
          </p>
          <Split
            total={c.won}
            rows={order
              .filter((k) => (c.journeys[k] ?? 0) > 0)
              .map((k) => ({
                key: k,
                label: JOURNEY_LABEL[k] ?? k,
                value: c.journeys[k] ?? 0,
              }))}
          />
        </section>
        <section>
          <p className="mb-1.5 text-sm font-semibold">
            Kenmerken (kunnen overlappen)
          </p>
          <ul className="space-y-1 text-xs">
            {traits.map(([t, v]) => (
              <li key={t} className="flex justify-between">
                <span>{t}</span>
                <span className="font-semibold tabular-nums">
                  {v}{' '}
                  <span className="font-normal text-muted-foreground">
                    ({pct(share(v, c.won))})
                  </span>
                </span>
              </li>
            ))}
            <li className="flex justify-between text-muted-foreground">
              <span>Reminder verstuurd</span>
              <span className="font-semibold">N/B</span>
            </li>
          </ul>
        </section>
      </div>
      <section>
        <p className="mb-1.5 text-sm font-semibold">Beste acquisitiebronnen</p>
        <table className="w-full table-fixed text-xs">
          <thead className="text-left whitespace-nowrap text-muted-foreground">
            <tr>
              <th className="py-1">Creative</th>
              <th className="w-14 py-1 text-right">Klanten</th>
              <th className="w-14 py-1 text-right">CPA</th>
              <th className="w-20 py-1 text-right">Dealwaarde</th>
            </tr>
          </thead>
          <tbody>
            {c.sources.map((s) => {
              const thumb = thumbOf(s.creativeKey)
              const key = s.creativeKey
              return (
                <tr
                  key={key ?? s.creative}
                  className={cn(
                    'border-t',
                    key && 'cursor-pointer hover:bg-muted/60',
                  )}
                  onClick={() => {
                    if (key) openCreative(key)
                  }}
                >
                  <td className="py-1.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="relative size-7 shrink-0 overflow-hidden rounded bg-unknown-soft">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt=""
                            className="size-full object-cover"
                          />
                        ) : (
                          <Film className="absolute inset-0 m-auto size-3.5 text-unknown" />
                        )}
                      </span>
                      <span className="truncate">{s.creative}</span>
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{s.clients}</td>
                  <td className="text-right tabular-nums">{eur(s.cpa)}</td>
                  <td className="text-right tabular-nums">
                    {eur(s.dealValue)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="mt-1 text-[10px] text-muted-foreground">
          CPA = spend van die creative in deze periode / klanten uit die
          creative. Toegewezen via het Meta-ad-ID van de lead.
        </p>
      </section>
      <section>
        <p className="mb-1.5 text-sm font-semibold">Klantentabel ({c.won})</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs">
            <thead className="text-left whitespace-nowrap text-muted-foreground">
              <tr>
                <th className="py-1">Klant</th>
                <th className="py-1">Aankoop</th>
                <th className="py-1">Creative</th>
                <th className="py-1">Tel. intake</th>
                <th className="py-1">Gebeld</th>
                <th className="py-1">Route</th>
                <th className="py-1">Show</th>
                <th className="py-1 text-right">Dealwaarde</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.code} className="border-t">
                  <td className="py-1.5 font-medium">{r.code}</td>
                  <td className="whitespace-nowrap">{date(r.clientDate)}</td>
                  <td className="max-w-40 truncate" title={r.campaign ?? ''}>
                    {r.creative ?? 'N/B'}
                  </td>
                  <td>
                    {r.phoneIntake ? (
                      <Check className="size-3.5 text-positive" />
                    ) : (
                      '–'
                    )}
                  </td>
                  <td>
                    {r.called ? (
                      <Check className="size-3.5 text-positive" />
                    ) : (
                      '–'
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    <span
                      className={cn(
                        'mr-1 inline-block size-2 rounded-full',
                        ROUTE_TONE[r.route] ?? 'bg-ai',
                      )}
                    />
                    {r.route === 'opvolglink'
                      ? 'Opvolg-agenda'
                      : r.route === 'zonder_locatie'
                        ? 'Geen locatie-intake'
                        : r.route === 'onbekend'
                          ? 'Regulier (onbekend)'
                          : r.route === 'alleen_fase'
                            ? 'Onbekend'
                            : JOURNEY_LABEL[r.route]}
                  </td>
                  <td className="text-muted-foreground">
                    {r.showMarked ? 'gemarkeerd' : 'klant (geen markering)'}
                  </td>
                  <td className="text-right tabular-nums">
                    {eur(r.dealValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {c.rows.length > 8 ? (
          <button
            type="button"
            onClick={() => setAll(!all)}
            className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <ArrowDown className={cn('size-3', all && 'rotate-180')} />
            {all ? 'Minder tonen' : `Alle ${c.rows.length} tonen`}
          </button>
        ) : null}
        <p className="mt-1 text-[10px] text-muted-foreground">
          Geen namen of contactgegevens: FITLY OS bewaart die niet.
          Reminderstatus en een link naar het GHL-contact volgen zodra die
          gegevens beschikbaar zijn.
        </p>
      </section>
      <Betsy
        insight={j.insights?.clients ?? null}
        slug={slug}
        period={period}
      />
    </div>
  )
}
