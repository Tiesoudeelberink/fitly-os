import { getViewer } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getClientDashboard, type ClientDashboard } from "@/lib/client-dashboard";
import { dashboardDecision } from "@/lib/dashboard-view";
import { MIN_BASE, bookingRate, change, closingRate, costPerClient, ratio, showRate } from "@/lib/kpi";
import { addDays, daysBetween } from "@/lib/period";
import { contentIntel } from "@/lib/content-intel";
import { creativeWeeks } from "@/lib/creative-series";
import type { DailyRow, LeadRow } from "@/lib/creative-series";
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
/** Long ad copy is cut for the Softr text field; the full text stays in FITLY OS. */
const clip = (t: string | null, n: number) => (t && t.length > n ? `${t.slice(0, n)}…` : t);
const r2 = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);

/** Thumbnails stay in the private bucket; the export carries signed links that expire (7 days). */
const THUMB_TTL = 7 * 86_400;
type Thumbs = Map<string, string>;

const series = (xs: ClientDashboard["trend"]) => xs.map((w) => ({ week: w.week, spend: r2(w.spend), metaLeads: w.metaLeads, cpl: r2(w.cpl), ghlLeads: w.ghlLeads, intakes: w.intakes, clients: w.clients }));

/** The funnel of one lead cohort, with per step whether it is a subset of the step before it. */
function cohortFunnel(d: ClientDashboard, g: ReturnType<typeof dashboardDecision>["ghl"]) {
  if (!g) return null;
  const f = d.followUp, a = d.appointments;
  return [
    { key: "leads", label: "GHL-leads", value: g.leads },
    { key: "gebeld", label: "Gebeld", value: f?.calledLeads ?? null },
    { key: "bereikt", label: "Bereikt", value: f?.reachedLeads ?? null },
    { key: "intakes", label: "Intakes", value: a?.bookedLeads ?? (d.quality.intakesIncomplete ? null : g.intakes) },
    { key: "shows", label: a && !a.showMarked ? "Shows (min.)" : "Shows", value: a ? a.shows : d.quality.showsUnseparated ? null : g.shows },
    { key: "klanten", label: "Klanten", value: g.clients },
  ];
}

/**
 * The three intake drawers: telephone intakes, location intakes and won clients, per unique lead in the
 * period's cohort. Won clients get an anonymous code (KL-001), never a name; creative and campaign come
 * from the lead's Meta ad ID.
 */
function journeyView(d: ClientDashboard) {
  const j = d.journeys;
  if (!j || !j.known) return null;
  const creativeOf = new Map<string, ClientDashboard["creatives"][number]>();
  for (const c of d.creatives) for (const m of c.metaAdIds) creativeOf.set(m, c);
  const campaignOf = new Map(d.ads.map((a) => [a.meta_ad_id, a.campaign_name]));
  const rows = (j.clients?.rows ?? []).map((r, i) => {
    const c = r.metaAdId ? creativeOf.get(r.metaAdId) : undefined;
    return {
      code: `KL-${String(i + 1).padStart(3, "0")}`, clientDate: r.clientDate,
      campaign: r.metaAdId ? campaignOf.get(r.metaAdId) ?? null : null, creative: c?.name ?? null, creativeKey: c?.key ?? null,
      phoneIntake: r.phoneIntake, called: r.called, route: r.route, followUpLink: r.followUpLink, showMarked: r.showMarked, dealValue: r2(r.dealValue),
    };
  });
  const bySource = new Map<string, { creative: string; creativeKey: string | null; clients: number; dealValue: number; spend: number | null }>();
  for (const r of rows) {
    const k = r.creativeKey ?? "onbekend";
    const c = r.creativeKey ? d.creatives.find((x) => x.key === r.creativeKey) : undefined;
    const e = bySource.get(k) ?? { creative: r.creative ?? "Onbekende advertentie", creativeKey: r.creativeKey, clients: 0, dealValue: 0, spend: c ? c.spend : null };
    e.clients += 1;
    e.dealValue += r.dealValue ?? 0;
    bySource.set(k, e);
  }
  const sources = [...bySource.values()]
    .map((e) => ({ ...e, dealValue: r2(e.dealValue), spend: r2(e.spend), cpa: e.spend !== null && e.clients ? r2(e.spend / e.clients) : null }))
    .sort((a, b) => b.clients - a.clients || (a.cpa ?? Infinity) - (b.cpa ?? Infinity));
  const n = d.journeyNotes;
  return {
    phone: j.phone ? { ...j.phone, dealValue: r2(j.phone.dealValue), toLocation: r2(j.phone.toLocation), toClient: r2(j.phone.toClient) } : null,
    location: j.location ? {
      ...j.location, coverage: r2(j.location.coverage), showRate: r2(j.location.showRate), closingRate: r2(j.location.closingRate), intakeToClient: r2(j.location.intakeToClient),
      routes: j.location.routes.map((r) => ({ ...r, showRate: r2(r.showRate), coverage: r2(r.coverage), intakeToClient: r2(r.intakeToClient), dealValue: r2(r.dealValue) })),
    } : null,
    clients: j.clients ? {
      won: j.clients.won, dealValue: r2(j.clients.dealValue), avgDeal: j.clients.won ? r2(j.clients.dealValue / j.clients.won) : null,
      costPerClient: r2(d.k.costPerClient), leadToClient: r2(j.clients.leadToClient), journeys: j.clients.journeys,
      withPhoneIntake: j.clients.withPhoneIntake, personallyCalled: j.clients.personallyCalled, viaFollowUpLink: j.clients.viaFollowUpLink,
      sources: sources.slice(0, 6), rows,
    } : null,
    insights: n,
  };
}

