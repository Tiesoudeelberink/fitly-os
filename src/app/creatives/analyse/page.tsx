import { Card, EmptyState, PageHeader, Panel } from "@/components/ui";
import { CreativeTabs } from "@/components/creative-card";
import { PeriodFilter } from "@/components/period-filter";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TYPE_LABEL, TYPES, formatDate } from "@/lib/clients";
import { CTA_LABEL, FORMAT_LABEL, destinationLabel, getCreatives, hookOf, sumGroup, type Creative } from "@/lib/creatives";
import { parsePeriod, todayAmsterdam } from "@/lib/period";
import { cn, formatCount, formatEuro, formatPct } from "@/lib/utils";

type Group = { key: string; list: Creative[] };

function groupBy(list: Creative[], key: (c: Creative) => string | string[] | null): Group[] {
  const m = new Map<string, Creative[]>();
  for (const c of list) {
    const k = key(c);
    for (const one of Array.isArray(k) ? k : [k]) {
      if (!one) continue;
      m.set(one, [...(m.get(one) ?? []), c]);
    }
  }
  return [...m].map(([k, l]) => ({ key: k, list: l }));
}

function GroupTable({ title, description, groups, limit = 12 }: { title: string; description: string; groups: Group[]; limit?: number }) {
  const rows = groups
    .map((g) => ({ ...g, s: sumGroup(g.list) }))
    .filter((g) => g.s.spend > 0 || g.s.leads > 0)
    .sort((a, b) => Number(b.s.enough) - Number(a.s.enough) || (a.s.costPerClient ?? Infinity) - (b.s.costPerClient ?? Infinity) || (a.s.cpl ?? Infinity) - (b.s.cpl ?? Infinity))
    .slice(0, limit);
  return (
    <Card className="overflow-x-auto">
      <div className="px-5 pt-5">
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      {rows.length ? (
        <table className="mt-3 w-full min-w-[820px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-y border-border">
              <th className="px-5 py-2 font-medium">Groep</th>
              {["Ads", "Spend", "Meta-leads", "CPL", "CTR", "Lead → klant", "Klanten", "Kosten/klant"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.key} className={cn("border-b border-border last:border-0", !g.s.enough && "text-muted-foreground")}>
                <td className="max-w-80 px-5 py-2.5">
                  <span className="line-clamp-2">{g.key}</span>
                  {!g.s.enough ? <span className="text-[11px]">te weinig data om te vergelijken</span> : null}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">{g.s.ads}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{g.s.spendKnown ? formatEuro(g.s.spend) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{g.s.spendKnown ? formatCount(g.s.metaLeads) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(g.s.cpl)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatPct(g.s.ctr)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{g.s.ghlAds ? formatPct(g.s.leadToClient) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{g.s.ghlAds ? formatCount(g.s.clients) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{g.s.ghlAds ? (g.s.clients ? formatEuro(g.s.costPerClient) : "–") : "N/B"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="p-5"><EmptyState title="Nog geen data" reason="Geen creatives met spend of leads in deze selectie." /></div>
      )}
    </Card>
  );
}

type Bd = { dimension: string; key1: string; key2: string; ads: number; spend: number | null; impressions: number | null; leads: number | null; period_start: string; period_end: string };
const GENDER: Record<string, string> = { female: "Vrouw", male: "Man", unknown: "Onbekend" };

export default async function AnalysePage({ searchParams }: PageProps<"/creatives/analyse">) {
  await requireViewer();
  const sp = await searchParams;
  const period = parsePeriod({ ...sp, periode: typeof sp.periode === "string" ? sp.periode : "lifetime" }, todayAmsterdam());
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const [klant, type] = [str("klant"), str("type")];
  const supabase = await createClient();
  const all = await getCreatives(period);
  const clients = [...new Map(all.map((c) => [c.client.slug, { name: c.client.name, id: c.client_id }])).entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  const list = all.filter((c) => (!klant || c.client.slug === klant) && (!type || c.client.type === type));
  const chosenId = clients.find(([slug]) => slug === klant)?.[1].id ?? null;
  const { data: bdData } = await supabase.rpc("breakdown_summary", { p_client: chosenId, p_type: type || null });
  const bd = (bdData ?? []) as Bd[];
  const extra = [klant && `klant=${klant}`, type && `type=${type}`].filter(Boolean).map((x) => `&${x}`).join("");
  const s = sumGroup(list);

  const ageGender = bd.filter((b) => b.dimension === "leeftijd_geslacht" && Number(b.spend) > 0).sort((a, b) => Number(b.spend) - Number(a.spend));
  const placement = bd.filter((b) => b.dimension === "plaatsing" && Number(b.spend) > 0).sort((a, b) => Number(b.spend) - Number(a.spend));
  const totalBd = (rows: Bd[]) => rows.reduce((t, r) => t + Number(r.spend ?? 0), 0);
  const bdRange = bd[0] ? `${formatDate(bd.reduce((m, b) => (b.period_start < m ? b.period_start : m), bd[0].period_start))} – ${formatDate(bd.reduce((m, b) => (b.period_end > m ? b.period_end : m), bd[0].period_end))}` : null;

  return (
    <>
      <PageHeader title="Creatives" description="Welke vorm, knop, bestemming, boodschap en hook werken het best, over alle klanten heen. Groepen met te weinig data staan grijs." />
      <CreativeTabs active="analyse" />
      <div className="mb-4"><PeriodFilter period={period} base="/creatives/analyse" extra={extra} /></div>
      <form action="/creatives/analyse" className="mb-5 flex flex-wrap gap-2">
        <input type="hidden" name="periode" value={period.key} />
        <select name="klant" defaultValue={klant} aria-label="Klant" className="h-9 rounded-md border border-border bg-card px-3 text-sm">
          <option value="">Alle klanten</option>
          {clients.map(([slug, c]) => <option key={slug} value={slug}>{c.name}</option>)}
        </select>
        <select name="type" defaultValue={type} aria-label="Klanttype" className="h-9 rounded-md border border-border bg-card px-3 text-sm">
          <option value="">Alle klanttypes</option>
          {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">Toon</button>
      </form>
      <p className="mb-5 text-xs text-muted-foreground">
        {s.ads} creatives · {s.spendKnown ? formatEuro(s.spend) : "N/B"} spend · {formatCount(s.metaLeads)} Meta-leads · {s.ghlAds} creatives met GHL-data ({formatCount(s.clients)} klanten). Bron: Meta en GoHighLevel via het Meta-ad-ID. Klanten en kosten per klant alleen over creatives van klanten met GHL.
      </p>

      <div className="space-y-6">
        <GroupTable title="Boodschap (headline)" description="Creatives met dezelfde headline samen. Zo zie je welke belofte klanten oplevert, ongeacht de video." groups={groupBy(list, (c) => c.headline?.trim() || null)} />
        <GroupTable title="Hook (eerste zin van de tekst)" description="De eerste zin die iemand leest. Gelijke openingszinnen worden samengenomen." groups={groupBy(list, (c) => hookOf(c.body))} />
        <div className="grid gap-6 xl:grid-cols-2">
          <GroupTable title="Vorm" description="Video, afbeelding of carrousel." groups={groupBy(list, (c) => FORMAT_LABEL[c.format ?? "onbekend"] ?? c.format)} />
          <GroupTable title="Knop (CTA)" description="De knop onder de advertentie." groups={groupBy(list, (c) => (c.cta_type ? CTA_LABEL[c.cta_type] ?? c.cta_type : "Onbekend"))} />
        </div>
        <GroupTable
          title="Bestemming: Meta-formulier, landingspagina of gesprek"
          description="Waar de lead zijn gegevens achterlaat. AI-setterflows (gesprekken in GHL) worden nog niet apart gemeten: daar is nog geen databron voor."
          groups={groupBy(list, (c) => destinationLabel(c.destination_type))}
        />
        <GroupTable title="Tags (angle, aanbod, doelgroep)" description="Labels die het team op creatives zet. Hoe meer creatives gelabeld zijn, hoe sterker deze vergelijking." groups={groupBy(list, (c) => (c.tags.length ? c.tags : null))} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Doelgroep (leeftijd en geslacht)" description={bdRange ? `${bdRange}. Spend en leads volgens Meta; klanten zijn niet per leeftijd bekend.` : "Nog niet opgehaald."}>
          {ageGender.length ? <BdTable rows={ageGender} total={totalBd(ageGender)} label={(b) => `${b.key1 === "Unknown" || b.key1 === "unknown" ? "Onbekend" : b.key1} · ${GENDER[b.key2] ?? b.key2}`} /> : <p className="text-sm text-muted-foreground">Geen gegevens.</p>}
        </Panel>
        <Panel title="Plaatsing (platform en positie)" description={bdRange ? `${bdRange}. Spend en leads volgens Meta.` : "Nog niet opgehaald."}>
          {placement.length ? <BdTable rows={placement} total={totalBd(placement)} label={(b) => (b.key1 === "unknown" ? "Onbekend" : `${b.key1} · ${b.key2.replaceAll("_", " ")}`)} /> : <p className="text-sm text-muted-foreground">Geen gegevens.</p>}
        </Panel>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Formulieranalyse (antwoorden per vraag) volgt pas als er een bron is én minstens 10 leads per antwoord, zodat niemand herleidbaar is.</p>
    </>
  );
}

function BdTable({ rows, total, label }: { rows: Bd[]; total: number; label: (b: Bd) => string }) {
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 font-medium">Segment</th><th className="py-1 text-right font-medium">Spend</th><th className="py-1 text-right font-medium">Aandeel</th><th className="py-1 text-right font-medium">Leads</th><th className="py-1 text-right font-medium">CPL</th></tr></thead>
      <tbody>
        {rows.slice(0, 14).map((r) => (
          <tr key={r.key1 + r.key2} className="border-t border-border">
            <td className="py-1.5">{label(r)}</td>
            <td className="py-1.5 text-right tabular-nums">{formatEuro(Number(r.spend))}</td>
            <td className="py-1.5 text-right tabular-nums">{formatPct(total ? Number(r.spend) / total : null)}</td>
            <td className="py-1.5 text-right tabular-nums">{formatCount(Number(r.leads ?? 0))}</td>
            <td className="py-1.5 text-right tabular-nums">{Number(r.leads) ? formatEuro(Number(r.spend) / Number(r.leads)) : "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
