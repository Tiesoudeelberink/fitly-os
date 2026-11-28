import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClientDashboard, type ClientDashboard } from "@/lib/client-dashboard";
import { dashboardDecision } from "@/lib/dashboard-view";
import { bookingRate, change, closingRate, showRate } from "@/lib/kpi";
import { STATUS_LABEL, TYPE_LABEL } from "@/lib/clients";
import { DECISION_LABEL } from "@/lib/advice";

export const maxDuration = 300;

/**
 * The client dashboard of every client (or ?klant=slug), computed by the same functions as the page in
 * FITLY OS, for the Softr app. One JSON per client with all five periods, so Softr shows exactly the
 * same figures and only renders. Managers only; no personal data of leads. Unknown stays null.
 */
const SEGMENT = { ems: "EMS", personal_training: "PT", gym: "Sportschool" };
const PERIODS = ["7d", "14d", "30d", "eerste3m", "lifetime"] as const;
const r2 = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);

function periodView(d: ClientDashboard) {
  const { bottleneck, briefing, ghl: g } = dashboardDecision(d);
  const m = d.summary.meta;
  return {
    key: d.period.key, label: d.period.label, since: d.period.since, until: d.period.until, prevKnown: d.prevKnown,
    kpi: {
      spend: r2(d.k.spend), metaLeads: m?.metaLeads ?? null, cpl: r2(d.k.cpl), intakes: g?.intakes ?? null,
      shows: d.quality.showsUnseparated ? null : g?.shows ?? null, clients: g?.clients ?? null, ghlLeads: g?.leads ?? null,
      costPerClient: r2(d.k.costPerClient), revenue: r2(d.revenue),
      spendChange: d.prevKnown ? r2(change(d.k.spend, d.prevK?.spend)) : null,
      leadsChange: d.prevKnown ? r2(change(m?.metaLeads, d.prev?.meta?.metaLeads)) : null,
      cplChange: d.prevKnown ? r2(change(d.k.cpl, d.prevK?.cpl)) : null,
    },
    sales: {
      bookingRate: d.quality.intakesIncomplete ? null : r2(g ? bookingRate(g.intakes, g.leads) : null),
      showRate: g && g.noShows > 0 ? r2(showRate(g.shows, g.noShows)) : null,
      closingRate: d.quality.showsUnseparated ? null : r2(g ? closingRate(g.clients, g.shows) : null),
      noShows: g?.noShows ?? null,
    },
    trend: d.trend.map((w) => ({ week: w.week, spend: r2(w.spend), metaLeads: w.metaLeads, cpl: r2(w.cpl), intakes: w.intakes, clients: w.clients })),
    creatives: [...d.creatives]
      .sort((a, b) => (a.costPerClient ?? Infinity) - (b.costPerClient ?? Infinity) || (a.cpl ?? Infinity) - (b.cpl ?? Infinity))
      .slice(0, 20)
      .map((c) => ({
        name: c.name, live: c.live, status: c.assetStatus, ads: c.adIds.length, linked: c.linked, driveUrl: c.driveUrl,
        spend: r2(c.spend), metaLeads: c.metaLeads, cpl: r2(c.cpl), clients: c.clients, costPerClient: r2(c.costPerClient),
        advice: c.advice ? DECISION_LABEL[c.advice.decision] : null, adviceWhy: c.advice?.reasons.join(" ") ?? null,
      })),
    appointments: d.appointments ? { ...d.appointments, intakeToClient: r2(d.appointments.intakeToClient), showCoverage: r2(d.appointments.showCoverage) } : null,
    followUp: d.followUp ? {
      ...d.followUp,
      callRate: r2(d.followUp.callRate), pickUpRate: r2(d.followUp.pickUpRate),
      medianFirstCallMinutes: d.followUp.medianFirstCallMinutes === null ? null : Math.round(d.followUp.medianFirstCallMinutes),
    } : null,
    bottleneck, briefing,
  };
}

