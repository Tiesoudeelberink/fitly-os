import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CLIENT_SELECT, currentContract, type ClientRow, type Contract } from "@/lib/clients";
import { addDays, daysBetween, todayAmsterdam, type Period } from "@/lib/period";

type AdStatRow = {
  ad_id: string; client_id: string; spend: number | null; impressions: number | null; clicks: number | null;
  meta_leads: number | null; freq_avg: number | null; days: number; first_date: string; last_date: string;
  last_spend_date: string | null; synced_at: string | null; has_live: boolean;
};
type FunnelRow = {
  client_id: string; meta_ad_id: string | null; leads: number; intakes: number; shows: number; no_shows: number;
  clients: number; deal_value: number; open_leads: number; median_days_to_client: number | null; synced_at: string | null;
};

export type Ghl = {
  leads: number; intakes: number; shows: number; noShows: number; clients: number; dealValue: number;
  openLeads: number; medianDaysToClient: number | null; withAdId: number;
};

export type MetaTotals = {
  spend: number; impressions: number; clicks: number; metaLeads: number; freqWeighted: number; freqImpressions: number;
};

export type Alert = { level: "hoog" | "middel" | "info"; text: string };

export type ClientSummary = {
  client: ClientRow;
  contract: Contract | null;
  meta: MetaTotals | null; // null = no Meta data at all in this period
  ghl: Ghl | null; // null = client has no GHL data
  lastSpendDate: string | null;
  metaSyncedAt: string | null;
  metaSyncKind: string | null;
  activeAds: number;
  alerts: Alert[];
};

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export function emptyMeta(): MetaTotals {
  return { spend: 0, impressions: 0, clicks: 0, metaLeads: 0, freqWeighted: 0, freqImpressions: 0 };
}
export function addMeta(t: MetaTotals, r: AdStatRow) {
  t.spend += n(r.spend);
  t.impressions += n(r.impressions);
  t.clicks += n(r.clicks);
  t.metaLeads += n(r.meta_leads);
  if (r.freq_avg !== null) {
    t.freqWeighted += Number(r.freq_avg) * n(r.impressions);
    t.freqImpressions += n(r.impressions);
  }
}
export function emptyGhl(): Ghl {
  return { leads: 0, intakes: 0, shows: 0, noShows: 0, clients: 0, dealValue: 0, openLeads: 0, medianDaysToClient: null, withAdId: 0 };
}
function addGhl(g: Ghl, r: FunnelRow) {
  g.leads += n(r.leads);
  g.intakes += n(r.intakes);
  g.shows += n(r.shows);
  g.noShows += n(r.no_shows);
  g.clients += n(r.clients);
  g.dealValue += n(r.deal_value);
  g.openLeads += n(r.open_leads);
  if (r.meta_ad_id) g.withAdId += n(r.leads);
}

/** Derived KPIs; null when the base is unknown or zero. */
export function kpis(meta: MetaTotals | null, ghl: Ghl | null) {
  const spend = meta ? meta.spend : null;
  return {
    spend,
    cpl: meta && meta.metaLeads > 0 ? meta.spend / meta.metaLeads : null,
    cpm: meta && meta.impressions > 0 ? (meta.spend / meta.impressions) * 1000 : null,
    ctr: meta && meta.impressions > 0 ? meta.clicks / meta.impressions : null,
    frequency: meta && meta.freqImpressions > 0 ? meta.freqWeighted / meta.freqImpressions : null,
    costPerClient: meta && ghl && ghl.clients > 0 ? meta.spend / ghl.clients : null,
    leadToClient: ghl && ghl.leads > 0 ? ghl.clients / ghl.leads : null,
  };
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return (data ?? []) as T[];
}

export async function getAdStats(period: Period) {
  return rpc<AdStatRow>("ad_period_stats", { p_since: period.since, p_until: period.until });
}
export async function getFunnelRows(period: Period) {
  return rpc<FunnelRow>("lead_period_funnel", { p_since: period.since, p_until: period.until });
}

