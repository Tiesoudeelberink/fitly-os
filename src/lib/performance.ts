import "server-only";
import { createClient } from "@/lib/supabase/server";
import { CLIENT_SELECT, currentContract, formatDate as fmt, type ClientRow, type Contract } from "@/lib/clients";
import { cpl as cplOf, costPerClient as costPerClientOf, leadToClient as leadToClientOf } from "@/lib/kpi";
import { addDays, daysBetween, todayAmsterdam, type Period } from "@/lib/period";

/**
 * Command Center data. All totals are summed in the database (per client or per ad), never from
 * raw rows in the app, so the API row limit can't silently cut them off.
 */

export type AdStatRow = {
  ad_id: string; client_id: string; spend: number | null; impressions: number | null; clicks: number | null;
  meta_leads: number | null; freq_avg: number | null; freq_impressions: number | null; days: number;
  first_date: string; last_date: string; last_spend_date: string | null; synced_at: string | null; has_live: boolean;
};
export type FunnelRow = {
  client_id: string; meta_ad_id: string | null; leads: number; intakes: number; shows: number; no_shows: number;
  clients: number; deal_value: number | null; clients_without_value: number; open_leads: number;
  median_days_to_client: number | null; synced_at: string | null;
};
type MetaSummaryRow = {
  client_id: string; spend: number | null; impressions: number | null; clicks: number | null; meta_leads: number | null;
  freq_weighted: number | null; freq_impressions: number | null; last_spend_date: string | null; high_freq_ads: number;
};
type LeadSummaryRow = {
  client_id: string; leads: number; attributed_leads: number; intakes: number; shows: number; no_shows: number;
  clients: number; attributed_clients: number; deal_value: number | null; clients_without_value: number;
  open_leads: number; median_days_to_client: number | null;
};
export type SyncRow = { client_id: string; source: "meta" | "ghl"; kind: string; finished_at: string; range_start: string | null; range_end: string | null };

export type Ghl = {
  leads: number; intakes: number; shows: number; noShows: number; clients: number;
  /** Sum of known deal values; null when no client has a known value. */
  dealValue: number | null;
  clientsWithoutValue: number; openLeads: number; medianDaysToClient: number | null;
  withAdId: number; attributedClients: number;
};

export type MetaTotals = {
  spend: number; impressions: number; clicks: number; metaLeads: number; freqWeighted: number; freqImpressions: number;
};

export type Alert = { level: "hoog" | "middel" | "info"; text: string };

export type ClientSummary = {
  client: ClientRow;
  contract: Contract | null;
  /** null = unknown: no Meta account, or no successful Meta sync/import covering this period. */
  meta: MetaTotals | null;
  /** null = unknown: no GHL, or no successful GHL sync/import covering this period. */
  ghl: Ghl | null;
  lastSpendDate: string | null;
  metaSync: SyncRow | null;
  ghlSync: SyncRow | null;
  activeAds: number;
  alerts: Alert[];
};

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export function emptyMeta(): MetaTotals {
  return { spend: 0, impressions: 0, clicks: 0, metaLeads: 0, freqWeighted: 0, freqImpressions: 0 };
}
export function emptyGhl(): Ghl {
  return { leads: 0, intakes: 0, shows: 0, noShows: 0, clients: 0, dealValue: null, clientsWithoutValue: 0, openLeads: 0, medianDaysToClient: null, withAdId: 0, attributedClients: 0 };
}
/** Adds b into a (totals over several clients). */
export function addGhl(a: Ghl, b: Ghl) {
  for (const k of ["leads", "intakes", "shows", "noShows", "clients", "clientsWithoutValue", "openLeads", "withAdId", "attributedClients"] as const) a[k] += b[k];
  if (b.dealValue !== null) a.dealValue = (a.dealValue ?? 0) + b.dealValue;
}
export function addMetaTotals(a: MetaTotals, b: MetaTotals) {
  for (const k of ["spend", "impressions", "clicks", "metaLeads", "freqWeighted", "freqImpressions"] as const) a[k] += b[k];
}