function common(d: ClientDashboard) {
  const plans = d.plans as { kind: string; title: string; details: string | null; due_date: string | null; status: string }[];
  const tasks = d.tasks as unknown as { title: string; due_date: string | null; urgency: string | null; evaluation_date: string | null; profiles: { full_name: string | null; email: string } | null }[];
  const t = d.terms;
  return {
    slug: d.client.slug, name: d.client.name, type: d.client.type ? TYPE_LABEL[d.client.type] : null, city: d.client.city,
    status: STATUS_LABEL[d.client.status], mediaBuyer: d.mediaBuyer, week: d.week, phase: t.phase ?? null,
    historical: d.historical, dataEnd: d.dataEnd, metaEnd: d.metaSync?.range_end ?? null, ghlEnd: d.ghlSync?.range_end ?? null,
    lastOptimisation: d.lastOptimisation,
    guarantee: { ...d.guarantee, revenue: r2(d.guarantee.revenue), progress: r2(d.guarantee.progress), remaining: r2(d.guarantee.remaining) },
    forecast: { ...d.forecast, next30: r2(d.forecast.next30), avgDeal: r2(d.forecast.avgDeal) },
    campaign: {
      activeCampaigns: d.activeCampaigns, activeAds: d.activeAds, offer: d.contract?.offer ?? null,
      funnelVersion: (d.funnelVersions[0] as { name: string } | undefined)?.name ?? null, adBudget: d.contract?.ad_budget ?? null,
    },
    quality: d.quality, callDataKnown: d.callDataKnown,
    plans: plans.map((p) => ({ kind: p.kind, title: p.title, details: p.details, due: p.due_date, status: p.status })),
    tasks: tasks.map((x) => ({ title: x.title, due: x.due_date, urgency: x.urgency, evaluate: x.evaluation_date, owner: x.profiles ? x.profiles.full_name ?? x.profiles.email : null })),
    content: {
      liveAds: d.creatives.filter((c) => c.live).length, retest: d.assets.filter((a) => a.status === "retest").length,
      unused: d.unusedAssets.length, videos: d.assets.length,
      lastShoot: (d.shootDays[0] as { shoot_date: string } | undefined)?.shoot_date ?? null,
      proposedLinks: d.links.filter((l) => l.match_status === "voorgesteld").length,
      confirmedLinks: d.links.filter((l) => l.match_status === "bevestigd").length,
    },
    contract: d.contract ? {
      start: d.contract.start_date, end: d.contract.end_date, value: d.contract.contract_value, adBudget: d.contract.ad_budget,
      standardDeal: d.contract.standard_deal_value, guaranteeType: d.contract.guarantee_type, target: d.contract.guarantee_target,
      discount: t.discount ?? null, extension: t.extension_terms ?? null, renewal: t.renewal_terms ?? d.contract.renewal_status ?? null,
    } : null,
    structure: d.structure.map((c) => ({ campaign: c.campaign, adsets: [...c.adsets.entries()].map(([id, ads]) => ({ id, ads: ads.map((a) => ({ name: a.name, status: a.status })) })) })),
    funnelVersions: d.funnelVersions,
    scripts: (d.content as { title: string; hook: string | null; angle: string | null; script: string | null }[]).filter((c) => c.script || c.hook),
    log: (d.log as { kind: string; title: string; details: string | null; happened_on: string; source: string }[]).slice(0, 40),
    history: d.snapshots.map((s) => ({ start: s.period_start, end: s.period_end, scope: s.scope, ...s.metrics })),
    benchmarks: (d.benchmarks as { segment: string; period: string; metric: string; median: number | null; sample_size: number | null }[])
      .filter((b) => b.segment === ((SEGMENT as Record<string, string>)[d.client.type ?? ""] ?? "Overig") || b.segment === "Alle"),
    breakdowns: d.breakdowns,
    updates: (d.updates as { kind: string; period_start: string; period_end: string; status: string; body: string }[]).slice(0, 4),
  };
}

export async function GET(request: Request) {
  const viewer = await getViewer();
  if (viewer?.role !== "manager") return Response.json({ error: "Alleen managers" }, { status: 403 });
  const only = new URL(request.url).searchParams.get("klant");
  const supabase = await createClient();
  let q = supabase.from("clients").select("slug").eq("is_demo", false).order("name");
  if (only) q = q.eq("slug", only);
  const { data: clients, error } = await q;
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const out = [];
  // One client and period after another: the aggregates are heavy and hit the statement timeout in parallel.
  for (const { slug } of clients ?? []) {
    const views = [];
    let base: ClientDashboard | null = null;
    for (const p of PERIODS) {
      const d = await getClientDashboard(slug, { periode: p });
      if (!d) continue;
      if (p === "eerste3m" && d.period.key !== "eerste3m") continue; // no guarantee start: not offered
      base ??= d;
      views.push(periodView(d));
    }
    if (base) out.push({ ...common(base), periods: views });
  }
  return Response.json({ generatedAt: new Date().toISOString(), clients: out });
}