/** Everything the Command Center overview needs, per client. */
export async function getCommandCenter(period: Period, onlyClientId?: string): Promise<ClientSummary[]> {
  const supabase = await createClient();
  const today = todayAmsterdam();
  const last7 = { since: addDays(today, -6), until: today };
  const last30 = { since: addDays(today, -29), until: today };
  let clientsQuery = supabase.from("clients").select(CLIENT_SELECT).order("name");
  if (onlyClientId) clientsQuery = clientsQuery.eq("id", onlyClientId);
  const [{ data: clients }, stats, funnel, lifetime, stats7, stats30, funnel30, { data: syncs }, { data: ads }, contractSpend] =
    await Promise.all([
      clientsQuery,
      getAdStats(period),
      getFunnelRows(period),
      rpc<AdStatRow>("ad_period_stats", { p_since: null, p_until: today }),
      rpc<AdStatRow>("ad_period_stats", { p_since: last7.since, p_until: last7.until }),
      rpc<AdStatRow>("ad_period_stats", { p_since: last30.since, p_until: last30.until }),
      rpc<FunnelRow>("lead_period_funnel", { p_since: last30.since, p_until: last30.until }),
      supabase.from("sync_runs").select("client_id, source, kind, status, finished_at, range_end").eq("status", "ok").order("finished_at", { ascending: false }),
      supabase.from("ads").select("client_id, status"),
      rpc<{ contract_id: string; client_id: string; spend: number }>("contract_spend", {}),
    ]);

  const by = <T extends { client_id: string }>(rows: T[]) => {
    const m = new Map<string, T[]>();
    for (const r of rows) m.set(r.client_id, [...(m.get(r.client_id) ?? []), r]);
    return m;
  };
  const statsBy = by(stats), funnelBy = by(funnel), lifeBy = by(lifetime), s7By = by(stats7), s30By = by(stats30), f30By = by(funnel30);

  return ((clients ?? []) as unknown as ClientRow[]).map((client) => {
    const contract = currentContract(client.contracts);
    const rows = statsBy.get(client.id) ?? [];
    let meta: MetaTotals | null = null;
    if (rows.length) {
      meta = emptyMeta();
      rows.forEach((r) => addMeta(meta!, r));
    }
    const hasGhl = Boolean(client.ghl_location_id);
    let ghl: Ghl | null = null;
    if (hasGhl) {
      ghl = emptyGhl();
      const fr = funnelBy.get(client.id) ?? [];
      fr.forEach((r) => addGhl(ghl!, r));
      // Median over the whole client: weighted by clients per row (approximation across ads).
      const withMedian = fr.filter((r) => r.median_days_to_client !== null && n(r.clients) > 0);
      const totalClients = withMedian.reduce((t, r) => t + n(r.clients), 0);
      ghl.medianDaysToClient = totalClients
        ? withMedian.reduce((t, r) => t + Number(r.median_days_to_client) * n(r.clients), 0) / totalClients
        : null;
    }
    const life = lifeBy.get(client.id) ?? [];
    const lastSpendDate = life.reduce<string | null>((m, r) => (r.last_spend_date && (!m || r.last_spend_date > m) ? r.last_spend_date : m), null);
    const metaSync = (syncs ?? []).find((s) => s.client_id === client.id && s.source === "meta");
    const activeAds = (ads ?? []).filter((a) => a.client_id === client.id && a.status === "Actief").length;

    const alerts: Alert[] = [];
    const active = client.status === "actief";
    const noSpendSince = active && client.meta_ad_account_id && lastSpendDate && daysBetween(lastSpendDate, today) > 2 ? lastSpendDate : null;
    const contractEnded = active && contract?.end_date && contract.end_date < today ? contract.end_date : null;
    const spendingNow = Boolean(client.meta_ad_account_id && lastSpendDate && !noSpendSince);
    const neverSpent = Boolean(client.meta_ad_account_id && !lastSpendDate);
    if (contractEnded && (noSpendSince || neverSpent)) {
      alerts.push({ level: "hoog", text: `Waarschijnlijk gestopt: geen advertentiekosten ${noSpendSince ? `sinds ${fmt(noSpendSince)}` : "sinds 1-8-2026"} en het contract liep af op ${fmt(contractEnded)}. Pas de status aan of leg de verlenging vast.` });
    } else if (contractEnded && spendingNow) {
      alerts.push({ level: "hoog", text: `Contract liep af op ${fmt(contractEnded)} maar de advertenties lopen door. Leg de verlenging vast.` });
    } else if (contractEnded) {
      alerts.push({ level: "hoog", text: `Contract liep af op ${fmt(contractEnded)}. Leg de verlenging vast of zet de klant op gestopt.` });
    } else if (noSpendSince) {
      alerts.push({ level: "hoog", text: `Geen advertentiekosten sinds ${fmt(noSpendSince)}, terwijl de klant actief is. Loopt er iets mis, of moet de status naar gepauzeerd?` });
    } else if (contract?.end_date && contract.end_date >= today && daysBetween(today, contract.end_date) <= 21) {
      alerts.push({ level: "middel", text: `Contract loopt af op ${fmt(contract.end_date)} (over ${daysBetween(today, contract.end_date)} dagen). Plan het verlengingsgesprek.` });
    }
    if (active && neverSpent && !contractEnded) {
      alerts.push({ level: "middel", text: "Geen advertentiekosten bekend sinds 1-8-2026." });
    }
    if (active && client.meta_ad_account_id && lastSpendDate && !noSpendSince && activeAds === 0) {
      alerts.push({ level: "middel", text: "Geen actieve advertenties in Meta." });
    }
    // Budget pacing within the running contract.
    if (contract?.ad_budget && contract.end_date && contract.start_date <= today && contract.end_date >= today) {
      const spent = n(contractSpend.find((c) => c.contract_id === contract.id)?.spend);
      const total = daysBetween(contract.start_date, contract.end_date) + 1;
      const elapsed = daysBetween(contract.start_date, today) + 1;
      const expected = (Number(contract.ad_budget) * elapsed) / total;
      if (expected > 50) {
        const ratio = spent / expected;
        if (ratio < 0.8) alerts.push({ level: "middel", text: `Onderbesteding: €${Math.round(spent)} besteed, verwacht ±€${Math.round(expected)} op dag ${elapsed} van ${total}.` });
        if (ratio > 1.15) alerts.push({ level: "middel", text: `Overbesteding: €${Math.round(spent)} besteed, verwacht ±€${Math.round(expected)} op dag ${elapsed} van ${total}.` });
      }
    }
    // Tracking: Meta leads vs GHL leads in the last 30 days.
    if (hasGhl) {
      const m30 = (s30By.get(client.id) ?? []).reduce((t, r) => t + n(r.meta_leads), 0);
      const f30 = f30By.get(client.id) ?? [];
      const g30 = f30.reduce((t, r) => t + n(r.leads), 0);
      const g30ad = f30.filter((r) => r.meta_ad_id).reduce((t, r) => t + n(r.leads), 0);
      if (m30 >= 10 && Math.abs(m30 - g30) / m30 > 0.3) {
        alerts.push({ level: "middel", text: `Tracking: Meta telt ${m30} leads in 30 dagen, GHL ${g30}. Controleer formulier-koppeling en dubbele leads.` });
      }
      if (g30 >= 10 && g30ad / g30 < 0.9) {
        alerts.push({ level: "middel", text: `${g30 - g30ad} van ${g30} GHL-leads (30 dagen) zonder Meta-ad-ID: niet toe te wijzen aan een advertentie.` });
      }
    }
    // Creative fatigue: active ads with a high average frequency in the last 7 days.
    const tired = (s7By.get(client.id) ?? []).filter((r) => r.freq_avg !== null && Number(r.freq_avg) > 3 && n(r.spend) > 10);
    if (tired.length) alerts.push({ level: "middel", text: `${tired.length} advertentie(s) met frequentie > 3 per dag (7 dagen): creative-moeheid.` });
    if (!client.meta_ad_account_id) alerts.push({ level: "info", text: "Geen Meta-account gekoppeld." });
    if (!hasGhl) alerts.push({ level: "info", text: "Geen GHL gekoppeld: geen klanten of kosten per klant." });
    if (metaSync?.finished_at && daysBetween(metaSync.finished_at.slice(0, 10), today) > 1) {
      alerts.push({ level: "info", text: `Meta-cijfers zijn van ${fmt(metaSync.finished_at.slice(0, 10))}; de dagelijkse sync draait nog niet.` });
    }

    return {
      client, contract, meta, ghl, lastSpendDate,
      metaSyncedAt: metaSync?.finished_at ?? null,
      metaSyncKind: metaSync?.kind ?? null,
      activeAds, alerts,
    };
  });
}

function fmt(d: string) {
  const [y, m, day] = d.split("-");
  return `${Number(day)}-${Number(m)}-${y}`;
}

export const ALERT_ORDER = { hoog: 0, middel: 1, info: 2 } as const;
