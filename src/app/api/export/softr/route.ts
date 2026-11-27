import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TYPE_LABEL, STATUS_LABEL, type ClientType } from "@/lib/clients";
import { parsePeriod, todayAmsterdam } from "@/lib/period";
import { getCommandCenter, kpis, type ClientSummary } from "@/lib/performance";
import { getClientRisks } from "@/lib/risk-data";
import { getCreatives, hookOf, destinationLabel, CTA_LABEL, FORMAT_LABEL } from "@/lib/creatives";
import { adviseAd, DECISION_LABEL } from "@/lib/advice";
import { EVIDENCE_LABEL, KIND_LABEL } from "@/lib/knowledge";

export const maxDuration = 120;

const RENEWAL: Record<string, string> = { nog_niet_besproken: "Nog niet besproken", in_gesprek: "In gesprek", verlengd: "Verlengd", stopt: "Stopt" };
const r2 = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? null : Math.round(n * 100) / 100);

/**
 * Everything the Softr app shows, computed with the same functions as FITLY OS itself (cohorts,
 * data coverage, risk, advice), so both show identical figures. Read-only; managers only; it
 * contains no personal data of leads. Unknown values are null, never 0.
 */
async function sequential<T>(jobs: (() => Promise<T>)[]): Promise<T[]> {
  const out: T[] = [];
  for (const job of jobs) out.push(await job());
  return out;
}

