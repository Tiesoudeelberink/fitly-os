import { useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import {
  EVIDENCE,
  FILMDAG_STATUS,
  SCRIPT_STATUS,
  TEST_STATUS,
  TEST_VARIABELE,
  evaluateTest,
  loadScriptVersions,
  saveFilmdag,
  saveLearning,
  saveScript,
  saveTest,
} from '#/server/content-intel.ts'
import type {
  FilmdagRow,
  LearningRow,
  ScriptRow,
  TestRow,
} from '#/server/content-intel.ts'
import { date } from '#/components/content/content-types.ts'

/**
 * The forms of Content & Scripts phase 2. Each saves through a server function, refreshes the page data and
 * reports back; nothing is sent to Meta, GoHighLevel or the client.
 */

const opts = (o: Record<string, string>) =>
  Object.keys(o).map((k) => ({ value: k, label: k }))
const LEVELS = ['Hoog', 'Midden', 'Laag'] as const
type Level = (typeof LEVELS)[number]
const asLevel = (v: string | null | undefined): Level | null =>
  v === 'Hoog' || v === 'Midden' || v === 'Laag' ? v : null
const isKey = <T extends Record<string, string>>(
  o: T,
  v: string | undefined,
): v is keyof T & string => v !== undefined && v in o

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="block space-y-1 text-xs">
      <span className="font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

function useSave() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const run = (p: () => Promise<unknown>, ok: string, after?: () => void) => {
    setBusy(true)
    setMsg(null)
    void p()
      .then(async () => {
        setMsg(ok)
        await router.invalidate()
        after?.()
      })
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Opslaan mislukt.'),
      )
      .finally(() => setBusy(false))
  }
  return { busy, msg, run }
}

function Footer({
  busy,
  msg,
  disabled,
  label = 'Opslaan',
}: {
  busy: boolean
  msg: string | null
  disabled?: boolean
  label?: string
}) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <Button size="sm" type="submit" disabled={busy || disabled}>
        <Save className="size-3.5" /> {busy ? 'Bezig…' : label}
      </Button>
      {msg ? <span className="text-xs font-medium">{msg}</span> : null}
    </div>
  )
}

// ── Film day ──

