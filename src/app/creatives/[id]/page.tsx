import Link from "next/link";
import { getLatestSyncs } from "@/lib/performance";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Card, KpiTile, PageHeader, Panel } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { Field, Input } from "@/components/form";
import { DailyChart } from "@/components/daily-chart";
import { PeriodFilter } from "@/components/period-filter";
import { Thumb } from "@/components/creative-card";
import { saveLabelsAction } from "../actions";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/clients";
import { CTA_LABEL, FORMAT_LABEL, destinationLabel, getCreatives, hookOf } from "@/lib/creatives";
import { adviseAd, DECISION_LABEL } from "@/lib/advice";
import { addDays, parsePeriod, periodQuery, todayAmsterdam } from "@/lib/period";
import { formatCount, formatEuro, formatPct } from "@/lib/utils";

type Breakdown = { dimension: string; key1: string; key2: string; spend: number | null; impressions: number | null; leads: number | null; period_start: string; period_end: string };

const GENDER: Record<string, string> = { female: "Vrouw", male: "Man", unknown: "Onbekend" };
const PLATFORM: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", audience_network: "Audience Network", messenger: "Messenger", threads: "Threads" };

export default async function CreativePage({ params, searchParams }: PageProps<"/creatives/[id]">) {
  const viewer = await requireViewer();
  const { id } = await params;
  const sp = await searchParams;
  const today = todayAmsterdam();
  const period = parsePeriod({ ...sp, periode: typeof sp.periode === "string" ? sp.periode : "lifetime" }, today);
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("client_id").eq("id", id).maybeSingle();
  if (!ad) notFound();
  const [list, lifetime, { data: daily }, { data: breakdowns }, { data: battles }, syncs] = await Promise.all([
    getCreatives(period, { clientId: ad.client_id }),
    getCreatives({ since: null, until: today }, { clientId: ad.client_id }),
    supabase.rpc("ad_daily_stats", { p_ad: id }),
    supabase.from("ad_breakdowns").select("dimension, key1, key2, spend, impressions, leads, period_start, period_end").eq("ad_id", id),
    supabase.from("creative_battles").select("id, title, conclusion").contains("ad_ids", [id]),
    getLatestSyncs(),
  ]);
  const c = list.find((x) => x.id === id);
  const life = lifetime.find((x) => x.id === id);
  if (!c || !life) notFound();

  // Account benchmark (attributed clients only), as in the Command Center.
  const att = lifetime.filter((x) => x.r.leads !== null);
  const accSpend = lifetime.reduce((t, x) => t + (x.r.spend ?? 0), 0);
  const accLeads = lifetime.reduce((t, x) => t + (x.r.metaLeads ?? 0), 0);
  const accClients = att.reduce((t, x) => t + (x.r.clients ?? 0), 0);
  const advice = adviseAd(
    {
      spend: life.r.spend ?? 0, impressions: life.r.impressions ?? 0, clicks: life.r.clicks, metaLeads: life.r.metaLeads ?? 0, frequency: life.r.frequency,
      ghl: life.r.leads === null ? null : { leads: life.r.leads, intakes: life.r.intakes ?? 0, clients: life.r.clients ?? 0, openLeads: life.r.openLeads ?? 0 },
    },
    { costPerClient: accClients ? att.reduce((t, x) => t + (x.r.spend ?? 0), 0) / accClients : null, cpl: accLeads ? accSpend / accLeads : null },
  );

  const days: { date: string; spend: number; leads: number }[] = [];
  const rows = (daily ?? []) as { date: string; spend: number | null; leads: number | null }[];
  if (rows.length) {
    const byDate = new Map(rows.map((r) => [r.date, r]));
    const start = period.since ?? rows[0].date;
    // Stop at the last synced day: later days are unknown, not zero.
    const metaEnd = syncs.find((x) => x.client_id === ad.client_id && x.source === "meta")?.range_end ?? rows[rows.length - 1].date;
    const end = metaEnd < period.until ? metaEnd : period.until;
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const r = byDate.get(d);
      days.push({ date: d, spend: Number(r?.spend ?? 0), leads: Number(r?.leads ?? 0) });
    }
  }
  const bd = (breakdowns ?? []) as Breakdown[];
  const ageGender = bd.filter((b) => b.dimension === "leeftijd_geslacht").sort((a, b) => Number(b.spend) - Number(a.spend));
  const placement = bd.filter((b) => b.dimension === "plaatsing").sort((a, b) => Number(b.spend) - Number(a.spend));
  const bdPeriod = bd[0] ? `${formatDate(bd[0].period_start)} – ${formatDate(bd[0].period_end)}` : null;
  const pq = periodQuery(period);

  return (
    <>
      <Link href={`/creatives?${pq}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Creatives
      </Link>
      <PageHeader title={c.name} description={`${c.client.name} · ${c.campaign_name ?? "campagne onbekend"}${c.started_on ? ` · sinds ${formatDate(c.started_on)}` : ""}`}>
        <Link href={`/command-center/${c.client.slug}`} className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm hover:bg-muted">Account</Link>
      </PageHeader>
      <div className="mb-4"><PeriodFilter period={period} base={`/creatives/${id}`} /></div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <Card className="p-3"><Thumb c={c} /></Card>
          <Card className="space-y-3 p-5 text-sm">
            <Row label="Vorm" value={FORMAT_LABEL[c.format ?? "onbekend"] ?? c.format ?? "Onbekend"} />
            <Row label="Status" value={c.status ?? "Onbekend"} />
            <Row label="Knop (CTA)" value={c.cta_type ? CTA_LABEL[c.cta_type] ?? c.cta_type : "Onbekend"} />
            <Row label="Bestemming" value={destinationLabel(c.destination_type)} />
            {c.text_variants && c.text_variants > 1 ? <Row label="Tekstvarianten" value={`${c.text_variants} (dynamisch; hieronder de eerste)`} /> : null}
            <div className="flex flex-wrap gap-2 pt-1">
              {c.post_url ? <a href={c.post_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline">Bekijk op Facebook <ExternalLink className="size-3" aria-hidden /></a> : null}
              {c.drive_url ? <a href={c.drive_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline">Origineel in Drive <ExternalLink className="size-3" aria-hidden /></a> : null}
            </div>
          </Card>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <KpiTile label="Spend" value={formatEuro(c.r.spend)} caption={`CPL ${formatEuro(c.cpl)} · CTR ${formatPct(c.r.impressions ? (c.r.clicks ?? 0) / c.r.impressions : null)}`} />
            <KpiTile label="Meta-leads" value={formatCount(c.r.metaLeads)} caption={`${formatCount(c.r.leads)} in GHL · ${formatCount(c.r.intakes)} intakes`} />
            <KpiTile label="Klanten" value={formatCount(c.r.clients)} caption={`lead → klant ${formatPct(c.leadToClient)}`} />
            <KpiTile label="Kosten per klant" value={c.r.clients === null ? "N/B" : c.r.clients ? formatEuro(c.costPerClient) : "–"} caption={`dealwaarde ${c.r.clients ? formatEuro(c.r.dealValue) : "–"}`} />
          </div>
          <Panel title="Tekst" description={c.tested ? "Boven de testdrempel" : "Nog onder de testdrempel: te weinig data om te oordelen"}>
            {c.headline ? <p className="font-medium">{c.headline}</p> : null}
            {c.body ? <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{c.body}</p> : <p className="text-sm text-muted-foreground">Tekst nog niet opgehaald uit Meta.</p>}
            {hookOf(c.body) ? <p className="mt-3 text-xs"><span className="text-muted-foreground">Hook (eerste zin): </span>{hookOf(c.body)}</p> : null}
          </Panel>
          <Panel title={`Advies: ${DECISION_LABEL[advice.decision]}`} description="Op alle data van deze advertentie; een suggestie, FITLY OS wijzigt niets in Meta.">
            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">{advice.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </Panel>
          {days.length ? <Panel title="Per dag" description={period.label}><DailyChart days={days} /></Panel> : null}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Doelgroep" description={bdPeriod ? `Leeftijd en geslacht, ${bdPeriod}. Leads volgens Meta (GHL kent geen leeftijd).` : "Nog niet opgehaald."}>
          {ageGender.length ? <BreakdownTable rows={ageGender} label={(b) => `${b.key1 === "Unknown" || b.key1 === "unknown" ? "Onbekend" : b.key1} · ${GENDER[b.key2] ?? b.key2}`} /> : <p className="text-sm text-muted-foreground">Geen gegevens.</p>}
        </Panel>
        <Panel title="Plaatsing" description={bdPeriod ? `Platform en positie, ${bdPeriod}.` : "Nog niet opgehaald."}>
          {placement.length ? <BreakdownTable rows={placement} label={(b) => (b.key1 === "unknown" ? "Onbekend" : `${PLATFORM[b.key1] ?? b.key1} · ${b.key2.replaceAll("_", " ")}`)} /> : <p className="text-sm text-muted-foreground">Geen gegevens.</p>}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {viewer.role !== "sales" ? (
          <Panel title="Labels" description="Tags zoals angle, aanbod of doelgroep (komma-gescheiden) en de link naar het origineel. Zo worden analyses over alle klanten mogelijk.">
            <ActionForm action={saveLabelsAction} reset={false}>
              <input type="hidden" name="ad_id" value={c.id} />
              <Field label="Tags" htmlFor="tags" hint="Bijv. angle: resultaatgarantie, aanbod: 12 weken, doelgroep: vrouwen 40+">
                <Input id="tags" name="tags" defaultValue={c.tags.join(", ")} />
              </Field>
              <Field label="Drive-link (origineel)" htmlFor="drive_url"><Input id="drive_url" name="drive_url" type="url" defaultValue={c.drive_url ?? ""} placeholder="https://drive.google.com/…" /></Field>
            </ActionForm>
          </Panel>
        ) : (
          <Panel title="Labels">{c.tags.length ? <p className="text-sm">{c.tags.join(", ")}</p> : <p className="text-sm text-muted-foreground">Geen tags.</p>}</Panel>
        )}
        <Panel title="Creative Battles" description="Vergelijkingen waarin deze creative zit.">
          {battles?.length ? (
            <ul className="space-y-1.5 text-sm">{battles.map((b) => <li key={b.id}><Link href={`/creatives/battles/${b.id}`} className="hover:underline">{b.title}</Link>{b.conclusion ? <span className="text-muted-foreground"> · {b.conclusion}</span> : null}</li>)}</ul>
          ) : <p className="text-sm text-muted-foreground">Nog in geen battle. <Link href={`/creatives/battles?met=${c.id}`} className="underline">Start een battle</Link></p>}
        </Panel>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><span className="text-muted-foreground">{label}</span><span className="text-right">{value}</span></div>;
}

function BreakdownTable({ rows, label }: { rows: Breakdown[]; label: (b: Breakdown) => string }) {
  const total = rows.reduce((t, r) => t + Number(r.spend ?? 0), 0);
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1 font-medium">Segment</th><th className="py-1 text-right font-medium">Spend</th><th className="py-1 text-right font-medium">Aandeel</th><th className="py-1 text-right font-medium">Leads</th><th className="py-1 text-right font-medium">CPL</th></tr></thead>
      <tbody>
        {rows.filter((r) => Number(r.spend) > 0 || Number(r.leads) > 0).slice(0, 12).map((r) => (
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