/** Derived KPIs; null when the base is unknown or zero. */
export function kpis(meta: MetaTotals | null, ghl: Ghl | null) {
  return {
    spend: meta ? meta.spend : null,
    cpl: meta ? cplOf(meta.spend, meta.metaLeads) : null,
    cpm: meta && meta.impressions > 0 ? (meta.spend / meta.impressions) * 1000 : null,
    ctr: meta && meta.impressions > 0 ? meta.clicks / meta.impressions : null,
    frequency: meta && meta.freqImpressions > 0 ? meta.freqWeighted / meta.freqImpressions : null,
    // Without spend in the period there is no cost per client to report (not €0).
    costPerClient: meta && ghl ? costPerClientOf(meta.spend, ghl.clients) : null,
    leadToClient: ghl ? leadToClientOf(ghl.clients, ghl.leads) : null,
  };
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  const rows = (data ?? []) as T[];
  // These RPCs return one row per ad or per client; the API caps a response at 1000 rows.
  if (rows.length >= 1000) throw new Error(`${name}: 1000 rijen of meer, totalen zouden onvolledig zijn`);
  return rows;
}

export async function getAdStats(period: Pick<Period, "since" | "until">, clientId?: string) {
  return rpc<AdStatRow>("ad_period_stats", { p_since: period.since, p_until: period.until, p_client: clientId ?? null });
}
export async function getFunnelRows(period: Pick<Period, "since" | "until">, clientId?: string) {
  return rpc<FunnelRow>("lead_period_funnel", { p_since: period.since, p_until: period.until, p_client: clientId ?? null });
}
export async function getLatestSyncs() {
  return rpc<SyncRow>("latest_sync_runs", {});
}

function toMeta(r: MetaSummaryRow | undefined): MetaTotals {
  if (!r) return emptyMeta();
  return {
    spend: n(r.spend), impressions: n(r.impressions), clicks: n(r.clicks), metaLeads: n(r.meta_leads),
    freqWeighted: n(r.freq_weighted), freqImpressions: n(r.freq_impressions),
  };
}
function toGhl(r: LeadSummaryRow | undefined): Ghl {
  if (!r) return emptyGhl();
  return {
    leads: n(r.leads), intakes: n(r.intakes), shows: n(r.shows), noShows: n(r.no_shows), clients: n(r.clients),
    dealValue: r.deal_value === null ? null : Number(r.deal_value), clientsWithoutValue: n(r.clients_without_value),
    openLeads: n(r.open_leads), medianDaysToClient: r.median_days_to_client === null ? null : Number(r.median_days_to_client),
    withAdId: n(r.attributed_leads), attributedClients: n(r.attributed_clients),
  };
}

/**
 * Data is known for a period when a successful sync or import reached into it. Otherwise the
 * numbers are unknown (N/B), not zero.
 */
export function covers(sync: SyncRow | null | undefined, period: Pick<Period, "since" | "until">): boolean {
  if (!sync?.range_end) return false;
  return period.since === null || sync.range_end >= period.since;
}

/** Stricter than covers(): the stored data spans the whole period (for comparisons between windows). */
export function fullyCovers(sync: SyncRow | null | undefined, period: { since: string; until: string }): boolean {
  return Boolean(sync?.range_start && sync.range_end && sync.range_start <= period.since && sync.range_end >= period.until);
}

