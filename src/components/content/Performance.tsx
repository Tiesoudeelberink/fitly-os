'use client'

import { useState } from 'react'
import { PlayCircle, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  CELL_TONE,
  date,
  driveFile,
  eur,
  num,
} from '@/components/content/content-types'
import type { Ci, Tested } from '@/components/content/content-types'

/**
 * Creative performance (Content & Scripts phase 3): the Hall of Fame, the hook × body testing matrix and a
 * creative's weeks. Figures come from the FITLY OS export: Meta per ad per day, GHL per lead through the
 * Meta ad ID, clients counted in the week the lead came in.
 */

/** The three creatives with the most won clients (winners first), as video cards. */
export function HallOfFame({
  ci,
  onOpen,
}: {
  ci: Ci
  onOpen: (t: Tested) => void
}) {
  const top = ci.tested
    .filter(
      (t) =>
        (t.verdict === 'Winnaar' || t.verdict === 'Potentiële winnaar') &&
        (t.clients ?? 0) > 0,
    )
    .slice(0, 3)
  if (top.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Nog geen creative met gewonnen klanten boven de testdrempel.
      </p>
    )
  const medal = ['1', '2', '3']
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {top.map((t, i) => (
        <button
          key={t.code}
          type="button"
          onClick={() => onOpen(t)}
          className={cn(
            'overflow-hidden rounded-2xl border bg-card text-left hover:border-ai/50',
            i === 0 && 'border-primary/60',
          )}
        >
          <div className="relative aspect-video bg-unknown-soft">
            {t.thumb ? (
              <img src={t.thumb} alt="" className="size-full object-cover" />
            ) : null}
            <span
              className={cn(
                'absolute top-2 left-2 flex size-7 items-center justify-center rounded-full text-sm font-bold',
                i === 0
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-foreground',
              )}
            >
              {medal[i]}
            </span>
          </div>
          <div className="space-y-0.5 p-3">
            <p className="flex items-center gap-1.5 font-semibold">
              <Trophy className="size-3.5 text-ai" /> {t.code}
            </p>
            <p className="text-2xl font-bold tabular-nums">
              {num(t.clients)}{' '}
              <span className="text-xs font-normal text-muted-foreground">
                klanten
              </span>
            </p>
            <p className="text-xs text-muted-foreground">
              {eur(t.costPerClient)} per klant · {eur(t.spend)} spend ·{' '}
              {t.leads} leads
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t.verdict} · live sinds {date(t.startedOn)}
            </p>
          </div>
        </button>
      ))}
    </div>
  )
}

type CellInfo = {
  filmDay: string
  hook: string
  body: string
  status: string
  tested: Tested | null
}

/**
 * Hooks down, bodies across, per film day. A tested cell opens the creative; another cell shows whether the
 * video exists (edited, only as separate clips, or not filmed).
 */
