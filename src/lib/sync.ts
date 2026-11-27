import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { AD_STATUS_LABEL, fetchAccountDaily, fetchAds, fetchDailyAdInsights } from "@/lib/integrations/meta";
import { reconcile } from "@/lib/reconcile";
import { fetchLeads } from "@/lib/integrations/ghl";
import { mapStage } from "@/lib/stages";
import { addDays, todayAmsterdam } from "@/lib/period";

/**
 * Daily sync. Reads Meta and GHL (never writes there) and stores the result as live data.
 * Every run is logged in sync_runs, also when it fails, so the app can show how fresh data is.
 */

type Client = { id: string; name: string; meta_ad_account_id: string | null; ghl_location_id: string | null };
export type SyncResult = { client: string; source: "meta" | "ghl"; status: "ok" | "error"; rows: number; error?: string };

/**
 * How many days back each run re-reads: Meta still corrects recent days; GHL leads keep changing
 * stage for months (a 6-month contract), so a year of leads is refreshed every run.
 */
export const META_DAYS_BACK = 7;
export const GHL_DAYS_BACK = 365;

async function logRun<T>(clientId: string, source: "meta" | "ghl", range: [string, string], work: () => Promise<number>): Promise<SyncResult & { _?: T }> {
  const admin = createAdminClient();
  const { data: run } = await admin
    .from("sync_runs")
    .insert({ client_id: clientId, source, kind: "api", status: "running", range_start: range[0], range_end: range[1] })
    .select("id")
    .single();
  try {
    const rows = await work();
    await admin.from("sync_runs").update({ status: "ok", rows_written: rows, finished_at: new Date().toISOString() }).eq("id", run!.id);
    return { client: clientId, source, status: "ok", rows };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin.from("sync_runs").update({ status: "error", error: message, finished_at: new Date().toISOString() }).eq("id", run!.id);
    return { client: clientId, source, status: "error", rows: 0, error: message };
  }
}

