import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CLIENT_SELECT, TYPE_LABEL, formatDate, type ClientRow, type ClientType } from "@/lib/clients";
import { covers, getLatestSyncs } from "@/lib/performance";
import { DATA_START, todayAmsterdam } from "@/lib/period";
import { cn, formatCount, formatEuro, formatPct } from "@/lib/utils";

type Meta = { client_id: string; spend: number | null; meta_leads: number | null };
type Lead = { client_id: string; leads: number; intakes: number; shows: number; no_shows: number; clients: number; median_days_to_client: number | null };
type MonthMeta = { client_id: string; first_spend: string; month_no: number; spend: number; meta_leads: number };
type MonthLead = { client_id: string; month_no: number; leads: number; clients: number };

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export default async function BenchmarksPage() {
  await requireViewer();
  const today = todayAmsterdam();
  const supabase = await createClient();
  const [{ data: clientData }, { data: meta }, { data: leads }, { data: months }, { data: monthLeads }, syncs] = await Promise.all([
    supabase.from("clients").select(CLIENT_SELECT).eq("is_demo", false).order("name"),
    supabase.rpc("client_meta_summary", { p_since: null, p_until: today }),
    supabase.rpc("client_lead_summary", { p_since: null, p_until: today }),
    supabase.rpc("client_month_index", { p_since: null, p_until: today }),
    supabase.rpc("client_month_funnel", { p_until: today }),
    getLatestSyncs(),
  ]);
  const clients = (clientData ?? []) as unknown as ClientRow[];
  const metaOf = new Map(((meta ?? []) as Meta[]).map((r) => [r.client_id, r]));
  const leadOf = new Map(((leads ?? []) as Lead[]).map((r) => [r.client_id, r]));
  const life = { since: null, until: today };

  // Per client: only figures whose source is known.
  const per = clients.map((c) => {
    const ms = syncs.find((s) => s.client_id === c.id && s.source === "meta");
    const gs = syncs.find((s) => s.client_id === c.id && s.source === "ghl");
    const m = c.meta_ad_account_id && covers(ms, life) ? metaOf.get(c.id) : undefined;
    const g = c.ghl_location_id && covers(gs, life) ? leadOf.get(c.id) : undefined;
    const spend = m ? Number(m.spend ?? 0) : null;
    const mLeads = m ? Number(m.meta_leads ?? 0) : null;
    const gClients = g ? Number(g.clients) : null;
    return {
      c, spend, mLeads, g,
      cpl: spend !== null && mLeads ? spend / mLeads : null,
      // Spend €0 means the account did not advertise: no cost per client to compare.
      cpc: spend !== null && spend > 0 && gClients ? spend / gClients : null,
      l2c: g && Number(g.leads) ? Number(g.clients) / Number(g.leads) : null,
      showRate: g && Number(g.shows) + Number(g.no_shows) ? Number(g.shows) / (Number(g.shows) + Number(g.no_shows)) : null,
      days: g?.median_days_to_client != null ? Number(g.median_days_to_client) : null,
      metaKnown: Boolean(m),
    };
  }).filter((p) => (p.spend ?? 0) > 0 || p.g);

  const types = [...new Set(per.map((p) => p.c.type ?? "overig"))] as ClientType[];
  const bench = types.map((t) => {
    const list = per.filter((p) => (p.c.type ?? "overig") === t);
    // Pool over every client with known data, including those without any lead or client, so
    // poor accounts are not silently left out (no survivorship bias).
    const withMeta = list.filter((p) => p.spend !== null && p.spend > 0);
    const withBoth = list.filter((p) => p.spend !== null && p.spend > 0 && p.g);
    const pooled = (num: number, den: number) => (den ? num / den : null);
    return {
      t, n: list.length, nGhl: list.filter((p) => p.g).length,
      cplPooled: pooled(withMeta.reduce((s, p) => s + p.spend!, 0), withMeta.reduce((s, p) => s + p.mLeads!, 0)),
      cplMedian: median(withMeta.filter((p) => p.cpl !== null).map((p) => p.cpl!)),
      noLeads: withMeta.filter((p) => !p.mLeads).length,
      noClients: withBoth.filter((p) => !Number(p.g!.clients)).length,
      cpcPooled: pooled(withBoth.reduce((s, p) => s + p.spend!, 0), withBoth.reduce((s, p) => s + Number(p.g!.clients), 0)),
      cpcMedian: median(withBoth.filter((p) => p.cpc !== null).map((p) => p.cpc!)),
      l2c: median(list.filter((p) => p.l2c !== null).map((p) => p.l2c!)),
      showRate: median(list.filter((p) => p.showRate !== null).map((p) => p.showRate!)),
      days: median(list.filter((p) => p.days !== null).map((p) => p.days!)),
    };
  }).sort((a, b) => b.n - a.n);

  // Months since start: only clients whose start lies inside the data (otherwise the first months are unknown).
  const mm = (months ?? []) as MonthMeta[];
  const ml = (monthLeads ?? []) as MonthLead[];
  const cohort = per.map((p) => {
    const rows = mm.filter((r) => r.client_id === p.c.id);
    const first = rows[0]?.first_spend ?? null;
    const contractStart = [...p.c.contracts].sort((a, b) => a.start_date.localeCompare(b.start_date))[0]?.start_date ?? null;
    // The start is only known when both the first spend and the first contract lie after the
    // first day of stored data; otherwise the client's first months are missing.
    const observed = Boolean(first && first > DATA_START && (!contractStart || contractStart >= DATA_START));
    return { p, first, contractStart, observed, rows };
  }).filter((x) => x.first);
  const included = cohort.filter((x) => x.observed);
  const monthNos = [1, 2, 3, 4];
  const monthAgg = monthNos.map((no) => {
    const r = included.flatMap((x) => x.rows.filter((m) => m.month_no === no));
    const l = included.flatMap((x) => ml.filter((m) => m.client_id === x.p.c.id && m.month_no === no && x.p.g));
    const spend = r.reduce((s, x) => s + Number(x.spend), 0);
    const mLeads = r.reduce((s, x) => s + Number(x.meta_leads), 0);
    const ghlSpend = included.filter((x) => x.p.g).flatMap((x) => x.rows.filter((m) => m.month_no === no)).reduce((s, x) => s + Number(x.spend), 0);
    const gClients = l.reduce((s, x) => s + Number(x.clients), 0);
    return { no, clients: r.length, spend, cpl: mLeads ? spend / mLeads : null, cpc: gClients ? ghlSpend / gClients : null, gClients, gLeads: l.reduce((s, x) => s + Number(x.leads), 0) };
  });

  return (
    <>
      <PageHeader title="Benchmarks" description="Wat normaal is per klanttype, over alle Fitly-klanten. Gebruik het om een account op waarde te schatten, niet als harde norm." />
      <Card className="mb-3 overflow-x-auto">
        <div className="px-5 pt-5"><h2 className="text-sm font-semibold">Per klanttype</h2><p className="mt-0.5 text-xs text-muted-foreground">Gepoold = totale spend gedeeld door het totaal, inclusief klanten zonder resultaat; mediaan = de middelste klant met resultaat. Klanten tellen zoals in het Command Center (alle GHL-klanten van de leads). Bij minder dan 3 klanten is een benchmark indicatief.</p></div>
        <table className="mt-3 w-full min-w-[960px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-y border-border">
              <th className="px-5 py-2 font-medium">Klanttype</th>
              {["Klanten", "CPL gepoold", "CPL mediaan", "Kosten/klant gepoold", "Kosten/klant mediaan", "Lead → klant", "Show-rate", "Dagen tot klant"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {bench.map((b) => (
              <tr key={b.t} className={cn("border-b border-border last:border-0", b.n < 3 && "text-muted-foreground")}>
                <td className="px-5 py-2.5">{TYPE_LABEL[b.t] ?? b.t}{b.n < 3 ? <span className="text-[11px]"> · indicatief</span> : null}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{b.n}{b.nGhl !== b.n ? ` (${b.nGhl} met GHL)` : ""}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(b.cplPooled)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(b.cplMedian)}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatEuro(b.cpcPooled)}{b.noClients ? <span className="block text-[11px] font-normal text-muted-foreground">incl. {b.noClients} zonder klant</span> : null}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(b.cpcMedian)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatPct(b.l2c)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatPct(b.showRate)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{b.days === null ? "N/B" : Math.round(b.days)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mb-6 text-xs text-muted-foreground">Bron: Meta en GoHighLevel, alle data sinds de start van de koppeling (1-8-2026). Klanttype zoals ingesteld op het klantprofiel.</p>

      <Card className="mb-6 overflow-x-auto">
        <div className="px-5 pt-5"><h2 className="text-sm font-semibold">Per klant</h2><p className="mt-0.5 text-xs text-muted-foreground">Vergelijk een klant met de benchmark van zijn type.</p></div>
        <table className="mt-3 w-full min-w-[900px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-y border-border">
              <th className="px-5 py-2 font-medium">Klant</th>
              {["Type", "Spend", "CPL", "Kosten/klant", "Lead → klant", "Show-rate", "Dagen tot klant"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {per.sort((a, b) => (a.c.type ?? "").localeCompare(b.c.type ?? "") || (b.spend ?? 0) - (a.spend ?? 0)).map((p) => (
              <tr key={p.c.id} className="border-b border-border last:border-0">
                <td className="px-5 py-2.5"><Link href={`/command-center/${p.c.slug}?periode=lifetime`} className="font-medium hover:underline">{p.c.name}</Link></td>
                <td className="px-3 py-2.5 text-right text-muted-foreground">{p.c.type ? TYPE_LABEL[p.c.type] : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(p.spend)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(p.cpl)}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{p.g && p.metaKnown ? (p.cpc !== null ? formatEuro(p.cpc) : p.spend && Number(p.g.clients) === 0 ? "geen klant" : "–") : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatPct(p.l2c)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatPct(p.showRate)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{p.days === null ? "N/B" : Math.round(p.days)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="overflow-x-auto">
        <div className="px-5 pt-5">
          <h2 className="text-sm font-semibold">Eerste 3 maanden versus daarna</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Per maand sinds de eerste spend, alleen klanten van wie de start in de data valt: {included.length ? included.map((x) => `${x.p.c.name} (${formatDate(x.first)})`).join(", ") : "nog geen"}.
            {" "}Niet meegeteld omdat ze vóór 1-8-2026 begonnen: {cohort.filter((x) => !x.observed).map((x) => x.p.c.name).join(", ") || "geen"}. Klanten tellen in de maand van hun lead; recente maanden lopen nog.
          </p>
        </div>
        <table className="mt-3 w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-y border-border">
              <th className="px-5 py-2 font-medium">Maand sinds start</th>
              {["Fitly-klanten in die maand", "Spend", "CPL", "GHL-leads", "Nieuwe klanten (leden)", "Kosten per nieuwe klant"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {monthAgg.map((m) => (
              <tr key={m.no} className={cn("border-b border-border last:border-0", m.clients < 2 && "text-muted-foreground")}>
                <td className="px-5 py-2.5">Maand {m.no}{m.no === 4 ? " (eerste maand daarna)" : ""}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m.clients}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m.clients ? formatEuro(m.spend) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatEuro(m.cpl)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m.clients ? formatCount(m.gLeads) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{m.clients ? formatCount(m.gClients) : "N/B"}</td>
                <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{m.gClients ? formatEuro(m.cpc) : m.clients ? "–" : "N/B"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 py-3 text-xs text-muted-foreground">Nog weinig klanten zijn langer dan 3 maanden in de data: deze vergelijking wordt elke maand betrouwbaarder.</p>
      </Card>
    </>
  );
}