/**
 * Weekly Intelligence: every reporting week of the collaboration with its figures, the week update that
 * was sent for it (archive, verbatim) and the logged changes in that week. Needs the "Totaal" dashboard.
 */
function weeklyView(d: ClientDashboard) {
  if (!d.weeks) return null;
  type U = { kind: string; period_start: string; period_end: string; status: string; body: string; update_number: number | null; source: string; reported_spend: number | null; reported_leads: number | null; sent_at: string | null };
  const updates = (d.updates as U[]).filter((u) => u.kind === "week");
  const log = d.log as { kind: string; title: string; details: string | null; happened_on: string }[];
  return {
    numbering: "Week N = rapportageweek van weekupdate #N (week 1 loopt van de start tot de eerste zondag ná 7 dagen, daarna ma–zo). De update van week N plant week N + 1. Het klantdashboard telt 'week' in blokken van 7 dagen vanaf de startdatum.",
    weeks: d.weeks.map((w) => {
      const u = updates.find((x) => x.update_number === w.n) ?? updates.find((x) => x.period_start === w.since);
      return {
        ...w, spend: r2(w.spend), cpl: r2(w.cpl),
        activity: { ...w.activity, dealValue: r2(w.activity.dealValue) },
        update: u ? {
          number: u.update_number, status: u.status, source: u.source, body: u.body, sentAt: u.sent_at,
          reportedSpend: u.reported_spend === null ? null : Number(u.reported_spend), reportedLeads: u.reported_leads,
        } : null,
        changes: log.filter((l) => l.happened_on >= w.since && l.happened_on <= w.until).map((l) => ({ kind: l.kind, title: l.title, date: l.happened_on })),
      };
    }),
  };
}

/** Content & Scripts: film days, tested creatives per code, backlog and the content advice (lifetime). */
type Series = { daily: DailyRow[]; leads: LeadRow[] };