export async function syncMeta(client: Client, since: string, until: string): Promise<SyncResult> {
  const accountId = client.meta_ad_account_id!;
  const result = await logRun(client.id, "meta", [since, until], async () => {
    const admin = createAdminClient();
    const [ads, rows, account] = await Promise.all([
      fetchAds(accountId),
      fetchDailyAdInsights(accountId, since, until),
      fetchAccountDaily(accountId, since, until),
    ]);
    // Per-ad data must add up to Meta's own account totals, day by day; otherwise store nothing.
    const off = reconcile(rows, account);
    if (off.length) throw new Error(`Advertentiecijfers tellen niet op tot het accounttotaal (${off.length} dagen), niets opgeslagen. ${off.slice(0, 3).join("; ")}`);

    const campaigns = new Map<string, string>();
    for (const a of ads) if (a.campaignId) campaigns.set(a.campaignId, a.campaignName ?? "Onbekende campagne");
    if (campaigns.size) {
      const { error } = await admin.from("campaigns").upsert(
        [...campaigns].map(([id, name]) => ({ client_id: client.id, meta_campaign_id: id, name })),
        { onConflict: "meta_campaign_id" },
      );
      if (error) throw new Error(`campagnes: ${error.message}`);
    }
    const { data: campRows } = await admin.from("campaigns").select("id, meta_campaign_id").eq("client_id", client.id);
    const campId = new Map((campRows ?? []).map((c) => [c.meta_campaign_id, c.id]));

    // Existing ads keep their creative fields; only status, name and campaign are refreshed.
    if (ads.length) {
      const { error } = await admin.from("ads").upsert(
        ads.map((a) => ({
          client_id: client.id,
          meta_ad_id: a.id,
          name: a.name,
          status: AD_STATUS_LABEL[a.effectiveStatus] ?? a.effectiveStatus,
          campaign_id: a.campaignId ? campId.get(a.campaignId) ?? null : null,
          campaign_name: a.campaignName,
          started_on: a.createdTime?.slice(0, 10) ?? null,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: "meta_ad_id" },
      );
      if (error) throw new Error(`advertenties: ${error.message}`);
    }
    const adRows = await fetchAll<{ id: string; meta_ad_id: string }>((from, to) =>
      admin.from("ads").select("id, meta_ad_id").eq("client_id", client.id).order("id").range(from, to));
    const adId = new Map(adRows.map((a) => [a.meta_ad_id, a.id]));
    const missing = rows.filter((r) => !adId.has(r.adId)).length;
    if (missing) throw new Error(`${missing} dagregels van advertenties die Meta niet in de advertentielijst gaf; sync afgebroken`);

    const now = new Date().toISOString();
    const stats = rows
      .filter((r) => adId.has(r.adId))
      .map((r) => ({
        ad_id: adId.get(r.adId)!,
        date: r.date,
        source: "live" as const,
        spend: r.spend,
        impressions: r.impressions,
        clicks: r.clicks,
        leads: r.leads,
        frequency: r.frequency,
        reach: r.reach,
        synced_at: now,
      }));
    for (let i = 0; i < stats.length; i += 500) {
      const { error } = await admin.from("ad_stats_daily").upsert(stats.slice(i, i + 500), { onConflict: "ad_id,date,source" });
      if (error) throw new Error(`cijfers: ${error.message}`);
    }
    return stats.length;
  });
  return { ...result, client: client.name };
}

export async function syncGhl(client: Client, since: string, until: string): Promise<SyncResult> {
  const locationId = client.ghl_location_id!;
  const result = await logRun(client.id, "ghl", [since, until], async () => {
    const admin = createAdminClient();
    const leads = await fetchLeads(locationId, since);

    // Stage translation per account: a confirmed mapping wins over the automatic one.
    const { data: maps } = await admin.from("stage_mappings").select("ghl_stage_id, stage, confirmed").eq("client_id", client.id);
    const confirmed = new Map((maps ?? []).filter((m) => m.confirmed).map((m) => [m.ghl_stage_id, m.stage]));
    // Unconfirmed translations follow the current rules (and stage names) on every sync;
    // confirmed ones are a manager's decision and are never touched.
    const seen = new Map<string, { ghl_stage_name: string; stage: string }>();
    for (const l of leads) if (!confirmed.has(l.pipelineStageId)) seen.set(l.pipelineStageId, { ghl_stage_name: l.stageName, stage: mapStage(l.stageName, "open") });
    if (seen.size) {
      const { error } = await admin.from("stage_mappings").upsert(
        [...seen].map(([id, m]) => ({ client_id: client.id, ghl_stage_id: id, ghl_stage_name: m.ghl_stage_name, stage: m.stage, confirmed: false })),
        { onConflict: "client_id,ghl_stage_id" },
      );
      if (error) throw new Error(`fase-vertaling: ${error.message}`);
    }

    const adRows = await fetchAll<{ id: string; meta_ad_id: string }>((from, to) =>
      admin.from("ads").select("id, meta_ad_id").eq("client_id", client.id).order("id").range(from, to));
    const adId = new Map(adRows.map((a) => [a.meta_ad_id, a.id]));
    type Known = { ghl_opportunity_id: string; client_date: string | null; reached_intake: boolean; reached_show: boolean };
    const existing = await fetchAll<Known>((from, to) =>
      admin.from("leads").select("ghl_opportunity_id, client_date, reached_intake, reached_show")
        .eq("client_id", client.id).gte("lead_date", since).order("ghl_opportunity_id").range(from, to));
    const before = new Map(existing.map((l) => [l.ghl_opportunity_id, l]));

    const now = new Date().toISOString();
    const rows = leads.map((l) => {
      // A won opportunity is a client, whatever stage it sits in; otherwise the (confirmed) translation.
      const stage = l.won ? "klant" : (confirmed.get(l.pipelineStageId) ?? l.stage);
      const prev = before.get(l.opportunityId);
      return {
        client_id: client.id,
        ghl_opportunity_id: l.opportunityId,
        ghl_stage_id: l.pipelineStageId,
        meta_ad_id: l.metaAdId,
        ad_id: l.metaAdId ? adId.get(l.metaAdId) ?? null : null,
        lead_date: l.leadDate,
        // Keep the first known client date: a later stage change must not move it.
        client_date: stage === "klant" ? prev?.client_date ?? l.stageChangeDate : null,
        stage,
        // Deal follows GHL's status when the team set it (won/lost/abandoned); otherwise the stage.
        // "Klant" with status lost/abandoned is kept as a conflict for Datakwaliteit to show.
        deal: l.won ? "gewonnen" : l.deal === "verloren" ? "verloren" : stage === "klant" ? "gewonnen" : "open",
        deal_value: l.dealValue,
        // Once an intake or show is reached it stays counted, also after "niet geïnteresseerd".
        reached_intake: Boolean(prev?.reached_intake) || ["intake_gepland", "show", "klant", "no_show"].includes(stage),
        reached_show: Boolean(prev?.reached_show) || ["show", "klant"].includes(stage),
        synced_at: now,
      };
    });
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin.from("leads").upsert(rows.slice(i, i + 500), { onConflict: "ghl_opportunity_id" });
      if (error) throw new Error(`leads: ${error.message}`);
    }
    return rows.length;
  });
  return { ...result, client: client.name };
}

export function syncConfigured() {
  return {
    meta: Boolean(process.env.META_ACCESS_TOKEN),
    ghl: Boolean(process.env.GHL_AGENCY_TOKEN || process.env.GHL_TOKENS),
  };
}

/** Active and onboarding clients that can be synced. */
export async function syncableClients(): Promise<Client[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("clients")
    .select("id, name, meta_ad_account_id, ghl_location_id")
    .in("status", ["actief", "onboarding"])
    .eq("is_demo", false)
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []).filter((c) => c.meta_ad_account_id || c.ghl_location_id);
}

/** Syncs one client (Meta and/or GHL, whichever is connected and configured). */
export async function syncClient(client: Client, only?: "meta" | "ghl"): Promise<SyncResult[]> {
  const today = todayAmsterdam();
  const can = syncConfigured();
  const results: SyncResult[] = [];
  if (can.meta && only !== "ghl" && client.meta_ad_account_id) results.push(await syncMeta(client, addDays(today, -META_DAYS_BACK), today));
  if (can.ghl && only !== "meta" && client.ghl_location_id) results.push(await syncGhl(client, addDays(today, -GHL_DAYS_BACK), today));
  return results;
}

/** Syncs every active or onboarding client in this process (used for the manual button). */
export async function syncAll(only?: "meta" | "ghl"): Promise<SyncResult[]> {
  const results: SyncResult[] = [];
  for (const c of await syncableClients()) results.push(...(await syncClient(c, only)));
  return results;
}
