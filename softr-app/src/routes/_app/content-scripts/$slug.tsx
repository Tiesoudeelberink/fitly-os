import {
  createFileRoute,
  notFound,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { Fragment, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  FlaskConical,
  Layers,
  Lightbulb,
  ListPlus,
  Pencil,
  PlayCircle,
  Plus,
  Scissors,
  Trophy,
  Video,
} from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { Button } from '#/components/ui/button.tsx'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { EmptyState } from '#/components/kit/empty-state.tsx'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import { ClientTabs } from '#/components/ClientTabs.tsx'
import { cn } from '#/lib/utils.ts'
import { createTaskFromAdvice } from '#/server/klantdashboard.ts'
import {
  SCRIPT_STATUS,
  TEST_STATUS,
  duplicateScript,
  loadContentClient,
  setBacklogStatus,
  setScriptStatus,
  setTestStatus,
} from '#/server/content-intel.ts'
import type {
  FilmdagRow,
  LearningRow,
  ScriptRow,
  TestRow,
} from '#/server/content-intel.ts'
import {
  CELL_TONE,
  EVIDENCE_TONE,
  POTENTIAL_TONE,
  VERDICT_TONE,
  date,
  driveFile,
  eur,
  num,
} from '#/components/content/content-types.ts'
import type { Ci, Item, Tested } from '#/components/content/content-types.ts'
import {
  EvaluateForm,
  FilmdagForm,
  LearningForm,
  ScriptForm,
  ScriptVersions,
  TestForm,
} from '#/components/content/ContentForms.tsx'
import type { TestDraft } from '#/components/content/ContentForms.tsx'
import { ScriptAssistant } from '#/components/content/ScriptAssistant.tsx'
import {
  AttributionChip,
  CreativeWeeks,
  HallOfFame,
  TestingMatrix,
} from '#/components/content/Performance.tsx'

/**
 * Content & Scripts of one client. Figures (what was filmed, what ran, what it brought) come from the FITLY OS
 * export; film days, scripts with versions, backlog choices, the test plan and learnings are managed here.
 * Phase 2: content management. The AI Script-assistent and the Fitly-wide library follow in phase 4.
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

const TABS = {
  overzicht: 'Overzicht',
  filmdagen: 'Filmdagen',
  creatives: 'Creatives',
  backlog: 'Backlog',
  testplan: 'Testplan',
  scripts: 'Scripts',
  learnings: 'Learnings',
  assistent: 'Script-assistent',
} as const
type Tab = keyof typeof TABS
type Search = { tab?: Tab }

export const Route = createFileRoute('/_app/content-scripts/$slug')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    tab:
      typeof s.tab === 'string' && s.tab in TABS ? (s.tab as Tab) : undefined,
  }),
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: async ({ params }) => {
    const r = await loadContentClient({ data: { slug: params.slug } })
    if (r === null) throw notFound()
    let ci: Ci | null = null
    try {
      ci = r.content ? (JSON.parse(r.content) as Ci) : null
    } catch {
      ci = null
    }
    return { ...r, ci }
  },
  pendingComponent: () => (
    <div className="space-y-3">
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  ),
  notFoundComponent: () => (
    <EmptyState
      title="Geen klantgegevens"
      description="Deze klant is nog niet ingelezen uit FITLY OS."
    />
  ),
  component: ContentClientPage,
})

type Panel =
  | { kind: 'creative'; t: Tested }
  | { kind: 'filmdag'; name: string }
  | { kind: 'filmdagEdit'; f: FilmdagRow | null }
  | { kind: 'script'; s: ScriptRow }
  | { kind: 'scriptEdit'; s: ScriptRow | null }
  | { kind: 'test'; t: TestRow }
  | { kind: 'testNew'; draft?: TestDraft }
  | { kind: 'evaluate'; t: TestRow }
  | { kind: 'learning'; l: LearningRow | null; creatives?: string }
  | null

type BacklogState =
  'Actief' | 'Verouderd aanbod' | 'Nieuwe opname nodig' | 'Gearchiveerd'
const OPEN_SCRIPT = /gefilmd|live|gearchiveerd|afgerond|gemonteerd|geëvalueerd/i
const CLOSED_TEST = /Afgerond|Geëvalueerd/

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
    <section
      id={id}
      className={cn(
        'min-w-0 scroll-mt-4 rounded-2xl border bg-card p-4',
        className,
      )}
    >
      <header className="mb-3 flex items-center gap-2">
        <Icon className="size-4 shrink-0 text-ai" />
        <h2 className="truncate text-[15px] font-semibold">{title}</h2>
        {action ? (
          <div className="ml-auto flex shrink-0 items-center gap-2 text-xs">
            {action}
          </div>
        ) : null}
      </header>
      {children}
    </section>
  )
}

function Chip({
  tone,
  children,
  title,
}: {
  tone?: string
  children: React.ReactNode
  title?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center rounded-lg border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
        tone ?? 'bg-unknown-soft text-muted-foreground',
      )}
    >
      {children}
    </span>
  )
}

function ContentClientPage() {
  const data = Route.useLoaderData()
  const { ci, klantId, slug, name } = data
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const tab = search.tab ?? 'overzicht'
  const [panel, setPanel] = useState<Panel>(null)
  const close = () => setPanel(null)
  const today = new Date(
    `${(data.dataEnd ?? '2026-01-01').slice(0, 10)}T12:00:00Z`,
  )
    .toISOString()
    .slice(0, 10)

  if (!ci)
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold">{name}</h1>
        <ClientTabs slug={slug} klantId={klantId} active="content" />
        <EmptyState
          title="Nog geen contentgegevens"
          description="Lees deze klant opnieuw in vanuit FITLY OS; de export bevat dan filmdagen, creatives en het contentadvies."
        />
      </div>
    )

  const counts = {
    open: data.tests.filter((t) => !CLOSED_TEST.test(t.status ?? '')).length,
    scripts: data.scripts.filter((s) => !OPEN_SCRIPT.test(s.status ?? ''))
      .length,
  }
  const panelTitle =
    panel === null
      ? ''
      : panel.kind === 'creative'
        ? panel.t.code
        : panel.kind === 'filmdag'
          ? panel.name
          : panel.kind === 'filmdagEdit'
            ? panel.f
              ? `${panel.f.name} bewerken`
              : 'Nieuwe filmdag'
            : panel.kind === 'script'
              ? panel.s.title
              : panel.kind === 'scriptEdit'
                ? panel.s
                  ? `${panel.s.title} bewerken`
                  : 'Nieuw script'
                : panel.kind === 'test'
                  ? panel.t.title
                  : panel.kind === 'testNew'
                    ? 'Toevoegen aan testplan'
                    : panel.kind === 'evaluate'
                      ? `Evalueren: ${panel.t.title}`
                      : panel.l
                        ? 'Learning bewerken'
                        : 'Nieuwe learning'

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs text-muted-foreground">Content &amp; Scripts</p>
        <h1 className="text-2xl font-bold tracking-tight">{name}</h1>
      </div>
      <ClientTabs slug={slug} klantId={klantId} active="content" />

      <div className="flex gap-1 overflow-x-auto" role="tablist">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() =>
              void navigate({ search: { tab: t }, resetScroll: false })
            }
            className={cn(
              'rounded-lg px-3 py-1.5 text-sm whitespace-nowrap',
              tab === t
                ? 'bg-sidebar font-semibold text-primary'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {TABS[t]}
            {t === 'testplan' && counts.open ? (
              <span className="ml-1 text-xs opacity-70">{counts.open}</span>
            ) : null}
            {t === 'backlog' && ci.counts.backlogReady !== undefined ? (
              <span className="ml-1 text-xs opacity-70">
                {ci.counts.backlogReady}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === 'overzicht' ? (
        <Overview
          ci={ci}
          slug={slug}
          counts={counts}
          setPanel={setPanel}
          tests={data.tests}
          go={(t) => void navigate({ search: { tab: t } })}
        />
      ) : null}
      {tab === 'filmdagen' ? (
        <FilmDays
          ci={ci}
          filmdagen={data.filmdagen}
          scripts={data.scripts}
          setPanel={setPanel}
          canEdit={klantId !== null}
        />
      ) : null}
      {tab === 'creatives' ? (
        <Creatives ci={ci} dataEnd={data.dataEnd} setPanel={setPanel} />
      ) : null}
      {tab === 'backlog' ? (
        <Backlog
          ci={ci}
          slug={slug}
          klantId={klantId}
          status={data.backlogStatus}
          setPanel={setPanel}
        />
      ) : null}
      {tab === 'testplan' ? (
        <TestPlan
          tests={data.tests}
          setPanel={setPanel}
          canEdit={klantId !== null}
        />
      ) : null}
      {tab === 'scripts' ? (
        <Scripts
          scripts={data.scripts}
          setPanel={setPanel}
          canEdit={klantId !== null}
        />
      ) : null}
      {tab === 'learnings' ? (
        <Learnings
          learnings={data.learnings}
          setPanel={setPanel}
          canEdit={klantId !== null}
        />
      ) : null}
      {tab === 'assistent' ? (
        <ScriptAssistant slug={slug} klantId={klantId} ci={ci} today={today} />
      ) : null}

      <Sheet open={panel !== null} onOpenChange={(o) => (o ? null : close())}>
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-[640px]">
          <SheetHeader>
            <SheetTitle>{panelTitle}</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 px-4 pb-6">
            {panel?.kind === 'creative' ? (
              <CreativeDetail
                t={panel.t}
                ci={ci}
                learnings={data.learnings}
                setPanel={setPanel}
              />
            ) : null}
            {panel?.kind === 'filmdag' ? (
              <FilmDayDetail
                name={panel.name}
                ci={ci}
                filmdag={
                  data.filmdagen.find(
                    (f) => f.key === panel.name || f.name === panel.name,
                  ) ?? null
                }
                scripts={data.scripts}
                learnings={data.learnings}
                setPanel={setPanel}
              />
            ) : null}
            {panel?.kind === 'filmdagEdit' && klantId ? (
              <FilmdagForm klantId={klantId} filmdag={panel.f} onDone={close} />
            ) : null}
            {panel?.kind === 'script' ? (
              <ScriptDetail s={panel.s} slug={slug} setPanel={setPanel} />
            ) : null}
            {panel?.kind === 'scriptEdit' && klantId ? (
              <ScriptForm
                klantId={klantId}
                script={panel.s}
                filmdagen={data.filmdagen}
                onDone={close}
              />
            ) : null}
            {panel?.kind === 'test' && klantId ? (
              <TestDetail
                t={panel.t}
                slug={slug}
                klantId={klantId}
                today={today}
                setPanel={setPanel}
              />
            ) : null}
            {panel?.kind === 'testNew' && klantId ? (
              <TestForm
                klantId={klantId}
                test={null}
                draft={panel.draft}
                today={today}
                onDone={close}
              />
            ) : null}
            {panel?.kind === 'evaluate' && klantId ? (
              <EvaluateForm klantId={klantId} test={panel.t} onDone={close} />
            ) : null}
            {panel?.kind === 'learning' && klantId ? (
              <LearningForm
                klantId={klantId}
                learning={panel.l}
                preset={{ creatives: panel.creatives }}
                onDone={close}
              />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

// ── Overview ──

function Overview({
  ci,
  slug,
  counts,
  setPanel,
  tests,
  go,
}: {
  ci: Ci
  slug: string
  counts: { open: number; scripts: number }
  setPanel: (p: Panel) => void
  tests: TestRow[]
  go: (t: Tab) => void
}) {
  const a = ci.advice
  const c = ci.counts
  const [why, setWhy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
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
        slug,
        title: `Content: ${a.nextAction}`.slice(0, 200),
        details: `${a.kind} (kans ${a.chance}).\n${a.why.join('\n')}\nOmslag: ${a.changesWhen}${a.caveat ? `\nLet op: ${a.caveat}` : ''}`,
        deadline: null,
      },
    })
      .then((r) =>
        setMsg(
          r.existing ? 'Deze taak staat al open.' : 'Taak aangemaakt in Taken.',
        ),
      )
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Mislukt.'),
      )
      .finally(() => setBusy(false))
  }
  const kpis: {
    label: string
    value: string
    tab: Tab
    icon: React.ComponentType<{ className?: string }>
    hint?: string
  }[] = [
    {
      label: 'Video’s in Drive',
      value: num(c.filmed),
      tab: 'filmdagen',
      icon: Video,
    },
    {
      label: 'Getest',
      value: num(c.tested),
      tab: 'creatives',
      icon: PlayCircle,
      hint: `${c.testedAds} advertenties`,
    },
    {
      label: 'Klaar, ongetest',
      value: num(c.backlogReady ?? c.backlog),
      tab: 'backlog',
      icon: Layers,
      hint: 'Gemonteerd, nog niet in een advertentie',
    },
    {
      label: 'Losse clips',
      value: num(c.rawClips ?? null),
      tab: 'backlog',
      icon: Scissors,
      hint: 'Hooks en bodies, nog te monteren',
    },
    {
      label: 'Winnaars',
      value: num(c.winners),
      tab: 'creatives',
      icon: Trophy,
    },
    { label: 'Live ads', value: num(c.liveAds), tab: 'creatives', icon: Film },
    {
      label: 'Tests open',
      value: num(counts.open),
      tab: 'testplan',
      icon: FlaskConical,
    },
    {
      label: 'Open scripts',
      value: num(counts.scripts),
      tab: 'scripts',
      icon: FileText,
    },
  ]
  const high = (ci.items ?? []).filter(
    (i) => i.av === 'klaar' && i.potential === 'Hoog',
  )
  const openTests = tests
    .filter((t) => !CLOSED_TEST.test(t.status ?? ''))
    .slice(0, 4)
  return (
    <div className="space-y-3">
      <section className={cn('rounded-2xl border p-4', advTone)}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex items-start gap-3">
            <Clapperboard className="mt-1 size-8 shrink-0 text-warning-strong" />
            <div>
              <p className="text-2xl font-bold tracking-tight">{a.kind}</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-lg border bg-card px-2 py-0.5 font-medium">
                  Kans: {a.chance}
                </span>
                <span className="rounded-lg border bg-card px-2 py-0.5 font-medium">
                  Urgentie: {a.urgency}
                </span>
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Kans is een inschatting, geen bewezen waarschijnlijkheid.
              </p>
            </div>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Waarom dit advies?</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {a.why.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            {why ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Regel met voorrang: {a.rule}. Drempels: €{ci.settings.minSpend}{' '}
                spend en {ci.settings.minDays} dagen live voor een oordeel;
                {` ${ci.settings.backlogTestMin}+ ongeteste video's = backlog testen, minder dan ${ci.settings.filmDayMax} = nieuwe filmdag.`}
              </p>
            ) : null}
            <button
              type="button"
              className="mt-1 text-xs underline"
              onClick={() => setWhy(!why)}
            >
              {why ? 'Verberg onderbouwing' : 'Bekijk onderbouwing'}
            </button>
          </div>
          <div className="text-sm">
            <p className="font-semibold">Wat nu?</p>
            <p>{a.nextAction}</p>
            <p className="mt-1 text-xs">
              <span className="font-medium">Advies verandert als:</span>{' '}
              {a.changesWhen}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button size="sm" disabled={busy} onClick={makeTask}>
                <ListPlus className="size-3.5" /> Maak taak aan
              </Button>
              <Button size="sm" variant="outline" onClick={() => go('backlog')}>
                Naar backlog
              </Button>
              {msg ? <span className="text-xs font-medium">{msg}</span> : null}
            </div>
          </div>
        </div>
        {a.caveat ? (
          <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-card/70 px-3 py-2 text-xs">
            <AlertTriangle className="mt-px size-3.5 shrink-0 text-warning-strong" />{' '}
            {a.caveat}
          </p>
        ) : null}
      </section>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => go(k.tab)}
            title={k.hint}
            className="min-w-0 rounded-xl border bg-card px-3 py-2.5 text-left hover:border-ai/50"
          >
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <k.icon className="size-3.5 shrink-0 text-ai" />
              <span className="truncate">{k.label}</span>
            </p>
            <p className="text-2xl font-semibold tabular-nums">{k.value}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Section
          title="Beste kansen in de backlog"
          icon={Layers}
          action={
            <button
              type="button"
              className="text-muted-foreground hover:underline"
              onClick={() => go('backlog')}
            >
              Alles
            </button>
          }
        >
          {high.length + (ci.combos?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">
              Geen backlog-video met hoge kans.
            </p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {high.map((i) => (
                <li key={i.id} className="flex items-start gap-2">
                  <Chip tone={POTENTIAL_TONE.Hoog}>Hoog</Chip>
                  <span className="min-w-0">
                    <span className="font-medium">{i.name}</span>{' '}
                    <span className="text-xs text-muted-foreground">
                      · {i.filmDay} · klaar
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {i.why}
                    </span>
                  </span>
                </li>
              ))}
              {(ci.combos ?? []).map((x) => (
                <li
                  key={`${x.filmDay}${x.hook}${x.body}`}
                  className="flex items-start gap-2"
                >
                  <Chip tone={POTENTIAL_TONE.Hoog}>Hoog</Chip>
                  <span className="min-w-0">
                    <span className="font-medium">
                      {x.hook} {x.body}
                    </span>{' '}
                    <span className="text-xs text-muted-foreground">
                      · {x.filmDay} · nog te monteren
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {x.why}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section
          title="Testplan"
          icon={FlaskConical}
          action={
            <button
              type="button"
              className="text-muted-foreground hover:underline"
              onClick={() => go('testplan')}
            >
              Alles
            </button>
          }
        >
          {openTests.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nog geen open tests. Zet backlog-video&apos;s of winnaarvarianten
              in het testplan.
            </p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {openTests.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 text-left hover:underline"
                    onClick={() => setPanel({ kind: 'test', t })}
                  >
                    <Chip>{t.status ?? 'N/B'}</Chip>
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {date(t.start)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  )
}

// ── Film days ──

function FilmDays({
  ci,
  filmdagen,
  scripts,
  setPanel,
  canEdit,
}: {
  ci: Ci
  filmdagen: FilmdagRow[]
  scripts: ScriptRow[]
  setPanel: (p: Panel) => void
  canEdit: boolean
}) {
  const keys = new Set(ci.filmDays.map((f) => f.name))
  // Planned film days without files yet (made here) show after the filmed ones.
  const planned = filmdagen.filter((f) => !keys.has(f.key) && !keys.has(f.name))
  return (
    <Section
      title="Filmdagen"
      icon={Clapperboard}
      action={
        canEdit ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPanel({ kind: 'filmdagEdit', f: null })}
          >
            <Plus className="size-3.5" /> Nieuwe filmdag
          </Button>
        ) : null
      }
    >
      <div className="grid gap-3 lg:grid-cols-2">
        {ci.filmDays.map((f) => {
          const rec =
            filmdagen.find((x) => x.key === f.name || x.name === f.name) ?? null
          const st = ci.filmDayStats?.find((s) => s.name === f.name)
          const edited = st?.edited ?? f.files
          const tested = st?.tested ?? f.confirmedTested
          const used = scripts.filter((s) => rec && s.filmdagId === rec.id)
          return (
            <div key={f.name} className="rounded-xl border p-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="text-left font-semibold hover:underline"
                  onClick={() => setPanel({ kind: 'filmdag', name: f.name })}
                >
                  {f.name}
                </button>
                <span className="text-xs text-muted-foreground">
                  {date(rec?.date ?? f.date)}
                </span>
                <Chip>{rec?.status ?? 'Status N/B'}</Chip>
                <span className="ml-auto flex items-center gap-2">
                  {canEdit ? (
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground"
                      title="Bewerken"
                      onClick={() =>
                        setPanel({
                          kind: 'filmdagEdit',
                          f: rec ?? {
                            id: '',
                            name: f.name,
                            key: f.name,
                            date: f.date,
                            location: '',
                            speakers: '',
                            offer: '',
                            audience: '',
                            goal: '',
                            status: 'Gefilmd',
                            driveLink: f.driveUrl ?? '',
                            notes: '',
                          },
                        })
                      }
                    >
                      <Pencil className="size-3.5" />
                    </button>
                  ) : null}
                  {rec?.driveLink || f.driveUrl ? (
                    <a
                      href={rec?.driveLink || f.driveUrl || ''}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-ai-strong hover:underline"
                    >
                      Drive <ExternalLink className="size-3" />
                    </a>
                  ) : null}
                </span>
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                <dt className="text-muted-foreground">Locatie</dt>
                <dd>{rec?.location || 'N/B'}</dd>
                <dt className="text-muted-foreground">Sprekers</dt>
                <dd>{rec?.speakers || 'N/B'}</dd>
                <dt className="text-muted-foreground">Aanbod</dt>
                <dd>{rec?.offer || 'N/B'}</dd>
                <dt className="text-muted-foreground">Doelgroep</dt>
                <dd>{rec?.audience || 'N/B'}</dd>
                <dt className="text-muted-foreground">Scripts</dt>
                <dd>
                  {used.length
                    ? used
                        .map((s) => s.title.replace(/^Filmdag \d+ – /, ''))
                        .join(', ')
                    : 'N/B'}
                </dd>
              </dl>
              <div className="mt-2 grid grid-cols-4 gap-1 text-center text-xs">
                {[
                  ['Hooks', st?.hooks ?? null],
                  ['Bodies', st?.bodies ?? null],
                  ['Winnaars', st?.winners ?? null],
                  ['Klanten', st?.clients ?? null],
                ].map(([l, v]) => (
                  <div
                    key={l as string}
                    className="rounded-lg bg-unknown-soft py-1"
                  >
                    <p className="text-base font-semibold tabular-nums">
                      {num(v as number | null)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{l}</p>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-unknown-soft">
                  <div
                    className="h-full rounded-full bg-ai"
                    style={{
                      width: `${edited ? Math.round((tested / edited) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="shrink-0 font-medium">
                  {tested} van {edited} video&apos;s getest
                </span>
              </div>
              <button
                type="button"
                className="mt-2 text-xs text-ai-strong hover:underline"
                onClick={() => setPanel({ kind: 'filmdag', name: f.name })}
              >
                Bekijk filmdag
              </button>
            </div>
          )
        })}
        {planned.map((rec) => (
          <div key={rec.id} className="rounded-xl border border-dashed p-3">
            <div className="flex items-center gap-2">
              <p className="font-semibold">{rec.name}</p>
              <span className="text-xs text-muted-foreground">
                {date(rec.date)}
              </span>
              <Chip>{rec.status ?? 'Status N/B'}</Chip>
              {canEdit ? (
                <button
                  type="button"
                  className="ml-auto text-muted-foreground hover:text-foreground"
                  title="Bewerken"
                  onClick={() => setPanel({ kind: 'filmdagEdit', f: rec })}
                >
                  <Pencil className="size-3.5" />
                </button>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {rec.goal || 'Nog geen doel vastgelegd.'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Nog geen bestanden: FITLY OS leest de video&apos;s zodra ze in de
              Drive-map staan.
            </p>
          </div>
        ))}
      </div>
    </Section>
  )
}

function FilmDayDetail({
  name,
  ci,
  filmdag,
  scripts,
  learnings,
  setPanel,
}: {
  name: string
  ci: Ci
  filmdag: FilmdagRow | null
  scripts: ScriptRow[]
  learnings: LearningRow[]
  setPanel: (p: Panel) => void
}) {
  const comp = ci.components?.find((c) => c.filmDay === name)
  const items = (ci.items ?? []).filter((i) => i.filmDay === name)
  const tested = ci.tested.filter((t) => t.filmDay === name)
  const used = scripts.filter((s) => filmdag && s.filmdagId === filmdag.id)
  const lessons = learnings.filter((l) => l.creatives.includes(name))
  const ready = items.filter((i) => i.av === 'klaar')
  const combos = (ci.combos ?? []).filter((c) => c.filmDay === name)
  return (
    <>
      <div className="text-xs text-muted-foreground">
        {date(filmdag?.date ?? ci.filmDays.find((f) => f.name === name)?.date)}{' '}
        · {filmdag?.location || 'locatie N/B'} · sprekers:{' '}
        {filmdag?.speakers || 'N/B'}
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Scripts</p>
        {used.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Geen scripts aan deze filmdag gekoppeld.
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {used.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="hover:underline"
                  onClick={() => setPanel({ kind: 'script', s })}
                >
                  {s.title}
                </button>{' '}
                <Chip>{s.status ?? 'N/B'}</Chip>
              </li>
            ))}
          </ul>
        )}
      </div>
      {comp ? (
        <div>
          <p className="mb-1 text-sm font-semibold">Hooks × bodies</p>
          <div className="overflow-x-auto">
            <table className="text-[11px]">
              <thead>
                <tr>
                  <th />
                  {comp.bodies.map((b) => (
                    <th key={b} className="px-1 pb-1 font-medium">
                      {b}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comp.matrix.map((r) => (
                  <tr key={r.hook}>
                    <th className="pr-2 text-left font-medium">{r.hook}</th>
                    {r.cells.map((c) => (
                      <td key={c.body} className="p-0.5">
                        <span
                          className={cn(
                            'block min-w-24 rounded border px-1.5 py-0.5',
                            CELL_TONE[c.status] ?? '',
                          )}
                          title={
                            c.spend !== undefined
                              ? `€${c.spend} · ${c.clients ?? 0} klanten`
                              : undefined
                          }
                        >
                          {c.status}
                          {c.clients ? ` · ${c.clients}` : ''}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Uit de bestandsnamen in Drive. &quot;Montage mogelijk&quot;: losse
            hook- en bodyclip bestaan, de combinatie nog niet. Eén geteste
            combinatie bewijst de hook niet los.
          </p>
        </div>
      ) : null}
      <div>
        <p className="mb-1 text-sm font-semibold">Getest ({tested.length})</p>
        <ul className="space-y-1 text-sm">
          {tested.map((t) => (
            <li key={t.code}>
              <button
                type="button"
                className="flex w-full items-center gap-2 text-left hover:underline"
                onClick={() => setPanel({ kind: 'creative', t })}
              >
                <span className="min-w-0 flex-1 truncate">{t.code}</span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {eur(t.spend)} · {num(t.clients)} klanten
                </span>
                <Chip tone={VERDICT_TONE[t.verdict]}>{t.verdict}</Chip>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Ongeteste mogelijkheden</p>
        <ul className="space-y-1 text-xs">
          {ready
            .filter((i) => i.potential === 'Hoog')
            .concat(ready.filter((i) => i.potential !== 'Hoog'))
            .map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <Chip tone={POTENTIAL_TONE[i.potential ?? '']}>
                  {i.potential ?? 'N/B'}
                </Chip>
                <a
                  href={driveFile(i.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium hover:underline"
                >
                  {i.name}
                </a>
                <span className="truncate text-muted-foreground">{i.why}</span>
              </li>
            ))}
          {combos.map((x) => (
            <li key={x.hook + x.body} className="flex items-center gap-2">
              <Chip tone={POTENTIAL_TONE.Hoog}>Hoog</Chip>
              <span className="font-medium">
                {x.hook} {x.body}
              </span>
              <span className="text-muted-foreground">
                nog te monteren · {x.why}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Learnings</p>
        {lessons.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nog geen learnings die naar {name} verwijzen.
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {lessons.map((l) => (
              <li key={l.id}>
                {l.title}{' '}
                <Chip tone={EVIDENCE_TONE[l.evidence ?? '']}>
                  {l.evidence ?? 'Onbewezen'}
                </Chip>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

// ── Creatives ──

function Creatives({
  ci,
  dataEnd,
  setPanel,
}: {
  ci: Ci
  dataEnd: string | null
  setPanel: (p: Panel) => void
}) {
  const [showAll, setShowAll] = useState(false)
  const tested = showAll ? ci.tested : ci.tested.slice(0, 12)
  return (
    <div className="space-y-3">
      <Section title="Creative Hall of Fame" icon={Trophy}>
        <HallOfFame ci={ci} onOpen={(t) => setPanel({ kind: 'creative', t })} />
      </Section>
      <Section title="Creative Testing Matrix" icon={Layers}>
        <TestingMatrix
          ci={ci}
          onOpen={(t) => setPanel({ kind: 'creative', t })}
          onPick={(c) =>
            setPanel({
              kind: 'testNew',
              draft: {
                titel:
                  c.status === 'Gemonteerd, ongetest'
                    ? `${c.hook} ${c.body} (${c.filmDay}) testen`
                    : `Monteren en testen: ${c.hook} met ${c.body} (${c.filmDay})`,
                creative: `${c.hook} ${c.body}`,
                hypothese: `Combinatie ${c.hook} met ${c.body} is nog niet getest (${c.status.toLowerCase()}).`,
              },
            })
          }
        />
      </Section>
      <Section
        title="Creative performance"
        icon={Trophy}
        action={
          <span className="text-muted-foreground">
            gesorteerd op klanten · totaal t/m {date(dataEnd)}
          </span>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-xs [&_td]:pr-3 [&_th]:pr-3">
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
                <tr
                  key={t.code}
                  className="cursor-pointer border-t hover:bg-muted/50"
                  onClick={() => setPanel({ kind: 'creative', t })}
                >
                  <td className="py-1.5">
                    <span className="flex items-center gap-2">
                      <span className="size-8 shrink-0 overflow-hidden rounded-md bg-unknown-soft">
                        {t.thumb ? (
                          <img
                            src={t.thumb}
                            alt=""
                            className="size-full object-cover"
                          />
                        ) : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{t.code}</span>
                        {t.ads > 1 ? (
                          <span className="block text-[10px] text-muted-foreground">
                            {t.ads} advertenties samengeteld
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{t.ads}</td>
                  <td className="text-right tabular-nums">{num(t.daysLive)}</td>
                  <td className="text-right tabular-nums">{eur(t.spend)}</td>
                  <td className="text-right tabular-nums">{t.leads}</td>
                  <td className="text-right tabular-nums">{eur(t.cpl)}</td>
                  <td className="text-right tabular-nums">{num(t.intakes)}</td>
                  <td className="text-right font-semibold tabular-nums">
                    {num(t.clients)}
                  </td>
                  <td className="text-right tabular-nums">
                    {eur(t.costPerClient)}
                  </td>
                  <td>
                    <Chip
                      tone={
                        t.live
                          ? 'border-positive/25 bg-positive-soft text-positive'
                          : undefined
                      }
                    >
                      {t.live ? 'Live' : 'Uit'}
                    </Chip>
                  </td>
                  <td className="whitespace-nowrap">
                    <Chip tone={VERDICT_TONE[t.verdict]}>{t.verdict}</Chip>
                    {t.lowCplFewClients ? (
                      <span className="ml-1">
                        <Chip
                          tone="border-warning/30 bg-warning-soft text-warning-strong"
                          title="Goedkope leads, maar relatief weinig klanten"
                        >
                          Lage CPL ≠ klanten
                        </Chip>
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ci.tested.length > 12 ? (
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ChevronDown className={cn('size-3.5', showAll && 'rotate-180')} />{' '}
            {showAll ? 'Minder tonen' : `Alle ${ci.tested.length} tonen`}
          </button>
        ) : null}
        <p className="mt-2 text-[11px] text-muted-foreground">
          Klik op een creative voor details. Oordeel: eerst op gewonnen klanten,
          dan op kosten per klant. Onder €{ci.settings.minSpend} spend of{' '}
          {ci.settings.minDays} dagen live: te weinig data of te vroeg. Geen
          klanten is pas een verliezer na 4 weken live. Klanten via het
          Meta-ad-ID van de lead.
        </p>
      </Section>
    </div>
  )
}

function CreativeDetail({
  t,
  ci,
  learnings,
  setPanel,
}: {
  t: Tested
  ci: Ci
  learnings: LearningRow[]
  setPanel: (p: Panel) => void
}) {
  const base = t.code.split(' (')[0] ?? t.code
  const lessons = learnings.filter(
    (l) =>
      l.creatives.includes(base) ||
      l.title.includes(base) ||
      (t.names[0] && l.title.includes(t.names[0])),
  )
  const similar = ci.tested.filter(
    (x) =>
      x.code !== t.code &&
      t.hook &&
      ((x.hook === t.hook && x.filmDay === t.filmDay) ||
        (x.body === t.body && x.filmDay === t.filmDay)),
  )
  const next = [
    ...(ci.items ?? [])
      .filter(
        (i) =>
          i.av === 'klaar' &&
          i.filmDay === t.filmDay &&
          t.hook &&
          (i.hook === t.hook || i.body === t.body),
      )
      .map((i) => ({ key: i.id, label: i.name, note: 'klaar, ongetest' })),
    ...(ci.combos ?? [])
      .filter((c) => c.filmDay === t.filmDay && c.hook === t.hook)
      .map((c) => ({
        key: c.hook + c.body,
        label: `${c.hook} ${c.body}`,
        note: 'nog te monteren',
      })),
  ]
  const variable = t.hook ? 'Body' : 'Anders'
  return (
    <>
      <div className="flex gap-3">
        <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-unknown-soft">
          {t.thumb ? (
            <img src={t.thumb} alt="" className="size-full object-cover" />
          ) : null}
        </div>
        <div className="min-w-0 space-y-1 text-sm">
          <p>
            <Chip tone={VERDICT_TONE[t.verdict]}>{t.verdict}</Chip>{' '}
            <AttributionChip t={t} />{' '}
            <Chip
              tone={
                t.live
                  ? 'border-positive/25 bg-positive-soft text-positive'
                  : undefined
              }
            >
              {t.live ? 'Live' : 'Uit'}
            </Chip>
          </p>
          <p className="text-xs text-muted-foreground">
            {t.filmDay ?? 'Filmdag N/B'} · hook {t.hook || 'N/B'} · body{' '}
            {t.body || 'N/B'} · live sinds {date(t.startedOn)}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {t.driveFileId ? (
              <a
                href={driveFile(t.driveFileId)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs hover:bg-muted"
              >
                <PlayCircle className="size-3.5" /> Bekijk video
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">
                Geen bevestigde Drive-video
              </span>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setPanel({
                  kind: 'testNew',
                  draft: {
                    titel: `Variant op ${base}: andere ${variable.toLowerCase()}`,
                    creative: base,
                    bestand: t.driveFileId ?? '',
                    variabele: variable,
                    hypothese: `${base} leverde ${t.clients ?? 'N/B'} klanten op. Met één andere ${variable.toLowerCase()} blijft de rest gelijk: levert dat evenveel of meer klanten op?`,
                    potentie: t.verdict === 'Winnaar' ? 'Hoog' : 'Midden',
                  },
                })
              }
            >
              <FlaskConical className="size-3.5" /> Voeg toe aan testplan
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setPanel({ kind: 'learning', l: null, creatives: t.code })
              }
            >
              <Lightbulb className="size-3.5" /> Sla learning op
            </Button>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1.5 text-center text-xs sm:grid-cols-6">
        {[
          ['Spend', eur(t.spend)],
          ['Leads', num(t.leads)],
          ['CPL', eur(t.cpl)],
          ['Intakes', num(t.intakes)],
          ['Klanten', num(t.clients)],
          ['€/klant', eur(t.costPerClient)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg bg-unknown-soft py-1.5">
            <p className="font-semibold tabular-nums">{v}</p>
            <p className="text-[10px] text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Lead → intake → klant per lead via het Meta-ad-ID, totaal over de
        looptijd ({num(t.daysLive)} dagen).
      </p>
      <div>
        <p className="mb-1 text-sm font-semibold">Per week</p>
        <CreativeWeeks t={t} />
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">
          Meta-advertenties ({t.ads})
        </p>
        <ul className="text-xs text-muted-foreground">
          {(t.metaAdIds ?? []).map((id) => (
            <li key={id}>Ad-ID {id}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Vergelijkbare creatives</p>
        {similar.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Geen andere creative met dezelfde hook of body op deze filmdag
            getest.
          </p>
        ) : (
          <ul className="space-y-1 text-xs">
            {similar.map((x) => (
              <li key={x.code}>
                <button
                  type="button"
                  className="hover:underline"
                  onClick={() => setPanel({ kind: 'creative', t: x })}
                >
                  {x.code}
                </button>{' '}
                · {num(x.clients)} klanten ·{' '}
                <Chip tone={VERDICT_TONE[x.verdict]}>{x.verdict}</Chip>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Mogelijke nieuwe tests</p>
        {next.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Geen ongetest materiaal met dezelfde hook of body.
          </p>
        ) : (
          <ul className="space-y-1 text-xs">
            {next.map((n) => (
              <li key={n.key}>
                <span className="font-medium">{n.label}</span>{' '}
                <span className="text-muted-foreground">· {n.note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Learnings</p>
        {lessons.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nog geen learning die naar deze creative verwijst.
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {lessons.map((l) => (
              <li key={l.id}>
                {l.title}{' '}
                <Chip tone={EVIDENCE_TONE[l.evidence ?? '']}>
                  {l.evidence ?? 'Onbewezen'}
                </Chip>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

// ── Backlog ──

const AV_LABEL = {
  klaar: 'Gemonteerd, klaar voor gebruik',
  ruw: 'Gefilmd, nog niet gemonteerd',
  getest: 'Getest',
} as const

function Backlog({
  ci,
  slug,
  klantId,
  status,
  setPanel,
}: {
  ci: Ci
  slug: string
  klantId: string | null
  status: {
    id: string
    fileId: string
    priority: string | null
    status: string | null
    note: string
  }[]
  setPanel: (p: Panel) => void
}) {
  const router = useRouter()
  const [view, setView] = useState<'klaar' | 'ruw' | 'combi' | 'apart'>('klaar')
  const [day, setDay] = useState<string | undefined>(undefined)
  const [pot, setPot] = useState<string | undefined>(undefined)
  const [msg, setMsg] = useState<string | null>(null)
  const byFile = useMemo(
    () => new Map(status.map((s) => [s.fileId, s])),
    [status],
  )
  const items = ci.items ?? []
  const set = aside(byFile)
  const visible = items.filter((i) => {
    const s = byFile.get(i.id)
    const parked = s && s.status && s.status !== 'Actief'
    if (view === 'apart') return Boolean(parked)
    if (parked || i.av === 'getest') return false
    if (view === 'klaar' && i.av !== 'klaar') return false
    if (view === 'ruw' && i.av !== 'ruw') return false
    if (day && i.filmDay !== day) return false
    if (pot && i.potential !== pot) return false
    return true
  })
  const rank = { Hoog: 0, Midden: 1, Laag: 2 } as Record<string, number>
  const prioOf = (i: Item) => byFile.get(i.id)?.priority ?? i.potential ?? null
  visible.sort(
    (a, b) =>
      (rank[prioOf(a) ?? ''] ?? 3) - (rank[prioOf(b) ?? ''] ?? 3) ||
      a.name.localeCompare(b.name, 'nl'),
  )
  const groups = new Map<string, Item[]>()
  for (const i of visible) {
    const g = `${i.filmDay} – ${i.folder ?? 'Overig'}`
    groups.set(g, [...(groups.get(g) ?? []), i])
  }
  const n = {
    klaar: items.filter((i) => i.av === 'klaar' && !set(i.id)).length,
    ruw: items.filter((i) => i.av === 'ruw' && !set(i.id)).length,
    combi: ci.combos?.length ?? 0,
    apart: items.filter((i) => set(i.id)).length,
  }
  const update = (
    i: Item,
    patch: {
      prioriteit?: 'Hoog' | 'Midden' | 'Laag' | null
      status?: BacklogState
    },
  ) => {
    if (!klantId) return
    setMsg(null)
    void setBacklogStatus({
      data: {
        klantId,
        fileId: i.id,
        bestand: `${i.filmDay} / ${i.name}`,
        ...patch,
      },
    })
      .then(async () => {
        setMsg(
          patch.status
            ? `${i.name}: ${patch.status.toLowerCase()}.`
            : `Prioriteit van ${i.name} aangepast.`,
        )
        await router.invalidate()
      })
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Mislukt.'),
      )
  }
  const editTask = (i: Item) => {
    setMsg(null)
    void createTaskFromAdvice({
      data: {
        slug,
        title: `Montage: ${i.name} (${i.filmDay})`,
        details: `Backlog-video klaarzetten voor de test.\n${i.why ?? ''}\nDrive: ${driveFile(i.id)}`,
        deadline: null,
      },
    })
      .then((r) =>
        setMsg(
          r.existing
            ? 'Deze montagetaak staat al open.'
            : 'Montagetaak aangemaakt in Taken.',
        ),
      )
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Mislukt.'),
      )
  }
  const comboTask = (c: NonNullable<Ci['combos']>[number]) => {
    setMsg(null)
    void createTaskFromAdvice({
      data: {
        slug,
        title: `Montage: ${c.hook} met ${c.body} (${c.filmDay})`,
        details: `${c.why}\nLosse clips staan in ${c.filmDay} / Hooks en bodies.`,
        deadline: null,
      },
    })
      .then((r) =>
        setMsg(
          r.existing
            ? 'Deze montagetaak staat al open.'
            : 'Montagetaak aangemaakt in Taken.',
        ),
      )
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Mislukt.'),
      )
  }
  const views: { k: typeof view; l: string }[] = [
    { k: 'klaar', l: `Klaar voor gebruik (${n.klaar})` },
    { k: 'combi', l: `Mogelijke combinaties (${n.combi})` },
    { k: 'ruw', l: `Losse clips (${n.ruw})` },
    { k: 'apart', l: `Verouderd / gearchiveerd (${n.apart})` },
  ]
  return (
    <Section
      title="Contentbacklog"
      icon={Layers}
      action={msg ? <span className="font-medium">{msg}</span> : null}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {views.map((v) => (
          <button
            key={v.k}
            type="button"
            onClick={() => setView(v.k)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-xs',
              view === v.k
                ? 'border-primary bg-sidebar text-primary'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {v.l}
          </button>
        ))}
        {view !== 'combi' && view !== 'apart' ? (
          <>
            <OptionSelect
              label="Filmdag"
              value={day}
              allLabel="Alle filmdagen"
              options={ci.filmDays.map((f) => ({
                value: f.name,
                label: f.name,
              }))}
              onChange={setDay}
            />
            {view === 'klaar' ? (
              <OptionSelect
                label="Kans"
                value={pot}
                allLabel="Elke kans"
                options={['Hoog', 'Midden', 'Laag'].map((v) => ({
                  value: v,
                  label: v,
                }))}
                onChange={setPot}
              />
            ) : null}
          </>
        ) : null}
      </div>
      {view === 'combi' ? (
        (ci.combos ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Geen winnende hook met een gefilmde, nog niet gemonteerde body.
          </p>
        ) : (
          <ul className="space-y-2">
            {(ci.combos ?? []).map((c) => (
              <li
                key={c.filmDay + c.hook + c.body}
                className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <Chip tone={POTENTIAL_TONE.Hoog}>Hoog</Chip>
                <span className="font-semibold">
                  {c.hook} {c.body}
                </span>
                <span className="text-xs text-muted-foreground">
                  {c.filmDay} · {c.availability}
                </span>
                <span className="w-full text-xs text-muted-foreground sm:w-auto sm:flex-1">
                  {c.why}
                </span>
                {klantId ? (
                  <span className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => comboTask(c)}
                    >
                      <Scissors className="size-3.5" /> Montagetaak
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPanel({
                          kind: 'testNew',
                          draft: {
                            titel: `Winnende hook ${c.hook} met ${c.body} (${c.filmDay})`,
                            creative: `${c.hook} ${c.body}`,
                            variabele: 'Body',
                            potentie: 'Hoog',
                            hypothese: `Hook ${c.hook} won met body B1. Met ${c.body} verandert alleen het verhaal: levert dat evenveel of meer klanten op?`,
                            waarom: c.why,
                          },
                        })
                      }
                    >
                      <FlaskConical className="size-3.5" /> Testplan
                    </Button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">Niets in deze selectie.</p>
      ) : (
        <div className="space-y-3">
          {[...groups.entries()].map(([g, list]) => (
            <div key={g}>
              <p className="mb-1 text-xs font-semibold">
                {g}{' '}
                <span className="font-normal text-muted-foreground">
                  · {list.length} video{list.length === 1 ? '' : "'s"}
                </span>
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-xs [&_td]:pr-3">
                  <tbody>
                    {list.map((i) => {
                      const s = byFile.get(i.id)
                      return (
                        <tr key={i.id} className="border-t align-top">
                          <td className="w-44 py-1.5 font-medium">
                            <a
                              href={driveFile(i.id)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              {i.name}{' '}
                              <ExternalLink className="size-3 text-muted-foreground" />
                            </a>
                            <span className="block text-[10px] text-muted-foreground">
                              {i.hook ? `hook ${i.hook}` : ''}
                              {i.hook && i.body ? ' · ' : ''}
                              {i.body ? `body ${i.body}` : ''}
                              {!i.hook && !i.body
                                ? i.kind === 'onetake'
                                  ? 'one take'
                                  : 'video'
                                : ''}
                            </span>
                          </td>
                          <td className="w-40 py-1.5 text-muted-foreground">
                            {s?.status && s.status !== 'Actief'
                              ? s.status
                              : AV_LABEL[i.av]}
                          </td>
                          <td className="py-1.5">
                            {i.potential ? (
                              <Chip tone={POTENTIAL_TONE[i.potential]}>
                                {i.potential}
                              </Chip>
                            ) : (
                              <span className="text-muted-foreground">N/B</span>
                            )}
                            <span className="ml-1.5 text-muted-foreground">
                              {i.why ??
                                (i.av === 'ruw'
                                  ? 'Losse clip: eerst monteren.'
                                  : '')}
                            </span>
                          </td>
                          {klantId ? (
                            <td className="w-[300px] py-1">
                              <span className="flex flex-wrap items-center justify-end gap-1">
                                <OptionSelect
                                  label="Prioriteit"
                                  value={s?.priority ?? undefined}
                                  allLabel="Prioriteit"
                                  options={['Hoog', 'Midden', 'Laag'].map(
                                    (v) => ({
                                      value: v,
                                      label: `Prio ${v.toLowerCase()}`,
                                    }),
                                  )}
                                  onChange={(v) =>
                                    update(i, {
                                      prioriteit:
                                        v === 'Hoog' ||
                                        v === 'Midden' ||
                                        v === 'Laag'
                                          ? v
                                          : null,
                                    })
                                  }
                                  className="h-7 w-28 text-xs"
                                />
                                {i.av === 'klaar' && view !== 'apart' ? (
                                  <button
                                    type="button"
                                    title="Zet in testplan"
                                    className="rounded-md border p-1 hover:bg-muted"
                                    onClick={() =>
                                      setPanel({
                                        kind: 'testNew',
                                        draft: {
                                          titel: `${i.name} (${i.filmDay}) testen`,
                                          creative: i.name,
                                          bestand: i.id,
                                          potentie: i.potential,
                                          waarom: i.why,
                                          variabele: i.why?.startsWith(
                                            'Zelfde hook',
                                          )
                                            ? 'Body'
                                            : i.why?.startsWith('Zelfde body')
                                              ? 'Hook'
                                              : undefined,
                                        },
                                      })
                                    }
                                  >
                                    <FlaskConical className="size-3.5" />
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  title="Maak montagetaak"
                                  className="rounded-md border p-1 hover:bg-muted"
                                  onClick={() => editTask(i)}
                                >
                                  <Scissors className="size-3.5" />
                                </button>
                                {view === 'apart' ? (
                                  <button
                                    type="button"
                                    title="Terug naar backlog"
                                    className="rounded-md border px-1.5 py-1 hover:bg-muted"
                                    onClick={() =>
                                      update(i, { status: 'Actief' })
                                    }
                                  >
                                    Terugzetten
                                  </button>
                                ) : (
                                  <OptionSelect
                                    label="Apart zetten"
                                    value={undefined}
                                    allLabel="Apart zetten"
                                    options={[
                                      'Verouderd aanbod',
                                      'Nieuwe opname nodig',
                                      'Gearchiveerd',
                                    ].map((v) => ({ value: v, label: v }))}
                                    onChange={(v) => {
                                      if (
                                        v === 'Verouderd aanbod' ||
                                        v === 'Nieuwe opname nodig' ||
                                        v === 'Gearchiveerd'
                                      )
                                        update(i, { status: v })
                                    }}
                                    className="h-7 w-32 text-xs"
                                  />
                                )}
                              </span>
                            </td>
                          ) : null}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">
        Klaar voor gebruik: gemonteerde video&apos;s die nog in geen advertentie
        zaten. Losse clips en mogelijke combinaties tellen niet mee in de
        backlog, om dubbeltellen te voorkomen. Kans is een inschatting: hoog =
        zelfde hook of body als een winnaar met één andere variabele.
      </p>
    </Section>
  )
}

/** Whether a file was put aside (outdated, needs a reshoot, archived). */
function aside(byFile: Map<string, { status: string | null }>) {
  return (id: string) => {
    const s = byFile.get(id)?.status
    return Boolean(s && s !== 'Actief')
  }
}

// ── Test plan ──

function TestPlan({
  tests,
  setPanel,
  canEdit,
}: {
  tests: TestRow[]
  setPanel: (p: Panel) => void
  canEdit: boolean
}) {
  const open = tests
    .filter((t) => !CLOSED_TEST.test(t.status ?? ''))
    .sort((a, b) => (a.start ?? '9').localeCompare(b.start ?? '9'))
  const done = tests.filter((t) => CLOSED_TEST.test(t.status ?? ''))
  const row = (t: TestRow) => (
    <tr
      className="cursor-pointer border-t align-top hover:bg-muted/50"
      onClick={() => setPanel({ kind: 'test', t })}
    >
      <td className="py-1.5 whitespace-nowrap">{date(t.start)}</td>
      <td className="py-1.5">
        <span className="font-medium">{t.title}</span>
        <span className="block text-muted-foreground">{t.hypothesis}</span>
      </td>
      <td className="py-1.5">{t.variable ?? 'N/B'}</td>
      <td className="py-1.5">
        {t.potential ? (
          <Chip tone={POTENTIAL_TONE[t.potential]}>{t.potential}</Chip>
        ) : (
          'N/B'
        )}
      </td>
      <td className="py-1.5">{t.priority ?? 'N/B'}</td>
      <td className="py-1.5 text-right tabular-nums">
        {t.budget === null ? 'N/B' : `€${t.budget}`}
      </td>
      <td className="py-1.5">{t.owner || 'N/B'}</td>
      <td className="py-1.5 whitespace-nowrap">{date(t.evaluationDate)}</td>
      <td className="py-1.5">
        <Chip>{t.status ?? 'N/B'}</Chip>
      </td>
    </tr>
  )
  const head = (
    <thead className="text-left whitespace-nowrap text-muted-foreground">
      <tr>
        <th className="py-1">Week van</th>
        <th className="py-1">Test en hypothese</th>
        <th className="py-1">Variabele</th>
        <th className="py-1">Potentie</th>
        <th className="py-1">Prio</th>
        <th className="py-1 text-right">Budget</th>
        <th className="py-1">Verantwoordelijk</th>
        <th className="py-1">Evaluatie</th>
        <th className="py-1">Status</th>
      </tr>
    </thead>
  )
  return (
    <Section
      title="Testplan (komende 3–4 weken)"
      icon={FlaskConical}
      action={
        canEdit ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPanel({ kind: 'testNew' })}
          >
            <Plus className="size-3.5" /> Nieuwe test
          </Button>
        ) : null
      }
    >
      {open.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nog geen tests gepland. Voeg ze toe vanuit de backlog, een creative of
          met &quot;Nieuwe test&quot;.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-xs [&_td]:pr-3 [&_th]:pr-3">
            {head}
            <tbody>
              {open.map((t) => (
                <Fragment key={t.id}>{row(t)}</Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {done.length ? (
        <>
          <p className="mt-4 mb-1 text-sm font-semibold">Afgerond</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-xs [&_td]:pr-3 [&_th]:pr-3">
              {head}
              <tbody>
                {done.map((t) => (
                  <Fragment key={t.id}>{row(t)}</Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Niets gaat automatisch live in Meta. Een afgeronde test vraagt om
        uitkomst, data en learning; die learning komt in Learnings.
      </p>
    </Section>
  )
}

function TestDetail({
  t,
  slug,
  klantId,
  today,
  setPanel,
}: {
  t: TestRow
  slug: string
  klantId: string
  today: string
  setPanel: (p: Panel) => void
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<string | null>(null)
  const closed = CLOSED_TEST.test(t.status ?? '')
  const status = (s: keyof typeof TEST_STATUS) =>
    void setTestStatus({ data: { id: t.id, status: s } })
      .then(async () => {
        // Approval is the go-ahead: the work and the evaluation become tasks for the team.
        if (s === 'Goedgekeurd') {
          await createTaskFromAdvice({
            data: {
              slug,
              title: `Test klaarzetten: ${t.title}`.slice(0, 200),
              details: `${t.hypothesis}\nVariabele: ${t.variable ?? 'N/B'} · creative: ${t.creative || 'N/B'}\nNiets gaat automatisch live in Meta.`,
              deadline: t.start?.slice(0, 10) ?? null,
            },
          })
          await createTaskFromAdvice({
            data: {
              slug,
              title: `Test evalueren: ${t.title}`.slice(0, 200),
              details: `Evaluatiecriterium: ${t.criterion || 'N/B'}\nRond af in Content & Scripts › Testplan; de learning wordt opgeslagen.`,
              deadline: t.evaluationDate?.slice(0, 10) ?? null,
            },
          })
        }
        setMsg(
          s === 'Goedgekeurd'
            ? 'Goedgekeurd: taken voor klaarzetten en evalueren staan in Taken.'
            : `Status: ${s}.`,
        )
        await router.invalidate()
      })
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Mislukt.'),
      )
  const task = () =>
    void createTaskFromAdvice({
      data: {
        slug,
        title: `Test: ${t.title}`.slice(0, 200),
        details: `${t.hypothesis}\nVariabele: ${t.variable ?? 'N/B'}\nEvaluatie: ${date(t.evaluationDate)} · ${t.criterion}`,
        deadline: t.start?.slice(0, 10) ?? null,
      },
    })
      .then((r) =>
        setMsg(
          r.existing ? 'Deze taak staat al open.' : 'Taak aangemaakt in Taken.',
        ),
      )
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Mislukt.'),
      )
  return (
    <>
      {closed ? (
        <div className="rounded-xl border bg-unknown-soft p-3 text-sm">
          <p className="font-semibold">
            Uitkomst{' '}
            {t.confirmed ? `· hypothese bevestigd: ${t.confirmed}` : ''}
          </p>
          <p className="mt-1 text-xs whitespace-pre-wrap">
            {t.outcome || 'N/B'}
          </p>
          {t.learning ? (
            <p className="mt-1 text-xs">Learning: {t.learning}</p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <OptionSelect
            label="Status"
            value={t.status ?? undefined}
            options={Object.keys(TEST_STATUS)
              .filter((s) => s !== 'Afgerond')
              .map((s) => ({ value: s, label: s }))}
            onChange={(v) => {
              if (v && v in TEST_STATUS) status(v as keyof typeof TEST_STATUS)
            }}
          />
          <Button size="sm" onClick={() => setPanel({ kind: 'evaluate', t })}>
            <CheckCircle2 className="size-3.5" /> Evalueren en afronden
          </Button>
          <Button size="sm" variant="outline" onClick={task}>
            <ListPlus className="size-3.5" /> Maak taak
          </Button>
          {msg ? <span className="text-xs font-medium">{msg}</span> : null}
        </div>
      )}
      <TestForm klantId={klantId} test={t} today={today} />
    </>
  )
}

// ── Scripts ──

function Scripts({
  scripts,
  setPanel,
  canEdit,
}: {
  scripts: ScriptRow[]
  setPanel: (p: Panel) => void
  canEdit: boolean
}) {
  const [status, setStatus] = useState<string | undefined>(undefined)
  const list = scripts.filter((s) =>
    status ? s.status === status : s.status !== 'Gearchiveerd',
  )
  return (
    <Section
      title="Scriptbibliotheek"
      icon={FileText}
      action={
        <>
          <OptionSelect
            label="Status"
            value={status}
            allLabel="Alle (zonder archief)"
            options={Object.keys(SCRIPT_STATUS).map((s) => ({
              value: s,
              label: s,
            }))}
            onChange={setStatus}
            className="h-8 w-44"
          />
          {canEdit ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPanel({ kind: 'scriptEdit', s: null })}
            >
              <Plus className="size-3.5" /> Nieuw script
            </Button>
          ) : null}
        </>
      }
    >
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Geen scripts in deze selectie.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-xs [&_td]:pr-3 [&_th]:pr-3">
            <thead className="text-left whitespace-nowrap text-muted-foreground">
              <tr>
                <th className="py-1">Script</th>
                <th className="py-1">Angle</th>
                <th className="py-1">Aanbod</th>
                <th className="py-1">Filmdag</th>
                <th className="py-1">Versie</th>
                <th className="py-1">Auteur</th>
                <th className="py-1">Aangemaakt</th>
                <th className="py-1">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr
                  key={s.id}
                  className="cursor-pointer border-t align-top hover:bg-muted/50"
                  onClick={() => setPanel({ kind: 'script', s })}
                >
                  <td className="py-1.5">
                    <span className="font-medium">{s.title}</span>
                    <span className="line-clamp-1 block text-muted-foreground">
                      {s.hook}
                    </span>
                  </td>
                  <td className="py-1.5">{s.angle || 'N/B'}</td>
                  <td className="py-1.5">{s.offer || 'N/B'}</td>
                  <td className="py-1.5">{s.filmdag ?? 'N/B'}</td>
                  <td className="py-1.5">v{s.version ?? 1}</td>
                  <td className="py-1.5">{s.author || 'N/B'}</td>
                  <td className="py-1.5 whitespace-nowrap">
                    {date(s.created)}
                  </td>
                  <td className="py-1.5">
                    <Chip>{s.status ?? 'N/B'}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Levenscyclus: Concept → Goedgekeurd → Filmdag gepland → Gefilmd → In
        montage → Gemonteerd → Live → Geëvalueerd → Gearchiveerd. Elke
        tekstwijziging is een nieuwe versie; oude versies blijven bewaard.
      </p>
    </Section>
  )
}

function ScriptDetail({
  s,
  slug,
  setPanel,
}: {
  s: ScriptRow
  slug: string
  setPanel: (p: Panel) => void
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<string | null>(null)
  const done = (m: string) => async () => {
    setMsg(m)
    await router.invalidate()
  }
  const fail = (e: unknown) =>
    setMsg(e instanceof Error ? e.message : 'Mislukt.')
  const status = (st: keyof typeof SCRIPT_STATUS) =>
    void setScriptStatus({ data: { id: s.id, status: st } })
      .then(done(`Status: ${st}.`))
      .catch(fail)
  const exportTxt = () => {
    const text = [
      `${s.title} (v${s.version ?? 1})`,
      `Status: ${s.status ?? 'N/B'}`,
      `Angle: ${s.angle || 'N/B'}`,
      `Aanbod: ${s.offer || 'N/B'}`,
      `Doelgroep: ${s.audience || 'N/B'}`,
      `CTA: ${s.cta || 'N/B'}`,
      s.hypothesis ? `Hypothese: ${s.hypothesis}` : '',
      '',
      s.script,
    ]
      .filter((x) => x !== '')
      .join('\n')
    const url = URL.createObjectURL(
      new Blob([text], { type: 'text/plain;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = `${s.title.replace(/[^\w\- ]+/g, '').trim() || 'script'}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip>{s.status ?? 'N/B'}</Chip>
        <span className="text-xs text-muted-foreground">
          v{s.version ?? 1} · {s.author || 'auteur N/B'} ·{' '}
          {s.filmdag ?? 'geen filmdag'}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setPanel({ kind: 'scriptEdit', s })}
        >
          <Pencil className="size-3.5" /> Bewerken
        </Button>
        {s.status !== 'Goedgekeurd' ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => status('Goedgekeurd')}
          >
            <CheckCircle2 className="size-3.5" /> Goedkeuren
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void duplicateScript({ data: { id: s.id } })
              .then(done('Kopie gemaakt als concept.'))
              .catch(fail)
          }
        >
          <Copy className="size-3.5" /> Dupliceren
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setPanel({
              kind: 'testNew',
              draft: {
                titel: `Script testen: ${s.title}`,
                creative: s.title,
                hypothese: s.hypothesis,
                variabele: 'Angle',
              },
            })
          }
        >
          <FlaskConical className="size-3.5" /> Testplan
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void createTaskFromAdvice({
              data: {
                slug,
                title: `Script: ${s.title}`.slice(0, 200),
                details: `Status ${s.status ?? 'N/B'} · ${s.filmdag ?? 'geen filmdag'}`,
                deadline: null,
              },
            })
              .then((r) =>
                setMsg(
                  r.existing ? 'Deze taak staat al open.' : 'Taak aangemaakt.',
                ),
              )
              .catch(fail)
          }
        >
          <ListPlus className="size-3.5" /> Taak
        </Button>
        <Button size="sm" variant="outline" onClick={exportTxt}>
          <Download className="size-3.5" /> Exporteren
        </Button>
        {s.status !== 'Gearchiveerd' ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => status('Gearchiveerd')}
          >
            <Archive className="size-3.5" /> Archiveren
          </Button>
        ) : null}
        {s.driveLink ? (
          <a
            href={s.driveLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border px-2 text-xs hover:bg-muted"
          >
            Bron <ExternalLink className="size-3" />
          </a>
        ) : null}
      </div>
      {msg ? <p className="text-xs font-medium">{msg}</p> : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
        <dt className="text-muted-foreground">Angle</dt>
        <dd>{s.angle || 'N/B'}</dd>
        <dt className="text-muted-foreground">Aanbod</dt>
        <dd>{s.offer || 'N/B'}</dd>
        <dt className="text-muted-foreground">Doelgroep</dt>
        <dd>{s.audience || 'N/B'}</dd>
        <dt className="text-muted-foreground">CTA</dt>
        <dd>{s.cta || 'N/B'}</dd>
        <dt className="text-muted-foreground">Hypothese</dt>
        <dd>{s.hypothesis || 'N/B'}</dd>
        <dt className="text-muted-foreground">Performance</dt>
        <dd>
          Volgt in fase 3: koppeling van de gebruikte scriptversie aan de
          advertenties.
        </dd>
      </dl>
      <pre className="max-h-[50vh] overflow-auto rounded-xl border bg-unknown-soft/50 p-3 font-sans text-xs whitespace-pre-wrap">
        {s.script || '(geen tekst)'}
      </pre>
      <div>
        <p className="mb-1 text-sm font-semibold">Versiegeschiedenis</p>
        <ScriptVersions scriptId={s.id} />
      </div>
    </>
  )
}

// ── Learnings ──

function Learnings({
  learnings,
  setPanel,
  canEdit,
}: {
  learnings: LearningRow[]
  setPanel: (p: Panel) => void
  canEdit: boolean
}) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Section
      title="Learnings"
      icon={Lightbulb}
      action={
        canEdit ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPanel({ kind: 'learning', l: null })}
          >
            <Plus className="size-3.5" /> Nieuwe learning
          </Button>
        ) : null
      }
    >
      {learnings.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nog geen learnings voor deze klant.
        </p>
      ) : (
        <ul className="space-y-2">
          {learnings.map((l) => (
            <li key={l.id} className="rounded-xl border px-3 py-2 text-sm">
              <div className="flex items-start gap-2">
                <Chip tone={EVIDENCE_TONE[l.evidence ?? '']}>
                  {l.evidence ?? 'Onbewezen'}
                </Chip>
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => setOpen(open === l.id ? null : l.id)}
                >
                  <span className="block font-medium">{l.title}</span>
                  <span
                    className={cn(
                      'block text-xs text-muted-foreground',
                      open === l.id ? 'whitespace-pre-wrap' : 'line-clamp-2',
                    )}
                  >
                    {l.text}
                  </span>
                </button>
                <span className="shrink-0 text-right text-[11px] text-muted-foreground">
                  {date(l.created)}
                  {l.lastEvaluation ? (
                    <span className="block">
                      geëvalueerd {date(l.lastEvaluation)}
                    </span>
                  ) : null}
                </span>
                {canEdit ? (
                  <button
                    type="button"
                    title="Bewerken"
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                    onClick={() => setPanel({ kind: 'learning', l })}
                  >
                    <Pencil className="size-3.5" />
                  </button>
                ) : null}
              </div>
              {open === l.id ? (
                <div className="mt-2 space-y-1 text-xs">
                  {l.creatives ? (
                    <p>
                      <span className="text-muted-foreground">Creatives:</span>{' '}
                      {l.creatives}
                    </p>
                  ) : null}
                  {l.relevance ? (
                    <p>
                      <span className="text-muted-foreground">Relevantie:</span>{' '}
                      {l.relevance}
                    </p>
                  ) : null}
                  {l.history ? (
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      {l.history}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        Bewijslabels: bevestigd, aannemelijk, voorlopig, onbewezen, weerlegd.
        Een wijziging bewaart de vorige conclusie in de historie.
      </p>
    </Section>
  )
}
