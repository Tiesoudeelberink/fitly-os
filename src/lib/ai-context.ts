import "server-only";
import { createClient } from "@/lib/supabase/server";
import { TYPE_LABEL, formatDate, type ClientType } from "@/lib/clients";
import { addDays, todayAmsterdam } from "@/lib/period";
import { fullyCovers, getCommandCenter, kpis } from "@/lib/performance";
import { getCreatives, hookOf, sumGroup } from "@/lib/creatives";
import { EVIDENCE_LABEL } from "@/lib/knowledge";

/**
 * The facts an AI request may use: only stored, aggregated Fitly data the signed-in user may see
 * (row-level security applies through the user's own database client). No lead names, e-mail
 * addresses or phone numbers exist in FITLY OS, so none can be sent.
 */

const r2 = (n: number | null | undefined) => (n === null || n === undefined ? null : Math.round(n * 100) / 100);

async function learnings(clientId: string | null) {
  const supabase = await createClient();
  let q = supabase.from("knowledge_items").select("kind, title, body, evidence, tags, client_id").order("created_at", { ascending: false }).limit(60);
  if (clientId) q = q.or(`client_id.eq.${clientId},client_id.is.null`);
  const { data } = await q;
  return (data ?? []).map((k) => ({
    soort: k.kind,
    titel: k.title,
    tekst: (k.body ?? "").slice(0, 600),
    bewijsniveau: k.evidence ? EVIDENCE_LABEL[k.evidence as keyof typeof EVIDENCE_LABEL] : "onbekend",
    tags: k.tags,
    algemeen: k.client_id === null,
  }));
}

function creativeFacts(list: Awaited<ReturnType<typeof getCreatives>>) {
  return list.map((c) => ({
    naam: c.name,
    status: c.status,
    vorm: c.format,
    headline: c.headline,
    hook: hookOf(c.body),
    tags: c.tags,
    boven_testdrempel: c.tested,
    spend: r2(c.r.spend),
    meta_leads: c.r.metaLeads,
    cpl: r2(c.cpl),
    ghl_leads: c.r.leads,
    klanten: c.r.clients,
    kosten_per_klant: r2(c.costPerClient),
    dealwaarde: r2(c.r.dealValue),
  }));
}

/** Everything known about one client, as compact JSON with periods and sources. */
export async function clientContext(clientId: string) {
  const supabase = await createClient();
  const today = todayAmsterdam();
  const life = { key: "lifetime" as const, label: "Lifetime", since: null, until: today };
  // Whole days only (today is still running).
  const d30 = { key: "eigen" as const, label: "30 dagen", since: addDays(today, -30), until: addDays(today, -1) };
  const p30 = { key: "eigen" as const, label: "30 dagen ervoor", since: addDays(today, -60), until: addDays(today, -31) };
  const [[sLife], [s30], [sPrev], creatives, { data: months }, { data: log }, { data: tasks }, { data: roadmap }, { data: checkins }, { data: content }, know] = await Promise.all([
    getCommandCenter(life, clientId),
    getCommandCenter(d30, clientId),
    getCommandCenter(p30, clientId),
    getCreatives(life, { clientId }),
    supabase.rpc("client_lead_months", { p_client: clientId }),
    supabase.from("activity_log").select("kind, decision, title, details, happened_on").eq("client_id", clientId).order("happened_on", { ascending: false }).limit(25),
    supabase.from("tasks").select("title, due_date, status").eq("client_id", clientId).eq("status", "open").limit(20),
    supabase.from("roadmap_items").select("horizon, target_month, title, status").eq("client_id", clientId),
    supabase.from("client_checkins").select("checked_on, score, notes").eq("client_id", clientId).order("checked_on", { ascending: false }).limit(5),
    supabase.from("content_items").select("title, status, hook, angle").eq("client_id", clientId).limit(40),
    learnings(clientId),
  ]);
  const c = sLife.client;
  const period = (s: typeof sLife, p?: { since: string; until: string }) => {
    // For the 30-day windows: only data that spans the whole window, otherwise unknown (a partial
    // window would look like a drop).
    const meta = !p || fullyCovers(s.metaSync, p) ? s.meta : null;
    const ghl = !p || fullyCovers(s.ghlSync, p) ? s.ghl : null;
    s = { ...s, meta, ghl };
    const k = kpis(s.meta, s.ghl);
    return {
      spend: r2(k.spend), meta_leads: s.meta?.metaLeads ?? null, cpl: r2(k.cpl), ctr: r2(k.ctr), frequentie_per_dag: r2(k.frequency),
      ghl_leads: s.ghl?.leads ?? null, intakes: s.ghl?.intakes ?? null, shows: s.ghl?.shows ?? null, no_shows: s.ghl?.noShows ?? null,
      klanten: s.ghl?.clients ?? null, kosten_per_klant: r2(k.costPerClient), dealwaarde: r2(s.ghl?.dealValue ?? null),
      open_salestrajecten: s.ghl?.openLeads ?? null, mediaan_dagen_tot_klant: r2(s.ghl?.medianDaysToClient ?? null),
    };
  };
  const sorted = creatives.filter((x) => (x.r.spend ?? 0) > 0);
  const best = [...sorted].filter((x) => x.r.clients).sort((a, b) => (a.costPerClient ?? 1e9) - (b.costPerClient ?? 1e9)).slice(0, 8);
  const worst = [...sorted].filter((x) => x.tested && x.r.clients === 0).sort((a, b) => (b.r.spend ?? 0) - (a.r.spend ?? 0)).slice(0, 6);
  return {
    klant: { naam: c.name, type: c.type ? TYPE_LABEL[c.type as ClientType] : null, plaats: c.city, status: c.status, notities: c.notes },
    contract: sLife.contract
      ? {
          start: sLife.contract.start_date, einde: sLife.contract.end_date, contractwaarde: sLife.contract.contract_value,
          adbudget: sLife.contract.ad_budget, standaard_dealwaarde: sLife.contract.standard_deal_value,
          garantie: sLife.contract.guarantee_type, garantiedoel: sLife.contract.guarantee_target, aanbod: sLife.contract.offer,
          verlenging: sLife.contract.renewal_status ?? null,
        }
      : null,
    bronnen: {
      meta: sLife.metaSync ? `Meta, data t/m ${formatDate(sLife.metaSync.range_end)}` : "geen Meta-data",
      ghl: sLife.ghlSync ? `GoHighLevel, data t/m ${formatDate(sLife.ghlSync.range_end)}` : "geen GHL-data",
      let_op: "Klanten, intakes en dealwaarde tellen bij de periode van de lead (cohort). Dealwaarde is geen ontvangen omzet.",
    },
    cijfers: { lifetime: period(sLife), laatste_30_volle_dagen: period(s30, d30), de_30_dagen_daarvoor: period(sPrev, p30) },
    per_leadmaand: (months ?? []).map((m: Record<string, unknown>) => ({
      maand: String(m.month).slice(0, 7),
      lopende_maand: String(m.month).slice(0, 7) === today.slice(0, 7) || undefined,
      leads: m.leads, intakes: m.intakes, shows: m.shows, klanten: m.clients,
      spend: m.spend === null || m.spend === undefined ? null : r2(Number(m.spend)),
    })),
    signalen: sLife.alerts.map((a) => `${a.level}: ${a.text}`),
    beste_creatives: creativeFacts(best),
    geteste_creatives_zonder_klant: creativeFacts(worst),
    alle_creatives_totaal: (() => {
      const t = sumGroup(creatives);
      return {
        creatives: t.ads,
        spend: t.spendKnown ? r2(t.spend) : null, meta_leads: t.spendKnown ? t.metaLeads : null, cpl: r2(t.cpl),
        creatives_met_ghl: t.ghlAds, ghl_leads: t.ghlAds ? t.leads : null, klanten: t.ghlAds ? t.clients : null,
        kosten_per_klant: r2(t.costPerClient), dealwaarde: t.ghlAds && !t.dealUnknown ? r2(t.dealValue) : null,
      };
    })(),
    logboek: log ?? [],
    open_taken: tasks ?? [],
    roadmap: roadmap ?? [],
    tevredenheid: checkins ?? [],
    contentvoorraad: content ?? [],
    learnings: know,
  };
}

