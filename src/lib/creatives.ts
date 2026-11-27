import "server-only";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getLatestSyncs, type SyncRow } from "@/lib/performance";
import { TEST_LEADS, TEST_SPEND } from "@/lib/advice";
import type { ClientType } from "@/lib/clients";

/**
 * Creative data for the Creative Library, rankings, analyses and battles. Ads and their results
 * are read in pages; results are summed per ad in the database.
 */

export type CreativeAd = {
  id: string; meta_ad_id: string; client_id: string; name: string; status: string | null; started_on: string | null;
  campaign_name: string | null; headline: string | null; body: string | null; format: string | null; object_type: string | null;
  cta_type: string | null; destination_type: string | null; link_url: string | null; post_url: string | null; drive_url: string | null;
  thumbnail_path: string | null; tags: string[]; text_variants: number | null;
};

export type CreativeResult = {
  spend: number | null; impressions: number | null; clicks: number | null; metaLeads: number | null; frequency: number | null;
  /** GHL results via the Meta ad ID; null when the client's GHL data is unknown. */
  leads: number | null; intakes: number | null; shows: number | null; clients: number | null;
  dealValue: number | null; clientsWithoutValue: number; openLeads: number | null;
};

export type Creative = CreativeAd & {
  client: { name: string; slug: string; type: ClientType | null; hasGhl: boolean };
  r: CreativeResult;
  /** Enough data to judge (testing threshold). */
  tested: boolean;
  cpl: number | null;
  costPerClient: number | null;
  leadToClient: number | null;
};

export const AD_FIELDS =
  "id, meta_ad_id, client_id, name, status, started_on, campaign_name, headline, body, format, object_type, cta_type, destination_type, link_url, post_url, drive_url, thumbnail_path, tags, text_variants";

type PerfRow = {
  ad_id: string; client_id: string; spend: number | null; impressions: number | null; clicks: number | null; meta_leads: number | null;
  freq_avg: number | null; leads: number | null; intakes: number | null; shows: number | null; clients: number | null;
  deal_value: number | null; clients_without_value: number | null; open_leads: number | null;
};

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function getCreatives(period: { since: string | null; until: string }, opts: { clientId?: string } = {}) {
  const supabase = await createClient();
  const [ads, perf, { data: clients }, syncs] = await Promise.all([
    fetchAll<CreativeAd>((from, to) => {
      let q = supabase.from("ads").select(AD_FIELDS).order("id");
      if (opts.clientId) q = q.eq("client_id", opts.clientId);
      return q.range(from, to);
    }),
    fetchAll<PerfRow>((from, to) =>
      supabase.rpc("creative_performance", { p_since: period.since, p_until: period.until }).range(from, to)),
    supabase.from("clients").select("id, name, slug, type, meta_ad_account_id, ghl_location_id, is_demo"),
    getLatestSyncs(),
  ]);
  const perfOf = new Map(perf.map((p) => [p.ad_id, p]));
  const clientOf = new Map((clients ?? []).filter((c) => !c.is_demo).map((c) => [c.id, c]));
  const known = (source: string, clientId: string) => {
    const s: SyncRow | undefined = syncs.find((x) => x.client_id === clientId && x.source === source);
    return Boolean(s?.range_end && (period.since === null || s.range_end >= period.since));
  };

  const out: Creative[] = [];
  for (const a of ads) {
    const c = clientOf.get(a.client_id);
    if (!c) continue;
    const p = perfOf.get(a.id);
    const metaKnown = Boolean(c.meta_ad_account_id) && known("meta", c.id);
    const ghlKnown = Boolean(c.ghl_location_id) && known("ghl", c.id);
    const r: CreativeResult = {
      spend: metaKnown ? num(p?.spend) ?? 0 : null,
      impressions: metaKnown ? num(p?.impressions) ?? 0 : null,
      clicks: metaKnown ? num(p?.clicks) ?? 0 : null,
      metaLeads: metaKnown ? num(p?.meta_leads) ?? 0 : null,
      frequency: num(p?.freq_avg),
      leads: ghlKnown ? num(p?.leads) ?? 0 : null,
      intakes: ghlKnown ? num(p?.intakes) ?? 0 : null,
      shows: ghlKnown ? num(p?.shows) ?? 0 : null,
      clients: ghlKnown ? num(p?.clients) ?? 0 : null,
      // Deal value is only complete when every client has a value; otherwise it is unknown (N/B).
      dealValue: ghlKnown && num(p?.clients) && !Number(p?.clients_without_value ?? 0) ? num(p?.deal_value) : null,
      clientsWithoutValue: Number(p?.clients_without_value ?? 0),
      openLeads: ghlKnown ? num(p?.open_leads) ?? 0 : null,
    };
    const spend = r.spend ?? 0;
    out.push({
      ...a,
      tags: a.tags ?? [],
      client: { name: c.name, slug: c.slug, type: c.type as ClientType | null, hasGhl: ghlKnown },
      r,
      tested: spend >= TEST_SPEND || (r.metaLeads ?? 0) >= TEST_LEADS,
      cpl: r.metaLeads ? spend / r.metaLeads : null,
      costPerClient: r.clients && spend > 0 ? spend / r.clients : null,
      leadToClient: r.leads ? (r.clients ?? 0) / r.leads : null,
    });
  }
  return out;
}

