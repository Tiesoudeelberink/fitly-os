import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '#/components/ui/button.tsx'
import { Input } from '#/components/ui/input.tsx'
import { cn } from '#/lib/utils.ts'
import { deleteTraject, saveTraject } from '#/server/trajecten.ts'
import type { Soort, Traject, TrajectView } from '#/server/trajecten.ts'

/**
 * Trajecten of one account in the action panel of Performance Overview: per phase the spend clock,
 * the guarantee and what is left, plus a form to enter or change a phase (team only, checked on the server).
 */

type N = number | null
const eur = (v: N) =>
  v === null
    ? 'N/B'
    : `€${Math.round(v).toLocaleString('nl-NL')}`
const nl = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('-') : 'N/B'

export function GuaranteeBar({ t }: { t: TrajectView }) {
  const share = t.revenueShare
  const time = t.timeShare
  return (
    <div className="relative h-2 w-full min-w-24 overflow-hidden rounded-full bg-muted">
      {share === null ? null : (
        <div
          className={cn(
            'h-full rounded-full',
            t.onTrack ? 'bg-positive' : 'bg-destructive',
          )}
          style={{ width: `${Math.min(100, share * 100)}%` }}
        />
      )}
      {time === null ? null : (
        <div
          className="absolute top-0 h-full w-0.5 bg-foreground/60"
          style={{ left: `${Math.min(100, time * 100)}%` }}
          title="Waar de klant nu staat in de tijd (spend)"
        />
      )}
    </div>
  )
}

export function weekText(t: TrajectView): string {
  if (t.week === null) return 'N/B'
  if (t.done) return `Afgerond (${t.totalWeeks} wk)`
  return `Wk ${t.week} van ${t.totalWeeks}`
}

export function restText(t: TrajectView): string {
  if (t.remaining === null) return 'N/B'
  return t.remaining > 0
    ? `${eur(t.remaining)} te gaan`
    : `${eur(-t.remaining)} erboven`
}

const EMPTY = {
  naam: '',
  soort: 'verlenging' as Soort,
  start: '',
  maanden: '3',
  budget: '500',
  garantie: '',
  notitie: '',
}

