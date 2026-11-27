import "server-only";

/** Read-only client for the Meta Marketing API. The token stays on the server (env META_ACCESS_TOKEN). */
const GRAPH = "https://graph.facebook.com/v21.0";

export type MetaDailyRow = {
  adId: string;
  adName: string;
  campaignName: string | null;
  date: string;
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  leads: number | null;
  frequency: number | null;
  reach: number | null;
};

type RawInsight = {
  ad_id: string;
  ad_name: string;
  campaign_name?: string;
  date_start: string;
  spend?: string;
  impressions?: string;
  inline_link_clicks?: string;
  frequency?: string;
  reach?: string;
  actions?: { action_type: string; value: string }[];
};

function token(): string {
  const t = process.env.META_ACCESS_TOKEN;
  if (!t) throw new Error("META_ACCESS_TOKEN ontbreekt");
  return t;
}

const n = (v: string | undefined) => (v === undefined || v === "" ? null : Number(v));

/** Leads as Meta counts them for lead-form ads; missing means none were reported. */
export function leadsFromActions(actions: RawInsight["actions"]): number | null {
  if (!actions) return null;
  const lead = actions.find((a) => a.action_type === "lead") ?? actions.find((a) => a.action_type === "onsite_conversion.lead_grouped");
  return lead ? Number(lead.value) : 0;
}

export function toDailyRow(r: RawInsight): MetaDailyRow {
  return {
    adId: r.ad_id,
    adName: r.ad_name,
    campaignName: r.campaign_name ?? null,
    date: r.date_start,
    spend: n(r.spend),
    impressions: n(r.impressions),
    clicks: n(r.inline_link_clicks),
    leads: r.spend !== undefined ? leadsFromActions(r.actions) : null,
    frequency: n(r.frequency),
    reach: n(r.reach),
  };
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json();
  if (!res.ok) throw new Error(`Meta ${res.status}: ${body?.error?.message ?? "onbekende fout"}`);
  return body as T;
}

/** Account name: a cheap call that proves the token can read this ad account. */
export async function testMetaAccount(accountId: string): Promise<string> {
  const r = await get<{ name: string }>(`${GRAPH}/act_${accountId}?fields=name&access_token=${encodeURIComponent(token())}`);
  return r.name;
}

/** Spend, impressions, link clicks, leads and frequency per ad per day. */
export async function fetchDailyAdInsights(accountId: string, since: string, until: string): Promise<MetaDailyRow[]> {
  const params = new URLSearchParams({
    level: "ad",
    time_increment: "1",
    time_range: JSON.stringify({ since, until }),
    fields: "ad_id,ad_name,campaign_name,spend,impressions,inline_link_clicks,frequency,reach,actions",
    limit: "500",
    access_token: token(),
  });
  let url: string | undefined = `${GRAPH}/act_${accountId}/insights?${params}`;
  const rows: MetaDailyRow[] = [];
  for (let page = 0; url; page++) {
    if (page >= 200) throw new Error("Meta: meer dan 200 pagina's inzichten; sync afgebroken om onvolledige data te voorkomen");
    const r: { data: RawInsight[]; paging?: { next?: string } } = await get(url);
    rows.push(...r.data.map(toDailyRow));
    url = r.paging?.next;
  }
  return rows;
}

export type MetaAd = {
  id: string;
  name: string;
  effectiveStatus: string;
  campaignId: string | null;
  campaignName: string | null;
  createdTime: string | null;
};

/** All ads of an account with their delivery status and campaign (no metrics). */
export async function fetchAds(accountId: string): Promise<MetaAd[]> {
  const params = new URLSearchParams({
    fields: "id,name,effective_status,created_time,campaign{id,name}",
    // Include archived and deleted ads: they can still have spend in the synced days.
    effective_status: JSON.stringify(["ACTIVE", "PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED", "ARCHIVED", "DELETED", "WITH_ISSUES", "DISAPPROVED", "PENDING_REVIEW", "PREAPPROVED", "IN_PROCESS", "PENDING_BILLING_INFO"]),
    limit: "500",
    access_token: token(),
  });
  let url: string | undefined = `${GRAPH}/act_${accountId}/ads?${params}`;
  const ads: MetaAd[] = [];
  for (let page = 0; url; page++) {
    if (page >= 100) throw new Error("Meta: meer dan 100 pagina's advertenties; sync afgebroken om onvolledige data te voorkomen");
    const r: {
      data: { id: string; name: string; effective_status: string; created_time?: string; campaign?: { id: string; name: string } }[];
      paging?: { next?: string };
    } = await get(url);
    ads.push(
      ...r.data.map((a) => ({
        id: a.id,
        name: a.name,
        effectiveStatus: a.effective_status,
        campaignId: a.campaign?.id ?? null,
        campaignName: a.campaign?.name ?? null,
        createdTime: a.created_time ?? null,
      })),
    );
    url = r.paging?.next;
  }
  return ads;
}

/** Dutch label for Meta's effective_status, as stored in ads.status. */
export const AD_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Actief",
  PAUSED: "Gepauzeerd",
  CAMPAIGN_PAUSED: "Gepauzeerd",
  ADSET_PAUSED: "Gepauzeerd",
  ARCHIVED: "Gearchiveerd",
  DELETED: "Verwijderd",
  WITH_ISSUES: "Met problemen",
  DISAPPROVED: "Afgekeurd",
  PENDING_REVIEW: "In review",
  PREAPPROVED: "In review",
  IN_PROCESS: "In verwerking",
  PENDING_BILLING_INFO: "Betaalprobleem",
};

import type { AccountDay } from "@/lib/reconcile";
export type { AccountDay };

/** Account totals per day: the reference the per-ad rows must add up to. */
export async function fetchAccountDaily(accountId: string, since: string, until: string): Promise<AccountDay[]> {
  const params = new URLSearchParams({
    level: "account",
    time_increment: "1",
    time_range: JSON.stringify({ since, until }),
    fields: "spend,impressions,actions",
    limit: "500",
    access_token: token(),
  });
  let url: string | undefined = `${GRAPH}/act_${accountId}/insights?${params}`;
  const days: AccountDay[] = [];
  for (let page = 0; url; page++) {
    if (page >= 20) throw new Error("Meta: te veel pagina's accounttotalen");
    const r: { data: RawInsight[]; paging?: { next?: string } } = await get(url);
    for (const d of r.data) {
      days.push({ date: d.date_start, spend: Number(d.spend ?? 0), impressions: Number(d.impressions ?? 0), leads: leadsFromActions(d.actions) ?? 0 });
    }
    url = r.paging?.next;
  }
  return days;
}

