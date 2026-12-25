import { ActionForm } from "@/components/action-form";
import { Field, Input, Select } from "@/components/form";
import { cn } from "@/lib/utils";
import { restText, weekText, type Traject, type TrajectView } from "@/lib/trajecten";
import { deleteTrajectAction, saveTrajectAction } from "./actions";

/**
 * Trajecten of one account in the side panel of Performance Overview: per phase the spend clock, the
 * guarantee and what is left, plus forms to enter or change a phase (managers only).
 */

type N = number | null;
const eur = (v: N) => (v === null ? "N/B" : `€${Math.round(v).toLocaleString("nl-NL")}`);
const nl = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("-") : "N/B");

export function GuaranteeBar({ t }: { t: TrajectView }) {
  return (
    <div className="relative h-2 w-full min-w-24 overflow-hidden rounded-full bg-muted">
      {t.revenueShare === null ? null : (
        <div className={cn("h-full rounded-full", t.onTrack ? "bg-good" : "bg-bad")} style={{ width: `${Math.min(100, t.revenueShare * 100)}%` }} />
      )}
      {t.timeShare === null ? null : (
        <div className="absolute top-0 h-full w-0.5 bg-foreground/60" style={{ left: `${Math.min(100, t.timeShare * 100)}%` }} title="Waar de klant nu staat in de tijd (spend)" />
      )}
    </div>
  );
}

function TrajectFields({ clientId, r, nextName }: { clientId: string; r: Traject | null; nextName: string }) {
  const id = (f: string) => `traject-${r?.id ?? "nieuw"}-${f}`;
  return (
    <div className="grid grid-cols-2 gap-3">
      <input type="hidden" name="client_id" value={clientId} />
      {r ? <input type="hidden" name="id" value={r.id} /> : null}
      <div className="col-span-2"><Field label="Naam" htmlFor={id("naam")}><Input id={id("naam")} name="naam" defaultValue={r?.naam ?? nextName} required maxLength={80} /></Field></div>
      <Field label="Soort" htmlFor={id("soort")}>
        <Select id={id("soort")} name="soort" defaultValue={r?.soort ?? "verlenging"}>
          <option value="eerste">Eerste traject</option>
          <option value="verlenging">Verlenging</option>
        </Select>
      </Field>
      <Field label="Start" htmlFor={id("start_date")}><Input type="date" id={id("start_date")} name="start_date" defaultValue={r?.start ?? ""} required /></Field>
      <Field label="Maanden" htmlFor={id("maanden")}><Input id={id("maanden")} name="maanden" inputMode="numeric" defaultValue={String(r?.maanden ?? 3)} required /></Field>
      <Field label="Adbudget per maand (€)" htmlFor={id("budget_per_maand")}><Input id={id("budget_per_maand")} name="budget_per_maand" inputMode="decimal" defaultValue={String(r?.budget ?? 500)} required /></Field>
      <div className="col-span-2"><Field label="Garantie omzet (€, leeg = geen garantie)" htmlFor={id("garantie")}><Input id={id("garantie")} name="garantie" inputMode="decimal" defaultValue={r?.garantie === null || r?.garantie === undefined ? "" : String(r.garantie)} /></Field></div>
      <div className="col-span-2"><Field label="Notitie" htmlFor={id("notitie")}><Input id={id("notitie")} name="notitie" defaultValue={r?.notitie ?? ""} maxLength={1000} /></Field></div>
    </div>
  );
}

export function TrajectPanel({ clientId, views, records, demo, canWrite }: { clientId: string | null; views: TrajectView[]; records: Traject[]; demo: boolean; canWrite: boolean }) {
  const write = canWrite && !demo && clientId;
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <p className="text-xs font-semibold text-muted-foreground">Trajecten en garantie</p>
      {views.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {demo ? "Voorbeeldaccount: geen echte trajecten." : "Nog geen traject ingevuld. Voeg het eerste traject toe met de garantie."}
        </p>
      ) : (
        <ul className="space-y-2">
          {[...views].reverse().map((t) => {
            const rec = records.find((r) => r.id === t.id) ?? null;
            return (
              <li key={`${t.naam}-${t.start}`} className="space-y-1.5 rounded-lg bg-muted/60 p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{t.naam}</span>
                  <span className="text-muted-foreground">vanaf {nl(t.start)} · {t.maanden} mnd · {eur(t.budget)}/mnd</span>
                  <span className="ml-auto font-medium">{weekText(t)}</span>
                </div>
                <GuaranteeBar t={t} />
                <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>Omzet {eur(t.revenue)} van {eur(t.garantie)}</span>
                  <span className={cn("font-semibold", t.onTrack === false && "text-bad", t.onTrack && "text-good")}>{restText(t)}</span>
                  <span>Nieuwe klanten: {t.clients ?? "N/B"}</span>
                  <span>Spend {eur(t.spent)} van {eur(t.totalSpend)}</span>
                  {t.expectedEnd ? <span>Einde verwacht: {nl(t.expectedEnd)}</span> : null}
                  {t.done ? <span className="font-semibold">Afgerond: verlengen?</span> : null}
                </div>
                {write && rec ? (
                  <div className="flex flex-wrap items-start gap-3 pt-1">
                    <details className="w-full">
                      <summary className="cursor-pointer font-medium underline-offset-2 hover:underline">Wijzigen</summary>
                      <div className="mt-3">
                        <ActionForm action={saveTrajectAction} reset={false}>
                          <TrajectFields clientId={clientId} r={rec} nextName={rec.naam} />
                        </ActionForm>
                      </div>
                    </details>
                    <form action={deleteTrajectAction}>
                      <input type="hidden" name="id" value={rec.id} />
                      <button type="submit" className="font-medium text-bad hover:underline">Verwijderen</button>
                    </form>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {write ? (
        <details>
          <summary className="cursor-pointer text-sm font-semibold">+ Traject toevoegen</summary>
          <div className="mt-3">
            <ActionForm action={saveTrajectAction}>
              <TrajectFields clientId={clientId} r={null} nextName={records.length ? `Verlenging ${records.length}` : "Traject 1"} />
            </ActionForm>
          </div>
        </details>
      ) : !demo ? (
        <p className="text-[11px] text-muted-foreground">Alleen managers kunnen trajecten toevoegen of wijzigen.</p>
      ) : null}
      <p className="text-[11px] text-muted-foreground">
        De looptijd telt op spend: één maand adbudget uitgegeven = één maand. Staat een klant even uit, dan loopt de klok niet
        door. Omzet = dealwaarde van klanten die sinds de start van het traject tekenden (GHL). Het streepje in de balk = waar
        de klant nu staat in de tijd.
      </p>
    </div>
  );
}