export function FilmdagForm({
  klantId,
  filmdag,
  onDone,
}: {
  klantId: string
  filmdag: FilmdagRow | null
  onDone?: () => void
}) {
  const { busy, msg, run } = useSave()
  const [f, setF] = useState({
    naam: filmdag?.name ?? '',
    datum: filmdag?.date?.slice(0, 10) ?? '',
    locatie: filmdag?.location ?? '',
    sprekers: filmdag?.speakers ?? '',
    aanbod: filmdag?.offer ?? '',
    doelgroep: filmdag?.audience ?? '',
    doel: filmdag?.goal ?? '',
    status: (filmdag?.status && filmdag.status in FILMDAG_STATUS
      ? filmdag.status
      : 'Concept') as keyof typeof FILMDAG_STATUS,
    driveLink: filmdag?.driveLink ?? '',
    notities: filmdag?.notes ?? '',
  })
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  return (
    <form
      className="space-y-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveFilmdag({
              data: {
                id: filmdag?.id ?? null,
                klantId,
                sleutel: filmdag?.key ?? null,
                ...f,
                datum: f.datum || null,
              },
            }),
          filmdag ? 'Filmdag bijgewerkt.' : 'Filmdag aangemaakt.',
          onDone,
        )
      }}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Naam">
          <Input
            value={f.naam}
            onChange={(e) => set({ naam: e.target.value })}
            required
            maxLength={120}
            placeholder="Filmdag 3"
          />
        </Field>
        <Field label="Datum">
          <Input
            type="date"
            value={f.datum}
            onChange={(e) => set({ datum: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Status">
        <OptionSelect
          label="Status"
          value={f.status}
          options={opts(FILMDAG_STATUS)}
          onChange={(v) => {
            if (isKey(FILMDAG_STATUS, v)) set({ status: v })
          }}
        />
      </Field>
      <Field label="Locatie">
        <Input
          value={f.locatie}
          onChange={(e) => set({ locatie: e.target.value })}
          maxLength={300}
        />
      </Field>
      <Field label="Sprekers">
        <Input
          value={f.sprekers}
          onChange={(e) => set({ sprekers: e.target.value })}
          maxLength={300}
        />
      </Field>
      <Field label="Aanbod">
        <Input
          value={f.aanbod}
          onChange={(e) => set({ aanbod: e.target.value })}
          maxLength={300}
        />
      </Field>
      <Field label="Doelgroep">
        <Input
          value={f.doelgroep}
          onChange={(e) => set({ doelgroep: e.target.value })}
          maxLength={300}
        />
      </Field>
      <Field label="Doel van de filmdag">
        <Textarea
          rows={3}
          value={f.doel}
          onChange={(e) => set({ doel: e.target.value })}
          maxLength={4000}
        />
      </Field>
      <Field label="Google Drive-map">
        <Input
          value={f.driveLink}
          onChange={(e) => set({ driveLink: e.target.value })}
          placeholder="https://drive.google.com/drive/folders/…"
          maxLength={500}
        />
      </Field>
      <Field label="Notities">
        <Textarea
          rows={2}
          value={f.notities}
          onChange={(e) => set({ notities: e.target.value })}
          maxLength={4000}
        />
      </Field>
      <Footer busy={busy} msg={msg} disabled={f.naam.trim() === ''} />
    </form>
  )
}

// ── Script ──

export function ScriptForm({
  klantId,
  script,
  filmdagen,
  onDone,
}: {
  klantId: string
  script: ScriptRow | null
  filmdagen: FilmdagRow[]
  onDone?: () => void
}) {
  const { busy, msg, run } = useSave()
  const [f, setF] = useState({
    titel: script?.title ?? '',
    status: (script?.status && script.status in SCRIPT_STATUS
      ? script.status
      : 'Concept') as keyof typeof SCRIPT_STATUS,
    hook: script?.hook ?? '',
    angle: script?.angle ?? '',
    script: script?.script ?? '',
    cta: script?.cta ?? '',
    doelgroep: script?.audience ?? '',
    aanbod: script?.offer ?? '',
    hypothese: script?.hypothesis ?? '',
    filmdagId: script?.filmdagId ?? null,
    toelichting: '',
  })
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  return (
    <form
      className="space-y-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveScript({
              data: {
                id: script?.id ?? null,
                klantId,
                ...f,
                soort: 'Handmatig aangepast',
              },
            }),
          script
            ? 'Opgeslagen; een gewijzigde tekst is een nieuwe versie.'
            : 'Script opgeslagen als versie 1.',
          onDone,
        )
      }}
    >
      <Field label="Scriptnaam">
        <Input
          value={f.titel}
          onChange={(e) => set({ titel: e.target.value })}
          required
          maxLength={200}
        />
      </Field>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Status">
          <OptionSelect
            label="Status"
            value={f.status}
            options={opts(SCRIPT_STATUS)}
            onChange={(v) => {
              if (isKey(SCRIPT_STATUS, v)) set({ status: v })
            }}
          />
        </Field>
        <Field label="Filmdag">
          <OptionSelect
            label="Filmdag"
            value={f.filmdagId ?? undefined}
            allLabel="Geen filmdag"
            options={filmdagen.map((d) => ({
              value: d.id,
              label: `${d.name}${d.date ? ` · ${date(d.date)}` : ''}`,
            }))}
            onChange={(v) => set({ filmdagId: v ?? null })}
          />
        </Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Angle">
          <Input
            value={f.angle}
            onChange={(e) => set({ angle: e.target.value })}
            maxLength={200}
          />
        </Field>
        <Field label="CTA">
          <Input
            value={f.cta}
            onChange={(e) => set({ cta: e.target.value })}
            maxLength={500}
          />
        </Field>
        <Field label="Aanbod">
          <Input
            value={f.aanbod}
            onChange={(e) => set({ aanbod: e.target.value })}
            maxLength={300}
          />
        </Field>
        <Field label="Doelgroep">
          <Input
            value={f.doelgroep}
            onChange={(e) => set({ doelgroep: e.target.value })}
            maxLength={300}
          />
        </Field>
      </div>
      <Field label="Hook(s)">
        <Textarea
          rows={3}
          value={f.hook}
          onChange={(e) => set({ hook: e.target.value })}
          maxLength={4000}
        />
      </Field>
      <Field label="Script (hooks, body, CTA)">
        <Textarea
          rows={12}
          value={f.script}
          onChange={(e) => set({ script: e.target.value })}
          maxLength={30000}
          className="font-mono text-xs"
        />
      </Field>
      <Field label="Testhypothese">
        <Textarea
          rows={2}
          value={f.hypothese}
          onChange={(e) => set({ hypothese: e.target.value })}
          maxLength={4000}
        />
      </Field>
      {script ? (
        <Field label="Wat is er veranderd? (bij een nieuwe versie)">
          <Input
            value={f.toelichting}
            onChange={(e) => set({ toelichting: e.target.value })}
            maxLength={300}
            placeholder="Bijv. hook 2 korter gemaakt"
          />
        </Field>
      ) : null}
      <Footer busy={busy} msg={msg} disabled={f.titel.trim() === ''} />
    </form>
  )
}