function contentView(d: ClientDashboard, thumbs: Thumbs, series: Series | null) {
  const ci = contentIntel({
    assets: d.assets, shootDays: d.shootDays as { id: string; shoot_date: string; notes: string | null; drive_folder_url: string | null }[],
    links: d.links, dataEnd: d.dataEnd ?? d.today,
    creatives: d.creatives.map((c) => {
      // A confirmed Drive file is its own creative, named after the file and its film day ("H3 B1" exists on both days).
      const folder = c.linked ? (d.assets as { drive_file_id: string; folder_path: string | null }[]).find((a) => a.drive_file_id === c.driveFileId)?.folder_path ?? null : null;
      const day = folder?.split("/")[0].trim() ?? null;
      return {
        name: c.name, live: c.live, spend: c.spend, metaLeads: c.metaLeads, intakes: c.intakes, clients: c.clients, startedOn: c.startedOn, thumbAdId: c.thumbAdId, adCount: c.adIds.length,
        metaAdIds: c.metaAdIds,
        ...(c.linked ? { groupKey: c.key, label: day ? `${c.name} (${day})` : c.name, filmDay: day, driveUrl: c.driveUrl, driveFileId: c.driveFileId } : {}),
      };
    }),
    accountCostPerClient: d.account.costPerClient,
    accountLeadToClient: d.journeys?.clients?.leadToClient ?? null,
  });
  const adIdOf = new Map((d.ads as { id: string; meta_ad_id: string }[]).map((a) => [a.meta_ad_id, a.id]));
  // Compact for the 64 kB Softr field: Drive links are rebuilt from the file id in the app, empty fields are left out.
  const AV: Record<string, "getest" | "klaar" | "ruw"> = { "Getest": "getest", "Gemonteerd, klaar voor gebruik": "klaar", "Gefilmd, nog niet gemonteerd": "ruw" };
  const drop = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== false && v !== undefined)) as Partial<T>;
  return {
    ...ci,
    items: ci.items.map((i) => drop({ id: i.id, name: i.name, filmDay: i.filmDay, folder: i.folder, kind: i.kind, hook: i.hook, body: i.body, av: AV[i.availability], potential: i.potential, why: i.why, archived: i.archived })),
    components: ci.components.map((c) => ({ ...c, matrix: c.matrix.map((r) => ({ hook: r.hook, cells: r.cells.map((x) => drop({ body: x.body, status: x.status, clients: x.clients, spend: x.spend === null ? null : r2(x.spend) })) })) })),
    tested: ci.tested.map((t) => ({
      code: t.code, hook: t.hook, body: t.body, ads: t.ads, names: t.names, live: t.live, startedOn: t.startedOn, daysLive: t.daysLive,
      spend: r2(t.spend), leads: t.leads, cpl: r2(t.cpl), intakes: t.intakes, clients: t.clients, costPerClient: r2(t.costPerClient),
      verdict: t.verdict, lowCplFewClients: t.lowCplFewClients, thumb: t.thumbAdId ? thumbs.get(t.thumbAdId) ?? null : null,
      filmDay: t.filmDay, driveFileId: t.driveFileId, metaAdIds: t.metaAdIds,
      // Confirmed: through a confirmed Drive video ↔ ad link; otherwise grouped on the ad name only.
      attribution: t.driveFileId ? "bevestigd" : "advertentienaam",
      weeks: series ? creativeWeeks({ adIds: t.metaAdIds.map((m) => adIdOf.get(m)).filter((x): x is string => !!x), metaAdIds: t.metaAdIds, daily: series.daily, leads: series.leads }) : null,
    })),
  };
}

const tested = (c: ClientDashboard["creatives"][number]) => c.spend >= MIN_BASE.spend || c.metaLeads >= 8;

