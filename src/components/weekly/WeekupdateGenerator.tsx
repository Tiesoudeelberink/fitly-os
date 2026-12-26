'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Mic,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Scissors,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react'
import { Button, Input, OptionSelect, Switch, Textarea } from '@/components/ci/kit'
import { cn } from '@/lib/utils'
import type { Doc } from '@/lib/weekupdate'
import {
  addWeekTask,
  approveWeekupdate,
  generateWeekupdate2,
  loadWeekupdateBrief,
  markWeekupdateSent,
  saveWeekupdateText,
} from '@/components/weekly/server'
import type { TaskProposal, Version } from '@/components/weekly/server'

/**
 * Weekupdate Generator 2.0: Basic or Plus, the media buyer's own input (voice memo with live transcription,
 * or typed), Betsy's text in a WhatsApp preview, versions, approval and task proposals. Nothing is sent
 * to the client by the app: the media buyer copies the text and marks it as sent.
 */

type Brief = Awaited<ReturnType<typeof loadWeekupdateBrief>>
type Mode =
  'nieuw' | 'korter' | 'persoonlijker' | 'focus_toevoegen' | 'focus_verwijderen'

// Minimal types for the browser's speech recognition (Chrome and Edge; not in TypeScript's DOM types).
type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> }
type Recognizer = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SpeechEvent) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start: () => void
  stop: () => void
}
function isRecognizerCtor(v: unknown): v is new () => Recognizer {
  return typeof v === 'function'
}
const speechCtor = (): (new () => Recognizer) | null => {
  if (typeof window === 'undefined') return null
  const found: unknown =
    Reflect.get(window, 'SpeechRecognition') ??
    Reflect.get(window, 'webkitSpeechRecognition')
  return isRecognizerCtor(found) ? found : null
}

const nl = (iso: string | null | undefined) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('-') : 'N/B'

const STATUS_TONE: Record<string, string> = {
  Concept: 'border-warning/30 bg-warning-soft text-warning-strong',
  'Te controleren': 'border-ai/25 bg-ai-soft text-ai-strong',
  Goedgekeurd: 'border-ai/25 bg-ai-soft text-ai-strong',
  Verstuurd: 'border-positive/25 bg-positive-soft text-positive',
}

