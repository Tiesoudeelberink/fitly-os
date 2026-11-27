import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { CreativeTabs } from "@/components/creative-card";
import { BattleForm } from "@/components/battle-form";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/clients";
import { EVIDENCE_LABEL } from "@/lib/knowledge";
import { getCreatives } from "@/lib/creatives";
import { todayAmsterdam } from "@/lib/period";
import { formatEuro } from "@/lib/utils";

export default async function BattlesPage({ searchParams }: PageProps<"/creatives/battles">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: battles }, creatives] = await Promise.all([
    supabase.from("creative_battles").select("id, title, hypothesis, conclusion, evidence, ad_ids, created_at").order("created_at", { ascending: false }),
    getCreatives({ since: null, until: todayAmsterdam() }),
  ]);
  const options = creatives
    .filter((c) => (c.r.spend ?? 0) > 0)
    .sort((a, b) => Number(b.tested) - Number(a.tested) || (b.r.spend ?? 0) - (a.r.spend ?? 0))
    .map((c) => ({ id: c.id, name: c.name, client: c.client.name, spend: formatEuro(c.r.spend), tested: c.tested }));
  const nameOf = new Map(creatives.map((c) => [c.id, c.name]));
  return (
    <>
      <PageHeader title="Creatives" description="Zet creatives tegen elkaar af, met een hypothese vooraf en een conclusie achteraf." />
      <CreativeTabs active="battles" />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Panel title={`Battles (${battles?.length ?? 0})`} className="lg:col-span-3">
          {battles?.length ? (
            <ul className="divide-y divide-border">
              {battles.map((b) => (
                <li key={b.id} className="py-3 first:pt-0 last:pb-0">
                  <Link href={`/creatives/battles/${b.id}`} className="font-medium hover:underline">{b.title}</Link>
                  <p className="text-xs text-muted-foreground">{(b.ad_ids as string[]).map((id) => nameOf.get(id) ?? "?").join(" vs. ")} · {formatDate(b.created_at.slice(0, 10))}</p>
                  <p className="mt-1 text-sm">
                    {b.conclusion ? <>{b.conclusion} <span className="text-xs text-muted-foreground">({EVIDENCE_LABEL[b.evidence as keyof typeof EVIDENCE_LABEL] ?? b.evidence})</span></> : <span className="text-muted-foreground">Nog geen conclusie{b.hypothesis ? ` · hypothese: ${b.hypothesis}` : ""}</span>}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nog geen battles" reason="Kies rechts twee of meer creatives om ze te vergelijken." />
          )}
        </Panel>
        {viewer.role !== "sales" ? (
          <Panel title="Nieuwe battle" className="lg:col-span-2">
            <BattleForm options={options} preselect={typeof sp.met === "string" && options.some((o) => o.id === sp.met) ? sp.met : undefined} />
          </Panel>
        ) : null}
      </div>
    </>
  );
}
