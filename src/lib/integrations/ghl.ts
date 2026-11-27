import "server-only";
import { mapStage, metaAdIdOf, type FitlyStage } from "@/lib/stages";
import { amsterdamDate } from "@/lib/period";

/**
 * Read-only client for the GoHighLevel API v2. Token (env GHL_AGENCY_TOKEN, or GHL_TOKENS as a JSON map
 * of location ID → token) stays on the server. Only IDs, dates, stage and deal value leave this module:
 * no names, e-mail addresses or phone numbers.
 */
const BASE = "https://services.leadconnectorhq.com";

function tokenFor(locationId: string): string {
  const map = process.env.GHL_TOKENS ? (JSON.parse(process.env.GHL_TOKENS) as Record<string, string>) : {};
  const t = map[locationId] ?? process.env.GHL_AGENCY_TOKEN;
  if (!t) throw new Error("Geen GHL-token voor dit subaccount");
  return t;
}

async function get<T>(locationId: string, path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${tokenFor(locationId)}`, Version: "2021-07-28", Accept: "application/json" },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`GHL ${res.status}: ${(body as { message?: string }).message ?? "onbekende fout"}`);
  return body as T;
}

export type GhlLead = {
  opportunityId: string;
  pipelineStageId: string;
  stageName: string;
  stage: FitlyStage;
  leadDate: string;
  /** Date (Amsterdam) of the last stage change: the client date when the final stage is "klant". */
  stageChangeDate: string;
  won: boolean;
  deal: "open" | "gewonnen" | "verloren";
  dealValue: number | null;
  metaAdId: string | null;
};

type RawOpportunity = {
  id: string;
  pipelineId: string;
  pipelineStageId: string;
  status: string;
  monetaryValue?: number | null;
  createdAt: string;
  lastStageChangeAt?: string | null;
  attributions?: { utmAdId?: string | null }[];
};

/** Strips an opportunity down to what FITLY OS may keep. */
export function toLead(o: RawOpportunity, stageNames: Map<string, string>): GhlLead {
  const stageName = stageNames.get(o.pipelineStageId) ?? "Onbekend";
  const stage = mapStage(stageName, o.status);
  return {
    opportunityId: o.id,
    pipelineStageId: o.pipelineStageId,
    stageName,
    stage,
    leadDate: amsterdamDate(o.createdAt),
    stageChangeDate: amsterdamDate(o.lastStageChangeAt ?? o.createdAt),
    won: o.status === "won",
    deal: o.status === "won" || stage === "klant" ? "gewonnen" : o.status === "lost" || o.status === "abandoned" ? "verloren" : "open",
    dealValue: typeof o.monetaryValue === "number" ? o.monetaryValue : null,
    metaAdId: metaAdIdOf(o.attributions),
  };
}

type Pipeline = { id: string; name: string; stages: { id: string; name: string }[] };

export async function testGhlLocation(locationId: string): Promise<string> {
  const r = await get<{ location?: { name?: string } }>(locationId, `/locations/${locationId}`);
  return r.location?.name ?? locationId;
}

/** The ad-lead pipelines: the ones named "Follow Up", else all. */
export async function fetchLeadPipelines(locationId: string): Promise<Pipeline[]> {
  const r = await get<{ pipelines: Pipeline[] }>(locationId, `/opportunities/pipelines?locationId=${locationId}`);
  const follow = r.pipelines.filter((p) => /follow ?up/i.test(p.name));
  return follow.length ? follow : r.pipelines;
}

/** All opportunities in the lead pipelines created on or after `since` (YYYY-MM-DD, Amsterdam). */
export async function fetchLeads(locationId: string, since: string): Promise<GhlLead[]> {
  const pipelines = await fetchLeadPipelines(locationId);
  const stageNames = new Map(pipelines.flatMap((p) => p.stages.map((s) => [s.id, s.name] as const)));
  const leads: GhlLead[] = [];
  const MAX_PAGES = 200;
  for (const p of pipelines) {
    let cursor = "";
    let page = 0;
    // Read every page: the sort order of the search is not guaranteed, so no early stop.
    for (; page < MAX_PAGES; page++) {
      const r = await get<{ opportunities: RawOpportunity[]; meta?: { startAfter?: number; startAfterId?: string } }>(
        locationId,
        `/opportunities/search?location_id=${locationId}&pipeline_id=${p.id}&status=all&limit=100${cursor}`,
      );
      for (const o of r.opportunities) if (amsterdamDate(o.createdAt) >= since) leads.push(toLead(o, stageNames));
      if (r.opportunities.length < 100 || !r.meta?.startAfterId) break;
      cursor = `&startAfter=${r.meta.startAfter}&startAfterId=${r.meta.startAfterId}`;
    }
    if (page >= MAX_PAGES) throw new Error(`GHL: meer dan ${MAX_PAGES * 100} opportunities in pijplijn "${p.name}"; sync afgebroken om onvolledige data te voorkomen`);
  }
  return leads;
}
