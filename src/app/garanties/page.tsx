import Link from "next/link";
import { Card, PageHeader, Panel, StatusDot } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/form";
import { addCheckinAction, setClientStatusAction, setRenewalAction } from "@/app/ops-actions";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CLIENT_SELECT, STATUS_LABEL, STATUSES, currentContract, formatDate, type ClientRow } from "@/lib/clients";
import { daysBetween, todayAmsterdam } from "@/lib/period";
import { cn, formatEuro } from "@/lib/utils";

const RENEWAL: Record<string, string> = {
  nog_niet_besproken: "Nog niet besproken",
  in_gesprek: "In gesprek",
  verlengd: "Verlengd",
  stopt: "Stopt",
};

/** First day of stored GHL leads (one-off import of 27-11-2026). */
const GHL_DATA_START = "2026-08-01";

type Verdict = { label: string; tone: "good" | "warn" | "bad" | "neutral" };

export default async function GuaranteesPage() {
  const viewer = await requireViewer();
  const today = todayAmsterdam();
  const supabase = await createClient();
  const [{ data: clientData }, { data: won }, { data: spendRows }, { data: checkins }, { data: reports }] = await Promise.all([
    supabase.from("clients").select(CLIENT_SELECT).neq("status", "gestopt").eq("is_demo", false).order("name"),
    supabase.from("leads").select("client_id, client_date, deal_value").eq("stage", "klant"),
    supabase.rpc("contract_spend"),
    supabase.from("client_checkins").select("client_id, score, checked_on, notes").order("checked_on", { ascending: false }),
    supabase.from("report_snapshots").select("client_id, period_start, period_end, metrics").eq("scope", "total"),
  ]);
  const clients = (clientData ?? []) as unknown as ClientRow[];
  const spendOf = new Map(((spendRows ?? []) as { contract_id: string; spend: number }[]).map((r) => [r.contract_id, Number(r.spend)]));

  const rows = clients.map((c) => {
    const contract = currentContract(c.contracts);
    const hasGhl = Boolean(c.ghl_location_id);
    let achieved: number | null = null;
    let clientsWon = 0;
    // GHL leads are only stored from GHL_DATA_START: an earlier contract cannot be measured.
    const covered = Boolean(contract && contract.start_date >= GHL_DATA_START);
    if (contract && hasGhl && covered) {
      const inPeriod = (won ?? []).filter(
        (l) => l.client_id === c.id && l.client_date && l.client_date >= contract.start_date && (!contract.end_date || l.client_date <= contract.end_date),
      );
      clientsWon = inPeriod.length;
      achieved = inPeriod.reduce((t, l) => t + Number(l.deal_value ?? 0), 0);
    }
    const target = contract?.guarantee_target != null ? Number(contract.guarantee_target) : null;
    const total = contract?.end_date ? daysBetween(contract.start_date, contract.end_date) + 1 : null;
    const elapsed = contract ? Math.max(0, Math.min(total ?? Infinity, daysBetween(contract.start_date, today) + 1)) : 0;
    const running = Boolean(contract && contract.start_date <= today && (!contract.end_date || contract.end_date >= today));
    const forecast = achieved !== null && total && elapsed > 14 && running ? (achieved / elapsed) * total : null;
    const report = (reports ?? []).find(
      (r) => r.client_id === c.id && contract && r.period_start <= (contract.end_date ?? today) && r.period_end >= contract.start_date,
    );
    const reportRevenue = report ? (report.metrics as { revenue?: number }).revenue ?? null : null;

    let verdict: Verdict;
    if (!contract) verdict = { label: "Geen contract", tone: "neutral" };
    else if (target === null) verdict = { label: "Geen garantiedoel", tone: "neutral" };
    else if (!hasGhl) verdict = { label: "Niet meetbaar (geen GHL)", tone: "neutral" };
    else if (achieved === null) verdict = { label: "Niet meetbaar (GHL-data vanaf 1-8-2026)", tone: "neutral" };
    else if (achieved >= target) verdict = { label: "Gehaald", tone: "good" };
    else if (!running && contract.end_date && contract.end_date < today) verdict = { label: "Afgelopen, niet gehaald", tone: "bad" };
    else if (forecast !== null && forecast >= target) verdict = { label: "Op koers", tone: "good" };
    else if (forecast !== null) verdict = { label: "Risico", tone: "warn" };
    else verdict = { label: "Te vroeg om te zeggen", tone: "neutral" };

    const checkin = (checkins ?? []).find((k) => k.client_id === c.id) ?? null;
    return { c, contract, covered, target, achieved, clientsWon, forecast, total, elapsed, running, verdict, reportRevenue, spend: contract ? spendOf.get(contract.id) ?? null : null, checkin };
  });

  const renewalsSoon = rows.filter((r) => r.contract?.end_date && daysBetween(today, r.contract.end_date) <= 30);

  return (
    <>
      <PageHeader
        title="Garanties & contracten"
        description="Resultaatgarantie per klant, looptijd, verlenging en tevredenheid. Behaald = dealwaarde van klanten met een klantdatum binnen de contractperiode (GHL), geen ontvangen omzet."
      />
      <Card className="mb-6 overflow-x-auto">
        <table className="w-full min-w-[1320px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-5 py-3 font-medium">Klant</th>
              <th className="px-3 py-3 font-medium">Contract</th>
              <th className="px-3 py-3 text-right font-medium">Garantiedoel</th>
              <th className="px-3 py-3 text-right font-medium">Behaald</th>
              <th className="px-3 py-3 text-right font-medium">Prognose</th>
              <th className="px-3 py-3 font-medium">Garantie</th>
              <th className="px-3 py-3 text-right font-medium">Spend / budget</th>
              <th className="px-3 py-3 font-medium">Verlenging</th>
              <th className="px-3 py-3 font-medium">Tevredenheid</th>
              {viewer.role === "manager" ? <th className="px-5 py-3 font-medium">Klantstatus</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.c.id} className="border-b border-border align-top last:border-0">
                <td className="min-w-44 px-5 py-3">
                  <Link href={`/klanten/${r.c.slug}`} className="font-medium hover:underline">{r.c.name}</Link>
                </td>
                <td className="px-3 py-3">
                  {r.contract ? (
                    <>
                      <p className="whitespace-nowrap">{formatDate(r.contract.start_date)} – {r.contract.end_date ? formatDate(r.contract.end_date) : "doorlopend"}</p>
                      <p className="whitespace-nowrap text-xs text-muted-foreground">
                        {r.running && r.contract.end_date ? `nog ${daysBetween(today, r.contract.end_date)} dagen` : r.contract.end_date && r.contract.end_date < today ? `${daysBetween(r.contract.end_date, today)} dagen geleden afgelopen` : r.running ? "loopt" : "start later"}
                      </p>
                    </>
                  ) : <span className="text-muted-foreground">N/B</span>}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{formatEuro(r.target)}</td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {formatEuro(r.achieved)}
                  {r.achieved !== null && r.target ? <p className="whitespace-nowrap text-xs text-muted-foreground">{Math.round((r.achieved / r.target) * 100)}% · {r.clientsWon} klanten</p> : null}
                  {r.reportRevenue != null ? <p className="whitespace-nowrap text-xs text-muted-foreground">rapport: {formatEuro(r.reportRevenue)}</p> : null}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{r.forecast !== null ? formatEuro(r.forecast) : "–"}</td>
                <td className="px-3 py-3"><span className="inline-flex items-center gap-1.5 whitespace-nowrap"><StatusDot tone={r.verdict.tone} />{r.verdict.label}</span></td>
                <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                  {r.spend !== null && r.covered ? formatEuro(r.spend) : r.c.meta_ad_account_id && r.covered ? "€ 0" : "N/B"}
                  <span className="text-muted-foreground"> / {formatEuro(r.contract?.ad_budget ?? null)}</span>
                </td>
                <td className="px-3 py-3">
                  {r.contract && viewer.role === "manager" ? (
                    <form action={setRenewalAction} className="flex gap-1">
                      <input type="hidden" name="contract_id" value={r.contract.id} />
                      <select name="renewal_status" defaultValue={r.contract.renewal_status ?? "nog_niet_besproken"} aria-label="Verlenging" className="h-8 rounded-md border border-border bg-card px-2 text-xs">
                        {Object.entries(RENEWAL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <button type="submit" className="h-8 rounded-md border border-border px-2 text-xs hover:bg-muted">Opslaan</button>
                    </form>
                  ) : (
                    <span className="text-xs">{RENEWAL[r.contract?.renewal_status ?? "nog_niet_besproken"]}</span>
                  )}
                </td>
                <td className="px-3 py-3">
                  {r.checkin ? (
                    <>
                      <p className={cn("font-semibold tabular-nums", r.checkin.score! >= 8 ? "text-good" : r.checkin.score! <= 5 ? "text-bad" : "")}>{r.checkin.score}/10</p>
                      <p className="text-xs text-muted-foreground">{formatDate(r.checkin.checked_on)}</p>
                    </>
                  ) : <span className="text-xs text-muted-foreground">Nog geen check-in</span>}
                </td>
                {viewer.role === "manager" ? (
                  <td className="px-5 py-3">
                    <form action={setClientStatusAction} className="flex gap-1">
                      <input type="hidden" name="client_id" value={r.c.id} />
                      <select name="status" defaultValue={r.c.status} aria-label="Klantstatus" className="h-8 rounded-md border border-border bg-card px-2 text-xs">
                        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select>
                      <button type="submit" className="h-8 rounded-md border border-border px-2 text-xs hover:bg-muted">Opslaan</button>
                    </form>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="-mt-3 mb-6 text-xs text-muted-foreground">
        Meta- en GHL-data lopen vanaf 1-8-2026: oudere contracten zijn N/B, niet nul. Prognose = behaald tot nu toe, doorgetrokken naar de hele looptijd (vanaf dag 15). &quot;Rapport&quot; = garantie-omzet uit het Performance Report (snapshot), ter controle. Gestopte klanten staan niet in dit overzicht.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Verlengingen" description="Contracten die binnen 30 dagen aflopen of al zijn afgelopen.">
          {renewalsSoon.length ? (
            <ul className="space-y-2 text-sm">
              {renewalsSoon
                .sort((a, b) => a.contract!.end_date!.localeCompare(b.contract!.end_date!))
                .map((r) => (
                  <li key={r.c.id} className="flex justify-between gap-3">
                    <Link href={`/klanten/${r.c.slug}`} className="hover:underline">{r.c.name}</Link>
                    <span className="text-muted-foreground">
                      {r.contract!.end_date! < today ? "afgelopen" : "loopt af"} {formatDate(r.contract!.end_date!)} · {RENEWAL[r.contract!.renewal_status ?? "nog_niet_besproken"]}
                    </span>
                  </li>
                ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Geen contracten die binnenkort aflopen.</p>}
        </Panel>
        {viewer.role !== "sales" ? (
          <Panel title="Tevredenheid vastleggen" description="Na een evaluatiegesprek of klantcontact: hoe tevreden is de klant (1–10)?">
            <ActionForm action={addCheckinAction} submit="Check-in opslaan">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Klant" htmlFor="ci_client" className="sm:col-span-2">
                  <Select id="ci_client" name="client_id" required defaultValue="">
                    <option value="" disabled>Kies…</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </Field>
                <Field label="Score" htmlFor="score"><Input id="score" name="score" type="number" min={1} max={10} required /></Field>
                <Field label="Datum" htmlFor="checked_on"><Input id="checked_on" name="checked_on" type="date" defaultValue={today} required /></Field>
              </div>
              <Field label="Notitie" htmlFor="ci_notes"><Textarea id="ci_notes" name="notes" rows={2} placeholder="Wat zei de klant? Zorgen, wensen, kansen voor verlenging." /></Field>
            </ActionForm>
          </Panel>
        ) : null}
      </div>
    </>
  );
}