export function TestingMatrix({
  ci,
  onOpen,
  onPick,
}: {
  ci: Ci
  onOpen: (t: Tested) => void
  onPick: (c: CellInfo) => void
}) {
  const days = ci.components ?? []
  const [day, setDay] = useState(days[0]?.filmDay ?? '')
  const comp = days.find((c) => c.filmDay === day) ?? days[0]
  if (!comp)
    return (
      <p className="text-sm text-muted-foreground">
        Geen hooks en bodies gevonden in de Drive-bestanden.
      </p>
    )
  const testedOf = (h: string, b: string) =>
    ci.tested.find(
      (t) => t.filmDay === comp.filmDay && t.hook === h && t.body === b,
    ) ?? null
  const legend = [
    'Winnaar',
    'Potentiële winnaar',
    'Te weinig data',
    'Gemonteerd, ongetest',
    'Montage mogelijk',
    'Nieuwe opname nodig',
  ]
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {days.map((c) => (
          <button
            key={c.filmDay}
            type="button"
            onClick={() => setDay(c.filmDay)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-xs',
              c.filmDay === comp.filmDay
                ? 'border-primary bg-sidebar text-primary'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {c.filmDay}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="text-xs">
          <thead>
            <tr>
              <th className="pr-2 text-left font-medium text-muted-foreground">
                Hook \ body
              </th>
              {comp.bodies.map((b) => (
                <th key={b} className="px-1 pb-1 font-semibold">
                  Body {b.slice(1)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {comp.matrix.map((r) => (
              <tr key={r.hook}>
                <th className="pr-2 text-left font-semibold">{r.hook}</th>
                {r.cells.map((c) => {
                  const t = testedOf(r.hook, c.body)
                  return (
                    <td key={c.body} className="p-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          t
                            ? onOpen(t)
                            : onPick({
                                filmDay: comp.filmDay,
                                hook: r.hook,
                                body: c.body,
                                status: c.status,
                                tested: null,
                              })
                        }
                        className={cn(
                          'block w-36 rounded-md border px-2 py-1 text-left hover:ring-2 hover:ring-ai/30',
                          CELL_TONE[c.status] ?? '',
                        )}
                      >
                        <span className="block font-medium">{c.status}</span>
                        {t ? (
                          <span className="block text-[10px] opacity-80">
                            {num(t.clients)} klanten · {eur(t.costPerClient)}/kl
                          </span>
                        ) : null}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-1.5 text-[10px]">
        {legend.map((l) => (
          <span
            key={l}
            className={cn('rounded border px-1.5 py-0.5', CELL_TONE[l])}
          >
            {l}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Eén geteste combinatie bewijst een hook niet los: pas als dezelfde hook
        met meerdere bodies wint, is de hook zelf sterk. Verander bij voorkeur
        één variabele tegelijk.
      </p>
    </div>
  )
}

export type { CellInfo }

const RANGES = {
  '4': 'Laatste 4 weken',
  '8': 'Laatste 8 weken',
  all: 'Hele looptijd',
} as const

/** A creative's weeks: spend bars with leads, intakes and clients, and the totals of the chosen range. */
export function CreativeWeeks({ t }: { t: Tested }) {
  const [range, setRange] = useState<keyof typeof RANGES>('all')
  const weeks = t.weeks ?? null
  if (!weeks || weeks.length === 0)
    return (
      <p className="text-xs text-muted-foreground">
        Geen weekcijfers: N/B. Lees de klant opnieuw in vanuit FITLY OS.
      </p>
    )
  const shown = range === 'all' ? weeks : weeks.slice(-Number(range))
  const max = Math.max(...shown.map((w) => w[1]), 1)
  const tot = shown.reduce(
    (a, w) => ({
      spend: a.spend + w[1],
      leads: a.leads + w[2],
      intakes: a.intakes + w[3],
      clients: a.clients + w[4],
    }),
    { spend: 0, leads: 0, intakes: 0, clients: 0 },
  )
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setRange(k)}
            className={cn(
              'rounded-lg border px-2 py-0.5 text-xs',
              range === k
                ? 'border-primary bg-sidebar text-primary'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {RANGES[k]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1 text-center text-xs">
        {[
          ['Spend', eur(Math.round(tot.spend * 100) / 100)],
          ['Leads', num(tot.leads)],
          ['Intakes', num(tot.intakes)],
          ['Klanten', num(tot.clients)],
          [
            '€/klant',
            tot.clients
              ? eur(Math.round((tot.spend / tot.clients) * 100) / 100)
              : 'N/B',
          ],
        ].map(([l, v]) => (
          <div key={l} className="rounded-lg bg-unknown-soft py-1">
            <p className="font-semibold tabular-nums">{v}</p>
            <p className="text-[10px] text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>
      <div className="flex h-28 items-end gap-1" aria-label="Spend per week">
        {shown.map((w) => (
          <div
            key={w[0]}
            className="group relative flex min-w-0 flex-1 flex-col items-center justify-end"
            title={`Week van ${date(w[0])}: €${w[1]} spend · ${w[2]} leads · ${w[3]} intakes · ${w[4]} klanten`}
          >
            {w[4] > 0 ? (
              <span className="mb-0.5 text-[10px] font-semibold text-positive">
                {w[4]}
              </span>
            ) : null}
            <div
              className={cn(
                'w-full rounded-t',
                w[4] > 0 ? 'bg-positive/70' : 'bg-ai/40',
              )}
              style={{
                height: `${Math.max(4, Math.round((w[1] / max) * 80))}px`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{date(shown[0]?.[0])}</span>
        <span>{date(shown.at(-1)?.[0])}</span>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Balk = spend per week (Meta). Groen met getal = klanten gewonnen uit de
        leads van die week (GHL, via het Meta-ad-ID). Leads van recente weken
        kunnen nog klant worden.
      </p>
    </div>
  )
}

export function AttributionChip({ t }: { t: Tested }) {
  const ok = t.attribution === 'bevestigd'
  return (
    <span
      title={
        ok
          ? 'Drive-video en advertentie bevestigd gekoppeld'
          : 'Alleen gegroepeerd op advertentienaam; geen bevestigde video'
      }
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px]',
        ok
          ? 'border-positive/25 bg-positive-soft text-positive'
          : 'border-warning/30 bg-warning-soft text-warning-strong',
      )}
    >
      <PlayCircle className="size-3" />
      {ok ? 'Video bevestigd' : 'Op advertentienaam'}
    </span>
  )
}

export function driveOf(t: Tested) {
  return t.driveFileId ? driveFile(t.driveFileId) : null
}
