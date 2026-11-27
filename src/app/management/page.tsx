import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, KpiTile, PageHeader } from "@/components/ui";
import { requireViewer, ROLE_LABEL } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/clients";
import { daysBetween, todayAmsterdam } from "@/lib/period";
import { getClientRisks } from "@/lib/risk-data";
import { cn, formatCount, formatEuro } from "@/lib/utils";

/** Agency view for managers: workload per team member and what each client contract is worth. */
export default async function ManagementPage() {
  const viewer = await requireViewer();
  if (viewer.role !== "manager") redirect("/geen-toegang");
  const supabase = await createClient();
  const today = todayAmsterdam();
  const [risks, { data: team }, { data: assignments }, { data: tasks }] = await Promise.all([
    getClientRisks(),
    supabase.from("profiles").select("user_id, full_name, email, role").order("full_name"),
    supabase.from("client_assignments").select("client_id, profile_id"),
    supabase.from("tasks").select("assignee, due_date").eq("status", "open").limit(2000),
  ]);
  const riskOf = new Map(risks.map((r) => [r.summary.client.id, r]));

  const people = (team ?? []).filter((p) => p.role !== "sales").map((p) => {
    const ids = (assignments ?? []).filter((a) => a.profile_id === p.user_id).map((a) => a.client_id).filter((id) => riskOf.has(id));
    const mine = ids.map((id) => riskOf.get(id)!);
    const own = (tasks ?? []).filter((t) => t.assignee === p.user_id);
    const spend = mine.reduce((t, r) => (r.summary.meta ? t + r.summary.meta.spend : t), 0);
    return {
      p, clients: mine.length, spend, spendKnown: mine.length > 0 && mine.every((r) => r.summary.meta), spendPartial: mine.filter((r) => !r.summary.meta).length,
      high: mine.filter((r) => r.risk.level === "hoog").length, mid: mine.filter((r) => r.risk.level === "middel").length,
      open: own.length, late: own.filter((t) => t.due_date && t.due_date < today).length,
    };
  });
  const unassigned = risks.filter((r) => !(assignments ?? []).some((a) => a.client_id === r.summary.client.id));

  const econ = risks.map((r) => {
    const c = r.summary.contract;
    const months = c?.end_date ? Math.max(1, Math.round(daysBetween(c.start_date, c.end_date) / 30.44)) : null;
    const running = Boolean(c && c.start_date <= today && (!c.end_date || c.end_date >= today));
    return { r, c, months, running, perMonth: c?.contract_value != null && months ? Number(c.contract_value) / months : null };
  });
  // Only contracts that run today count towards the monthly value; ended ones are shown but not summed.
  const known = econ.filter((e) => e.perMonth !== null && e.running);
  const ended = econ.filter((e) => e.c?.end_date && e.c.end_date < today).length;
  const mrr = known.reduce((t, e) => t + e.perMonth!, 0);
  const atRisk = known.filter((e) => e.r.risk.level === "hoog").reduce((t, e) => t + e.perMonth!, 0);

  return (
    <>
      <PageHeader title="Management" description="Werkdruk per teamlid en de waarde van elk klantcontract. Alleen zichtbaar voor managers." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile label="Actieve klanten" value={formatCount(risks.length)} caption={`${unassigned.length} zonder media buyer`} />
        <KpiTile label="Contractwaarde per maand" value={known.length ? formatEuro(mrr) : "N/B"} caption={`${known.length} lopende contracten met waarde en einddatum · ${ended} afgelopen niet meegeteld`} />
        <KpiTile label="Waarvan hoog risico" value={known.length ? formatEuro(atRisk) : "N/B"} caption="per maand, bij klanten met risicoscore ≥ 5" />
        <KpiTile label="Marge" value="N/B" caption="Kosten (uren, tools, freelancers) zijn niet vastgelegd in FITLY OS" />
      </div>

      <Card className="mb-6 overflow-x-auto">
        <div className="px-5 pt-5"><h2 className="text-sm font-semibold">Teamcapaciteit</h2><p className="text-xs text-muted-foreground">Klanten via de toewijzing op het klantprofiel; spend over de laatste 30 dagen; taken die aan de persoon zijn toegewezen.</p></div>
        <table className="mt-3 w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-y border-border">
              <th className="px-5 py-2 font-medium">Teamlid</th>
              {["Klanten", "Hoog risico", "Let op", "Spend 30 dagen", "Open taken", "Te laat"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {people.map((x) => (
              <tr key={x.p.user_id} className="border-b border-border last:border-0">
                <td className="px-5 py-2.5"><p className="font-medium">{x.p.full_name ?? x.p.email}</p><p className="text-xs text-muted-foreground">{ROLE_LABEL[x.p.role as keyof typeof ROLE_LABEL]}</p></td>
                <td className="px-3 py-2.5 text-right tabular-nums">{x.clients}</td>
                <td className={cn("px-3 py-2.5 text-right tabular-nums", x.high && "font-semibold text-bad")}>{x.high}</td>
                <td className={cn("px-3 py-2.5 text-right tabular-nums", x.mid && "text-warn")}>{x.mid}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{x.spendKnown ? formatEuro(x.spend) : x.clients ? <span title="Niet van alle klanten zijn Meta-cijfers bekend">N/B{x.spendPartial < x.clients ? <span className="block text-[11px] text-muted-foreground">≥ {formatEuro(x.spend)}, {x.spendPartial} onbekend</span> : null}</span> : "–"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{x.open}</td>
                <td className={cn("px-3 py-2.5 text-right tabular-nums", x.late && "font-semibold text-bad")}>{x.late}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {unassigned.length ? <p className="px-5 py-3 text-xs text-warn">Zonder media buyer: {unassigned.map((r) => r.summary.client.name).join(", ")}.</p> : null}
      </Card>

      <Card className="overflow-x-auto">
        <div className="px-5 pt-5"><h2 className="text-sm font-semibold">Klanteconomie</h2><p className="text-xs text-muted-foreground">Contractwaarde is wat is afgesproken, niet wat is ontvangen. Dealwaarde is wat de klant met zijn nieuwe klanten verdient (GHL), niet de omzet van Fitly.</p></div>
        <table className="mt-3 w-full min-w-[880px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-y border-border">
              <th className="px-5 py-2 font-medium">Klant</th>
              {["Contract", "Contractwaarde", "Per maand", "Adbudget", "Spend 30 dagen", "Klanten 30 dagen", "Risico"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {econ.map(({ r, c, months, perMonth, running }) => (
              <tr key={r.summary.client.id} className="border-b border-border last:border-0">
                <td className="px-5 py-2.5"><Link href={`/klanten/${r.summary.client.slug}`} className="font-medium hover:underline">{r.summary.client.name}</Link></td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs tabular-nums">{c ? `${formatDate(c.start_date)} – ${c.end_date ? formatDate(c.end_date) : "open"}${months ? ` (${months} mnd)` : ""}` : "geen contract"}{c && !running ? <span className="block text-bad">{c.start_date > today ? "nog niet gestart" : "afgelopen"}</span> : null}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{c?.contract_value != null ? formatEuro(Number(c.contract_value)) : "N/B"}</td>
                <td className={cn("px-3 py-2.5 text-right tabular-nums", running ? "font-semibold" : "text-muted-foreground")}>{formatEuro(perMonth)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{c?.ad_budget != null ? formatEuro(Number(c.ad_budget)) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{r.summary.meta ? formatEuro(r.summary.meta.spend) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{r.summary.ghl ? formatCount(r.summary.ghl.clients) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right"><Link href="/risico" className={cn("whitespace-nowrap text-xs font-medium hover:underline", r.risk.level === "hoog" ? "text-bad" : r.risk.level === "middel" ? "text-warn" : "text-muted-foreground")}>{r.risk.level}{r.risk.score ? ` · ${r.risk.score}` : ""}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
