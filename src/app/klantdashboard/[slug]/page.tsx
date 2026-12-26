import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildClientDoc } from "@/lib/dashboard-export";
import { DASH_PERIODS } from "@/lib/dashboard-period";
import { TRIAL_SLUGS } from "@/lib/performance-overview";
import { DECISION_MARK } from "@/lib/decision-mark";
import { DashboardView, type DashboardDoc } from "./dashboard-view";

/**
 * Client Intelligence › Overzicht: the client dashboard in the Softr design, computed live by the same
 * functions as the rest of FITLY OS. The selected period and the whole collaboration are computed per
 * request; panels open in the browser without a new request.
 */
export default async function KlantdashboardPage({ params, searchParams }: PageProps<"/klantdashboard/[slug]">) {
  await requireViewer();
  const { slug } = await params;
  if (!TRIAL_SLUGS.includes(slug)) notFound();
  const sp = await searchParams;
  const raw = typeof sp.periode === "string" ? sp.periode : "eerste3m";
  const periode = raw in DASH_PERIODS ? raw : "eerste3m";
  const supabase = await createClient();
  const periods = periode === "lifetime" ? ["lifetime"] : [periode, "lifetime"];
  const [doc, { data: client }] = await Promise.all([
    buildClientDoc(supabase, slug, periods, { lastWeek: false }),
    supabase.from("clients").select("id").eq("slug", slug).maybeSingle(),
  ]);
  if (!doc || !client) notFound();
  const { data: log } = await supabase
    .from("activity_log").select("title, details, happened_on").eq("client_id", client.id).eq("kind", "beslissing")
    .order("happened_on", { ascending: false }).limit(20);
  const decisions = (log ?? []).flatMap((r) => {
    const [, decision, basis, evaluate] = DECISION_MARK.exec(r.details ?? "") ?? [];
    return decision && basis && evaluate
      ? [{ title: r.title, decision, basis, evaluateOn: evaluate === "geen" ? null : evaluate, decidedOn: r.happened_on }]
      : [];
  });
  // Put the selected period first; the view falls back to it when the URL names none.
  const ordered = { ...doc, periods: [...doc.periods].sort((a, b) => Number(b.key === periode) - Number(a.key === periode)) };
  const periodOptions = (Object.keys(DASH_PERIODS) as (keyof typeof DASH_PERIODS)[]).map((k) => ({ key: k, label: DASH_PERIODS[k] }));
  return (
    <DashboardView
      d={JSON.parse(JSON.stringify(ordered)) as DashboardDoc}
      bijgewerkt={new Date().toISOString()}
      decisions={decisions}
      periodOptions={periodOptions}
    />
  );
}
