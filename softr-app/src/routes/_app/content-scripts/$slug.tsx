import { createFileRoute, notFound } from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  Clapperboard,
  ExternalLink,
  FileText,
  Film,
  Layers,
  Lightbulb,
  ListPlus,
  PlayCircle,
  Trophy,
  Video,
} from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { Button } from '#/components/ui/button.tsx'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { ClientTabs } from '#/components/ClientTabs.tsx'
import { cn } from '#/lib/utils.ts'
import { createTaskFromAdvice } from '#/server/klantdashboard.ts'
import { loadContentClient } from '#/server/content-intel.ts'

/**
 * Content & Scripts of one client: the content advice, what was filmed, what was tested and what it
 * brought (clients first), what is still on the shelf, the scripts and the learnings. Phase 1: overview
 * and advice; test plan, script library, testing matrix and the Script-assistent follow.
 */

const pageSettings = definePage({
  visibility: {
    userGroupTypes: ['LOGGED_IN_USERS'],
    customGroups: [
      '0f84512f-607a-43ec-af24-58403b0551ba',
      '0688b0ee-45cd-49ca-933e-62b91fe914a1',
      '369b8300-9d6b-4cbd-8173-92ebe829557d',
    ],
  },
  title: 'Content & Scripts',
})

type N = number | null
type Tested = {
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
}
type Ci = {
  settings: { minSpend: number; minDays: number; backlogTestMin: number; filmDayMax: number }
  counts: {
    filmed: number
    tested: number
    testedAds: number
    backlog: number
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
  backlog: { group: string; count: number; examples: string[]; driveUrl: string | null }[]
  untestedBodiesForWinner: { code: string; untested: string[] }[]
  lastFilmDay: string | null
}
type Doc = { slug: string; name: string; type: string | null; dataEnd: string | null; contentIntel?: Ci }

export const Route = createFileRoute('/_app/content-scripts/$slug')({
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: async ({ params }) => {
    const r = await loadContentClient({ data: { slug: params.slug } })
    if (r === null) throw notFound()
    return { ...r, doc: JSON.parse(r.dashboard) as Doc }
  },
  pendingComponent: () => (
    <div className="space-y-3">
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  ),
  notFoundComponent: () => (
    <EmptyState title="Geen klantgegevens" description="Deze klant is nog niet ingelezen uit FITLY OS." />
  ),
  component: ContentClientPage,
})

const eur = (v: N) => (v === null ? 'N/B' : `€${v.toLocaleString('nl-NL', { maximumFractionDigits: v < 100 ? 2 : 0 })}`)
const num = (v: N) => (v === null ? 'N/B' : v.toLocaleString('nl-NL'))
const date = (v: string | null) => (v ? v.split('-').reverse().join('-') : 'N/B')

const VERDICT_TONE: Record<string, string> = {
  Winnaar: 'border-positive/25 bg-positive-soft text-positive',
  'Potentiële winnaar': 'border-ai/25 bg-ai-soft text-ai-strong',
  Verliezer: 'border-destructive/25 bg-destructive-soft text-destructive',
  'Te weinig data': 'border-border bg-unknown-soft text-muted-foreground',
  'Te vroeg': 'border-border bg-unknown-soft text-muted-foreground',
  Onbewezen: 'border-border bg-unknown-soft text-muted-foreground',
}
const EVIDENCE_TONE: Record<string, string> = {
  bevestigd: 'border-positive/25 bg-positive-soft text-positive',
  aannemelijk: 'border-ai/25 bg-ai-soft text-ai-strong',
  voorlopig: 'border-warning/30 bg-warning-soft text-warning-strong',
}

function Section({
  id,
  title,
  icon: Icon,
  action,
  children,
  className,
}: {
  id?: string
  title: string
  icon: React.ComponentType<{ className?: string }>
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section id={id} className={cn('min-w-0 scroll-mt-4 rounded-2xl border bg-card p-4', className)}>
      <header className="mb-3 flex items-center gap-2">
        <Icon className="size-4 shrink-0 text-ai" />
        <h2 className="truncate text-[15px] font-semibold">{title}</h2>
        {action ? <div className="ml-auto shrink-0 text-xs">{action}</div> : null}
      </header>
      {children}
    </section>
  )
}

function ContentClientPage() {
  const { doc: d, scripts, learnings, klantId } = Route.useLoaderData()
  const [showAll, setShowAll] = useState(false)
  const [why, setWhy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ci = d.contentIntel
  if (!ci)
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">{d.name}</h1>
        <ClientTabs slug={d.slug} klantId={klantId} active="content" />
        <EmptyState title="Nog geen contentgegevens" description="Lees deze klant opnieuw in vanuit FITLY OS; de export bevat dan filmdagen, creatives en het contentadvies." />
      </div>
    )
  const a = ci.advice
  const c = ci.counts
  const openScripts = scripts.filter((s) => !/gefilmd|live|gearchiveerd|afgerond|gemonteerd/i.test(s.status ?? ''))
  const winnerBodies = new Set(ci.untestedBodiesForWinner.flatMap((w) => w.untested.map((b) => `Body ${b.slice(1)}`)))
  const tested = showAll ? ci.tested : ci.tested.slice(0, 8)
  const advTone =
    a.kind === 'Nieuwe filmdag plannen' || a.kind === 'Nieuwe content maken'
      ? 'border-destructive/30 bg-destructive-soft'
      : a.kind === 'Voldoende content'
        ? 'border-positive/30 bg-positive-soft'
        : a.kind === 'Onvoldoende data'
          ? 'border-border bg-unknown-soft'
          : 'border-warning/40 bg-warning-soft'
  const makeTask = () => {
    setBusy(true)
    void createTaskFromAdvice({
      data: {
        slug: d.slug,
        title: `Content: ${a.nextAction}`.slice(0, 200),
        details: `${a.kind} (kans ${a.chance}).\n${a.why.join('\n')}\nOmslag: ${a.changesWhen}${a.caveat ? `\nLet op: ${a.caveat}` : ''}`,
        deadline: null,
      },
    })
      .then((r) => setMsg(r.existing ? 'Deze taak staat al open.' : 'Taak aangemaakt in Taken.'))
      .catch((e: unknown) => setMsg(e instanceof Error ? e.message : 'Mislukt.'))
      .finally(() => setBusy(false))
  }
  const kpis: { label: string; value: string; href: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { label: 'Video’s in Drive', value: num(c.filmed), href: '#filmdagen', icon: Video },
    { label: 'Geteste creatives', value: num(c.tested), href: '#getest', icon: PlayCircle },
    { label: 'Ongetest (backlog)', value: `${c.backlogIsUpperBound ? '≤' : ''}${c.backlog}`, href: '#backlog', icon: Layers },
    { label: 'Actieve advertenties', value: num(c.liveAds), href: '#getest', icon: Film },
    { label: 'Bewezen winnaars', value: num(c.winners), href: '#getest', icon: Trophy },
    { label: 'Te weinig data', value: num(c.tooLittleData), href: '#getest', icon: AlertTriangle },
    { label: 'Filmdagen', value: num(c.filmDays), href: '#filmdagen', icon: Clapperboard },
    { label: 'Openstaande scripts', value: num(openScripts.length), href: '#scripts', icon: FileText },
  ]
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-muted-foreground">Content &amp; Scripts</p>
        <h1 className="text-2xl font-bold tracking-tight">{d.name}</h1>
      </div>
      <ClientTabs slug={d.slug} klantId={klantId} active="content" />

      <section className={cn('rounded-2xl border p-4', advTone)}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex items-start gap-3">
            <Clapperboard className="mt-1 size-8 shrink-0 text-warning-strong" />
            <div>
              <p className="text-2xl font-bold tracking-tight">{a.kind}</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-lg border bg-card px-2 py-0.5 font-medium">Kans: {a.chance}</span>
                <span className="rounded-lg border bg-card px-2 py-0.5 font-medium">Urgentie: {a.urgency}</span>
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">Kans is een inschatting, geen bewezen waarschijnlijkheid.</p>
            </div>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Waarom dit advies?</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {a.why.map((w) => <li key={w}>{w}</li>)}
            </ul>
            {why ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Regel met voorrang: {a.rule}. Drempels: €{ci.settings.minSpend} spend en {ci.settings.minDays} dagen live voor een oordeel;
                {` ${ci.settings.backlogTestMin}+ ongeteste video's = backlog testen, minder dan ${ci.settings.filmDayMax} = nieuwe filmdag.`}
              </p>
            ) : null}
            <button type="button" className="mt-1 text-xs underline" onClick={() => setWhy(!why)}>
              {why ? 'Verberg onderbouwing' : 'Bekijk onderbouwing'}
            </button>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Wat nu?</p>
            <p>{a.nextAction}</p>
            <p className="mt-1 text-xs"><span className="font-medium">Advies verandert als:</span> {a.changesWhen}</p>
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" disabled={busy} onClick={makeTask}>
                <ListPlus className="size-3.5" /> Maak taak aan
              </Button>
              {msg ? <span className="text-xs font-medium">{msg}</span> : null}
            </div>
          </div>
        </div>
        {a.caveat ? (
          <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-card/70 px-3 py-2 text-xs">
            <AlertTriangle className="mt-px size-3.5 shrink-0 text-warning-strong" /> {a.caveat}
          </p>
        ) : null}
      </section>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
        {kpis.map((k) => (
          <a key={k.label} href={k.href} className="min-w-0 rounded-xl border bg-card px-3 py-2.5 hover:border-ai/50">
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <k.icon className="size-3.5 shrink-0 text-ai" />
              <span className="truncate">{k.label}</span>
            </p>
            <p className="text-2xl font-semibold tabular-nums">{k.value}</p>
          </a>
        ))}
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Section id="filmdagen" title="Filmdagen" icon={Clapperboard}>
          <ul className="space-y-2">
            {ci.filmDays.map((f) => (
              <li key={f.name} className="rounded-xl border px-3 py-2">
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{f.name}</p>
                  <span className="text-xs text-muted-foreground">{date(f.date)}</span>
                  {f.driveUrl ? (
                    <a href={f.driveUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs text-ai-strong hover:underline">
                      Drive <ExternalLink className="size-3" />
                    </a>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {f.files} bestanden: {f.groups.map((g) => `${g.group} (${g.count})`).join(' · ')}
                </p>
                <div className="mt-1.5 flex items-center gap-2 text-xs">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-unknown-soft">
                    <div className="h-full rounded-full bg-ai" style={{ width: `${f.files ? Math.round((f.confirmedTested / f.files) * 100) : 0}%` }} />
                  </div>
                  <span className="shrink-0 text-muted-foreground">
                    {f.confirmedTested} bevestigd getest{f.proposedLinks ? ` · ${f.proposedLinks} voorgesteld` : ''}
                  </span>
                </div>
                {f.notes ? <p className="mt-1 text-[11px] text-muted-foreground">{f.notes}</p> : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Sprekers, aanbod, doelgroep en status per filmdag worden in fase 2 vastgelegd.
          </p>
        </Section>

        <Section
          id="backlog"
          title="Backlog: in Drive, nog niet bevestigd getest"
          icon={Layers}
          action={c.backlogIsUpperBound ? <span className="text-muted-foreground">bovengrens</span> : null}
        >
          <table className="w-full text-xs">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1">Groep</th>
                <th className="py-1 text-right">Aantal</th>
                <th className="py-1 pl-3">Kans</th>
                <th className="py-1">Voorbeelden</th>
              </tr>
            </thead>
            <tbody>
              {ci.backlog.map((b) => {
                const part = b.group.split('/').slice(1).join('/').trim()
                const high = b.group.startsWith('Filmdag 1') && winnerBodies.has(part)
                return (
                  <tr key={b.group} className="border-t">
                    <td className="py-1.5 pr-2 font-medium">
                      {b.driveUrl ? (
                        <a href={b.driveUrl} target="_blank" rel="noreferrer" className="hover:underline">{b.group}</a>
                      ) : b.group}
                    </td>
                    <td className="text-right tabular-nums">{b.count}</td>
                    <td className="pl-3">
                      {high ? (
                        <span className="rounded-lg border border-positive/25 bg-positive-soft px-1.5 py-0.5 text-[11px] text-positive" title="Body die nog niet met een winnende hook is getest">Hoog</span>
                      ) : (
                        <span className="text-muted-foreground">nog beoordelen</span>
                      )}
                    </td>
                    <td className="max-w-48 truncate text-muted-foreground">{b.examples.join(', ')}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Kans &quot;Hoog&quot;: een body die met een winnende hook nog niet getest is. Kans voor de overige groepen volgt
            zodra video&apos;s en advertenties gekoppeld zijn.
          </p>
        </Section>
      </div>

      <Section
        id="getest"
        title="Getest: winnaars en verliezers"
        icon={Trophy}
        action={<span className="text-muted-foreground">gesorteerd op klanten · totaal t/m {date(d.dataEnd)}</span>}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-xs [&_td]:pr-3 [&_th]:pr-3">
            <thead className="text-left whitespace-nowrap text-muted-foreground">
              <tr>
                <th className="py-1">Creative</th>
                <th className="py-1 text-right">Ads</th>
                <th className="py-1 text-right">Dagen</th>
                <th className="py-1 text-right">Spend</th>
                <th className="py-1 text-right">Leads</th>
                <th className="py-1 text-right">CPL</th>
                <th className="py-1 text-right">Intakes</th>
                <th className="py-1 text-right">Klanten</th>
                <th className="py-1 text-right">€ per klant</th>
                <th className="py-1">Status</th>
                <th className="py-1">Oordeel</th>
              </tr>
            </thead>
            <tbody>
              {tested.map((t) => (
                <tr key={t.code} className="border-t">
                  <td className="py-1.5">
                    <span className="flex items-center gap-2">
                      <span className="size-8 shrink-0 overflow-hidden rounded-md bg-unknown-soft">
                        {t.thumb ? <img src={t.thumb} alt="" className="size-full object-cover" /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{t.code}</span>
                        {t.ads > 1 ? <span className="block text-[10px] text-muted-foreground">{t.ads} advertenties samengeteld</span> : null}
                      </span>
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{t.ads}</td>
                  <td className="text-right tabular-nums">{num(t.daysLive)}</td>
                  <td className="text-right tabular-nums">{eur(t.spend)}</td>
                  <td className="text-right tabular-nums">{t.leads}</td>
                  <td className="text-right tabular-nums">{eur(t.cpl)}</td>
                  <td className="text-right tabular-nums">{num(t.intakes)}</td>
                  <td className="text-right font-semibold tabular-nums">{num(t.clients)}</td>
                  <td className="text-right tabular-nums">{eur(t.costPerClient)}</td>
                  <td>
                    <span className={cn('rounded-lg border px-1.5 py-0.5 text-[11px]', t.live ? 'border-positive/25 bg-positive-soft text-positive' : 'bg-unknown-soft text-muted-foreground')}>
                      {t.live ? 'Live' : 'Uit'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    <span className={cn('rounded-lg border px-1.5 py-0.5 text-[11px] font-medium', VERDICT_TONE[t.verdict] ?? '')}>{t.verdict}</span>
                    {t.lowCplFewClients ? (
                      <span className="ml-1 rounded-lg border border-warning/30 bg-warning-soft px-1.5 py-0.5 text-[11px] text-warning-strong" title="Goedkope leads, maar relatief weinig klanten">
                        Lage CPL ≠ klanten
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ci.tested.length > 8 ? (
          <button type="button" onClick={() => setShowAll(!showAll)} className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ChevronDown className={cn('size-3.5', showAll && 'rotate-180')} /> {showAll ? 'Minder tonen' : `Alle ${ci.tested.length} tonen`}
          </button>
        ) : null}
        <p className="mt-2 text-[11px] text-muted-foreground">
          Oordeel: eerst op gewonnen klanten, dan op kosten per klant. Onder €{ci.settings.minSpend} spend of {ci.settings.minDays} dagen live: te weinig data of te vroeg.
          Geen klanten is pas een verliezer na 4 weken live, omdat leads nog in de opvolging kunnen zitten. Klanten via het Meta-ad-ID van de lead.
        </p>
      </Section>

      <div className="grid gap-3 xl:grid-cols-2">
        <Section id="scripts" title="Scripts" icon={FileText} action={<span className="text-muted-foreground">{openScripts.length} open</span>}>
          {scripts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen scripts vastgelegd.</p>
          ) : (
            <ul className="space-y-2">
              {scripts.map((s) => (
                <li key={s.id} className="rounded-lg border px-3 py-2 text-sm">
                  <p className="flex items-center gap-2">
                    <span className="font-medium">{s.title}</span>
                    <span className="rounded-lg border px-1.5 text-[10px] text-muted-foreground">{s.status ?? 'status N/B'}</span>
                    {s.driveLink ? (
                      <a href={s.driveLink} target="_blank" rel="noreferrer" className="ml-auto text-xs text-ai-strong hover:underline">Drive</a>
                    ) : null}
                  </p>
                  {s.hook ? <p className="mt-0.5 text-xs"><span className="text-muted-foreground">Hook:</span> {s.hook}</p> : null}
                  {s.angle ? <p className="text-xs"><span className="text-muted-foreground">Angle:</span> {s.angle}</p> : null}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">Scriptbibliotheek met versies en levenscyclus volgt in fase 2.</p>
        </Section>
        <Section id="learnings" title="Learnings" icon={Lightbulb}>
          {learnings.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen learnings voor deze klant.</p>
          ) : (
            <ul className="space-y-2">
              {learnings.map((l) => (
                <li key={l.id} className="flex items-start gap-2 text-sm">
                  <span className={cn('shrink-0 rounded-lg border px-1.5 py-0.5 text-[11px]', EVIDENCE_TONE[(l.evidence ?? '').toLowerCase()] ?? 'bg-unknown-soft text-muted-foreground')}>
                    {l.evidence ?? 'Onbewezen'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{l.title}</span>
                    {l.text ? <span className="line-clamp-2 block text-xs text-muted-foreground">{l.text}</span> : null}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{date(l.created?.slice(0, 10) ?? null)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  )
}
