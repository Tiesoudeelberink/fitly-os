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
    fields: "ad_id,ad_name,campaign_name,spend,impressions,inline_link_clicks,frequency,actions",
    limit: "500",
    access_token: token(),
  });
  let url: string | undefined = `${GRAPH}/act_${accountId}/insights?${params}`;
  const rows: MetaDailyRow[] = [];
  for (let page = 0; url && page < 50; page++) {
    const r: { data: RawInsight[]; paging?: { next?: string } } = await get(url);
    rows.push(...r.data.map(toDailyRow));
    url = r.paging?.next;
  }
  return rows;
}