function periodView(d: ClientDashboard) {
  const { decision, ghl: g } = dashboardDecision(d);
  const pg = d.prevKnown ? d.prevGhl : null;
  const prevCpc = pg && d.prevK ? costPerClient(d.prevK.spend, pg.clients) : null;
  const c = d.contract;
  const contractDays = c?.end_date ? daysBetween(c.start_date, c.end_date) + 1 : null;
  const since = d.period.since ?? c?.start_date ?? null;
  const periodDays = since ? daysBetween(since, d.period.until) + 1 : null;
  const budgetForPeriod = c?.ad_budget != null && contractDays && periodDays ? (Number(c.ad_budget) / contractDays) * periodDays : null;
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
      intakesChange: pg && g ? r2(change(g.intakes, pg.intakes)) : null,
      clientsChange: pg && g ? r2(change(g.clients, pg.clients)) : null,
      costPerClientChange: r2(change(d.k.costPerClient, prevCpc)),
      revenueChange: pg ? r2(change(d.revenue, pg.revenue)) : null,
      telIntakes: d.journeys?.phone?.booked ?? null,
      locIntakes: d.journeys?.location?.booked ?? null,
      telIntakesChange: d.prevKnown ? r2(change(d.journeys?.phone?.booked, d.prevJourneys?.phone?.booked)) : null,
      locIntakesChange: d.prevKnown ? r2(change(d.journeys?.location?.booked, d.prevJourneys?.location?.booked)) : null,
    },
    meta: d.metaPeriod ? {
      impressions: d.metaPeriod.impressions, clicks: d.metaPeriod.clicks, cpm: r2(d.metaPeriod.cpm),
      ctr: d.metaPeriod.ctr === null ? null : Math.round(d.metaPeriod.ctr * 10000) / 10000,
      frequency: r2(d.metaPeriod.frequency), adsWithSpend: d.metaPeriod.adsWithSpend,
    } : null,
    journeys: journeyView(d),
    prev: d.prevKnown && d.prevWin ? {
      since: d.prevWin.since, until: d.prevWin.until, spend: r2(d.prevK?.spend), metaLeads: d.prev?.meta?.metaLeads ?? null, cpl: r2(d.prevK?.cpl),
      intakes: pg?.intakes ?? null, clients: pg?.clients ?? null, costPerClient: r2(prevCpc), revenue: r2(pg?.revenue),
    } : null,
    budget: {
      adBudget: c?.ad_budget ?? null, contractDays, periodDays, budgetForPeriod: r2(budgetForPeriod),
      utilisation: r2(ratio(d.k.spend, budgetForPeriod)), dailyBudget: null as number | null,
      basis: budgetForPeriod !== null ? `Adbudget traject €${Number(c!.ad_budget).toLocaleString("nl-NL")} over ${contractDays} dagen, naar rato van ${periodDays} dagen.` : null,
    },
    funnel: cohortFunnel(d, g),
    sales: {
      bookingRate: d.quality.intakesIncomplete ? null : r2(g ? bookingRate(g.intakes, g.leads) : null),
      // Only with reliable show/no-show marking; otherwise shows are a minimum and the rate would flatter.
      showRate: g && g.noShows > 0 && !d.quality.showsUnseparated ? r2(showRate(g.shows, g.noShows)) : null,
      closingRate: d.quality.showsUnseparated ? null : r2(g ? closingRate(g.clients, g.shows) : null),
      noShows: g?.noShows ?? null,
    },
    trend: series(d.trend), trendPrev: d.prevKnown ? series(d.trendPrev) : [],
    trendMonth: series(d.trendMonth), trendMonthPrev: d.prevKnown ? series(d.trendMonthPrev) : [],
    creatives: [...d.creatives]
      // Ranked on cost per client, then CPL, but only above the test threshold; the rest follows.
      .sort((a, b) => Number(tested(b)) - Number(tested(a)) || (a.costPerClient ?? Infinity) - (b.costPerClient ?? Infinity) || (a.cpl ?? Infinity) - (b.cpl ?? Infinity))
      // The 12 best, plus every ad that is live now: a new ad must be visible even before it ranks.
      .filter((c, i) => i < 12 || c.live)
      // Per period only the figures; names, texts, thumbnails and lifetime figures are in creativeInfo once.
      .map((c) => ({
        key: c.key, tested: tested(c), live: c.live,
        spend: r2(c.spend), metaLeads: c.metaLeads, cpl: r2(c.cpl), intakes: c.intakes, clients: c.clients, costPerClient: r2(c.costPerClient),
      })),
    appointments: d.appointments ? { ...d.appointments, intakeToClient: r2(d.appointments.intakeToClient), showCoverage: r2(d.appointments.showCoverage) } : null,
    followUp: d.followUp ? {
      ...d.followUp,
      callRate: r2(d.followUp.callRate), pickUpRate: r2(d.followUp.pickUpRate),
      medianFirstCallMinutes: d.followUp.medianFirstCallMinutes === null ? null : Math.round(d.followUp.medianFirstCallMinutes),
    } : null,
    // The Decision Center carries the bottleneck and briefing; they are not sent twice.
    decision,
  };
}

/** What limits the figures, with the effect on the dashboard. Shown in the header and per card. */
function qualityIssues(d: ClientDashboard) {
  const out: { level: "info" | "let_op" | "beperkt"; text: string }[] = [];
  if (d.historical) out.push({ level: "let_op", text: `Geen live sync: historische modus, data t/m ${d.dataEnd ?? "onbekend"}.` });
  if (d.quality.intakesIncomplete) out.push({ level: "beperkt", text: "GHL-intakefasen onvolledig: booking rate onbekend." });
  const a = d.appointments;
  if (a && !a.showMarked) out.push({ level: "beperkt", text: `${a.unmarkedOnSite} intakes op locatie niet als show/no-show gemarkeerd (${Math.round((a.showCoverage ?? 0) * 100)}% gemarkeerd): shows zijn een minimum, closing rate onbekend.` });
  if (a && a.wonWithoutIntake > 0) out.push({ level: "info", text: `${a.wonWithoutIntake} klant(en) zonder geregistreerde intake.` });
  if (d.callDataKnown) out.push({ level: "info", text: "WhatsApp, sms en automatische opvolging zijn niet gemeten; alleen belpogingen." });
  else out.push({ level: "beperkt", text: "Geen belgegevens: opvolging onbekend." });
  const proposed = d.links.filter((l) => l.match_status === "voorgesteld").length;
  if (proposed > 0 && !d.links.some((l) => l.match_status === "bevestigd")) out.push({ level: "let_op", text: `${proposed} koppelingen video ↔ advertentie nog niet bevestigd: ongebruikte voorraad is een bovengrens.` });
  const g = d.guarantee;
  if (g.ghlDealValue !== null && g.revenue !== null && Math.abs(g.ghlDealValue - g.revenue) > 1) out.push({ level: "info", text: `Garantie-omzet ${g.revenueSource}: €${Math.round(g.revenue).toLocaleString("nl-NL")}; GHL-dealwaarde €${Math.round(g.ghlDealValue).toLocaleString("nl-NL")} (incl. standaardwaarden) telt niet mee.` });
  const level = out.some((x) => x.level === "beperkt") ? "beperkt" : out.some((x) => x.level === "let_op") ? "let_op" : "goed";
  return { level, issues: out };
}

