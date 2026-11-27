import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/clients";
import { DECISION_LABEL, type Decision } from "@/lib/advice";
import { addDays } from "@/lib/period";
import { getLatestSyncs } from "@/lib/performance";
import { evaluateDecision } from "@/lib/risk";
import { cn, formatCount, formatEuro, formatPct } from "@/lib/utils";

type Row = {
  log_id: string; client_id: string; ad_id: string | null; happened_on: string; kind: string; decision: Decision | null; title: string;
  before_spend: number; before_meta_leads: number; after_spend: number; after_meta_leads: number;
  before_leads: number; after_leads: number; before_intakes: number; after_intakes: number;
};

const VERDICT = {
  beter: { label: "CPL daarna lager", className: "bg-good/15 text-good" },
  slechter: { label: "CPL daarna hoger", className: "bg-bad/15 text-bad" },
  gelijk: { label: "Ongeveer gelijk", className: "bg-muted text-muted-foreground" },
  te_weinig_data: { label: "Te weinig data", className: "bg-muted text-muted-foreground" },
  geen_vergelijking: { label: "Niet te vergelijken", className: "bg-muted text-muted-foreground" },
  loopt: { label: "Nog geen 14 dagen data", className: "bg-warn/15 text-warn" },
  onbekend: { label: "Data onbekend", className: "bg-muted text-muted-foreground" },
} as const;

export default async function DecisionsPage() {
  await requireViewer();
  const supabase = await createClient();
  const [{ data, error }, syncs, { data: clients }, { data: ads }] = await Promise.all([
    supabase.rpc("decision_evaluation", { p_limit: 150 }),
    getLatestSyncs(),
    supabase.from("clients").select("id, name, slug, ghl_location_id"),
    supabase.from("activity_log").select("id, ads(name)").in("kind", ["beslissing", "campagnewijziging"]).not("ad_id", "is", null).limit(500),
  ]);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  const clientOf = new Map((clients ?? []).map((c) => [c.id, c]));
  const adName = new Map(((ads ?? []) as unknown as { id: string; ads: { name: string } | null }[]).map((a) => [a.id, a.ads?.name ?? null]));
  const n = (v: unknown) => Number(v ?? 0);

  const evaluated = rows.map((r) => {
    const meta = syncs.find((s) => s.client_id === r.client_id && s.source === "meta");
    const ghl = syncs.find((s) => s.client_id === r.client_id && s.source === "ghl");
    const from = addDays(r.happened_on, -14), to = addDays(r.happened_on, 14);
    const metaBefore = Boolean(meta?.range_start && meta.range_start <= from);
    const metaAfter = Boolean(meta?.range_end && meta.range_end > to); // last day complete
    const ghlKnown = Boolean(clientOf.get(r.client_id)?.ghl_location_id && ghl?.range_start && ghl.range_start <= from && ghl.range_end && ghl.range_end > to);
    const e = evaluateDecision({ spend: n(r.before_spend), metaLeads: n(r.before_meta_leads) }, { spend: n(r.after_spend), metaLeads: n(r.after_meta_leads) });
    const verdict: keyof typeof VERDICT = !metaBefore ? "onbekend" : !metaAfter ? "loopt" : e.verdict;
    return { r, e, verdict, metaAfter, ghlKnown };
  });

  return (
    <>
      <PageHeader
        title="Beslissingsevaluatie"
        description="Wat gebeurde er na een vastgelegde beslissing of campagnewijziging? Per item de 14 dagen ervoor en de 14 dagen erna (de dag zelf niet meegeteld), voor de advertentie of anders het hele account."
      />
      <p className="mb-5 text-sm text-muted-foreground">
        Dit is samenhang, geen bewijs: seizoen, budget en andere wijzigingen spelen ook mee. Gebruik het om te leren welke beslissingen meestal goed uitpakken.
        Nieuwe beslissingen leg je vast in het <Link href="/logboek" className="underline underline-offset-2">logboek</Link>.
      </p>
      {evaluated.length ? (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-5 py-3 font-medium">Beslissing</th>
                <th className="px-3 py-3 text-right font-medium">Spend voor → na</th>
                <th className="px-3 py-3 text-right font-medium">Meta-leads voor → na</th>
                <th className="px-3 py-3 text-right font-medium">CPL voor → na</th>
                <th className="px-3 py-3 text-right font-medium">GHL-intakes voor → na</th>
                <th className="px-3 py-3 font-medium">Uitkomst</th>
              </tr>
            </thead>
            <tbody>
              {evaluated.map(({ r, e, verdict, ghlKnown }) => {
                const c = clientOf.get(r.client_id);
                return (
                  <tr key={r.log_id} className="border-b border-border last:border-0">
                    <td className="max-w-96 px-5 py-3">
                      <p className="font-medium">{r.decision ? `${DECISION_LABEL[r.decision]}: ` : ""}{r.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(r.happened_on)} · {c ? <Link href={`/klanten/${c.slug}`} className="hover:underline">{c.name}</Link> : "Klant"}
                        {r.ad_id ? ` · advertentie ${adName.get(r.log_id) ?? ""}` : " · hele account"}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{verdict === "onbekend" ? "N/B" : `${formatEuro(n(r.before_spend))} → ${verdict === "loopt" ? "…" : formatEuro(n(r.after_spend))}`}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{verdict === "onbekend" ? "N/B" : `${formatCount(n(r.before_meta_leads))} → ${verdict === "loopt" ? "…" : formatCount(n(r.after_meta_leads))}`}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {verdict === "onbekend" || verdict === "loopt" ? "–" : `${formatEuro(e.cplB)} → ${formatEuro(e.cplA)}`}
                      {"change" in e && e.change !== undefined && verdict !== "loopt" && verdict !== "onbekend" ? <span className="block text-xs text-muted-foreground">{e.change > 0 ? "+" : ""}{formatPct(e.change)}</span> : null}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{ghlKnown ? `${formatCount(n(r.before_intakes))} → ${formatCount(n(r.after_intakes))}` : "N/B"}</td>
                    <td className="px-3 py-3"><span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", VERDICT[verdict].className)}>{VERDICT[verdict].label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <EmptyState title="Nog geen beslissingen vastgelegd" reason="Leg in het logboek een beslissing of campagnewijziging vast (bijv. 'advertentie gepauzeerd' of 'budget verhoogd'). Na 14 dagen zie je hier wat er daarna gebeurde." />
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Bron: Meta (spend, leads) en GoHighLevel (intakes, op leaddatum) zoals opgeslagen in FITLY OS. Een venster telt pas als de opgeslagen data de hele 14 dagen dekt. Klanten worden hier niet vergeleken: 14 dagen is te kort om leads klant te zien worden.
      </p>
    </>
  );
}