export async function GET() {
  const viewer = await getViewer();
  if (viewer?.role !== "manager") return Response.json({ error: "Alleen managers" }, { status: 403 });
  const supabase = await createClient();
  const today = todayAmsterdam();
  const periods = [
    ["7 dagen", parsePeriod({ periode: "7d" }, today)],
    ["30 dagen", parsePeriod({ periode: "30d" }, today)],
    ["Lifetime", parsePeriod({ periode: "lifetime" }, today)],
  ] as const;
  // One after another: in parallel these heavy aggregates hit the database statement timeout.
  const summaries: ClientSummary[][] = [];
  for (const [, p] of periods) summaries.push(await getCommandCenter(p));
  const risks = await getClientRisks();
  const creatives = await getCreatives({ since: null, until: today });
  const { data: knowledge } = await supabase.from("knowledge_items").select("id, kind, title, body, evidence, tags, url, client_id").order("created_at");
  const life = summaries[2].filter((s) => !s.client.is_demo);
  const riskOf = new Map(risks.map((r) => [r.summary.client.id, r.risk]));

  const clients = life.map((s) => {
    const c = s.client;
    const ct = s.contract;
    const risk = riskOf.get(c.id) ?? null;
    return {
      id: c.id, name: c.name, type: c.type ? TYPE_LABEL[c.type as ClientType] : null, status: STATUS_LABEL[c.status], city: c.city,
      notes: c.notes, drive: c.drive_folder_url,
      contract_start: ct?.start_date ?? null, contract_end: ct?.end_date ?? null, contract_value: ct?.contract_value ?? null,
      ad_budget: ct?.ad_budget ?? null, standard_deal_value: ct?.standard_deal_value ?? null,
      guarantee: ct?.guarantee_type ? `${ct.guarantee_type}${ct.guarantee_target !== null ? ` (doel ${ct.guarantee_target})` : ""}` : null,
      offer: ct?.offer ?? null, renewal: ct ? RENEWAL[ct.renewal_status ?? "nog_niet_besproken"] : null,
      risk_level: risk ? { hoog: "Hoog", middel: "Let op", laag: "Laag", geen: "Geen signalen" }[risk.level] : null,
      risk_score: risk?.score ?? null,
      risk_reasons: risk?.reasons.map((r) => `${r.kind} +${r.points}: ${r.text}`).join("\n") || null,
      gaps: risk?.gaps.join("\n") || null,
      signals: s.alerts.map((a) => `${a.level}: ${a.text}`).join("\n") || null,
      meta_until: s.metaSync?.range_end ?? null, ghl_until: s.ghlSync?.range_end ?? null,
    };
  });

  const results = periods.flatMap(([label, p], i) =>
    summaries[i].filter((s) => !s.client.is_demo).map((s: ClientSummary) => {
      const k = kpis(s.meta, s.ghl);
      const g = s.ghl;
      return {
        client_id: s.client.id, period: label, since: p.since, until: p.until,
        spend: r2(k.spend), meta_leads: s.meta ? s.meta.metaLeads : null, cpl: r2(k.cpl), ctr: k.ctr,
        leads: g?.leads ?? null, intakes: g?.intakes ?? null, shows: g?.shows ?? null, no_shows: g?.noShows ?? null,
        clients: g?.clients ?? null, cost_per_client: r2(k.costPerClient), lead_to_client: k.leadToClient,
        deal_value: g && !g.clientsWithoutValue ? r2(g.dealValue) : null, clients_without_value: g?.clientsWithoutValue ?? null,
        open_leads: g?.openLeads ?? null, active_ads: s.meta ? s.activeAds : null,
        source: `Meta t/m ${s.metaSync?.range_end ?? "onbekend"} · GHL t/m ${s.ghlSync?.range_end ?? "onbekend"}`,
      };
    }),
  );

  const months = (
    await sequential(
      life.map((s) => async () => {
        const { data, error } = await supabase.rpc("client_lead_months", { p_client: s.client.id });
        if (error) throw new Error(error.message);
        const ghlKnown = Boolean(s.ghl);
        return (data ?? []).map((m: Record<string, unknown>) => {
          // No spend rows in a month the stored Meta data covers means €0, otherwise unknown.
          const month = String(m.month).slice(0, 10);
          const covered = Boolean(s.meta && s.metaSync?.range_start && s.metaSync.range_start.slice(0, 7) <= month.slice(0, 7));
          const spend = m.spend !== null && m.spend !== undefined && s.meta ? Number(m.spend) : covered ? 0 : null;
          const cl = ghlKnown ? Number(m.clients) : null;
          return {
            client_id: s.client.id, month: String(m.month).slice(0, 10), spend: r2(spend),
            leads: ghlKnown ? Number(m.leads) : null, intakes: ghlKnown ? Number(m.intakes) : null, shows: ghlKnown ? Number(m.shows) : null,
            clients: cl, cost_per_client: spend !== null && cl ? r2(spend / cl) : null,
            running: String(m.month).slice(0, 7) === today.slice(0, 7),
          };
        });
      }),
    )
  ).flat();

  // Advice per ad against its own account (attributed clients only), as on the creative page.
  const bench = new Map<string, { costPerClient: number | null; cpl: number | null }>();
  for (const id of new Set(creatives.map((c) => c.client_id))) {
    const list = creatives.filter((c) => c.client_id === id);
    const att = list.filter((x) => x.r.leads !== null);
    const sp = list.reduce((t, x) => t + (x.r.spend ?? 0), 0), ml = list.reduce((t, x) => t + (x.r.metaLeads ?? 0), 0);
    const cl = att.reduce((t, x) => t + (x.r.clients ?? 0), 0);
    bench.set(id, { costPerClient: cl ? att.reduce((t, x) => t + (x.r.spend ?? 0), 0) / cl : null, cpl: ml ? sp / ml : null });
  }
  const ads = creatives.map((c) => {
    const known = c.r.spend !== null;
    const advice = known
      ? adviseAd(
          {
            spend: c.r.spend ?? 0, impressions: c.r.impressions ?? 0, clicks: c.r.clicks, metaLeads: c.r.metaLeads ?? 0, frequency: c.r.frequency,
            ghl: c.r.leads === null ? null : { leads: c.r.leads, intakes: c.r.intakes ?? 0, clients: c.r.clients ?? 0, openLeads: c.r.openLeads ?? 0 },
          },
          bench.get(c.client_id)!,
        )
      : null;
    return {
      meta_ad_id: c.meta_ad_id, client_id: c.client_id, name: c.name, status: c.status, format: FORMAT_LABEL[c.format ?? "onbekend"] ?? "Onbekend",
      headline: c.headline, hook: hookOf(c.body), body: c.body, cta: c.cta_type ? CTA_LABEL[c.cta_type] ?? c.cta_type : null,
      destination: destinationLabel(c.destination_type), campaign: c.campaign_name, started: c.started_on,
      spend: r2(c.r.spend), meta_leads: c.r.metaLeads, cpl: r2(c.cpl), ctr: c.r.impressions ? (c.r.clicks ?? 0) / c.r.impressions : null,
      leads: c.r.leads, intakes: c.r.intakes, clients: c.r.clients, cost_per_client: r2(c.costPerClient), deal_value: r2(c.r.dealValue),
      tested: c.tested, advice: advice ? DECISION_LABEL[advice.decision] : null, advice_reason: advice?.reasons.join(" ") || null,
    };
  });

  const real = new Set(life.map((s) => s.client.id));
  const learnings = (knowledge ?? []).filter((k) => k.client_id === null || real.has(k.client_id)).map((k) => ({
    id: k.id, kind: KIND_LABEL[k.kind as keyof typeof KIND_LABEL] ?? k.kind, title: k.title, body: k.body,
    evidence: k.evidence ? EVIDENCE_LABEL[k.evidence as keyof typeof EVIDENCE_LABEL] : null, tags: (k.tags ?? []).join(", ") || null,
    url: k.url, client_id: k.client_id,
  }));

  return Response.json({ generatedAt: new Date().toISOString(), today, clients, results, months, ads, learnings });
}