function common(d: ClientDashboard, whole: ClientDashboard, thumbs: Thumbs, series: Series | null) {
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
    quality: d.quality, callDataKnown: d.callDataKnown, dataQuality: qualityIssues(whole),
    ids: { metaAdAccount: d.client.meta_ad_account_id, ghlLocation: d.client.ghl_location_id },
    calendars: d.calendars,
    revenueWeeks: d.revenueWeeks.map((w) => ({ ...w, revenue: r2(w.revenue) })),
    unusedAssets: d.unusedAssets.slice(0, 20).map((a) => ({ name: a.file_name.replace(/\.[a-z0-9]+$/i, ""), driveUrl: a.drive_url })),
    plans: plans.map((p) => ({ kind: p.kind, title: p.title, details: p.details, due: p.due_date, status: p.status })),
    tasks: tasks.map((x) => ({ title: x.title, due: x.due_date, urgency: x.urgency, evaluate: x.evaluation_date, owner: x.profiles ? x.profiles.full_name ?? x.profiles.email : null })),
    content: {
      liveAds: d.creatives.filter((c) => c.live).length, retest: d.assets.filter((a) => a.status === "retest").length,
      unused: d.unusedAssets.length, videos: d.assets.length,
      lastShoot: (d.shootDays[0] as { shoot_date: string } | undefined)?.shoot_date ?? null,
      // Filming rhythm: six weeks after the last shoot, sooner when fewer than three videos are left.
      nextShoot: (() => {
        const last = (d.shootDays[0] as { shoot_date: string } | undefined)?.shoot_date ?? null;
        const ref = d.historical && d.dataEnd ? d.dataEnd : d.today;
        if (!last) return addDays(ref, 14);
        const due = addDays(last, 42);
        return d.unusedAssets.length < 3 && due > addDays(ref, 14) ? addDays(ref, 14) : due;
      })(),
      reference: d.historical && d.dataEnd ? d.dataEnd : d.today,
      nextShootRule: "6 weken na de laatste filmdag; binnen 2 weken bij minder dan 3 ongebruikte video's.",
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
    contentIntel: contentView(whole, thumbs, series),
    scripts: (d.content as { title: string; hook: string | null; angle: string | null; script: string | null }[]).filter((c) => c.script || c.hook).map((c) => ({ ...c, script: clip(c.script, 400) })),
    log: (d.log as { kind: string; title: string; details: string | null; happened_on: string; source: string }[]).slice(0, 40).map((l) => ({ ...l, details: clip(l.details, 200) })),
    history: d.snapshots.map((s) => ({ start: s.period_start, end: s.period_end, scope: s.scope, ...s.metrics })),
    benchmarks: (d.benchmarks as { segment: string; period: string; metric: string; median: number | null; sample_size: number | null }[])
      .map(({ segment, period, metric, median, sample_size }) => ({ segment, period, metric, median, sample_size }))
      .filter((b) => b.segment === ((SEGMENT as Record<string, string>)[d.client.type ?? ""] ?? "Overig") || b.segment === "Alle"),
    // The ten largest rows per breakdown (by spend): the Softr text field has a size limit.
    breakdowns: (d.breakdowns as { dimension: string; spend: number | null }[])
      .sort((a, b) => Number(b.spend ?? 0) - Number(a.spend ?? 0))
      .filter((r, i, all) => all.slice(0, i).filter((x) => x.dimension === r.dimension).length < 10),
    updates: (d.updates as { kind: string; period_start: string; period_end: string; status: string; body: string }[]).slice(0, 4),
    weekly: weeklyView(whole),
  };
}

