import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { definePage, guardRoute, pageHead } from '@softr/sdk'
import { useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  FileText,
  Layers,
  Users,
} from 'lucide-react'
import { Skeleton } from '#/components/ui/skeleton.tsx'
import { Button } from '#/components/ui/button.tsx'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '#/components/ui/sheet.tsx'
import { cn } from '#/lib/utils.ts'
import { loadContentOverview } from '#/server/content-intel.ts'
import type { ContentRow } from '#/server/content-intel.ts'

/**
 * Content Intelligence: the content state of every client, so the media buyer sees at a glance where a
 * film day is needed, where the backlog should be tested first and where data is missing. A click opens
 * a preview; from there the full Content & Scripts dashboard of the client.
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

const STATUS = {
  filmdag: 'Nieuwe filmdag nodig',
  backlog: 'Eerst backlog testen',
  voldoende: 'Voldoende content',
  data: 'Onvoldoende data',
} as const
type StatusKey = keyof typeof STATUS

const statusOf = (r: ContentRow): StatusKey => {
  if (!r.hasData || r.advice === 'Onvoldoende data') return 'data'
  if (
    r.advice === 'Nieuwe filmdag plannen' ||
    r.advice === 'Nieuwe content maken'
  )
    return 'filmdag'
  if (r.advice === 'Voldoende content') return 'voldoende'
  return 'backlog'
}
const TONE: Record<StatusKey, string> = {
  filmdag: 'border-destructive/25 bg-destructive-soft text-destructive',
  backlog: 'border-warning/30 bg-warning-soft text-warning-strong',
  voldoende: 'border-positive/25 bg-positive-soft text-positive',
  data: 'border-border bg-unknown-soft text-muted-foreground',
}

type Search = { status?: StatusKey; type?: string; archief?: boolean }

export const Route = createFileRoute('/_app/content-scripts/')({
  validateSearch: (s: Record<string, unknown>): Search => ({
    status:
      typeof s.status === 'string' && s.status in STATUS
        ? (s.status as StatusKey)
        : undefined,
    type: typeof s.type === 'string' ? s.type : undefined,
    archief: s.archief === true ? true : undefined,
  }),
  beforeLoad: guardRoute(pageSettings, { forbidden: '/vandaag' }),
  head: pageHead(pageSettings),
  loader: () => loadContentOverview(),
  pendingComponent: () => (
    <div className="space-y-3">
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  ),
  component: ContentOverview,
})

const num = (v: number | null) =>
  v === null ? 'N/B' : v.toLocaleString('nl-NL')
const date = (v: string | null) =>
  v ? v.split('-').reverse().join('-') : 'N/B'

function ContentOverview() {
  const rows = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [preview, setPreview] = useState<ContentRow | null>(null)
  const set = (patch: Search) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }) })
  const active = rows.filter(
    (r) => search.archief === true || r.status !== 'Gestopt',
  )
  const shown = active.filter(
    (r) =>
      (!search.status || statusOf(r) === search.status) &&
      (!search.type || r.type === search.type),
  )
  const types = [
    ...new Set(rows.map((r) => r.type).filter((t): t is string => !!t)),
  ].sort()
  const cards: {
    key: StatusKey | 'planned' | 'scripts'
    label: string
    value: number
    icon: React.ComponentType<{ className?: string }>
    tone: string
  }[] = [
    {
      key: 'filmdag',
      label: 'Nieuwe filmdag nodig',
      value: active.filter((r) => statusOf(r) === 'filmdag').length,
      icon: Clapperboard,
      tone: 'text-destructive',
    },
    {
      key: 'backlog',
      label: 'Eerst backlog testen',
      value: active.filter((r) => statusOf(r) === 'backlog').length,
      icon: Layers,
      tone: 'text-warning-strong',
    },
    {
      key: 'voldoende',
      label: 'Voldoende content',
      value: active.filter((r) => statusOf(r) === 'voldoende').length,
      icon: CheckCircle2,
      tone: 'text-positive',
    },
    {
      key: 'data',
      label: 'Onvoldoende data',
      value: active.filter((r) => statusOf(r) === 'data').length,
      icon: AlertTriangle,
      tone: 'text-muted-foreground',
    },
    {
      key: 'planned',
      label: 'Geplande filmdagen',
      value: active.reduce((t, r) => t + r.plannedFilmDays, 0),
      icon: CalendarClock,
      tone: 'text-ai',
    },
    {
      key: 'scripts',
      label: 'Openstaande scripts',
      value: active.reduce((t, r) => t + r.openScripts, 0),
      icon: FileText,
      tone: 'text-ai',
    },
  ]
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Content &amp; Scripts
        </h1>
        <p className="text-sm text-muted-foreground">
          Waar is contentactie nodig? Advies per klant uit de geteste
          advertenties, de video&apos;s in Drive en de filmdagen. Urgentste
          klanten eerst.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => {
          const filter = c.key in STATUS ? (c.key as StatusKey) : undefined
          return (
            <button
              key={c.key}
              type="button"
              disabled={!filter}
              onClick={() =>
                set({ status: search.status === filter ? undefined : filter })
              }
              className={cn(
                'min-w-0 rounded-xl border bg-card px-3 py-2.5 text-left',
                filter && 'hover:border-ai/50',
                filter &&
                  search.status === filter &&
                  'border-ai ring-1 ring-ai/40',
              )}
            >
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <c.icon className={cn('size-3.5', c.tone)} />
                <span className="truncate">{c.label}</span>
              </p>
              <p className="text-2xl font-semibold tabular-nums">{c.value}</p>
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <OptionSelect
          label="Type studio"
          value={search.type}
          allLabel="Alle typen"
          options={types.map((t) => ({ value: t, label: t }))}
          onChange={(v) => set({ type: v })}
        />
        <Button
          size="sm"
          variant={search.archief ? 'default' : 'outline'}
          onClick={() => set({ archief: search.archief ? undefined : true })}
        >
          {search.archief
            ? 'Gearchiveerde klanten zichtbaar'
            : 'Toon gearchiveerde klanten'}
        </Button>
        {search.status ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => set({ status: undefined })}
          >
            Filter wissen ({STATUS[search.status]})
          </Button>
        ) : null}
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[980px] text-xs">
          <thead className="text-left whitespace-nowrap text-muted-foreground">
            <tr className="border-b">
              <th className="px-3 py-2">Klant</th>
              <th className="px-2 py-2">Laatste filmdag</th>
              <th className="px-2 py-2 text-right">Video&apos;s in Drive</th>
              <th className="px-2 py-2 text-right">Getest</th>
              <th className="px-2 py-2 text-right">Ongetest</th>
              <th className="px-2 py-2 text-right">Winnaars</th>
              <th className="px-2 py-2">Contentadvies</th>
              <th className="px-2 py-2">Eerstvolgende actie</th>
              <th className="px-2 py-2">Prioriteit</th>
              <th className="px-3 py-2 text-right">Scripts open</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const st = statusOf(r)
              return (
                <tr
                  key={r.slug}
                  className="cursor-pointer border-b last:border-0 hover:bg-muted/50"
                  onClick={() => setPreview(r)}
                >
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sidebar text-[10px] font-bold text-primary">
                        {r.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {r.name}
                        </span>
                        <span className="block text-[10px] text-muted-foreground">
                          {r.type ?? 'Type N/B'} ·{' '}
                          {r.mediaBuyer ?? 'Media buyer: niet toegewezen'}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    {date(r.lastFilmDay)}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    {num(r.filmed)}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    {num(r.tested)}
                  </td>
                  <td
                    className="px-2 py-2 text-right tabular-nums"
                    title={
                      r.backlogUpper
                        ? 'Bovengrens: koppeling video ↔ advertentie niet bevestigd'
                        : undefined
                    }
                  >
                    {r.backlog === null
                      ? 'N/B'
                      : `${r.backlogUpper ? '≤' : ''}${r.backlog}`}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    {num(r.winners)}
                  </td>
                  <td className="px-2 py-2">
                    <span
                      className={cn(
                        'inline-block rounded-lg border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
                        TONE[st],
                      )}
                    >
                      {r.advice ?? STATUS.data}
                    </span>
                  </td>
                  <td className="max-w-64 px-2 py-2">
                    <span className="line-clamp-2">
                      {r.nextAction ??
                        (r.hasData
                          ? '–'
                          : 'Klant opnieuw inlezen vanuit FITLY OS')}
                    </span>
                  </td>
                  <td className="px-2 py-2 capitalize">{r.urgency ?? 'N/B'}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {r.openScripts}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Klanten zonder recente export uit FITLY OS staan op &quot;Onvoldoende
        data&quot;. &quot;≤&quot; betekent een bovengrens: zolang de koppeling
        tussen video&apos;s en advertenties niet bevestigd is, kan een deel van
        de video&apos;s al gebruikt zijn.
      </p>

      <Sheet
        open={preview !== null}
        onOpenChange={(o) => (o ? null : setPreview(null))}
      >
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-[520px]">
          {preview ? (
            <>
              <SheetHeader>
                <SheetTitle>{preview.name}</SheetTitle>
              </SheetHeader>
              <div className="space-y-3 px-4 pb-6 text-sm">
                <span
                  className={cn(
                    'inline-block rounded-lg border px-2 py-0.5 text-xs font-medium',
                    TONE[statusOf(preview)],
                  )}
                >
                  {preview.advice ?? STATUS.data}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['Video’s in Drive', num(preview.filmed)],
                    ['Getest', num(preview.tested)],
                    [
                      'Ongetest',
                      preview.backlog === null
                        ? 'N/B'
                        : `${preview.backlogUpper ? '≤' : ''}${preview.backlog}`,
                    ],
                    ['Winnaars', num(preview.winners)],
                    ['Laatste filmdag', date(preview.lastFilmDay)],
                    ['Scripts open', String(preview.openScripts)],
                  ].map(([l, v]) => (
                    <div key={l} className="rounded-lg border px-3 py-2">
                      <p className="text-[11px] text-muted-foreground">{l}</p>
                      <p className="font-semibold tabular-nums">{v}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    Eerstvolgende actie
                  </p>
                  <p>{preview.nextAction ?? 'N/B'}</p>
                </div>
                <Button
                  nativeButton={false}
                  render={
                    <Link
                      to="/content-scripts/$slug"
                      params={{ slug: preview.slug }}
                    />
                  }
                >
                  <Users className="size-4" /> Open volledig contentdashboard
                </Button>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}
