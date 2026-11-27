import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayAmsterdam } from "@/lib/period";

export const STAGE_LABEL: Record<string, string> = {
  nieuwe_lead: "Nieuwe lead",
  follow_up: "Follow-up",
  intake_gepland: "Intake gepland",
  show: "Show",
  klant: "Klant",
  no_show: "No-show",
  niet_geinteresseerd: "Niet geïnteresseerd",
};

export type FunnelMonth = {
  month: string; // YYYY-MM, by lead date
  leads: number;
  intakes: number;
  shows: number;
  clients: number;
  /** Known deal values; null when the month has clients but none with a known value. */
  dealValue: number | null;
  clientsWithoutValue: number;
  /** From the daily Meta data; null when Meta data does not cover that month. */
  spend: number | null;
};

export type Funnel = {
  months: FunnelMonth[];
  total: Omit<FunnelMonth, "month"> & { noShows: number };
  withAdId: number;
  source: string;
  mappings: { ghl_stage_name: string; stage: string; confirmed: boolean }[];
} | null;

type MonthRow = {
  month: string; leads: number; intakes: number; shows: number; clients: number; deal_value: number | null;
  clients_without_value: number; spend: number | null; spend_days: number | null;
};

/**
 * GHL funnel per month of lead date. A lead that became a client counts in the month the lead came in,
 * so a month's cost per client compares that month's spend with the clients it produced. Spend comes
 * from the daily Meta data only (one source, so nothing is counted twice).
 */
export async function getFunnel(clientId: string, hasMeta: boolean): Promise<Funnel> {
  const supabase = await createClient();
  const [{ data: rows, error }, { data: summary }, { data: syncs }, { data: mappings }] = await Promise.all([
    supabase.rpc("client_lead_months", { p_client: clientId }),
    supabase.rpc("client_lead_summary", { p_since: null, p_until: todayAmsterdam() }),
    supabase.rpc("latest_sync_runs"),
    supabase.from("stage_mappings").select("ghl_stage_name, stage, confirmed").eq("client_id", clientId).order("stage"),
  ]);
  if (error) throw new Error(error.message);
  const list = (rows ?? []) as MonthRow[];
  if (list.length === 0) return null;
  const all = (syncs ?? []) as { client_id: string; source: string; kind: string; finished_at: string; range_start: string | null; range_end: string | null }[];
  const metaSync = all.find((x) => x.client_id === clientId && x.source === "meta");
  const ghlSync = all.find((x) => x.client_id === clientId && x.source === "ghl");
  const metaStart = metaSync?.range_start ?? null;

  const months: FunnelMonth[] = list.map((r) => {
    const month = String(r.month).slice(0, 7);
    // Spend is known for a month when the Meta data covers its first day.
    const covered = hasMeta && metaStart !== null && metaStart <= `${month}-01`;
    return {
      month,
      leads: Number(r.leads), intakes: Number(r.intakes), shows: Number(r.shows), clients: Number(r.clients),
      dealValue: r.deal_value === null ? null : Number(r.deal_value),
      clientsWithoutValue: Number(r.clients_without_value),
      spend: covered ? Number(r.spend ?? 0) : null,
    };
  });
  const sum = (k: "leads" | "intakes" | "shows" | "clients" | "clientsWithoutValue") => months.reduce((t, m) => t + m[k], 0);
  const known = months.filter((m) => m.dealValue !== null);
  const me = ((summary ?? []) as { client_id: string; no_shows: number; attributed_leads: number }[]).find((x) => x.client_id === clientId);
  const when = (x?: { finished_at: string; range_end: string | null }) =>
    x ? `t/m ${x.range_end ? x.range_end.split("-").reverse().map(Number).join("-") : "?"}` : "nog niet opgehaald";
  return {
    months,
    total: {
      leads: sum("leads"), intakes: sum("intakes"), shows: sum("shows"), clients: sum("clients"),
      clientsWithoutValue: sum("clientsWithoutValue"), noShows: Number(me?.no_shows ?? 0),
      dealValue: known.length ? known.reduce((t, m) => t + (m.dealValue ?? 0), 0) : null,
      spend: months.every((m) => m.spend !== null) ? months.reduce((t, m) => t + (m.spend ?? 0), 0) : null,
    },
    withAdId: Number(me?.attributed_leads ?? 0),
    source: `GHL ${when(ghlSync)}; spend uit Meta ${when(metaSync)}`,
    mappings: mappings ?? [],
  };
}