type Version = Awaited<ReturnType<typeof loadScriptVersions>>[number]

export function ScriptVersions({ scriptId }: { scriptId: string }) {
  const [versions, setVersions] = useState<Version[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void loadScriptVersions({ data: { id: scriptId } }).then((v) => {
      if (live) setVersions(v)
    })
    return () => {
      live = false
    }
  }, [scriptId])
  if (versions === null)
    return <p className="text-xs text-muted-foreground">Versies laden…</p>
  if (versions.length === 0)
    return (
      <p className="text-xs text-muted-foreground">
        Nog geen eerdere versies: de eerste wijziging bewaart de huidige tekst
        als versie 1.
      </p>
    )
  return (
    <ul className="space-y-1.5">
      {versions.map((v) => (
        <li key={v.id} className="rounded-lg border px-2.5 py-1.5 text-xs">
          <button
            type="button"
            className="flex w-full items-center gap-2 text-left"
            onClick={() => setOpen(open === v.id ? null : v.id)}
          >
            <span className="font-semibold">v{v.version ?? '?'}</span>
            <span className="rounded border px-1 text-[10px] text-muted-foreground">
              {v.kind ?? 'N/B'}
            </span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {v.note}
            </span>
            <span className="shrink-0 text-muted-foreground">
              {v.by} · {date(v.created)}
            </span>
          </button>
          {open === v.id ? (
            <pre className="mt-1.5 max-h-72 overflow-auto font-sans text-xs whitespace-pre-wrap">
              {v.text || '(leeg)'}
            </pre>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

// ── Test plan ──

export type TestDraft = Partial<{
  titel: string
  creative: string
  bestand: string
  hypothese: string
  variabele: keyof typeof TEST_VARIABELE
  waarom: string
  potentie: Level
}>

const mondayAfter = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7))
  return d.toISOString().slice(0, 10)
}
const plusDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function TestForm({
  klantId,
  test,
  draft,
  today,
  onDone,
}: {
  klantId: string
  test: TestRow | null
  draft?: TestDraft
  today: string
  onDone?: () => void
}) {
  const { busy, msg, run } = useSave()
  const start = test?.start?.slice(0, 10) ?? mondayAfter(today)
  const [f, setF] = useState({
    titel: test?.title ?? draft?.titel ?? '',
    startdatum: start,
    creative: test?.creative ?? draft?.creative ?? '',
    bestand: test?.file ?? draft?.bestand ?? '',
    hypothese: test?.hypothesis ?? draft?.hypothese ?? '',
    variabele: (test?.variable && test.variable in TEST_VARIABELE
      ? test.variable
      : (draft?.variabele ?? null)) as keyof typeof TEST_VARIABELE | null,
    waarom: test?.why ?? draft?.waarom ?? '',
    potentie: asLevel(test?.potential) ?? draft?.potentie ?? null,
    prioriteit: test ? asLevel(test.priority) : asLevel('Midden'),
    budget:
      test?.budget === null || test?.budget === undefined
        ? ''
        : String(test.budget),
    criterium:
      test?.criterion ??
      'Na 14 dagen: kosten per afspraak en gewonnen klanten tegen de huidige winnaar; geen oordeel onder €75 spend.',
    evaluatiedatum: test?.evaluationDate?.slice(0, 10) ?? plusDays(start, 14),
    verantwoordelijke: test?.owner ?? '',
    status: (test?.status && test.status in TEST_STATUS
      ? test.status
      : 'Voorgesteld') as keyof typeof TEST_STATUS,
  })
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const budget =
    f.budget.trim() === '' ? null : Number(f.budget.replace(',', '.'))
  return (
    <form
      className="space-y-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveTest({
              data: {
                id: test?.id ?? null,
                klantId,
                ...f,
                budget:
                  budget !== null && Number.isFinite(budget) ? budget : null,
                startdatum: f.startdatum || null,
                evaluatiedatum: f.evaluatiedatum || null,
              },
            }).then((r) => {
              if (r.existing)
                throw new Error('Deze test staat al in het testplan.')
            }),
          test ? 'Test bijgewerkt.' : 'Toegevoegd aan het testplan.',
          onDone,
        )
      }}
    >
      <Field label="Test">
        <Input
          value={f.titel}
          onChange={(e) => set({ titel: e.target.value })}
          required
          maxLength={200}
          placeholder="Winnende hook H7 met body 2"
        />
      </Field>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label="Start (week van)">
          <Input
            type="date"
            value={f.startdatum}
            onChange={(e) => set({ startdatum: e.target.value })}
          />
        </Field>
        <Field label="Evaluatie op">
          <Input
            type="date"
            value={f.evaluatiedatum}
            onChange={(e) => set({ evaluatiedatum: e.target.value })}
          />
        </Field>
        <Field label="Budget (€)">
          <Input
            inputMode="decimal"
            value={f.budget}
            onChange={(e) => set({ budget: e.target.value })}
            placeholder="N/B"
          />
        </Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Creative">
          <Input
            value={f.creative}
            onChange={(e) => set({ creative: e.target.value })}
            maxLength={200}
          />
        </Field>
        <Field label="Te testen variabele">
          <OptionSelect
            label="Variabele"
            value={f.variabele ?? undefined}
            allLabel="Nog niet bepaald"
            options={opts(TEST_VARIABELE)}
            onChange={(v) =>
              set({ variabele: isKey(TEST_VARIABELE, v) ? v : null })
            }
          />
        </Field>
      </div>
      <Field label="Hypothese">
        <Textarea
          rows={2}
          value={f.hypothese}
          onChange={(e) => set({ hypothese: e.target.value })}
          maxLength={4000}
        />
      </Field>
      <Field label="Waarom deze test belangrijk is">
        <Textarea
          rows={2}
          value={f.waarom}
          onChange={(e) => set({ waarom: e.target.value })}
          maxLength={4000}
        />
      </Field>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label="Verwachte potentie">
          <OptionSelect
            label="Potentie"
            value={f.potentie ?? undefined}
            allLabel="N/B"
            options={LEVELS.map((l) => ({ value: l, label: l }))}
            onChange={(v) =>
              set({
                potentie: (LEVELS as readonly string[]).includes(v ?? '')
                  ? (v as Level)
                  : null,
              })
            }
          />
        </Field>
        <Field label="Prioriteit">
          <OptionSelect
            label="Prioriteit"
            value={f.prioriteit ?? undefined}
            allLabel="N/B"
            options={LEVELS.map((l) => ({ value: l, label: l }))}
            onChange={(v) =>
              set({
                prioriteit: (LEVELS as readonly string[]).includes(v ?? '')
                  ? (v as Level)
                  : null,
              })
            }
          />
        </Field>
        <Field label="Status">
          <OptionSelect
            label="Status"
            value={f.status}
            options={opts(TEST_STATUS)}
            onChange={(v) => {
              if (isKey(TEST_STATUS, v)) set({ status: v })
            }}
          />
        </Field>
      </div>
      <Field label="Evaluatiecriterium">
        <Textarea
          rows={2}
          value={f.criterium}
          onChange={(e) => set({ criterium: e.target.value })}
          maxLength={2000}
        />
      </Field>
      <Field label="Verantwoordelijke">
        <Input
          value={f.verantwoordelijke}
          onChange={(e) => set({ verantwoordelijke: e.target.value })}
          maxLength={120}
          placeholder="Media buyer, editor of contentmanager"
        />
      </Field>
      <p className="text-[11px] text-muted-foreground">
        Kans en potentie zijn inschattingen, geen garanties. Niets wordt
        automatisch in Meta gezet.
      </p>
      <Footer busy={busy} msg={msg} disabled={f.titel.trim() === ''} />
    </form>
  )
}

