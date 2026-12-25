import { getViewer } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { getClientDashboard, type ClientDashboard } from "@/lib/client-dashboard";
import { addDays } from "@/lib/period";
import { DECISION_LABEL } from "@/lib/advice";
import { PERIODS, THUMB_TTL, clip, common, loadSeries, periodView, r2, type Thumbs } from "@/lib/dashboard-export";

export const maxDuration = 300;

export async function GET(request: Request) {
  const viewer = await getViewer();
  if (viewer?.role !== "manager") return Response.json({ error: "Alleen managers" }, { status: 403 });
  const only = new URL(request.url).searchParams.get("klant");
  const supabase = await createClient();
  let q = supabase.from("clients").select("slug").eq("is_demo", false).order("name");
  if (only) q = q.eq("slug", only);
  const { data: clients, error } = await q;
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const out = [];
  // One client and period after another: the aggregates are heavy and hit the statement timeout in parallel.
  for (const { slug } of clients ?? []) {
    const views = [];
    let base: ClientDashboard | null = null;
    const dashes: ClientDashboard[] = [];
    for (const p of PERIODS) {
      const d = await getClientDashboard(slug, { periode: p });
      if (!d) continue;
      if (p === "eerste3m" && d.period.key !== "eerste3m") continue; // no guarantee start: not offered
      base ??= d;
      dashes.push(d);
    }
    if (!base) continue;
    const paths = new Map(base.ads.filter((a) => a.thumbnail_path).map((a) => [a.id, a.thumbnail_path!]));
    const thumbs: Thumbs = new Map();
    if (paths.size) {
      const { data: signed } = await createAdminClient().storage.from("creatives").createSignedUrls([...paths.values()], THUMB_TTL);
      const byPath = new Map((signed ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
      for (const [id, path] of paths) { const u = byPath.get(path); if (u) thumbs.set(id, u); }
    }
    for (const d of dashes) views.push(periodView(d));
    // Everything about a creative that does not change with the period, once per creative.
    const creativeInfo: Record<string, unknown> = {};
    for (const c of dashes.flatMap((d) => d.creatives)) {
      if (creativeInfo[c.key]) continue;
      creativeInfo[c.key] = {
        name: c.name, status: c.assetStatus, ads: c.adIds.length, linked: c.linked, driveUrl: c.driveUrl, driveFileId: c.driveFileId,
        thumb: c.thumbAdId ? thumbs.get(c.thumbAdId) ?? null : null,
        advice: c.advice ? DECISION_LABEL[c.advice.decision] : null, adviceWhy: c.advice?.reasons.join(" ") ?? null,
        metaAdIds: c.metaAdIds, campaign: c.campaign, startedOn: c.startedOn, format: c.format,
        hook: c.hook, angle: c.angle, script: clip(c.script, 900), body: clip(c.body, 300), headline: c.headline,
        lifetime: { spend: r2(c.lifetime.spend), metaLeads: c.lifetime.metaLeads, clients: c.lifetime.clients },
      };
    }
    const shown = new Set(views.flatMap((v) => v.creatives.map((c) => c.key)));
    for (const key of Object.keys(creativeInfo)) if (!shown.has(key)) delete creativeInfo[key];
    const series = await loadSeries(supabase, dashes.at(-1)!);
    // Performance Overview "Vorige week": the last complete Monday–Sunday week, as a slim period view
    // (same cohort rules as the other periods). Kept outside `periods` so the dashboard periods stay the same.
    const end = base.dataEnd && base.dataEnd < base.today ? base.dataEnd : base.today;
    const dow = new Date(`${end}T12:00:00Z`).getUTCDay(); // 0 = Sunday
    const lwUntil = addDays(end, dow === 0 ? 0 : -dow);
    const lw = await getClientDashboard(slug, { periode: "eigen", van: addDays(lwUntil, -6), tot: lwUntil });
    const lastWeek = lw ? (({ since, until, prevKnown, kpi, meta, prev, followUp, decision }) => ({ key: "vorige_week", since, until, prevKnown, kpi, meta, prev, followUp, decision }))(periodView(lw)) : null;
    out.push({ ...common(base, dashes.at(-1)!, thumbs, series), creativeInfo, periods: views, lastWeek });
  }
  return Response.json({ generatedAt: new Date().toISOString(), clients: out });
}