/** Daily Meta rows of the client's ads and its GHL leads (no personal data), for the weekly creative series. */
async function loadSeries(supabase: Awaited<ReturnType<typeof createClient>>, d: ClientDashboard): Promise<Series | null> {
  const ids = (d.ads as { id: string }[]).map((a) => a.id);
  if (!ids.length) return null;
  const daily: DailyRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("ad_stats_daily").select("ad_id, date, spend, leads").in("ad_id", ids).order("date").range(from, from + 999);
    if (error) return null;
    daily.push(...(data as DailyRow[]));
    if ((data ?? []).length < 1000) break;
  }
  const leads: LeadRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("leads").select("meta_ad_id, lead_date, reached_intake, stage").eq("client_id", d.client.id).order("lead_date").range(from, from + 999);
    if (error) return null;
    leads.push(...(data as LeadRow[]));
    if ((data ?? []).length < 1000) break;
  }
  return { daily, leads };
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
    const dashes: ClientDashboard[] = [];
    for (const p of PERIODS) {
      const d = await getClientDashboard(slug, { periode: p });
      if (!d) continue;
      if (p === "eerste3m" && d.period.key !== "eerste3m") continue; // no guarantee start: not offered
      base ??= d;
      dashes.push(d);
    }
    if (!base) continue;
    const paths = new Map(base.ads.filter((a) => a.thumbnail_path).map((a) => [a.id, a.thumbnail_path!]));
    const thumbs: Thumbs = new Map();
    if (paths.size) {
      const { data: signed } = await createAdminClient().storage.from("creatives").createSignedUrls([...paths.values()], THUMB_TTL);
      const byPath = new Map((signed ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
      for (const [id, path] of paths) { const u = byPath.get(path); if (u) thumbs.set(id, u); }
    }
    for (const d of dashes) views.push(periodView(d));
    // Everything about a creative that does not change with the period, once per creative.
    const creativeInfo: Record<string, unknown> = {};
    for (const c of dashes.flatMap((d) => d.creatives)) {
      if (creativeInfo[c.key]) continue;
      creativeInfo[c.key] = {
        name: c.name, status: c.assetStatus, ads: c.adIds.length, linked: c.linked, driveUrl: c.driveUrl, driveFileId: c.driveFileId,
        thumb: c.thumbAdId ? thumbs.get(c.thumbAdId) ?? null : null,
        advice: c.advice ? DECISION_LABEL[c.advice.decision] : null, adviceWhy: c.advice?.reasons.join(" ") ?? null,
        metaAdIds: c.metaAdIds, campaign: c.campaign, startedOn: c.startedOn, format: c.format,
        hook: c.hook, angle: c.angle, script: clip(c.script, 900), body: clip(c.body, 300), headline: c.headline,
        lifetime: { spend: r2(c.lifetime.spend), metaLeads: c.lifetime.metaLeads, clients: c.lifetime.clients },
      };
    }
    const shown = new Set(views.flatMap((v) => v.creatives.map((c) => c.key)));
    for (const key of Object.keys(creativeInfo)) if (!shown.has(key)) delete creativeInfo[key];
    const series = await loadSeries(supabase, dashes.at(-1)!);
    // Performance Overview "Vorige week": the last complete Monday–Sunday week, as a slim period view
    // (same cohort rules as the other periods). Kept outside `periods` so the dashboard periods stay the same.
    const end = base.dataEnd && base.dataEnd < base.today ? base.dataEnd : base.today;
    const dow = new Date(`${end}T12:00:00Z`).getUTCDay(); // 0 = Sunday
    const lwUntil = addDays(end, dow === 0 ? 0 : -dow);
    const lw = await getClientDashboard(slug, { periode: "eigen", van: addDays(lwUntil, -6), tot: lwUntil });
    const lastWeek = lw ? (({ since, until, prevKnown, kpi, meta, prev, followUp, decision }) => ({ key: "vorige_week", since, until, prevKnown, kpi, meta, prev, followUp, decision }))(periodView(lw)) : null;
    out.push({ ...common(base, dashes.at(-1)!, thumbs, series), creativeInfo, periods: views, lastWeek });
  }
  return Response.json({ generatedAt: new Date().toISOString(), clients: out });
}
