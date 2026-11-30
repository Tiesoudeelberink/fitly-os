import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CLIENT_SELECT, currentContract, type ClientRow, type Contract } from "@/lib/clients";
import { addDays, daysBetween, todayAmsterdam } from "@/lib/period";
import { emptyGhl, getAdStats, getCommandCenter, getFunnelRows, getLatestSyncs, kpis, type ClientSummary, type SyncRow } from "@/lib/performance";
import { adviseAd, type Advice } from "@/lib/advice";
import { costPerClient, cpl, guaranteeProgress, ratio } from "@/lib/kpi";
import { parseDashPeriod, previousWindow, type DashPeriod } from "@/lib/dashboard-period";
import { computeJourneys, journeyInsights, stageKind, type JCalendar } from "@/lib/intake-journeys";
import { weeklySeries } from "@/lib/weekly";

/**
 * Everything the Master Client Dashboard shows for one client, read from stored data only. Nothing in
 * here is specific to one client: Balans Studio is simply the first client with complete data.
 * Unknown stays null. In historical mode (no current sync) the windows end on the last day with data.
 */

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export type WeekPoint = {
  week: string; // Monday, YYYY-MM-DD
  spend: number | null;
  metaLeads: number | null;
  cpl: number | null;
  ghlLeads: number | null;
  intakes: number | null;
  clients: number | null;
};

export type CreativeRow = {
  key: string;
  name: string;
  adIds: string[];
  thumbAdId: string | null;
  hasThumb: boolean;
  live: boolean;
  assetStatus: string | null;
  driveUrl: string | null;
  spend: number;
  metaLeads: number;
  cpl: number | null;
  clients: number | null;
  costPerClient: number | null;
  advice: Advice | null;
  linked: boolean;
  intakes: number | null;
  metaAdIds: string[];
  campaign: string | null;
  startedOn: string | null;
  driveFileId: string | null;
  hook: string | null;
  angle: string | null;
  script: string | null;
  body: string | null;
  headline: string | null;
  format: string | null;
  lifetime: { spend: number; metaLeads: number; clients: number | null };
};

export type Guarantee = {
  target: number | null;
  revenue: number | null;
  revenueSource: string;
  ghlDealValue: number | null;
  progress: number | null;
  remaining: number | null;
  start: string | null;
  end: string | null;
  daysLeft: number | null;
  achievedOn: string | null;
  recovery: boolean;
  definition: string;
};

export type Forecast = {
  next30: number | null;
  basisClients: number;
  basisDays: number;
  avgDeal: number | null;
  windowEnd: string | null;
  assumption: string;
};

type LeadRow = {
  lead_date: string; client_date: string | null; stage: string | null; reached_intake: boolean | null;
  reached_show: boolean | null; deal_value: number | null; meta_ad_id: string | null;
  id: string; ghl_created_at: string | null;
};

function monday(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return addDays(date, -((d.getUTCDay() + 6) % 7));
}

