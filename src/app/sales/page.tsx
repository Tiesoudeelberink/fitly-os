import Link from "next/link";
import { Card, EmptyState, KpiTile, PageHeader } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STAGE_LABEL } from "@/lib/funnel";
import { parsePeriod, periodQuery, todayAmsterdam } from "@/lib/period";
import { cn, formatCount, formatEuro, formatPct } from "@/lib/utils";

type StageRow = { client_id: string; stage: string; deal: string; leads: number };
type SummaryRow = { client_id: string; leads: number; intakes: number; shows: number; no_shows: number; clients: number; deal_value: number | null; clients_without_value: number; open_leads: number; median_days_to_client: number | null };

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const OPEN_STAGES = ["nieuwe_lead", "follow_up", "intake_gepland", "no_show"];

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  await requireViewer();
  const sp = await searchParams;
  const period = parsePeriod(sp, todayAmsterdam());
  const supabase = await createClient();
  const [{ data: clients }, { data: funnel }, { data: stages }] = await Promise.all([
    supabase.from("clients").select("id, slug, name, status").not("ghl_location_id", "is", null).eq("is_demo", false).order("name"),
    supabase.rpc("client_lead_summary", { p_since: period.since, p_until: period.until }),
    supabase.rpc("lead_stage_counts", { p_since: period.since, p_until: period.until }),
  ]);

  const rows = (clients ?? []).map((c) => {
    const f = ((funnel ?? []) as SummaryRow[]).find((r) => r.client_id === c.id);
    const st = ((stages ?? []) as StageRow[]).filter((r) => r.client_id === c.id);
    const byStage = (s: string, open?: boolean) => st.filter((r) => r.stage === s && (open === undefined || (r.deal === "open") === open)).reduce((t, r) => t + n(r.leads), 0);
    return {
      c,
      leads: n(f?.leads), intakes: n(f?.intakes), shows: n(f?.shows), noShows: n(f?.no_shows),
      clients: n(f?.clients), dealValue: f?.deal_value == null ? null : Number(f.deal_value), withoutValue: n(f?.clients_without_value), open: n(f?.open_leads),
      lost: byStage("niet_geinteresseerd"),
      openByStage: OPEN_STAGES.map((s) => [s, byStage(s, true)] as const),
      median: f?.median_days_to_client == null ? null : Number(f.median_days_to_client),
    };
  });
  const total = rows.reduce(
    (t, r) => ({ leads: t.leads + r.leads, intakes: t.intakes + r.intakes, shows: t.shows + r.shows, noShows: t.noShows + r.noShows, clients: t.clients + r.clients, open: t.open + r.open, dealValue: r.dealValue === null ? t.dealValue : (t.dealValue ?? 0) + r.dealValue, withoutValue: t.withoutValue + r.withoutValue }),
    { leads: 0, intakes: 0, shows: 0, noShows: 0, clients: 0, open: 0, dealValue: null as number | null, withoutValue: 0 },
  );
  const rate = (a: number, b: number) => (b > 0 ? a / b : null);
  const pq = periodQuery(period);

  return (
    <>
      <PageHeader
        title="Sales & funnel"
        description="Wat er met de leads gebeurt na de advertentie: van aanmelding tot intake, show en klant. Per klant met GHL, op leaddatum."
      />
      <div className="mb-5"><PeriodFilter period={period} base="/sales" /></div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <KpiTile label="Leads" value={formatCount(total.leads)} caption={`${formatCount(total.open)} nog open`} />
        <KpiTile label="Lead → intake" value={formatPct(rate(total.intakes, total.leads))} caption={`${total.intakes} intakes`} />
        <KpiTile label="Show-rate" value={formatPct(rate(total.shows, total.shows + total.noShows))} caption={`${total.shows} shows · ${total.noShows} no-shows`} />
        <KpiTile label="Lead → klant" value={formatPct(rate(total.clients, total.leads))} caption={`${total.clients} klanten`} />
        <KpiTile label="Dealwaarde" value={formatEuro(total.dealValue)} caption={total.withoutValue ? `${total.withoutValue} klant(en) zonder dealwaarde` : `gem. ${formatEuro(total.clients && total.dealValue !== null ? total.dealValue / total.clients : null)} per klant`} />
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Geen klanten met GHL" reason="Koppel een GHL-subaccount aan een klant om de salesfunnel te zien." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-5 py-3 font-medium">Klant</th>
                {["Leads", "Lead → intake", "Shows", "No-shows", "Show-rate", "Lead → klant", "Klanten", "Dealwaarde", "Dagen tot klant"].map((h) => (
                  <th key={h} className="px-3 py-3 text-right font-medium">{h}</th>
                ))}
                <th className="px-5 py-3 font-medium">Open per fase</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const showRate = rate(r.shows, r.shows + r.noShows);
                return (
                  <tr key={r.c.id} className="border-b border-border last:border-0">
                    <td className="px-5 py-3"><Link href={`/command-center/${r.c.slug}?${pq}`} className="font-medium hover:underline">{r.c.name}</Link></td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.leads}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatPct(rate(r.intakes, r.leads))}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.shows}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.noShows}</td>
                    <td className={cn("px-3 py-3 text-right tabular-nums", showRate !== null && r.shows + r.noShows >= 5 && showRate < 0.6 && "font-semibold text-bad")}>{formatPct(showRate)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatPct(rate(r.clients, r.leads))}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">{r.clients}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.clients ? formatEuro(r.dealValue) : "–"}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{r.median !== null ? Math.round(r.median) : "–"}</td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">
                      {r.openByStage.filter(([, v]) => v > 0).map(([s, v]) => `${STAGE_LABEL[s]} ${v}`).join(" · ") || "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Bron: GoHighLevel (fases vertaald per klant, zie Datakwaliteit). Intakes en shows tellen leads die die fase ooit bereikten (sinds de fase-vlaggen; daarvoor de huidige fase). Shows = leads die op de afspraak kwamen (fase show of klant). Show-rate = shows / (shows + no-shows), dus alleen afspraken die al geweest zijn. Dagen tot klant = mediaan tussen leaddatum en klantdatum. Recente leads hebben nog tijd nodig om klant te worden.
      </p>
    </>
  );
}
