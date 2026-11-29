import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import {
  Bot,
  Clapperboard,
  FlaskConical,
  Save,
  Send,
  Sparkles,
} from 'lucide-react'
import { Button } from '#/components/ui/button.tsx'
import { Textarea } from '#/components/ui/textarea.tsx'
import { OptionSelect } from '#/components/kit/option-select.tsx'
import { cn } from '#/lib/utils.ts'
import {
  askAssistant,
  proposeFilmday,
  proposeTests,
  writeScripts,
} from '#/server/content-ai.ts'
import type { AiFilmday, AiScript, AiTest } from '#/server/content-ai.ts'
import { saveFilmdag, saveScript, saveTest } from '#/server/content-intel.ts'
import type { Ci } from '#/components/content/content-types.ts'

/**
 * The AI Script-assistent: quick questions, a conversation, and scripts, tests and film day proposals the
 * user saves with one click. It runs on Softr AI and only knows this client's data and Fitly's learnings.
 * Nothing is saved or sent anywhere without a click.
 */

type Turn = { role: 'user' | 'assistant'; content: string }
type Result =
  | { kind: 'scripts'; scripts: AiScript[] }
  | { kind: 'tests'; tests: AiTest[] }
  | { kind: 'filmday'; proposal: AiFilmday }
  | null

const scriptText = (s: AiScript) =>
  [
    `Soort: ${s.soort} · Nieuw / ongetest`,
    `Doel: ${s.doel}`,
    `Onderbouwing: ${s.onderbouwing}`,
    `Te testen variabele: ${s.variabele}`,
    '',
    'Hooks:',
    ...s.hooks.map((h, i) => `${i + 1}. ${h}`),
    '',
    'Body:',
    s.body,
    '',
    `CTA: ${s.cta}`,
    '',
    `Opnametips: ${s.opnametips}`,
    `Spreker en setting: ${s.spreker_setting}`,
    `B-roll: ${s.broll}`,
  ].join('\n')

const mondayAfter = (iso: string, weeks: number) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(
    d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7) + (weeks - 1) * 7,
  )
  return d.toISOString().slice(0, 10)
}