async function allLeads(clientId: string): Promise<LeadRow[]> {
  const supabase = await createClient();
  const out: LeadRow[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await supabase
      .from("leads")
      .select("id, lead_date, client_date, stage, reached_intake, reached_show, deal_value, meta_ad_id, ghl_created_at")
      .eq("client_id", clientId)
      .order("lead_date")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as LeadRow[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function getClientDashboard(slug: string, params: Record<string, string | string[] | undefined>) {
  const supabase = await createClient();
  const today = todayAmsterdam();
  const { data: clientData } = await supabase.from("clients").select(CLIENT_SELECT).eq("slug", slug).maybeSingle();
  if (!clientData) return null;
  const client = clientData as unknown as ClientRow & { client_assignments: { profile_id: string; profiles: { full_name: string | null; email: string } | null }[] };
  const contract: Contract | null = currentContract(client.contracts, today);
  const syncs = (await getLatestSyncs()).filter((s) => s.client_id === client.id);
  const metaSync = syncs.find((s) => s.source === "meta") ?? null;
  const ghlSync = syncs.find((s) => s.source === "ghl") ?? null;
  const dataEnd = [metaSync?.range_end, ghlSync?.range_end].filter(Boolean).sort().at(-1) ?? null;
  const live = (sync: SyncRow | null) => Boolean(sync && sync.kind !== "handmatige_import" && sync.range_end && daysBetween(sync.range_end, today) <= 1);
  const historical = !(live(metaSync) && (!client.ghl_location_id || live(ghlSync)));

  const terms = (contract ?? {}) as Contract & { phase?: string | null; guarantee_start?: string | null; guarantee_end?: string | null; revenue_definition?: string | null; extension_terms?: string | null; renewal_terms?: string | null; discount?: number | null };
  const gStart = terms.guarantee_start ?? contract?.start_date ?? null;
  const gEnd = terms.guarantee_end ?? contract?.end_date ?? null;
  const period: DashPeriod = parseDashPeriod(params, today, gStart, historical ? dataEnd : null);
  const prevWin = previousWindow(period);
  const lifetime = { since: null, until: period.until };

  const [
    [summary], prevSummaryList, stats, lifeStats, funnel, lifeFunnel, leads,
    { data: ads }, { data: campaigns }, { data: daily }, { data: snapshots }, { data: results },
    { data: assets }, { data: links }, { data: shootDays }, { data: content }, { data: tasks }, { data: log },
    { data: plans }, { data: funnelVersions }, { data: benchmarks }, { data: breakdowns }, { data: updates },
    { data: activities },
    { data: appointments },
    { data: stageHistory },
    { data: calendarMap },
  ] = await Promise.all([
    getCommandCenter({ ...period, key: "eigen" }, client.id),
    prevWin ? getCommandCenter({ key: "eigen", label: "", ...prevWin }, client.id) : Promise.resolve([] as ClientSummary[]),
    getAdStats(period, client.id),
    getAdStats(lifetime, client.id),
    getFunnelRows(period, client.id),
    getFunnelRows(lifetime, client.id),
    allLeads(client.id),
    supabase.from("ads").select("id, meta_ad_id, name, status, campaign_name, campaign_id, adset_id, thumbnail_path, format, hook, angle, cta, body, headline, started_on").eq("client_id", client.id),
    supabase.from("campaigns").select("id, name, status").eq("client_id", client.id),
    supabase.rpc("client_daily_stats", { p_client: client.id, p_since: prevWin?.since ?? period.since ?? gStart ?? "2026-08-01", p_until: period.until }),
    supabase.from("report_snapshots").select("period_start, period_end, scope, source, metrics").eq("client_id", client.id).order("period_start"),
    supabase.rpc("contract_results"),
    supabase.from("creative_assets").select("id, drive_file_id, file_name, drive_url, folder_path, shoot_day_id, hook, body, cta, script, angle, creative_type, status").eq("client_id", client.id).order("file_name"),
    supabase.from("creative_ad_links").select("asset_id, ad_id, match_status, match_reason").eq("client_id", client.id),
    supabase.from("shoot_days").select("id, shoot_date, location, notes, drive_folder_url").eq("client_id", client.id).order("shoot_date", { ascending: false }),
    supabase.from("content_items").select("id, title, status, hook, angle, script, ad_id").eq("client_id", client.id),
    supabase.from("tasks").select("id, title, details, due_date, status, urgency, evaluation_date, assignee, profiles:assignee(full_name, email)").eq("client_id", client.id).eq("status", "open").order("due_date", { ascending: true, nullsFirst: false }).limit(10),
    supabase.from("activity_log").select("id, kind, decision, title, details, happened_on, source").eq("client_id", client.id).order("happened_on", { ascending: false }).limit(60),
    supabase.from("client_plans").select("id, kind, title, details, due_date, status").eq("client_id", client.id).neq("status", "vervallen").order("created_at", { ascending: false }),
    supabase.from("funnel_versions").select("id, name, start_date, end_date, questions, notes, source").eq("client_id", client.id).order("start_date", { ascending: false, nullsFirst: false }),
    supabase.from("benchmark_values").select("segment, period, metric, median, sample_size, source, imported_at"),
    supabase.rpc("breakdown_summary", { p_client: client.id, p_type: null }),
    supabase.from("client_updates").select("id, kind, period_start, period_end, status, body, update_number, source, reported_spend, reported_leads, sent_at").eq("client_id", client.id).order("period_start", { ascending: false }).limit(120),
    supabase.from("lead_activities").select("lead_id, kind, mode, happened_at, reached").eq("client_id", client.id).order("happened_at").limit(5000),
    supabase.from("lead_appointments").select("lead_id, calendar_kind, status, starts_at, booked_at").eq("client_id", client.id).order("starts_at").limit(5000),
    supabase.from("lead_stage_events").select("lead_id, to_stage, happened_at").eq("client_id", client.id).order("happened_at").limit(10000),
    supabase.from("client_calendars").select("calendar_kind, name, intake_type, route, verified").eq("client_id", client.id),
  ]);

  const s = summary;
  const prev = prevSummaryList[0] ?? null;
  const k = kpis(s.meta, s.ghl);
  const prevK = prev ? kpis(prev.meta, prev.ghl) : null;
  const ghl = s.ghl;

  // Revenue in the period (lead cohort): deal value of won clients. Unknown without GHL.
  const inPeriod = (d: string | null) => d !== null && (period.since === null || d >= period.since) && d <= period.until;
  const cohort = leads.filter((l) => inPeriod(l.lead_date));

  // Follow-up from GHL conversations: calls per lead in the cohort. Without any stored activity the
  // figures are unknown, never 0%.
  type Activity = { lead_id: string; kind: string; mode: string; happened_at: string; reached: boolean | null };
  const acts = (activities ?? []) as Activity[];
  const callDataKnown = acts.length > 0;
  const cohortIds = new Set(cohort.map((l) => l.id));
  const calls = acts.filter((a) => a.kind === "belpoging" && cohortIds.has(a.lead_id));
  const calledLeads = new Set(calls.map((a) => a.lead_id));
  const reachedLeads = new Set(calls.filter((a) => a.reached).map((a) => a.lead_id));
  const firstCallMinutes = cohort
    .filter((l) => l.ghl_created_at && calledLeads.has(l.id))
    .map((l) => {
      const first = calls.find((a) => a.lead_id === l.id)!;
      return (Date.parse(first.happened_at) - Date.parse(l.ghl_created_at!)) / 60_000;
    })
    .filter((m) => m >= 0)
    .sort((a, b) => a - b);
  const median = (xs: number[]) => (xs.length === 0 ? null : xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2);
  const followUp = callDataKnown && ghl
    ? {
        calls: calls.length,
        reachedCalls: calls.filter((a) => a.reached).length,
        calledLeads: calledLeads.size,
        reachedLeads: reachedLeads.size,
        callRate: ratio(calledLeads.size, cohort.length),
        pickUpRate: ratio(calls.filter((a) => a.reached).length, calls.length),
        medianFirstCallMinutes: median(firstCallMinutes),
        within5min: firstCallMinutes.filter((m) => m <= 5).length,
        measuredFirstCalls: firstCallMinutes.length,
        personal: calls.filter((a) => a.mode === "persoonlijk").length,
        automatic: calls.filter((a) => a.mode === "automatisch").length,
      }
    : null;
  const revenue = ghl ? cohort.filter((l) => l.stage === "klant").reduce((t, l) => t + n(l.deal_value), 0) : null;

  // Guarantee: the report figure when a historical report covers the guarantee period (it separates
  // exact deal value from standard value), else the GHL deal value of clients in the term.
  const target = contract?.guarantee_target != null ? Number(contract.guarantee_target) : null;
  type Snap = { period_start: string; period_end: string; scope: string; source: string; metrics: Record<string, number | null> };
  const snaps = (snapshots ?? []) as Snap[];
  const report = gStart ? snaps.find((r) => r.scope === "total" && r.period_start <= gStart && (!gEnd || r.period_end >= gEnd)) : undefined;
  const res = contract ? ((results ?? []) as { contract_id: string; deal_value: number | null; clients: number; clients_without_value: number }[]).find((r) => r.contract_id === contract.id) : undefined;
  const ghlDeal = res?.deal_value != null ? Number(res.deal_value) : null;
  const reportRevenue = report?.metrics?.revenue ?? null;
  const gRevenue = reportRevenue ?? (ghlSync ? ghlDeal : null);
  // The day the guarantee was reached: running total of won clients' deal value by client date.
  let achievedOn: string | null = null;
  if (target !== null && gStart) {
    let run = 0;
    for (const l of [...leads].filter((x) => x.stage === "klant" && x.client_date && x.client_date >= gStart && (!gEnd || x.client_date <= gEnd)).sort((a, b) => a.client_date!.localeCompare(b.client_date!))) {
      run += n(l.deal_value);
      if (run >= target) { achievedOn = l.client_date; break; }
    }
  }
  const guarantee: Guarantee = {
    target,
    revenue: gRevenue,
    revenueSource: reportRevenue !== null ? `Performance Report (${report?.source === "performance_report_pdf" ? "PDF" : report?.source})` : "GoHighLevel-dealwaarde",
    ghlDealValue: ghlDeal,
    progress: guaranteeProgress(gRevenue, target),
    remaining: target !== null && gRevenue !== null ? Math.max(0, target - gRevenue) : null,
    start: gStart,
    end: gEnd,
    daysLeft: gEnd ? Math.max(0, daysBetween(today, gEnd)) : null,
    // With a report figure, a date from the GHL running total (which mixes in standard values) could contradict it.
    achievedOn: reportRevenue !== null ? null : achievedOn,
    recovery: Boolean(target !== null && gRevenue !== null && gEnd && gEnd < today && gRevenue < target),
    definition: terms.revenue_definition === "dealwaarde_incl_standaard" ? "dealwaarde incl. standaardwaarde" : terms.revenue_definition === "ontvangen_omzet" ? "ontvangen omzet" : "exacte dealwaarde (zonder standaardwaarde)",
  };

  // Data quality: when a historical report covers the stored GHL span and counts clearly more intakes
  // or shows than the GHL stages do, the stage-based counts are incomplete (stage flags came later).
  const totalSnap = snaps.find((r) => r.scope === "total");
  const lifeIntakes = leads.filter((l) => l.reached_intake).length;
  const lifeShows = leads.filter((l) => l.reached_show).length;
  const snapIntakes = totalSnap?.metrics?.intakes ?? null;
  // Intakes, shows and no-shows from two GHL sources together: the calendars (booked appointments,
  // cancelled or not) and the pipeline history (every stage a lead passed, also when it moved on
  // later). Telephone and on-site intakes are counted apart. A client counts as a show (a client
  // came to the studio). Shows are only "reliable" when the team marks most kept on-site intakes as
  // Show or No Show; otherwise shows are a minimum and closing is not computed.
  type Appt = { lead_id: string; calendar_kind: string; status: string; starts_at: string; booked_at: string | null };
  type StageEvent = { lead_id: string; to_stage: string; happened_at: string };
  const appts = ((appointments ?? []) as Appt[]).filter((a) => a.status !== "invalid");
  const stageEvents = (stageHistory ?? []) as StageEvent[];

  const apptKnown = appts.length > 0 || stageEvents.length > 0;
  const cohortAppts = appts.filter((a) => cohortIds.has(a.lead_id));
  const cohortStages = stageEvents.filter((e) => cohortIds.has(e.lead_id)).map((e) => ({ ...e, kind: stageKind(e.to_stage) }));
  const leadsWith = (kind: string) => new Set(cohortStages.filter((e) => e.kind === kind).map((e) => e.lead_id));
  const telLeads = new Set([...leadsWith("tel"), ...cohortAppts.filter((a) => /kennismak|telefon/.test(a.calendar_kind)).map((a) => a.lead_id)]);
  const locLeads = new Set([...leadsWith("loc"), ...cohortAppts.filter((a) => /proef|locatie|intake/.test(a.calendar_kind)).map((a) => a.lead_id)]);
  const bookedLeads = new Set([...telLeads, ...locLeads, ...cohortAppts.map((a) => a.lead_id)]);
  const cancelledLeads = new Set([...leadsWith("afgemeld"), ...cohortAppts.filter((a) => a.status === "cancelled").map((a) => a.lead_id)]);
  const keptLeads = new Set([...bookedLeads].filter((id) => !cancelledLeads.has(id) || cohortAppts.some((a) => a.lead_id === id && a.status !== "cancelled")));
  const wonLeads = new Set(cohort.filter((l) => l.stage === "klant").map((l) => l.id));
  const markedShows = new Set([...leadsWith("show"), ...cohortAppts.filter((a) => a.status === "showed").map((a) => a.lead_id)]);
  const showLeads = new Set([...markedShows, ...wonLeads]);
  const noShowLeads = new Set([...leadsWith("noshow"), ...cohortAppts.filter((a) => a.status === "noshow").map((a) => a.lead_id)].filter((id) => !showLeads.has(id)));
  const keptOnSite = [...locLeads].filter((id) => keptLeads.has(id));
  const marked = keptOnSite.filter((id) => showLeads.has(id) || noShowLeads.has(id)).length;
  const showCoverage = ratio(marked, keptOnSite.length);
  const showsReliable = showCoverage !== null && showCoverage >= 0.8;
  const appointmentsView = apptKnown && ghl
    ? {
        bookedLeads: bookedLeads.size,
        telLeads: telLeads.size,
        locLeads: locLeads.size,
        keptLeads: keptLeads.size,
        cancelledOnly: bookedLeads.size - keptLeads.size,
        appointments: cohortAppts.length,
        showMarked: showsReliable,
        shows: showLeads.size,
        noShows: noShowLeads.size,
        markedShows: markedShows.size,
        unmarkedOnSite: keptOnSite.length - marked,
        showCoverage,
        intakeToClient: ratio([...wonLeads].filter((id) => bookedLeads.has(id)).length, bookedLeads.size),
        wonWithoutIntake: [...wonLeads].filter((id) => !bookedLeads.has(id)).length,
        sources: [appts.length ? "agenda" : null, stageEvents.length ? "pipelinegeschiedenis" : null].filter(Boolean).join(" + "),
      }
    : null;
  if (appointmentsView && ghl) {
    ghl.intakes = appointmentsView.bookedLeads;
    ghl.shows = appointmentsView.shows;
    ghl.noShows = appointmentsView.noShows;
  }
  // Intake journeys (telephone, location, won clients) per unique lead, for the period and the window before.
  const calendars = (calendarMap ?? []) as JCalendar[];
  const journeyEnd = dataEnd ?? today;
  const journeyArgs = { appts, stages: stageEvents, calls: acts, calendars, dataEnd: journeyEnd };
  const journeys = ghl ? computeJourneys({ ...journeyArgs, leads: cohort }) : null;
  const journeyNotes = journeys ? journeyInsights(journeys) : null;
  const prevJourneys = ghl && prevWin ? computeJourneys({ ...journeyArgs, leads: leads.filter((l) => l.lead_date >= prevWin.since && l.lead_date <= prevWin.until) }) : null;

  // Reporting weeks of the collaboration (only on the open "Totaal" window, which has every day).
  const weeks = period.since === null && gStart && dataEnd
    ? weeklySeries({ start: gStart, end: dataEnd, daily: (daily ?? []) as { date: string; spend: number; meta_leads: number }[], leads, appts, stages: stageEvents, calendars })
    : null;

  // Booked leads over all leads (not only the cohort), for the previous period and the series.
  const bookedAll = new Set([
    ...stageEvents.filter((e) => ["tel", "loc"].includes(stageKind(e.to_stage) ?? "")).map((e) => e.lead_id),
    ...appts.map((a) => a.lead_id),
  ]);
  const isIntake = (l: LeadRow) => (apptKnown ? bookedAll.has(l.id) : Boolean(l.reached_intake));

  // Series per week or month from daily Meta figures and the GHL lead cohort, for the period and the
  // window before it (same length), so the chart can lay them over each other.
  type Daily = { date: string; spend: number; meta_leads: number };
  const dailyRows = (daily ?? []) as Daily[];
  const monthOf = (date: string) => `${date.slice(0, 7)}-01`;
  const series = (since: string | null, until: string, bucket: (d: string) => string): WeekPoint[] => {
    const inWin = (d: string) => (since === null || d >= since) && d <= until;
    const out = new Map<string, WeekPoint>();
    const at = (k: string) => {
      if (!out.has(k)) out.set(k, { week: k, spend: s.meta ? 0 : null, metaLeads: s.meta ? 0 : null, cpl: null, ghlLeads: ghl ? 0 : null, intakes: ghl ? 0 : null, clients: ghl ? 0 : null });
      return out.get(k)!;
    };
    if (s.meta) for (const d of dailyRows) if (inWin(d.date)) {
      const w = at(bucket(d.date));
      w.spend = n(w.spend) + n(d.spend);
      w.metaLeads = n(w.metaLeads) + n(d.meta_leads);
    }
    if (ghl) for (const l of leads) if (inWin(l.lead_date)) {
      const w = at(bucket(l.lead_date));
      w.ghlLeads = n(w.ghlLeads) + 1;
      if (isIntake(l)) w.intakes = n(w.intakes) + 1;
      if (l.stage === "klant") w.clients = n(w.clients) + 1;
    }
    return [...out.values()].sort((a, b) => a.week.localeCompare(b.week)).map((w) => ({ ...w, cpl: cpl(w.spend, w.metaLeads) }));
  };
  const trend = series(period.since, period.until, monday);
  const trendMonth = series(period.since, period.until, monthOf);
  const trendPrev = prevWin ? series(prevWin.since, prevWin.until, monday) : [];
  const trendMonthPrev = prevWin ? series(prevWin.since, prevWin.until, monthOf) : [];

  // The previous window's GHL figures from the same lead cohort rules as the current period.
  const prevCohort = prevWin ? leads.filter((l) => l.lead_date >= prevWin.since && l.lead_date <= prevWin.until) : [];
  const prevGhl = prevWin && ghl ? {
    leads: prevCohort.length,
    intakes: prevCohort.filter(isIntake).length,
    clients: prevCohort.filter((l) => l.stage === "klant").length,
    revenue: prevCohort.filter((l) => l.stage === "klant").reduce((t, l) => t + n(l.deal_value), 0),
  } : null;

  // Won deal value per week (client date), the last twelve weeks with data: the forecast chart.
  const revEnd = dataEnd ?? today;
  const revStart = monday(addDays(revEnd, -7 * 11));
  const revenueWeeks = ghlSync ? (() => {
    const m = new Map<string, { week: string; revenue: number; clients: number }>();
    for (let w = revStart; w <= revEnd; w = addDays(w, 7)) m.set(w, { week: w, revenue: 0, clients: 0 });
    for (const l of leads) if (l.stage === "klant" && l.client_date && l.client_date >= revStart && l.client_date <= revEnd) {
      const e = m.get(monday(l.client_date));
      if (e) { e.revenue += n(l.deal_value); e.clients += 1; }
    }
    return [...m.values()];
  })() : [];
  const intakesIncomplete = !apptKnown && snapIntakes !== null && snapIntakes > lifeIntakes * 1.2;
  const showsUnseparated = appointmentsView ? !appointmentsView.showMarked : Boolean(ghl && ghl.noShows === 0 && ghl.shows > 0 && ghl.shows === ghl.clients);
  const quality = {
    intakesIncomplete,
    reportIntakes: snapIntakes,
    ghlIntakesAllTime: lifeIntakes,
    ghlShowsAllTime: lifeShows,
    showsUnseparated,
  };

  // Forecast: the last 30 days with data, same pace. Explicit assumption, null without GHL.
  const fEnd = dataEnd ?? today;
  const fStart = addDays(fEnd, -29);
  const won30 = leads.filter((l) => l.stage === "klant" && l.client_date && l.client_date >= fStart && l.client_date <= fEnd);
  const wonAll = leads.filter((l) => l.stage === "klant" && l.deal_value !== null);
  const avgDeal = wonAll.length ? wonAll.reduce((t, l) => t + n(l.deal_value), 0) / wonAll.length : null;
  const forecast: Forecast = {
    next30: ghlSync && avgDeal !== null ? won30.length * avgDeal : null,
    basisClients: won30.length,
    basisDays: 30,
    avgDeal,
    windowEnd: ghlSync ? fEnd : null,
    assumption: "Zelfde tempo nieuwe klanten als de laatste 30 dagen met data, tegen de gemiddelde dealwaarde.",
  };

  // Creatives: per unique video when links are confirmed, else per ad.
  type Ad = { id: string; meta_ad_id: string; name: string; status: string | null; campaign_name: string | null; campaign_id: string | null; adset_id: string | null; thumbnail_path: string | null; format: string | null; hook: string | null; angle: string | null; cta: string | null; body: string | null; headline: string | null; started_on: string | null };
  const adList = (ads ?? []) as Ad[];
  const statOf = new Map(stats.map((r) => [r.ad_id, r]));
  const lifeStatOf = new Map(lifeStats.map((r) => [r.ad_id, r]));
  const funOf = new Map(funnel.map((r) => [r.meta_ad_id, r]));
  const lifeFunOf = new Map(lifeFunnel.map((r) => [r.meta_ad_id, r]));
  const lifeSpend = lifeStats.reduce((t, r) => t + n(r.spend), 0);
  const lifeLeads = lifeStats.reduce((t, r) => t + n(r.meta_leads), 0);
  const lifeClients = lifeFunnel.filter((r) => r.meta_ad_id).reduce((t, r) => t + n(r.clients), 0);
  const account = { cpl: cpl(lifeSpend, lifeLeads), costPerClient: ghl ? costPerClient(lifeSpend, lifeClients) : null };
  type Asset = { id: string; drive_file_id: string; file_name: string; drive_url: string | null; folder_path: string | null; shoot_day_id: string | null; hook: string | null; body: string | null; cta: string | null; script: string | null; angle: string | null; creative_type: string | null; status: string | null };
  const assetList = (assets ?? []) as Asset[];
  const linkList = (links ?? []) as { asset_id: string; ad_id: string; match_status: string; match_reason: string | null }[];
  const confirmed = linkList.filter((l) => l.match_status === "bevestigd");
  const groups = new Map<string, { asset: Asset | null; ads: Ad[] }>();
  const adInAsset = new Set<string>();
  for (const l of confirmed) {
    const asset = assetList.find((a) => a.id === l.asset_id) ?? null;
    const ad = adList.find((a) => a.id === l.ad_id);
    if (!asset || !ad) continue;
    const g = groups.get(asset.id) ?? { asset, ads: [] };
    g.ads.push(ad);
    groups.set(asset.id, g);
    adInAsset.add(ad.id);
  }
  for (const ad of adList) if (!adInAsset.has(ad.id)) groups.set(`ad:${ad.id}`, { asset: null, ads: [ad] });
  const creatives: CreativeRow[] = [...groups.entries()].map(([key, g]) => {
    const sum = (f: (a: Ad) => number) => g.ads.reduce((t, a) => t + f(a), 0);
    const spend = sum((a) => n(statOf.get(a.id)?.spend));
    const metaLeads = sum((a) => n(statOf.get(a.id)?.meta_leads));
    const clients = ghl ? sum((a) => n(funOf.get(a.meta_ad_id)?.clients)) : null;
    const lSpend = sum((a) => n(lifeStatOf.get(a.id)?.spend));
    const lImpr = sum((a) => n(lifeStatOf.get(a.id)?.impressions));
    const lClicks = sum((a) => n(lifeStatOf.get(a.id)?.clicks));
    const lLeads = sum((a) => n(lifeStatOf.get(a.id)?.meta_leads));
    const freq = g.ads.map((a) => lifeStatOf.get(a.id)?.freq_avg).filter((v) => v != null).map(Number);
    const advice = lSpend > 0 ? adviseAd({
      spend: lSpend, impressions: lImpr, clicks: lClicks, metaLeads: lLeads, frequency: freq.length ? Math.max(...freq) : null,
      ghl: ghl ? { leads: sum((a) => n(lifeFunOf.get(a.meta_ad_id)?.leads)), intakes: sum((a) => n(lifeFunOf.get(a.meta_ad_id)?.intakes)), clients: sum((a) => n(lifeFunOf.get(a.meta_ad_id)?.clients)), openLeads: sum((a) => n(lifeFunOf.get(a.meta_ad_id)?.open_leads)) } : null,
    }, account) : null;
    const thumb = g.ads.find((a) => a.thumbnail_path) ?? null;
    return {
      key, name: g.asset ? g.asset.file_name.replace(/\.[a-z0-9]+$/i, "") : g.ads[0].name, adIds: g.ads.map((a) => a.id),
      thumbAdId: thumb?.id ?? null, hasThumb: Boolean(thumb), live: g.ads.some((a) => a.status === "Actief"),
      assetStatus: g.asset?.status ?? null, driveUrl: g.asset?.drive_url ?? null,
      spend, metaLeads, cpl: cpl(spend, metaLeads), clients, costPerClient: clients === null ? null : costPerClient(spend, clients), advice, linked: Boolean(g.asset),
      intakes: ghl ? sum((a) => n(funOf.get(a.meta_ad_id)?.intakes)) : null,
      metaAdIds: g.ads.map((a) => a.meta_ad_id),
      campaign: g.ads[0]?.campaign_name ?? null,
      startedOn: g.ads.map((a) => a.started_on).filter(Boolean).sort()[0] ?? null,
      driveFileId: g.asset?.drive_file_id ?? null,
      hook: g.asset?.hook ?? g.ads.find((a) => a.hook)?.hook ?? null,
      angle: g.asset?.angle ?? g.ads.find((a) => a.angle)?.angle ?? null,
      script: g.asset?.script ?? null,
      body: g.asset?.body ?? g.ads.find((a) => a.body)?.body ?? null,
      headline: g.ads.find((a) => a.headline)?.headline ?? null,
      format: g.ads[0]?.format ?? null,
      lifetime: { spend: lSpend, metaLeads: lLeads, clients: ghl ? sum((a) => n(lifeFunOf.get(a.meta_ad_id)?.clients)) : null },
    };
  }).filter((c) => c.spend > 0 || c.live || (c.clients ?? 0) > 0);
  const unusedAssets = assetList.filter((a) => !linkList.some((l) => l.asset_id === a.id && l.match_status !== "afgewezen"));

  // Campaign structure for the side panel and the campaign card.
  const structure = new Map<string, { campaign: string; adsets: Map<string, Ad[]> }>();
  for (const ad of adList) {
    const c = ad.campaign_name ?? "Onbekende campagne";
    const e = structure.get(c) ?? { campaign: c, adsets: new Map() };
    const set = ad.adset_id ?? "onbekend";
    e.adsets.set(set, [...(e.adsets.get(set) ?? []), ad]);
    structure.set(c, e);
  }
  const activeAds = adList.filter((a) => a.status === "Actief");
  const activeCampaigns = new Set(activeAds.map((a) => a.campaign_name ?? "?"));

  const assignee = client.client_assignments?.[0]?.profiles;
  const lastOptimisation = ((log ?? []) as { kind: string; happened_on: string }[]).find((l) => l.kind === "campagnewijziging" || l.kind === "beslissing")?.happened_on ?? null;
  const week = contract ? Math.max(1, Math.floor(daysBetween(contract.start_date, historical && dataEnd ? dataEnd : today) / 7) + 1) : null;

  // Meta delivery for the period: sums first, ratios from the sums. Frequency is Meta's daily frequency,
  // averaged over days and ads weighted by impressions (reach is not additive, so no period reach).
  const impr = stats.reduce((t, r) => t + n(r.impressions), 0);
  const clicks = stats.reduce((t, r) => t + n(r.clicks), 0);
  const freqImpr = stats.filter((r) => r.freq_avg != null).reduce((t, r) => t + n(r.impressions), 0);
  const metaPeriod = stats.length
    ? {
        impressions: impr, clicks,
        cpm: impr > 0 ? (k.spend ?? 0) / impr * 1000 : null,
        ctr: impr > 0 ? clicks / impr : null,
        frequency: freqImpr > 0 ? stats.filter((r) => r.freq_avg != null).reduce((t, r) => t + n(r.freq_avg) * n(r.impressions), 0) / freqImpr : null,
        adsWithSpend: stats.filter((r) => n(r.spend) > 0).length,
      }
    : null;

  return {
    today, client, contract, terms, period, prevWin, metaPeriod, historical, dataEnd, metaSync, ghlSync, summary: s, prev,
    k, prevK, revenue, prevGhl, weeks, journeys, journeyNotes, prevJourneys, calendars, trend, trendPrev, trendMonth, trendMonthPrev, revenueWeeks, guarantee, forecast, creatives, unusedAssets,
    assets: assetList, links: linkList, ads: adList, campaigns: campaigns ?? [], structure: [...structure.values()],
    activeAds: activeAds.length, activeCampaigns: activeCampaigns.size,
    shootDays: shootDays ?? [], content: content ?? [], tasks: tasks ?? [], log: log ?? [], plans: plans ?? [],
    funnelVersions: funnelVersions ?? [], benchmarks: benchmarks ?? [], breakdowns: breakdowns ?? [], updates: updates ?? [],
    prevKnown: Boolean(prevWin && metaSync?.range_start && metaSync.range_start <= prevWin.since),
    quality,
    snapshots: snaps, callDataKnown, followUp,
    mediaBuyer: assignee ? assignee.full_name ?? assignee.email : null,
    lastOptimisation, week, account,
    appointments: appointmentsView,
    ghlTotals: ghl ?? emptyGhl(), ghlKnown: Boolean(ghl),
    bookingRate: ghl ? ratio(ghl.intakes, ghl.leads) : null,
  };
}

export type ClientDashboard = NonNullable<Awaited<ReturnType<typeof getClientDashboard>>>;
