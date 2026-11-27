import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, PageHeader, Panel } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { Field, Select, Textarea } from "@/components/form";
import { Thumb } from "@/components/creative-card";
import { concludeBattleAction } from "../../actions";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EVIDENCE, EVIDENCE_LABEL } from "@/lib/knowledge";
import { getCreatives, hookOf, proportionTest, type Creative } from "@/lib/creatives";
import { todayAmsterdam } from "@/lib/period";
import { cn, formatCount, formatEuro, formatPct } from "@/lib/utils";

type Metric = { label: string; get: (c: Creative) => number | null; fmt: (v: number | null) => string; better: "hoog" | "laag" };

const METRICS: Metric[] = [
  { label: "Spend", get: (c) => c.r.spend, fmt: formatEuro, better: "hoog" },
  { label: "Meta-leads", get: (c) => c.r.metaLeads, fmt: formatCount, better: "hoog" },
  { label: "CPL", get: (c) => c.cpl, fmt: formatEuro, better: "laag" },
  { label: "Link-CTR", get: (c) => (c.r.impressions ? (c.r.clicks ?? 0) / c.r.impressions : null), fmt: formatPct, better: "hoog" },
  { label: "Lead → intake", get: (c) => (c.r.leads ? (c.r.intakes ?? 0) / c.r.leads : null), fmt: formatPct, better: "hoog" },
  { label: "Lead → klant", get: (c) => c.leadToClient, fmt: formatPct, better: "hoog" },
  { label: "Klanten", get: (c) => c.r.clients, fmt: formatCount, better: "hoog" },
  { label: "Kosten per klant", get: (c) => (c.r.clients ? c.costPerClient : null), fmt: formatEuro, better: "laag" },
  { label: "Dealwaarde", get: (c) => (c.r.clients ? c.r.dealValue : null), fmt: formatEuro, better: "hoog" },
];

export default async function BattlePage({ params }: PageProps<"/creatives/battles/[id]">) {
  const viewer = await requireViewer();
  const { id } = await params;
  const supabase = await createClient();
  const { data: battle } = await supabase.from("creative_battles").select("*").eq("id", id).maybeSingle();
  if (!battle) notFound();
  const all = await getCreatives({ since: null, until: todayAmsterdam() });
  const ads = (battle.ad_ids as string[]).map((a) => all.find((c) => c.id === a)).filter(Boolean) as Creative[];

  // Statistical checks between the best two on lead → client and link CTR.
  const byL2C = [...ads].filter((c) => c.r.leads).sort((a, b) => (b.leadToClient ?? 0) - (a.leadToClient ?? 0));
  const pClients = byL2C.length >= 2 ? proportionTest(byL2C[0].r.clients ?? 0, byL2C[0].r.leads ?? 0, byL2C[1].r.clients ?? 0, byL2C[1].r.leads ?? 0) : null;
  const byCtr = [...ads].filter((c) => c.r.impressions).sort((a, b) => (b.r.clicks ?? 0) / b.r.impressions! - (a.r.clicks ?? 0) / a.r.impressions!);
  const pCtr = byCtr.length >= 2 ? proportionTest(byCtr[0].r.clicks ?? 0, byCtr[0].r.impressions ?? 0, byCtr[1].r.clicks ?? 0, byCtr[1].r.impressions ?? 0) : null;
  const allTested = ads.every((c) => c.tested);
  const verdict = (p: number | null, a?: Creative, b?: Creative) =>
    p === null || !a || !b ? "Niet te beoordelen (te weinig data)." :
    p < 0.05 ? `${a.name} scoort duidelijk beter dan ${b.name} (p = ${p.toFixed(3)}, statistisch significant).` :
    `Nog geen duidelijke winnaar (p = ${p.toFixed(2)}): het verschil kan toeval zijn. Laat beide langer lopen.`;

  return (
    <>
      <Link href="/creatives/battles" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Creative Battles
      </Link>
      <PageHeader title={battle.title} description={battle.hypothesis ? `Hypothese: ${battle.hypothesis}` : "Geen hypothese vastgelegd."} />

      <div className={cn("grid gap-4", ads.length <= 2 ? "md:grid-cols-2" : ads.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2 xl:grid-cols-4")}>
        {ads.map((c) => (
          <Card key={c.id} className="p-4">
            <Thumb c={c} />
            <Link href={`/creatives/${c.id}`} className="mt-3 block font-medium hover:underline">{c.name}</Link>
            <p className="text-xs text-muted-foreground">{c.client.name}{c.tested ? "" : " · onder testdrempel"}</p>
            {c.headline ? <p className="mt-2 text-sm font-medium">{c.headline}</p> : null}
            <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{hookOf(c.body) ?? "Geen tekst opgehaald."}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-5 py-3 font-medium">Lifetime</th>
              {ads.map((c) => <th key={c.id} className="px-3 py-3 text-right font-medium">{c.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {METRICS.map((m) => {
              const vals = ads.map((c) => m.get(c));
              const known = vals.filter((v): v is number => v !== null);
              const best = known.length >= 2 ? (m.better === "hoog" ? Math.max(...known) : Math.min(...known)) : null;
              return (
                <tr key={m.label} className="border-b border-border last:border-0">
                  <td className="px-5 py-2.5 text-muted-foreground">{m.label}</td>
                  {vals.map((v, i) => (
                    <td key={ads[i].id} className={cn("px-3 py-2.5 text-right tabular-nums", v !== null && v === best && m.label !== "Spend" && "font-semibold text-good")}>{m.fmt(v)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Wat zeggen de cijfers?" description="Toets op het verschil tussen de beste twee. Significant = waarschijnlijk geen toeval (p < 0,05).">
          <ul className="space-y-2 text-sm">
            <li><span className="text-muted-foreground">Lead → klant: </span>{verdict(pClients, byL2C[0], byL2C[1])}</li>
            <li><span className="text-muted-foreground">Link-CTR: </span>{verdict(pCtr, byCtr[0], byCtr[1])}</li>
            {!allTested ? <li className="text-warn">Niet alle creatives zitten boven de testdrempel: trek nog geen harde conclusie.</li> : null}
            <li className="text-xs text-muted-foreground">Creatives van verschillende klanten hebben een andere markt en salesopvolging; vergelijk bij voorkeur binnen één klant.</li>
          </ul>
        </Panel>
        <Panel title="Conclusie" description={battle.conclusion ? `Vastgelegd: ${EVIDENCE_LABEL[battle.evidence as keyof typeof EVIDENCE_LABEL] ?? ""}` : "Leg vast wat je hiervan leert. Gebruik 'bewezen' alleen bij een significant verschil."}>
          {viewer.role !== "sales" ? (
            <ActionForm action={concludeBattleAction} reset={false} submit="Conclusie opslaan">
              <input type="hidden" name="id" value={battle.id} />
              <Field label="Conclusie" htmlFor="conclusion"><Textarea id="conclusion" name="conclusion" rows={3} defaultValue={battle.conclusion ?? ""} /></Field>
              <Field label="Bewijsniveau" htmlFor="evidence">
                <Select id="evidence" name="evidence" defaultValue={battle.evidence ?? (pClients !== null && pClients < 0.05 ? "bewezen" : "hypothese")}>
                  {EVIDENCE.map((e) => <option key={e} value={e}>{EVIDENCE_LABEL[e]}</option>)}
                </Select>
              </Field>
            </ActionForm>
          ) : <p className="text-sm">{battle.conclusion ?? "Nog geen conclusie."}</p>}
        </Panel>
      </div>
    </>
  );
}