export function ScriptAssistant({
  slug,
  klantId,
  ci,
  today,
}: {
  slug: string
  klantId: string | null
  ci: Ci
  today: string
}) {
  const router = useRouter()
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result>(null)
  const [saved, setSaved] = useState<Record<string, string>>({})
  const [pick, setPick] = useState<string | undefined>(ci.tested[0]?.code)
  const best = ci.tested.find((t) => t.verdict === 'Winnaar')

  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : 'Mislukt.')
  const ask = (q: string) => {
    if (!q.trim()) return
    setBusy('Denkt na…')
    setError(null)
    const history = turns.slice(-10)
    setTurns([...turns, { role: 'user', content: q }])
    setInput('')
    void askAssistant({ data: { slug, question: q, history } })
      .then((r) =>
        setTurns((t) => [...t, { role: 'assistant', content: r.text }]),
      )
      .catch(fail)
      .finally(() => setBusy(null))
  }
  const scripts = (request: string, count: number) => {
    setBusy('Schrijft scripts…')
    setError(null)
    setResult(null)
    void writeScripts({ data: { slug, request, count } })
      .then((r) =>
        r.scripts.length
          ? setResult({ kind: 'scripts', scripts: r.scripts })
          : setTurns((t) => [
              ...t,
              {
                role: 'assistant',
                content: r.text ?? 'Geen scripts ontvangen.',
              },
            ]),
      )
      .catch(fail)
      .finally(() => setBusy(null))
  }
  const tests = () => {
    setBusy('Maakt een testplan…')
    setError(null)
    setResult(null)
    void proposeTests({ data: { slug } })
      .then((r) =>
        r.tests.length
          ? setResult({ kind: 'tests', tests: r.tests })
          : setTurns((t) => [
              ...t,
              { role: 'assistant', content: r.text ?? 'Geen tests ontvangen.' },
            ]),
      )
      .catch(fail)
      .finally(() => setBusy(null))
  }
  const filmday = () => {
    setBusy('Maakt een filmdagvoorstel…')
    setError(null)
    setResult(null)
    void proposeFilmday({ data: { slug, wish: input.trim() } })
      .then((r) =>
        r.proposal
          ? setResult({ kind: 'filmday', proposal: r.proposal })
          : setTurns((t) => [
              ...t,
              {
                role: 'assistant',
                content: r.text,
              },
            ]),
      )
      .catch(fail)
      .finally(() => setBusy(null))
  }

  const saveOne = (
    s: AiScript,
    key: string,
    filmdagId: string | null = null,
  ) => {
    if (!klantId) return Promise.resolve()
    return saveScript({
      data: {
        id: null,
        klantId,
        titel: s.naam.slice(0, 200),
        status: 'Concept',
        hook: s.hooks.join('\n'),
        angle: s.angle.slice(0, 200),
        script: scriptText(s),
        cta: s.cta.slice(0, 500),
        doelgroep: s.doelgroep.slice(0, 300),
        aanbod: s.aanbod.slice(0, 300),
        hypothese: s.hypothese,
        filmdagId,
        soort: 'Oorspronkelijk AI-script',
        toelichting: 'Gemaakt door de Script-assistent',
      },
    }).then(async () => {
      setSaved((m) => ({ ...m, [key]: 'Opgeslagen in de scriptbibliotheek' }))
      await router.invalidate()
    })
  }
  const addTest = (t: AiTest, key: string) => {
    if (!klantId) return
    const start = mondayAfter(today, t.week)
    void saveTest({
      data: {
        id: null,
        klantId,
        titel: t.titel.slice(0, 200),
        startdatum: start,
        creative: t.creative.slice(0, 200),
        bestand: '',
        hypothese: t.hypothese,
        variabele: t.variabele,
        waarom: t.waarom,
        potentie: t.potentie,
        prioriteit: t.potentie,
        budget: null,
        criterium: t.evaluatiecriterium,
        evaluatiedatum: mondayAfter(today, t.week + 2),
        verantwoordelijke: '',
        status: 'Voorgesteld',
      },
    })
      .then(async (r) => {
        setSaved((m) => ({
          ...m,
          [key]: r.existing
            ? 'Stond al in het testplan'
            : 'Toegevoegd aan het testplan',
        }))
        await router.invalidate()
      })
      .catch(fail)
  }
  const saveFilmday = (p: AiFilmday) => {
    if (!klantId) return
    setBusy('Slaat filmdag en scripts op…')
    void saveFilmdag({
      data: {
        id: null,
        klantId,
        naam: p.naam.slice(0, 120),
        sleutel: null,
        datum: null,
        locatie: p.locaties.slice(0, 300),
        sprekers: p.sprekers.slice(0, 300),
        aanbod: '',
        doelgroep: '',
        doel: `${p.doel}\n\nAanleiding: ${p.aanleiding}\nVerdeling: ${p.verdeling}\nAantallen: ${p.aantallen}`.slice(
          0,
          4000,
        ),
        status: 'Concept',
        driveLink: '',
        notities:
          `Voorstel van de Script-assistent.\nB-roll: ${p.broll}\nProps: ${p.props}\n\nShotlist:\n${p.shotlist.map((x) => `- ${x}`).join('\n')}\n\nTestvolgorde:\n${p.testvolgorde.map((x, i) => `${i + 1}. ${x}`).join('\n')}`.slice(
            0,
            4000,
          ),
      },
    })
      .then(async (f) => {
        for (const [i, s] of p.concepten.entries())
          await saveOne(s, `fd${i}`, f.id)
        setSaved((m) => ({
          ...m,
          filmday: 'Filmdag (concept) en scripts opgeslagen',
        }))
        await router.invalidate()
      })
      .catch(fail)
      .finally(() => setBusy(null))
  }

  const quick: {
    label: string
    run: () => void
    icon: React.ComponentType<{ className?: string }>
  }[] = [
    {
      label: 'Is er nieuwe content nodig?',
      run: () => ask('Is er nieuwe content nodig?'),
      icon: Bot,
    },
    {
      label: 'Schrijf scripts voor de volgende filmdag',
      run: () =>
        scripts(
          'Scripts voor de volgende filmdag, gebaseerd op de winnaars en de learnings.',
          3,
        ),
      icon: Sparkles,
    },
    {
      label: 'Wat werkte en wat niet?',
      run: () =>
        ask('Wat werkte en wat niet? Kijk naar klanten, niet alleen naar CPL.'),
      icon: Bot,
    },
    {
      label: 'Maak varianten op de winnaar',
      run: () =>
        scripts(
          `Varianten op de beste winnaar${best ? ` ${best.code}` : ''}: houd wat werkte, verander één variabele per variant.`,
          3,
        ),
      icon: Sparkles,
    },
    {
      label: 'Wat moeten we volgende week testen?',
      run: tests,
      icon: FlaskConical,
    },
    { label: 'Maak een filmdagplanning', run: filmday, icon: Clapperboard },
    {
      label: 'Welke learnings kunnen we hergebruiken?',
      run: () =>
        ask(
          'Welke learnings, van deze klant en van andere Fitly-klanten, kunnen we hergebruiken voor de volgende content? Noem het bewijsniveau.',
        ),
      icon: Bot,
    },
  ]
  const hookOf = ci.tested.find((t) => t.code === pick)

  return (
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="flex min-h-[560px] flex-col rounded-2xl border bg-card p-4">
        <header className="mb-2 flex items-center gap-2">
          <Bot className="size-4 text-ai" />
          <h2 className="text-[15px] font-semibold">Script-assistent</h2>
          <span className="ml-auto text-[11px] text-muted-foreground">
            Softr AI · Claude Sonnet 5.5
          </span>
        </header>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              disabled={busy !== null}
              onClick={q.run}
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50"
            >
              <q.icon className="size-3 text-ai" /> {q.label}
            </button>
          ))}
        </div>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <OptionSelect
            label="Creative"
            value={pick}
            options={ci.tested.map((t) => ({ value: t.code, label: t.code }))}
            onChange={setPick}
            className="h-8 w-56 text-xs"
          />
          <button
            type="button"
            disabled={busy !== null || !hookOf}
            onClick={() =>
              hookOf &&
              ask(
                `Analyseer de hook van ${hookOf.code} (hook ${hookOf.hook || 'N/B'}). Is hij bewezen of alleen met één body getest?`,
              )
            }
            className="rounded-lg border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50"
          >
            Analyseer deze hook
          </button>
          <button
            type="button"
            disabled={busy !== null || !hookOf}
            onClick={() =>
              hookOf &&
              ask(
                `Analyseer de body van ${hookOf.code} (body ${hookOf.body || 'N/B'}). Welke hooks zijn er al mee getest en wat leverde dat op?`,
              )
            }
            className="rounded-lg border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50"
          >
            Analyseer deze body
          </button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto rounded-xl bg-unknown-soft/40 p-3 text-sm">
          {turns.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Kies een snelknop of stel een vraag. De assistent gebruikt alleen
              de cijfers, filmdagen, scripts, backlog, het testplan en de
              learnings van deze klant, en learnings van andere klanten als
              inspiratie. Ontbrekende informatie noemt hij N/B.
            </p>
          ) : null}
          {turns.map((t, i) => (
            <div
              key={i}
              className={cn(
                'rounded-xl px-3 py-2 whitespace-pre-wrap',
                t.role === 'user'
                  ? 'ml-8 bg-sidebar text-sidebar-foreground'
                  : 'mr-4 border bg-card',
              )}
            >
              {t.content}
            </div>
          ))}
          {busy ? (
            <p className="text-xs text-muted-foreground">{busy}</p>
          ) : null}
          {error ? (
            <p className="text-xs font-medium text-destructive">{error}</p>
          ) : null}
        </div>
        <form
          className="mt-2 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            ask(input)
          }}
        >
          <Textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Stel een vraag of vervolgvraag…"
            maxLength={2000}
            className="flex-1"
          />
          <Button
            type="submit"
            size="sm"
            disabled={busy !== null || input.trim() === ''}
          >
            <Send className="size-3.5" /> Vraag
          </Button>
        </form>
        <p className="mt-1 text-[10px] text-muted-foreground">
          Elke vraag gebruikt AI-credits van de workspace. Bij &quot;Maak een
          filmdagplanning&quot; telt de tekst in het vak mee als wens.
        </p>
      </section>

      <section className="min-h-[560px] rounded-2xl border bg-card p-4">
        <header className="mb-2 flex items-center gap-2">
          <Sparkles className="size-4 text-ai" />
          <h2 className="text-[15px] font-semibold">Werkruimte</h2>
        </header>
        {result === null ? (
          <p className="text-sm text-muted-foreground">
            Scripts, testplannen en filmdagvoorstellen van de assistent
            verschijnen hier. Niets wordt opgeslagen zonder jouw klik.
          </p>
        ) : null}
        {result?.kind === 'scripts'
          ? result.scripts.map((s, i) => (
              <ScriptCard
                key={i}
                s={s}
                status={saved[`s${i}`]}
                onSave={() => void saveOne(s, `s${i}`).catch(fail)}
                canSave={klantId !== null}
              />
            ))
          : null}
        {result?.kind === 'tests' ? (
          <ul className="space-y-2">
            {result.tests.map((t, i) => (
              <li key={i} className="rounded-xl border p-3 text-sm">
                <p className="flex items-center gap-2 font-semibold">
                  <span className="rounded border px-1.5 text-[10px] text-muted-foreground">
                    week {t.week}
                  </span>
                  {t.titel}
                </p>
                <p className="mt-1 text-xs">
                  <span className="text-muted-foreground">Hypothese:</span>{' '}
                  {t.hypothese}
                </p>
                <p className="text-xs">
                  <span className="text-muted-foreground">Variabele:</span>{' '}
                  {t.variabele} ·{' '}
                  <span className="text-muted-foreground">
                    potentie (inschatting):
                  </span>{' '}
                  {t.potentie}
                </p>
                <p className="text-xs">
                  <span className="text-muted-foreground">Waarom:</span>{' '}
                  {t.waarom}
                </p>
                <p className="text-xs">
                  <span className="text-muted-foreground">Evaluatie:</span>{' '}
                  {t.evaluatiecriterium}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!klantId || Boolean(saved[`t${i}`])}
                    onClick={() => addTest(t, `t${i}`)}
                  >
                    <FlaskConical className="size-3.5" /> Zet in testplan
                  </Button>
                  {saved[`t${i}`] ? (
                    <span className="text-xs font-medium">
                      {saved[`t${i}`]}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {result?.kind === 'filmday' ? (
          <div className="space-y-2 text-sm">
            <p className="text-lg font-bold">{result.proposal.naam}</p>
            <p>
              <span className="text-muted-foreground">Aanleiding:</span>{' '}
              {result.proposal.aanleiding}
            </p>
            <p>
              <span className="text-muted-foreground">Doel:</span>{' '}
              {result.proposal.doel}
            </p>
            <p>
              <span className="text-muted-foreground">Verdeling:</span>{' '}
              {result.proposal.verdeling}
            </p>
            <p>
              <span className="text-muted-foreground">Aantallen:</span>{' '}
              {result.proposal.aantallen}
            </p>
            <p className="text-xs">
              <span className="text-muted-foreground">Sprekers:</span>{' '}
              {result.proposal.sprekers} ·{' '}
              <span className="text-muted-foreground">Locaties:</span>{' '}
              {result.proposal.locaties}
            </p>
            <p className="text-xs">
              <span className="text-muted-foreground">B-roll:</span>{' '}
              {result.proposal.broll} ·{' '}
              <span className="text-muted-foreground">Props:</span>{' '}
              {result.proposal.props}
            </p>
            <details className="text-xs">
              <summary className="cursor-pointer font-medium">
                Shotlist en testvolgorde
              </summary>
              <ul className="mt-1 list-disc pl-4">
                {result.proposal.shotlist.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
              <ol className="mt-1 list-decimal pl-4">
                {result.proposal.testvolgorde.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ol>
            </details>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={!klantId || busy !== null || Boolean(saved.filmday)}
                onClick={() => saveFilmday(result.proposal)}
              >
                <Save className="size-3.5" /> Goedkeuren: opslaan als filmdag
                met scripts
              </Button>
              {saved.filmday ? (
                <span className="text-xs font-medium">{saved.filmday}</span>
              ) : null}
            </div>
            <p className="text-[11px] text-muted-foreground">
              De filmdag komt als concept onder Filmdagen; datum en details pas
              je daar aan. De scripts komen als concept in de scriptbibliotheek,
              gekoppeld aan deze filmdag.
            </p>
            {result.proposal.concepten.map((s, i) => (
              <ScriptCard
                key={i}
                s={s}
                status={saved[`fd${i}`]}
                canSave={false}
              />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  )
}

function ScriptCard({
  s,
  status,
  onSave,
  canSave,
}: {
  s: AiScript
  status?: string
  onSave?: () => void
  canSave: boolean
}) {
  return (
    <article className="mb-3 rounded-xl border p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{s.naam}</span>
        <span className="rounded border border-warning/30 bg-warning-soft px-1.5 text-[10px] text-warning-strong">
          Nieuw / ongetest
        </span>
        <span className="rounded border px-1.5 text-[10px] text-muted-foreground">
          {s.soort}
        </span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Angle {s.angle} · doelgroep {s.doelgroep} · aanbod {s.aanbod}
      </p>
      <p className="mt-1 text-xs">
        <span className="text-muted-foreground">Onderbouwing:</span>{' '}
        {s.onderbouwing}
      </p>
      <p className="text-xs">
        <span className="text-muted-foreground">Hypothese:</span> {s.hypothese}{' '}
        ({s.variabele})
      </p>
      <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-xs">
        {s.hooks.map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ol>
      <p className="mt-1.5 text-xs whitespace-pre-wrap">
        <span className="font-medium">Body:</span> {s.body}
      </p>
      <p className="mt-1 text-xs">
        <span className="font-medium">CTA:</span> {s.cta}
      </p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Opname: {s.opnametips} · Spreker/setting: {s.spreker_setting} · B-roll:{' '}
        {s.broll}
      </p>
      {canSave && onSave ? (
        <div className="mt-2 flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={Boolean(status)}
            onClick={onSave}
          >
            <Save className="size-3.5" /> Opslaan in scriptbibliotheek
          </Button>
          {status ? (
            <span className="text-xs font-medium">{status}</span>
          ) : null}
        </div>
      ) : status ? (
        <p className="mt-1 text-xs font-medium">{status}</p>
      ) : null}
    </article>
  )
}