/** Everything the Command Center overview needs, per client. */
export async function getCommandCenter(period: Period, onlyClientId?: string): Promise<ClientSummary[]> {
  const supabase = await createClient();
  const today = todayAmsterdam();
  const last7 = { since: addDays(today, -6), until: today };
  const last30 = { since: addDays(today, -29), until: today };
  let clientsQuery = supabase.from("clients").select(CLIENT_SELECT).order("name");
  if (onlyClientId) clientsQuery = clientsQuery.eq("id", onlyClientId);
  const [{ data: clients, error }, meta, leads, life, meta7, meta30, leads30, syncs, activeAds, contracts] = await Promise.all([
    clientsQuery,
    rpc<MetaSummaryRow>("client_meta_summary", { p_since: period.since, p_until: period.until }),
    rpc<LeadSummaryRow>("client_lead_summary", { p_since: period.since, p_until: period.until }),
    rpc<MetaSummaryRow>("client_meta_summary", { p_since: null, p_until: today }),
    rpc<MetaSummaryRow>("client_meta_summary", { p_since: last7.since, p_until: last7.until }),
    rpc<MetaSummaryRow>("client_meta_summary", { p_since: last30.since, p_until: last30.until }),
    rpc<LeadSummaryRow>("client_lead_summary", { p_since: last30.since, p_until: last30.until }),
    getLatestSyncs(),
    rpc<{ client_id: string; active_ads: number }>("client_active_ads", {}),
    rpc<{ contract_id: string; client_id: string; spend: number | null }>("contract_results", {}),
  ]);
  if (error) throw new Error(error.message);
  const byClient = <T extends { client_id: string }>(rows: T[]) => new Map(rows.map((r) => [r.client_id, r]));
  const metaOf = byClient(meta), leadOf = byClient(leads), lifeOf = byClient(life), m7 = byClient(meta7), m30 = byClient(meta30), l30 = byClient(leads30);
  const activeOf = byClient(activeAds);

  return ((clients ?? []) as unknown as ClientRow[]).map((client) => {
    const contract = currentContract(client.contracts, today);
    const metaSync = syncs.find((s) => s.client_id === client.id && s.source === "meta") ?? null;
    const ghlSync = syncs.find((s) => s.client_id === client.id && s.source === "ghl") ?? null;
    const metaKnown = Boolean(client.meta_ad_account_id) && covers(metaSync, period);
    const ghlKnown = Boolean(client.ghl_location_id) && covers(ghlSync, period);
    const m = metaKnown ? toMeta(metaOf.get(client.id)) : null;
    const g = ghlKnown ? toGhl(leadOf.get(client.id)) : null;
    const lastSpendDate = lifeOf.get(client.id)?.last_spend_date ?? null;
    const active = client.status === "actief";
    const metaFresh = Boolean(metaSync?.range_end && daysBetween(metaSync.range_end, today) <= 1);
    const activeCount = n(activeOf.get(client.id)?.active_ads);

    const alerts: Alert[] = [];
    // Spend-based signals only with current Meta data: old data must not look like "no spend".
    const noSpendSince = active && metaFresh && lastSpendDate && daysBetween(lastSpendDate, today) > 2 ? lastSpendDate : null;
    const neverSpent = active && metaFresh && !lastSpendDate;
    const contractEnded = active && contract?.end_date && contract.end_date < today ? contract.end_date : null;
    const spendingNow = metaFresh && Boolean(lastSpendDate) && !noSpendSince;
    if (contractEnded && (noSpendSince || neverSpent)) {
      alerts.push({ level: "hoog", text: `Waarschijnlijk gestopt: geen advertentiekosten ${noSpendSince ? `sinds ${fmt(noSpendSince)}` : `sinds ${fmt(metaSync?.range_start ?? null)}`} en het contract liep af op ${fmt(contractEnded)}. Pas de status aan of leg de verlenging vast.` });
    } else if (contractEnded && spendingNow) {
      alerts.push({ level: "hoog", text: `Contract liep af op ${fmt(contractEnded)} maar de advertenties lopen door. Leg het nieuwe contract of de verlenging vast.` });
    } else if (contractEnded) {
      alerts.push({ level: "hoog", text: `Contract liep af op ${fmt(contractEnded)}. Leg de verlenging vast of zet de klant op gestopt.` });
    } else if (noSpendSince) {
      alerts.push({ level: "hoog", text: `Geen advertentiekosten sinds ${fmt(noSpendSince)}, terwijl de klant actief is. Loopt er iets mis, of moet de status naar gepauzeerd?` });
    } else if (contract?.end_date && contract.end_date >= today && daysBetween(today, contract.end_date) <= 21) {
      alerts.push({ level: "middel", text: `Contract loopt af op ${fmt(contract.end_date)} (over ${daysBetween(today, contract.end_date)} dagen). Plan het verlengingsgesprek.` });
    }
    if (neverSpent && !contractEnded) alerts.push({ level: "middel", text: `Geen advertentiekosten bekend sinds ${fmt(metaSync?.range_start ?? null)}.` });
    if (spendingNow && activeCount === 0) alerts.push({ level: "middel", text: "Geen actieve advertenties in Meta." });

    // Budget pacing within the running contract, only with current Meta data.
    if (metaFresh && contract?.ad_budget && contract.end_date && contract.start_date <= today && contract.end_date >= today) {
      const spent = n(contracts.find((c) => c.contract_id === contract.id)?.spend);
      const total = daysBetween(contract.start_date, contract.end_date) + 1;
      const elapsed = daysBetween(contract.start_date, today) + 1;
      const expected = (Number(contract.ad_budget) * elapsed) / total;
      if (expected > 50) {
        const ratio = spent / expected;
        if (ratio < 0.8) alerts.push({ level: "middel", text: `Onderbesteding: €${Math.round(spent)} besteed, verwacht ±€${Math.round(expected)} op dag ${elapsed} van ${total}.` });
        if (ratio > 1.15) alerts.push({ level: "middel", text: `Overbesteding: €${Math.round(spent)} besteed, verwacht ±€${Math.round(expected)} op dag ${elapsed} van ${total}.` });
      }
    }
    // Tracking: Meta leads vs GHL leads in the last 30 days, only when both are known for that window.
    if (covers(metaSync, last30) && covers(ghlSync, last30)) {
      const mLeads = n(m30.get(client.id)?.meta_leads);
      const gRow = l30.get(client.id);
      const gLeads = n(gRow?.leads), gAttr = n(gRow?.attributed_leads);
      if (mLeads >= 10 && Math.abs(mLeads - gLeads) / mLeads > 0.3) {
        alerts.push({ level: "middel", text: `Tracking: Meta telt ${mLeads} leads in 30 dagen, GHL ${gLeads}. Controleer formulier-koppeling en dubbele leads.` });
      }
      if (gLeads >= 10 && gAttr / gLeads < 0.9) {
        alerts.push({ level: "middel", text: `${gLeads - gAttr} van ${gLeads} GHL-leads (30 dagen) zonder Meta-ad-ID: niet toe te wijzen aan een advertentie.` });
      }
    }
    const tired = n(m7.get(client.id)?.high_freq_ads);
    if (metaFresh && tired) alerts.push({ level: "middel", text: `${tired} advertentie(s) met frequentie > 3 per dag (7 dagen): creative-moeheid.` });
    if (g && g.clientsWithoutValue) alerts.push({ level: "middel", text: `${g.clientsWithoutValue} klant(en) zonder dealwaarde in GHL: dealwaarde en garantie zijn onvolledig.` });

    if (!client.meta_ad_account_id) alerts.push({ level: "info", text: "Geen Meta-account gekoppeld." });
    else if (!metaSync) alerts.push({ level: "info", text: "Meta is gekoppeld maar nog nooit gesynchroniseerd: cijfers onbekend." });
    else if (!metaFresh) alerts.push({ level: "info", text: `Meta-cijfers lopen t/m ${fmt(metaSync.range_end)}; de dagelijkse sync draait nog niet.` });
    if (!client.ghl_location_id) alerts.push({ level: "info", text: "Geen GHL gekoppeld: geen klanten of kosten per klant." });
    else if (!ghlSync) alerts.push({ level: "info", text: "GHL is gekoppeld maar nog nooit gesynchroniseerd: leads onbekend." });
    else if (daysBetween(ghlSync.range_end ?? today, today) > 1) alerts.push({ level: "info", text: `GHL-leads lopen t/m ${fmt(ghlSync.range_end)}; de dagelijkse sync draait nog niet.` });

    return { client, contract, meta: m, ghl: g, lastSpendDate, metaSync, ghlSync, activeAds: activeCount, alerts };
  });
}

/** Human-readable source line for a sync. */
export function syncLabel(sync: SyncRow | null): string {
  if (!sync) return "nog niet opgehaald";
  const when = new Date(sync.finished_at).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", dateStyle: "short", timeStyle: "short" });
  return `${sync.kind === "handmatige_import" ? "eenmalig opgehaald" : "gesynchroniseerd"} ${when}, data t/m ${fmt(sync.range_end)}`;
}

export const ALERT_ORDER = { hoog: 0, middel: 1, info: 2 } as const;