export const FORMAT_LABEL: Record<string, string> = { video: "Video", afbeelding: "Afbeelding", carrousel: "Carrousel", onbekend: "Onbekend" };

/** Meta's destination type in plain Dutch: where a lead fills in their details. */
export function destinationLabel(t: string | null): string {
  switch (t) {
    case "ON_AD": return "Meta-formulier";
    case "WEBSITE": return "Landingspagina";
    case "MESSENGER": return "Messenger";
    case "WHATSAPP": return "WhatsApp";
    case "INSTAGRAM_DIRECT": return "Instagram DM";
    case "ON_POST": return "Bericht";
    case null: case undefined: case "": case "UNDEFINED": return "Onbekend";
    default: return t.replaceAll("_", " ").toLowerCase();
  }
}

export const CTA_LABEL: Record<string, string> = {
  LEARN_MORE: "Meer informatie", SIGN_UP: "Aanmelden", APPLY_NOW: "Nu aanvragen", BOOK_TRAVEL: "Boeken", BOOK_NOW: "Nu boeken",
  CONTACT_US: "Contact opnemen", GET_QUOTE: "Offerte", SUBSCRIBE: "Abonneren", GET_OFFER: "Aanbieding", SEND_MESSAGE: "Bericht sturen",
  WHATSAPP_MESSAGE: "WhatsApp", NO_BUTTON: "Geen knop", DOWNLOAD: "Downloaden", SHOP_NOW: "Nu kopen",
};

/** First sentence or line of the primary text: the hook a viewer reads first. */
export function hookOf(body: string | null): string | null {
  if (!body) return null;
  const first = body.split(/\n+/).map((l) => l.trim()).find((l) => l.length > 0) ?? "";
  const sentence = first.split(/(?<=[.!?])\s/)[0] ?? first;
  // Count whole characters (emoji and styled letters are two UTF-16 units): never cut one in half.
  const chars = Array.from(sentence);
  return chars.length > 140 ? `${chars.slice(0, 137).join("")}…` : sentence || null;
}

/** Totals for a group of creatives; GHL figures only over creatives whose GHL is known. */
export function sumGroup(list: Creative[]) {
  const t = { ads: list.length, spend: 0, impressions: 0, clicks: 0, metaLeads: 0, ghlSpend: 0, leads: 0, intakes: 0, clients: 0, dealValue: 0, ghlAds: 0, metaAds: 0, dealUnknown: 0 };
  for (const c of list) {
    if (c.r.spend !== null) t.metaAds++;
    t.spend += c.r.spend ?? 0;
    t.impressions += c.r.impressions ?? 0;
    t.clicks += c.r.clicks ?? 0;
    t.metaLeads += c.r.metaLeads ?? 0;
    if (c.r.leads !== null) {
      t.ghlAds++;
      t.ghlSpend += c.r.spend ?? 0;
      t.leads += c.r.leads ?? 0;
      t.intakes += c.r.intakes ?? 0;
      t.clients += c.r.clients ?? 0;
      t.dealValue += c.r.dealValue ?? 0;
      if (c.r.clients && c.r.dealValue === null) t.dealUnknown++;
    }
  }
  return {
    ...t,
    /** Null when no creative in the group has known Meta data (shown as N/B, not €0). */
    spendKnown: t.metaAds > 0,
    cpl: t.metaLeads ? t.spend / t.metaLeads : null,
    ctr: t.impressions ? t.clicks / t.impressions : null,
    costPerClient: t.clients && t.ghlSpend > 0 ? t.ghlSpend / t.clients : null,
    leadToClient: t.leads ? t.clients / t.leads : null,
    enough: t.spend >= TEST_SPEND * 2 || t.metaLeads >= TEST_LEADS * 2,
  };
}

export { proportionTest } from "@/lib/stats";