export function EvaluateForm({
  klantId,
  test,
  onDone,
}: {
  klantId: string
  test: TestRow
  onDone?: () => void
}) {
  const { busy, msg, run } = useSave()
  const [f, setF] = useState({
    uitkomst: '',
    bevestigd: 'Onbeslist' as 'Ja' | 'Nee' | 'Deels' | 'Onbeslist',
    data: '',
    learning: '',
    bewijs: 'Voorlopig' as keyof typeof EVIDENCE,
    volgendeStap: '',
  })
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const ready = f.uitkomst.trim() && f.data.trim() && f.learning.trim()
  return (
    <form
      className="space-y-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            evaluateTest({
              data: {
                id: test.id,
                klantId,
                titel: test.title,
                creative: test.creative,
                ...f,
              },
            }),
          'Test afgerond; de learning staat in Learnings.',
          onDone,
        )
      }}
    >
      <Field label="Wat was de uitkomst?">
        <Textarea
          rows={2}
          value={f.uitkomst}
          onChange={(e) => set({ uitkomst: e.target.value })}
          required
        />
      </Field>
      <Field label="Is de hypothese bevestigd?">
        <OptionSelect
          label="Bevestigd"
          value={f.bevestigd}
          options={['Ja', 'Nee', 'Deels', 'Onbeslist'].map((v) => ({
            value: v,
            label: v,
          }))}
          onChange={(v) => {
            if (v === 'Ja' || v === 'Nee' || v === 'Deels' || v === 'Onbeslist')
              set({ bevestigd: v })
          }}
        />
      </Field>
      <Field label="Welke data ondersteunt dit? (spend, leads, afspraken, klanten, periode)">
        <Textarea
          rows={2}
          value={f.data}
          onChange={(e) => set({ data: e.target.value })}
          required
        />
      </Field>
      <Field label="Wat hebben we geleerd? (wordt de learning)">
        <Input
          value={f.learning}
          onChange={(e) => set({ learning: e.target.value })}
          required
          maxLength={300}
        />
      </Field>
      <Field label="Bewijslabel">
        <OptionSelect
          label="Bewijs"
          value={f.bewijs}
          options={opts(EVIDENCE)}
          onChange={(v) => {
            if (isKey(EVIDENCE, v)) set({ bewijs: v })
          }}
        />
      </Field>
      <Field label="Wat is de volgende stap?">
        <Textarea
          rows={2}
          value={f.volgendeStap}
          onChange={(e) => set({ volgendeStap: e.target.value })}
        />
      </Field>
      <p className="text-[11px] text-muted-foreground">
        Bevestigd alleen bij genoeg klanten boven de testdrempel; anders
        voorlopig of aannemelijk.
      </p>
      <Footer busy={busy} msg={msg} disabled={!ready} label="Test afronden" />
    </form>
  )
}