/** Agency-wide facts (for the assistant): all clients the viewer may see, best creatives, learnings. */
export async function agencyContext() {
  const today = todayAmsterdam();
  const life = { key: "lifetime" as const, label: "Lifetime", since: null, until: today };
  const d30 = { key: "eigen" as const, label: "30 dagen", since: addDays(today, -30), until: addDays(today, -1) };
  const [all, recent, creatives, know] = await Promise.all([
    getCommandCenter(life),
    getCommandCenter(d30),
    getCreatives(life),
    learnings(null),
  ]);
  const clients = all.filter((s) => !s.client.is_demo).map((s) => {
    const k = kpis(s.meta, s.ghl);
    const r = recent.find((x) => x.client.id === s.client.id);
    const rMeta = r && fullyCovers(r.metaSync, d30) ? r.meta : null;
    const rGhl = r && fullyCovers(r.ghlSync, d30) ? r.ghl : null;
    const k30 = r ? kpis(rMeta, rGhl) : null;
    return {
      naam: s.client.name, type: s.client.type ? TYPE_LABEL[s.client.type] : null, status: s.client.status,
      lifetime: { spend: r2(k.spend), cpl: r2(k.cpl), klanten: s.ghl?.clients ?? null, kosten_per_klant: r2(k.costPerClient), dealwaarde: r2(s.ghl?.dealValue ?? null) },
      laatste_30_volle_dagen: k30 ? { spend: r2(k30.spend), cpl: r2(k30.cpl), klanten: rGhl?.clients ?? null, kosten_per_klant: r2(k30.costPerClient) } : null,
      contract_einde: s.contract?.end_date ?? null,
      signalen: s.alerts.filter((a) => a.level !== "info").map((a) => a.text),
    };
  });
  const fame = creatives.filter((c) => c.tested && (c.r.clients ?? 0) >= 2).sort((a, b) => (a.costPerClient ?? 1e9) - (b.costPerClient ?? 1e9)).slice(0, 15);
  return {
    bronnen: "Meta en GoHighLevel zoals opgeslagen in FITLY OS; per klant geldt de laatste sync. Klanten tellen bij de periode van hun lead.",
    datum: today,
    klanten: clients,
    hall_of_fame_creatives: fame.map((c) => ({ klant: c.client.name, ...creativeFacts([c])[0] })),
    learnings: know,
  };
}
