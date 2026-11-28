import type { ClientDashboard } from "@/lib/client-dashboard";
import { bottleneck, briefing, decisionCenter, type EngineInput } from "@/lib/decision-engine";

/**
 * The decision part of the client dashboard, shared by the page and the Softr export, so both show
 * the same briefing and bottleneck for the same data.
 */

const SEGMENT: Record<string, string> = { ems: "EMS", personal_training: "PT", gym: "Sportschool" };

export function dashboardDecision(d: ClientDashboard) {
  const g = d.ghlKnown ? d.ghlTotals : null;
  const bench = (metric: string) => {
    const seg = SEGMENT[d.client.type ?? ""] ?? "Overig";
    const row = (d.benchmarks as { segment: string; period: string; metric: string; median: number | null }[]).find((b) => b.segment === seg && b.metric === metric && b.period === "totaal");
    return row?.median != null ? Number(row.median) : null;
  };
  const tired = d.creatives.filter((c) => c.live && c.advice?.reasons.some((r) => r.toLowerCase().includes("frequentie"))).length;
  const pausedWinner = d.creatives
    .filter((c) => !c.live && c.clients !== null && c.clients >= 2 && c.costPerClient !== null)
    .sort((a, b) => a.costPerClient! - b.costPerClient!)[0];
  const input: EngineInput = {
    today: d.today, periodEnd: d.dataEnd ?? d.period.until, historical: d.historical,
    spend: d.k.spend, metaLeads: d.summary.meta?.metaLeads ?? null, cpl: d.k.cpl, prevCpl: d.prevK?.cpl ?? null, prevKnown: d.prevKnown,
    accountCpl: d.account.cpl,
    ghl: g ? { leads: g.leads, intakes: g.intakes, shows: g.shows, noShows: g.noShows, clients: g.clients } : null,
    bench: { bookingRate: bench("booking_rate"), cpl: bench("cpl"), costPerClient: bench("cost_per_client") },
    costPerClient: d.k.costPerClient,
    guarantee: { target: d.guarantee.target, revenue: d.guarantee.revenue, recovery: d.guarantee.recovery, end: d.guarantee.end, daysLeft: d.guarantee.daysLeft },
    tiredAds: tired,
    pausedWinner: pausedWinner ? { name: pausedWinner.name, costPerClient: pausedWinner.costPerClient!, clients: pausedWinner.clients! } : null,
    lastShootDay: (d.shootDays[0] as { shoot_date: string } | undefined)?.shoot_date ?? null,
    unusedAssets: d.unusedAssets.length,
    callDataKnown: d.callDataKnown,
    followUp: d.followUp ? { callRate: d.followUp.callRate, medianFirstCallMinutes: d.followUp.medianFirstCallMinutes, calledLeads: d.followUp.calledLeads, leads: g?.leads ?? 0 } : null,
    intakesIncomplete: d.quality.intakesIncomplete,
    showsUnseparated: d.quality.showsUnseparated,
  };
  const b = bottleneck(input);
  const items = briefing(input, b);
  return { bottleneck: b, briefing: items, decision: decisionCenter(input, b, items, d.mediaBuyer), ghl: g };
}