// ── Learnings ──

export function LearningForm({
  klantId,
  learning,
  preset,
  onDone,
}: {
  klantId: string
  learning: LearningRow | null
  preset?: { creatives?: string }
  onDone?: () => void
}) {
  const { busy, msg, run } = useSave()
  const ev =
    learning?.evidence && learning.evidence in EVIDENCE
      ? (learning.evidence as keyof typeof EVIDENCE)
      : 'Voorlopig'
  const [f, setF] = useState({
    titel: learning?.title ?? '',
    tekst: learning?.text ?? '',
    bewijs: ev,
    creatives: learning?.creatives ?? preset?.creatives ?? '',
    relevantie: learning?.relevance ?? '',
  })
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  return (
    <form
      className="space-y-2.5"
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveLearning({ data: { id: learning?.id ?? null, klantId, ...f } }),
          learning
            ? 'Learning bijgewerkt; de vorige versie staat in de historie.'
            : 'Learning opgeslagen.',
          onDone,
        )
      }}
    >
      <Field label="Learning">
        <Input
          value={f.titel}
          onChange={(e) => set({ titel: e.target.value })}
          required
          maxLength={300}
        />
      </Field>
      <Field label="Onderbouwing (data, periode, geteste hypothese)">
        <Textarea
          rows={4}
          value={f.tekst}
          onChange={(e) => set({ tekst: e.target.value })}
          maxLength={6000}
        />
      </Field>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Bewijslabel">
          <OptionSelect
            label="Bewijs"
            value={f.bewijs}
            options={opts(EVIDENCE)}
            onChange={(v) => {
              if (isKey(EVIDENCE, v)) set({ bewijs: v })
            }}
          />
        </Field>
        <Field label="Onderliggende creatives">
          <Input
            value={f.creatives}
            onChange={(e) => set({ creatives: e.target.value })}
            maxLength={300}
            placeholder="H7 B1 (Filmdag 1)"
          />
        </Field>
      </div>
      <Field label="Relevantie voor nieuwe scripts en vergelijkbare klanten">
        <Textarea
          rows={2}
          value={f.relevantie}
          onChange={(e) => set({ relevantie: e.target.value })}
          maxLength={2000}
        />
      </Field>
      {learning?.history ? (
        <div className="rounded-lg bg-unknown-soft px-2.5 py-2 text-[11px] whitespace-pre-wrap text-muted-foreground">
          <p className="mb-0.5 font-medium text-foreground">Historie</p>
          {learning.history}
        </div>
      ) : null}
      <Footer busy={busy} msg={msg} disabled={f.titel.trim() === ''} />
    </form>
  )
}