export function TrajectPanel({
  slug,
  views,
  records,
  demo,
}: {
  slug: string | null
  views: TrajectView[]
  records: Traject[]
  demo: boolean
}) {
  const router = useRouter()
  const [form, setForm] = useState<typeof EMPTY | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const edit = (r: Traject | null) => {
    setMsg(null)
    setEditId(r ? r.id : null)
    setForm(
      r
        ? {
            naam: r.naam,
            soort: r.soort,
            start: r.start,
            maanden: String(r.maanden),
            budget: String(r.budget),
            garantie: r.garantie === null ? '' : String(r.garantie),
            notitie: r.notitie,
          }
        : { ...EMPTY, naam: `Verlenging ${records.length}` },
    )
  }

  const save = () => {
    if (!form || !slug) return
    const maanden = Number(form.maanden)
    const budget = Number(form.budget.replace(',', '.'))
    const garantie =
      form.garantie.trim() === ''
        ? null
        : Number(form.garantie.replace(',', '.'))
    if (!form.naam.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(form.start)) {
      setMsg('Vul een naam en een startdatum in.')
      return
    }
    if (!Number.isFinite(maanden) || !Number.isFinite(budget) || (garantie !== null && !Number.isFinite(garantie))) {
      setMsg('Maanden, budget en garantie moeten getallen zijn.')
      return
    }
    setBusy(true)
    saveTraject({
      data: {
        id: editId ?? undefined,
        slug,
        naam: form.naam.trim(),
        soort: form.soort,
        start: form.start,
        maanden,
        budget,
        garantie,
        notitie: form.notitie,
      },
    })
      .then(async () => {
        setForm(null)
        setMsg('Opgeslagen.')
        await router.invalidate()
      })
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Opslaan mislukt.'),
      )
      .finally(() => setBusy(false))
  }

  const remove = (id: string) => {
    if (!window.confirm('Dit traject verwijderen?')) return
    setBusy(true)
    deleteTraject({ data: { id } })
      .then(async () => {
        setMsg('Verwijderd.')
        await router.invalidate()
      })
      .catch((e: unknown) =>
        setMsg(e instanceof Error ? e.message : 'Verwijderen mislukt.'),
      )
      .finally(() => setBusy(false))
  }

  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="flex items-center gap-2">
        <p className="text-xs font-semibold text-muted-foreground">
          Trajecten en garantie
        </p>
        {slug && !demo ? (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto h-7"
            onClick={() => edit(null)}
          >
            Traject toevoegen
          </Button>
        ) : null}
      </div>
      {views.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {demo
            ? 'Voorbeeldaccount: geen echte trajecten.'
            : 'Nog geen traject ingevuld. Voeg het eerste traject toe met de garantie.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {[...views].reverse().map((t) => {
            const rec = records.find((r) => r.id === t.id) ?? null
            return (
              <li key={`${t.naam}-${t.start}`} className="space-y-1 rounded-lg bg-muted/40 p-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{t.naam}</span>
                  <span className="text-muted-foreground">
                    vanaf {nl(t.start)} · {t.maanden} mnd · {eur(t.budget)}/mnd
                  </span>
                  <span className="ml-auto font-medium">{weekText(t)}</span>
                </div>
                <GuaranteeBar t={t} />
                <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>
                    Omzet {eur(t.revenue)} van {eur(t.garantie)}
                  </span>
                  <span className={cn('font-semibold', t.onTrack === false && 'text-destructive', t.onTrack && 'text-positive')}>
                    {restText(t)}
                  </span>
                  <span>Nieuwe klanten: {t.clients ?? 'N/B'}</span>
                  <span>
                    Spend {eur(t.spent)} van {eur(t.totalSpend)}
                  </span>
                  {t.expectedEnd ? (
                    <span>Einde verwacht: {nl(t.expectedEnd)}</span>
                  ) : null}
                </div>
                {rec ? (
                  <div className="flex gap-2">
                    <button type="button" className="text-ai-strong hover:underline" onClick={() => edit(rec)}>
                      Wijzigen
                    </button>
                    <button type="button" className="text-destructive hover:underline" disabled={busy} onClick={() => remove(rec.id)}>
                      Verwijderen
                    </button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
      {form ? (
        <div className="grid grid-cols-2 gap-2 border-t pt-2 text-xs">
          <label className="col-span-2 space-y-0.5">
            <span>Naam</span>
            <Input value={form.naam} onChange={(e) => setForm({ ...form, naam: e.target.value })} />
          </label>
          <div className="space-y-0.5">
            <span>Soort</span>
            <div className="flex gap-1">
              <Button type="button" size="sm" variant={form.soort === 'eerste' ? 'default' : 'outline'} className="h-9 flex-1 px-2" onClick={() => setForm({ ...form, soort: 'eerste' })}>
                Eerste
              </Button>
              <Button type="button" size="sm" variant={form.soort === 'verlenging' ? 'default' : 'outline'} className="h-9 flex-1 px-2" onClick={() => setForm({ ...form, soort: 'verlenging' })}>
                Verlenging
              </Button>
            </div>
          </div>
          <label className="space-y-0.5">
            <span>Start</span>
            <Input type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          </label>
          <label className="space-y-0.5">
            <span>Maanden</span>
            <Input inputMode="numeric" value={form.maanden} onChange={(e) => setForm({ ...form, maanden: e.target.value })} />
          </label>
          <label className="space-y-0.5">
            <span>Adbudget per maand (€)</span>
            <Input inputMode="decimal" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} />
          </label>
          <label className="col-span-2 space-y-0.5">
            <span>Garantie omzet (€, leeg = geen garantie)</span>
            <Input inputMode="decimal" value={form.garantie} onChange={(e) => setForm({ ...form, garantie: e.target.value })} />
          </label>
          <label className="col-span-2 space-y-0.5">
            <span>Notitie</span>
            <Input value={form.notitie} onChange={(e) => setForm({ ...form, notitie: e.target.value })} />
          </label>
          <div className="col-span-2 flex gap-2">
            <Button size="sm" disabled={busy} onClick={save}>
              Opslaan
            </Button>
            <Button size="sm" variant="outline" onClick={() => setForm(null)}>
              Annuleren
            </Button>
          </div>
        </div>
      ) : null}
      {msg ? <p className="text-xs text-muted-foreground">{msg}</p> : null}
      <p className="text-[11px] text-muted-foreground">
        De looptijd telt op spend: één maand adbudget uitgegeven = één maand. Staat een klant even uit, dan
        loopt de klok niet door. Omzet = dealwaarde van klanten die sinds de start van het traject tekenden
        (GHL). Het streepje in de balk = waar de klant nu staat in de tijd.
      </p>
    </div>
  )
}