export function WeekupdateGenerator({
  slug,
  week,
  clientName,
  doc,
}: {
  slug: string
  week: number
  clientName: string
  doc: Doc & { dataEnd?: string | null }
}) {
  const router = useRouter()
  const [brief, setBrief] = useState<Brief | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [format, setFormat] = useState<'Basic' | 'Plus'>('Basic')
  const [focus, setFocus] = useState(false)
  const [source, setSource] = useState<'memo' | 'upload' | 'tekst'>('memo')
  const [transcript, setTranscript] = useState('')
  const [notes, setNotes] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [issues, setIssues] = useState<string[]>([])
  const [tasks, setTasks] = useState<
    (TaskProposal & {
      key: string
      state: 'open' | 'added' | 'rejected'
      assigneeId: string | null
    })[]
  >([])
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const reload = () =>
    loadWeekupdateBrief({ data: { slug, week, doc } })
      .then((b) => {
        setBrief(b)
        setSelected((s) => s ?? b.versions[0]?.id ?? null)
        return b
      })
      .catch((e: unknown) => {
        setLoadError(e instanceof Error ? e.message : 'Laden mislukt.')
        return null
      })
  useEffect(() => {
    let live = true
    loadWeekupdateBrief({ data: { slug, week, doc } })
      .then((b) => {
        if (!live) return
        setBrief(b)
        setSelected(b.versions[0]?.id ?? null)
        setFormat(b.advice.format)
      })
      .catch((e: unknown) => {
        if (live)
          setLoadError(e instanceof Error ? e.message : 'Laden mislukt.')
      })
    return () => {
      live = false
    }
    // The view remounts this component per week (key), so the document is read once per week.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, week])

  const version: Version | null =
    brief?.versions.find((v) => v.id === selected) ?? brief?.versions[0] ?? null
  const status = version?.status ?? 'Nog niet gegenereerd'
  const input = [
    transcript.trim() ? `Spraakmemo: ${transcript.trim()}` : '',
    notes.trim() ? `Notities: ${notes.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  const locked = version?.status === 'Verstuurd'

  const generate = (mode: Mode) => {
    if (
      mode !== 'nieuw' &&
      version?.edited &&
      !window.confirm(
        'Deze versie is met de hand bewerkt. Er komt een nieuwe versie bij; de bewerkte blijft bewaard. Doorgaan?',
      )
    )
      return
    setBusy(
      mode === 'nieuw'
        ? 'Betsy schrijft de weekupdate…'
        : 'Betsy past de tekst aan…',
    )
    setMsg(null)
    void generateWeekupdate2({
      data: {
        slug,
        week,
        format,
        focus: focus || mode === 'focus_toevoegen',
        input,
        mode,
        baseText: mode === 'nieuw' ? null : (version?.text ?? null),
      },
    })
      .then(async (r) => {
        setIssues([...r.issues, ...r.deviations.map((d) => `Controleer: ${d}`)])
        if (r.tasks.length)
          setTasks((t) => [
            ...t.filter((x) => x.state !== 'open'),
            ...r.tasks.map((x, i) => ({
              ...x,
              key: `${r.id}-${i}`,
              state: 'open' as const,
              assigneeId: null,
            })),
          ])
        setSelected(r.id)
        setMsg(
          `Versie ${r.version} gemaakt${r.issues.length || r.deviations.length ? ': controleer de opmerkingen' : ''}.`,
        )
        await reload()
        router.refresh()
      })
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Genereren mislukt.'),
      )
      .finally(() => setBusy(null))
  }
  const act = (f: () => Promise<unknown>, ok: string) => {
    setBusy('Bezig…')
    setMsg(null)
    void f()
      .then(async () => {
        setMsg(ok)
        await reload()
        router.refresh()
      })
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Mislukt.'),
      )
      .finally(() => setBusy(null))
  }

  if (loadError) return <p className="text-sm text-destructive">{loadError}</p>
  if (!brief)
    return <p className="text-sm text-muted-foreground">Weekupdate laden…</p>

  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <section className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold">{clientName}</p>
              <p className="text-xs text-muted-foreground">
                Samenwerkingsweek {brief.week} · periode {nl(brief.since)} –{' '}
                {nl(brief.until)}
                {brief.complete
                  ? ''
                  : ` · week nog niet compleet (data t/m ${nl(brief.dataEnd)})`}
              </p>
            </div>
            <span
              className={cn(
                'rounded-lg border px-2 py-0.5 text-xs font-medium',
                STATUS_TONE[status] ?? 'bg-unknown-soft text-muted-foreground',
              )}
            >
              {status}
            </span>
          </section>

          <section className="grid gap-3 rounded-2xl border bg-card p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="space-y-3">
              <p className="text-sm font-semibold">Type weekupdate</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(['Basic', 'Plus'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-sm font-semibold',
                      format === f
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'hover:bg-muted',
                    )}
                  >
                    {f === 'Basic' ? (
                      <FileText className="mr-1 inline size-4" />
                    ) : (
                      <Sparkles className="mr-1 inline size-4" />
                    )}
                    {f}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm">
                <span>🤝 Focus vanuit jullie toevoegen</span>
                <Switch
                  checked={focus}
                  onCheckedChange={(v) => setFocus(Boolean(v))}
                />
              </label>
            </div>
            <div className="rounded-xl border border-warning/40 bg-warning-soft p-3 text-sm">
              <p className="font-semibold">
                <Sparkles className="mr-1 inline size-4" /> Aanbeveling Betsy:{' '}
                {brief.advice.format}
              </p>
              <p className="mt-1 text-xs">{brief.advice.why}</p>
              {brief.advice.focus.length ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs">
                  {brief.advice.focus.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Geen concreet focuspunt voor de klant gevonden.
                </p>
              )}
              <p className="mt-1.5 text-[10px] text-muted-foreground">
                Jij kiest; de aanbeveling is een advies.
              </p>
            </div>
          </section>

          <section className="space-y-2 rounded-2xl border bg-card p-4">
            <p className="text-sm font-semibold">
              <Mic className="mr-1 inline size-4 text-ai" /> Jouw persoonlijke
              input
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['memo', 'Spraakmemo', Mic],
                  ['upload', 'Upload audio', Upload],
                  ['tekst', 'Tekstnotitie', FileText],
                ] as const
              ).map(([k, l, Icon]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSource(k)}
                  className={cn(
                    'rounded-lg border px-2 py-1.5 text-xs font-medium',
                    source === k
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'hover:bg-muted',
                  )}
                >
                  <Icon className="mr-1 inline size-3.5" /> {l}
                </button>
              ))}
            </div>
            {source === 'memo' ? (
              <VoiceMemo
                onText={(t) =>
                  setTranscript(
                    (x) => `${x}${x && !x.endsWith(' ') ? ' ' : ''}${t}`,
                  )
                }
              />
            ) : null}
            {source === 'upload' ? <AudioUpload /> : null}
            <label className="block text-xs">
              <span className="font-medium">Transcriptie (bewerkbaar)</span>
              <Textarea
                rows={4}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder="Wat is er gebeurd, wat viel op, wat ga je doen of bewust niet doen, wat moet de klant doen?"
                maxLength={6000}
              />
            </label>
            {source === 'tekst' || notes ? (
              <label className="block text-xs">
                <span className="font-medium">Aanvullende notities</span>
                <Textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={2000}
                />
              </label>
            ) : null}
            {transcript || notes ? (
              <button
                type="button"
                className="text-xs text-muted-foreground hover:underline"
                onClick={() => {
                  setTranscript('')
                  setNotes('')
                }}
              >
                <Trash2 className="mr-1 inline size-3" /> Persoonlijke input
                verwijderen
              </button>
            ) : null}
            <p className="text-[10px] text-muted-foreground">
              De input is intern: Betsy verwerkt de inhoud, niet letterlijk.
              Cijfers komen altijd uit de data. Audio wordt niet opgeslagen;
              alleen de tekst bij de weekupdate.
            </p>
          </section>

          <section className="rounded-2xl border bg-card p-4 text-sm">
            <p className="mb-1.5 font-semibold">
              Beschikbare databronnen en cijfers
            </p>
            <ul className="space-y-1 text-xs">
              {brief.facts.map((f) => (
                <li key={f.key} className="flex items-start gap-2">
                  {f.usable ? (
                    <CheckCircle2 className="mt-px size-3.5 shrink-0 text-positive" />
                  ) : (
                    <X className="mt-px size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span>
                    <span className="font-medium">
                      {f.key === 'basis'
                        ? 'Spend, leads en CPL (Meta)'
                        : f.key === 'boekingen'
                          ? 'Intakes en kosten per boeking (GHL) – alleen Plus'
                          : f.key === 'klanten'
                            ? 'Nieuwe klanten – alleen Plus, vanaf 3'
                            : f.key === 'boekingspercentage'
                              ? 'Boekingspercentage (leads van deze week) – alleen Plus'
                              : 'Omzetgarantie – alleen Plus bij mijlpaal'}
                    </span>
                    {f.usable ? (
                      <span className="block text-muted-foreground">
                        {f.sentence}
                      </span>
                    ) : (
                      <span className="block text-muted-foreground">
                        {f.why}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Intern: {brief.internal.bookings} intakes ingepland,{' '}
              {brief.internal.won} nieuwe klant(en) gewonnen deze week (
              {brief.internal.wonFromEarlierWeeks} uit leads van eerdere weken).
              Ook eerdere weekupdates, het logboek, notities en het
              contentadvies gaan mee.
            </p>
          </section>

          <Button
            className="w-full"
            size="lg"
            disabled={busy !== null || locked}
            onClick={() => generate('nieuw')}
          >
            <Sparkles className="size-4" />{' '}
            {busy ??
              (brief.versions.length
                ? 'Genereer nieuwe versie'
                : 'Genereer weekupdate')}
          </Button>
        </div>

        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <header className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">Weekupdate</p>
            {version ? (
              <span className="rounded-lg border px-1.5 text-[11px]">
                {version.format ?? 'N/B'} · v{version.version ?? '?'}
              </span>
            ) : null}
            {brief.versions.length > 1 ? (
              <OptionSelect
                label="Versie"
                value={version?.id}
                options={brief.versions.map((v) => ({
                  value: v.id,
                  label: `v${v.version ?? '?'} · ${v.format ?? ''} · ${v.status ?? ''}${v.edited ? ' · bewerkt' : ''}`,
                }))}
                onChange={(v) => {
                  setSelected(v ?? null)
                  setEditing(false)
                }}
                className="ml-auto h-8 w-60 text-xs"
              />
            ) : null}
          </header>
          {version === null ? (
            <p className="rounded-xl border border-dashed px-3 py-10 text-center text-sm text-muted-foreground">
              Nog niet gegenereerd. Kies Basic of Plus, voeg eventueel je input
              toe en klik op Genereer weekupdate.
            </p>
          ) : editing ? (
            <div className="space-y-2">
              <Textarea
                rows={18}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="text-sm"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={busy !== null}
                  onClick={() =>
                    act(
                      () =>
                        saveWeekupdateText({
                          data: { slug, id: version.id, text: draft },
                        }).then(() => setEditing(false)),
                      'Bewerking opgeslagen; het AI-concept blijft bewaard.',
                    )
                  }
                >
                  <Check className="size-3.5" /> Opslaan
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(false)}
                >
                  Annuleren
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#efeae2] p-3 dark:bg-[#0b141a]">
              <div className="ml-auto max-w-[92%] rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 text-[14px] leading-snug whitespace-pre-wrap text-black shadow-sm">
                {version.text}
                <p className="mt-1 text-right text-[10px] text-black/50">
                  {version.status === 'Verstuurd'
                    ? `verstuurd ${nl(version.sentOn)} ✓✓`
                    : `${version.status ?? 'concept'}${version.edited ? ' · bewerkt' : ''}`}
                </p>
              </div>
            </div>
          )}
          {issues.length ? (
            <ul className="space-y-1 rounded-xl border border-warning/40 bg-warning-soft p-2.5 text-xs text-warning-strong">
              {issues.map((i) => (
                <li key={i}>⚠ {i}</li>
              ))}
            </ul>
          ) : null}
          {version && !editing ? (
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                size="sm"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(version.text)
                    .then(() => setMsg('Gekopieerd.'))
                }
              >
                <Copy className="size-3.5" /> Kopieer bericht
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={locked}
                onClick={() => {
                  setDraft(version.text)
                  setEditing(true)
                }}
              >
                <Pencil className="size-3.5" /> Bewerken
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy !== null || locked}
                onClick={() => generate('nieuw')}
              >
                <RotateCcw className="size-3.5" /> Opnieuw genereren
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy !== null || locked}
                onClick={() => generate('korter')}
              >
                <Scissors className="size-3.5" /> Maak korter
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy !== null || locked}
                onClick={() => generate('persoonlijker')}
              >
                <UserRound className="size-3.5" /> Maak persoonlijker
              </Button>
              {version.text.includes('🤝 Focus vanuit jullie') ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy !== null || locked}
                  onClick={() => generate('focus_verwijderen')}
                >
                  <X className="size-3.5" /> Verwijder Focus vanuit jullie
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy !== null || locked}
                  onClick={() => generate('focus_toevoegen')}
                >
                  <Sparkles className="size-3.5" /> Voeg Focus vanuit jullie toe
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={
                  busy !== null || locked || version.status === 'Goedgekeurd'
                }
                onClick={() =>
                  act(
                    () => approveWeekupdate({ data: { slug, id: version.id } }),
                    'Goedgekeurd.',
                  )
                }
                className="border-positive/40 text-positive"
              >
                <Check className="size-3.5" /> Goedkeuren
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  busy !== null || locked || version.status !== 'Goedgekeurd'
                }
                onClick={() => {
                  if (
                    window.confirm(
                      'Heb je deze weekupdate zelf verstuurd? Hij wordt daarna niet meer gewijzigd.',
                    )
                  )
                    act(
                      () => markWeekupdateSent({ data: { slug, id: version.id } }),
                      'Gemarkeerd als verstuurd en gearchiveerd.',
                    )
                }}
              >
                <Send className="size-3.5" /> Markeer als verstuurd
              </Button>
            </div>
          ) : null}
          {format !== version?.format && version ? (
            <p className="text-[11px] text-muted-foreground">
              Je hebt {format} gekozen; deze versie is {version.format}. Klik op
              Opnieuw genereren om de tekst als {format} samen te stellen (je
              input blijft behouden).
            </p>
          ) : null}
          {msg ? <p className="text-xs font-medium">{msg}</p> : null}
          <p className="text-[10px] text-muted-foreground">
            De app verstuurt niets naar de klant. Kopieer het bericht, stuur het
            zelf via WhatsApp en markeer het daarna als verstuurd.
          </p>
        </section>
      </div>

      {tasks.length ? (
        <section className="rounded-2xl border bg-card p-4">
          <p className="mb-2 text-sm font-semibold">
            Voorgestelde werkzaamheden uit je input
          </p>
          <ul className="space-y-2">
            {tasks.map((t, i) => (
              <li
                key={t.key}
                className={cn(
                  'grid gap-2 rounded-xl border p-2.5 text-xs md:grid-cols-[minmax(0,1.6fr)_auto_auto_auto_auto]',
                  t.state !== 'open' && 'opacity-60',
                )}
              >
                <Input
                  value={t.titel}
                  disabled={t.state !== 'open'}
                  onChange={(e) =>
                    setTasks((x) =>
                      x.map((y, j) =>
                        j === i ? { ...y, titel: e.target.value } : y,
                      ),
                    )
                  }
                />
                <OptionSelect
                  label="Van"
                  value={t.eigenaar}
                  options={[
                    { value: 'Fitly', label: 'Vanuit Fitly' },
                    { value: 'Klant', label: 'Vanuit de klant' },
                  ]}
                  onChange={(v) =>
                    setTasks((x) =>
                      x.map((y, j) =>
                        j === i && (v === 'Fitly' || v === 'Klant')
                          ? { ...y, eigenaar: v }
                          : y,
                      ),
                    )
                  }
                  className="h-9 w-36 text-xs"
                />
                <Input
                  type="date"
                  value={t.deadline ?? ''}
                  disabled={t.state !== 'open'}
                  onChange={(e) =>
                    setTasks((x) =>
                      x.map((y, j) =>
                        j === i
                          ? { ...y, deadline: e.target.value || null }
                          : y,
                      ),
                    )
                  }
                  className="w-40"
                />
                <OptionSelect
                  label="Toewijzen"
                  value={t.assigneeId ?? undefined}
                  allLabel="Niet toegewezen"
                  options={brief.users.map((u) => ({
                    value: u.id,
                    label: u.email,
                  }))}
                  onChange={(v) =>
                    setTasks((x) =>
                      x.map((y, j) =>
                        j === i ? { ...y, assigneeId: v ?? null } : y,
                      ),
                    )
                  }
                  className="h-9 w-44 text-xs"
                />
                {t.state === 'open' ? (
                  <span className="flex gap-1">
                    <Button
                      size="sm"
                      onClick={() => {
                        void addWeekTask({
                          data: {
                            slug,
                            updateId: version?.id ?? null,
                            title: t.titel,
                            owner: t.eigenaar,
                            details: t.toelichting,
                            deadline:
                              t.deadline &&
                              /^\d{4}-\d{2}-\d{2}$/.test(t.deadline)
                                ? t.deadline
                                : null,
                            assigneeId: t.assigneeId,
                          },
                        })
                          .then((r) => {
                            setTasks((x) =>
                              x.map((y, j) =>
                                j === i ? { ...y, state: 'added' } : y,
                              ),
                            )
                            setMsg(
                              r.existing
                                ? 'Deze taak stond al open.'
                                : 'Taak toegevoegd aan Taken en het weekplan.',
                            )
                          })
                          .catch((e: unknown) =>
                            setMsg(e instanceof Error ? e.message : 'Mislukt.'),
                          )
                      }}
                    >
                      <Check className="size-3.5" /> Goedkeuren
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setTasks((x) =>
                          x.map((y, j) =>
                            j === i ? { ...y, state: 'rejected' } : y,
                          ),
                        )
                      }
                    >
                      <X className="size-3.5" /> Afwijzen
                    </Button>
                  </span>
                ) : (
                  <span className="self-center font-medium">
                    {t.state === 'added' ? 'Toegevoegd' : 'Afgewezen'}
                  </span>
                )}
                {t.toelichting ? (
                  <p className="text-muted-foreground md:col-span-5">
                    {t.toelichting}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-muted-foreground">
            Alleen goedgekeurde werkzaamheden komen in Taken (en daarmee in het
            weekplan); dubbele taken worden overgeslagen.
          </p>
        </section>
      ) : null}
    </div>
  )
}

/** Record a voice memo: pause, stop, listen back, record again or delete; spoken text is transcribed live. */
function VoiceMemo({ onText }: { onText: (t: string) => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'paused' | 'done'>(
    'idle',
  )
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [seconds, setSeconds] = useState(0)
  const rec = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const speech = useRef<Recognizer | null>(null)
  const listening = useRef(false)
  const Ctor = speechCtor()

  useEffect(() => {
    if (state !== 'recording') return
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [state])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )

  const startSpeech = () => {
    if (!Ctor) return
    const r = new Ctor()
    r.lang = 'nl-NL'
    r.continuous = true
    r.interimResults = false
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]
        if (res?.isFinal) onText(res[0].transcript.trim())
      }
    }
    r.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted')
        setError(`Transcriptie: ${e.error}`)
    }
    r.onend = () => {
      if (listening.current) r.start()
    }
    listening.current = true
    r.start()
    speech.current = r
  }
  const stopSpeech = () => {
    listening.current = false
    speech.current?.stop()
    speech.current = null
  }
  const start = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const m = new MediaRecorder(stream)
      chunks.current = []
      m.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data)
      }
      m.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        setUrl(
          URL.createObjectURL(new Blob(chunks.current, { type: m.mimeType })),
        )
        setState('done')
      }
      m.start()
      rec.current = m
      setSeconds(0)
      setState('recording')
      startSpeech()
    } catch {
      setError(
        'Geen toegang tot de microfoon. Geef de browser toestemming en probeer opnieuw.',
      )
    }
  }
  const pause = () => {
    rec.current?.pause()
    stopSpeech()
    setState('paused')
  }
  const resume = () => {
    rec.current?.resume()
    startSpeech()
    setState('recording')
  }
  const stop = () => {
    stopSpeech()
    rec.current?.stop()
  }
  const remove = () => {
    if (url) URL.revokeObjectURL(url)
    setUrl(null)
    setState('idle')
    setSeconds(0)
  }
  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <div className="space-y-1.5 rounded-xl border p-3">
      <div className="flex flex-wrap items-center gap-2">
        {state === 'idle' ? (
          <Button size="sm" onClick={() => void start()}>
            <Mic className="size-4" /> Opnemen
          </Button>
        ) : null}
        {state === 'recording' ? (
          <>
            <span className="flex items-center gap-1.5 text-xs font-medium text-destructive">
              <span className="size-2 animate-pulse rounded-full bg-destructive" />{' '}
              Opname {mmss}
            </span>
            <Button size="sm" variant="outline" onClick={pause}>
              <Pause className="size-3.5" /> Pauze
            </Button>
            <Button size="sm" variant="outline" onClick={stop}>
              <Square className="size-3.5" /> Stop
            </Button>
          </>
        ) : null}
        {state === 'paused' ? (
          <>
            <span className="text-xs text-muted-foreground">
              Gepauzeerd · {mmss}
            </span>
            <Button size="sm" variant="outline" onClick={resume}>
              <Play className="size-3.5" /> Verder
            </Button>
            <Button size="sm" variant="outline" onClick={stop}>
              <Square className="size-3.5" /> Stop
            </Button>
          </>
        ) : null}
        {state === 'done' && url ? (
          <>
            <audio controls src={url} className="h-8 max-w-full flex-1" />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                remove()
                void start()
              }}
            >
              <RotateCcw className="size-3.5" /> Opnieuw
            </Button>
            <Button size="sm" variant="ghost" onClick={remove}>
              <Trash2 className="size-3.5" /> Verwijder
            </Button>
          </>
        ) : null}
      </div>
      <p className="text-[10px] text-muted-foreground">
        {Ctor
          ? 'Gesproken tekst verschijnt automatisch in de transcriptie (spraakherkenning van je browser, Nederlands). Controleer en verbeter de tekst daarna.'
          : 'Deze browser zet spraak niet om in tekst; gebruik Chrome of Edge, of typ je input. Opnemen en terugluisteren werkt wel.'}
      </p>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

/** An uploaded audio file can be played back here; it is not stored. */
function AudioUpload() {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  return (
    <div className="space-y-1.5 rounded-xl border p-3">
      <input
        type="file"
        accept="audio/*"
        className="text-xs"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) setUrl(URL.createObjectURL(f))
        }}
      />
      {url ? <audio controls src={url} className="h-8 w-full" /> : null}
      <p className="text-[10px] text-muted-foreground">
        Automatisch uitschrijven van een geüpload bestand vraagt een
        spraak-naar-tekstkoppeling (bijv. een eigen OpenAI-account) die nog niet
        is aangesloten. Luister het bestand af en zet de kernpunten in de
        transcriptie, of neem een spraakmemo op.
      </p>
    </div>
  )
}
