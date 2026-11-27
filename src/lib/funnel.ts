import "server-only";
import { createClient } from "@/lib/supabase/server";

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
  dealValue: number;
  spend: number | null; // from the archive; null when that month has no known spend
};

export type Funnel = {
  months: FunnelMonth[];
  total: Omit<FunnelMonth, "month" | "spend"> & { spend: number | null };
  withAdId: number;
  mappings: { ghl_stage_name: string; stage: string; confirmed: boolean }[];
} | null;

/**
 * GHL funnel per month of lead date. A lead that became a client counts in the month the lead came in,
 * so a month's cost per client compares that month's spend with the clients it produced.
 */
export async function getFunnel(clientId: string): Promise<Funnel> {
  const supabase = await createClient();
  const [{ data: leads }, { data: snaps }, { data: mappings }] = await Promise.all([
    supabase.from("leads").select("lead_date, stage, deal_value, meta_ad_id").eq("client_id", clientId),
    supabase.from("report_snapshots").select("period_start, metrics").eq("client_id", clientId).eq("scope", "month"),
    supabase
      .from("stage_mappings")
      .select("ghl_stage_name, stage, confirmed")
      .eq("client_id", clientId)
      .order("stage"),
  ]);
  if (!leads || leads.length === 0) return null;

  const spendByMonth = new Map<string, number>();
  for (const s of snaps ?? []) {
    const spend = (s.metrics as { spend?: number }).spend;
    if (spend === undefined) continue;
    const m = String(s.period_start).slice(0, 7);
    spendByMonth.set(m, (spendByMonth.get(m) ?? 0) + spend);
  }
  const byMonth = new Map<string, FunnelMonth>();
  for (const l of leads) {
    const month = String(l.lead_date ?? "").slice(0, 7);
    if (!month) continue;
    const row = byMonth.get(month) ?? {
      month, leads: 0, intakes: 0, shows: 0, clients: 0, dealValue: 0,
      spend: spendByMonth.get(month) ?? null,
    };
    row.leads++;
    if (["intake_gepland", "show", "klant", "no_show"].includes(l.stage)) row.intakes++;
    if (["show", "klant"].includes(l.stage)) row.shows++;
    if (l.stage === "klant") {
      row.clients++;
      row.dealValue += Number(l.deal_value ?? 0);
    }
    byMonth.set(month, row);
  }
  const months = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
  const sum = (k: "leads" | "intakes" | "shows" | "clients" | "dealValue") => months.reduce((t, m) => t + m[k], 0);
  const allSpendKnown = months.every((m) => m.spend !== null);
  return {
    months,
    total: {
      leads: sum("leads"), intakes: sum("intakes"), shows: sum("shows"), clients: sum("clients"), dealValue: sum("dealValue"),
      spend: allSpendKnown ? months.reduce((t, m) => t + (m.spend ?? 0), 0) : null,
    },
    withAdId: leads.filter((l) => l.meta_ad_id).length,
    mappings: mappings ?? [],
  };
}
