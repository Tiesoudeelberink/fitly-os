import Link from "next/link";
import { AlertTriangle, Info } from "lucide-react";
import { Card, EmptyState, KpiTile, PageHeader, Panel, StatusDot } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { requireViewer } from "@/lib/auth";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/clients";
import { parsePeriod, periodQuery, todayAmsterdam } from "@/lib/period";
import { ALERT_ORDER, emptyGhl, emptyMeta, getCommandCenter, kpis, type ClientSummary } from "@/lib/performance";
import { cn, formatCount, formatEuro, formatPct as pct } from "@/lib/utils";
import { formatDate as fmt } from "@/lib/clients";

export default async function CommandCenterPage({ searchParams }: PageProps<"/command-center">) {
  await requireViewer();
  const params = await searchParams;
  const period = parsePeriod(params, todayAmsterdam());
  const showAll = params.status === "alle";
  const all = await getCommandCenter(period);
  const rows = all
    .filter((s) => !s.client.is_demo && (showAll || ["actief", "onboarding"].includes(s.client.status)))
    .sort((a, b) => (b.meta?.spend ?? -1) - (a.meta?.spend ?? -1) || a.client.name.localeCompare(b.client.name));

  // Totals. Cost per client only over clients that have GHL data, so spend and clients match.
  const meta = emptyMeta();
  const ghl = emptyGhl();
  let spendWithGhl = 0;
  for (const s of rows) {
    if (s.meta) {
      meta.spend += s.meta.spend; meta.impressions += s.meta.impressions; meta.clicks += s.meta.clicks;
      meta.metaLeads += s.meta.metaLeads; meta.freqWeighted += s.meta.freqWeighted; meta.freqImpressions += s.meta.freqImpressions;
    }
    if (s.ghl) {
      for (const k of ["leads", "intakes", "shows", "noShows", "clients", "dealValue", "openLeads", "withAdId"] as const) ghl[k] += s.ghl[k];
      spendWithGhl += s.meta?.spend ?? 0;
    }
  }
  const total = kpis(meta, ghl);
  const costPerClient = ghl.clients > 0 ? spendWithGhl / ghl.clients : null;
  const alerts = rows
    .flatMap((s) => s.alerts.filter((a) => a.level !== "info").map((a) => ({ ...a, client: s.client })))
    .sort((a, b) => ALERT_ORDER[a.level] - ALERT_ORDER[b.level]);
  const syncs = rows.map((s) => s.metaSyncedAt).filter(Boolean).sort() as string[];
  const oldestSync = syncs[0] ?? null;
  const pq = periodQuery(period);

  return (
    <>
      <PageHeader
        title="Command Center"
        description="Alle actieve klanten in één overzicht. Klanten, intakes en dealwaarde tellen bij de periode waarin de lead binnenkwam."
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <PeriodFilter period={period} base="/command-center" extra={showAll ? "&status=alle" : ""} />
        <Link
          href={`/command-center?${pq}${showAll ? "" : "&status=alle"}`}
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          {showAll ? "Alleen actief en onboarding" : "Toon ook gepauzeerd en gestopt"}
        </Link>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Bron: Meta Ads (per advertentie per dag) en GoHighLevel-leads, gekoppeld via het Meta-ad-ID.
        {oldestSync ? ` Meta-cijfers bijgewerkt tot ${new Date(oldestSync).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", dateStyle: "short", timeStyle: "short" })}.` : ""}
        {" "}Data vanaf 1-8-2026. Periode: {period.label}.
      </p>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <KpiTile label="Ad spend" value={formatEuro(total.spend)} caption={`CPM ${formatEuro(total.cpm)} · CTR ${pct(total.ctr)}`} />
        <KpiTile label="Meta-leads" value={formatCount(meta.metaLeads)} caption={`CPL ${formatEuro(total.cpl)}`} />
        <KpiTile label="Nieuwe klanten" value={formatCount(ghl.clients)} caption={`uit ${formatCount(ghl.leads)} GHL-leads · ${pct(total.leadToClient)} lead → klant`} />
        <KpiTile label="Kosten per klant" value={formatEuro(costPerClient)} caption="alleen klanten met GHL-data" />
        <KpiTile label="Dealwaarde" value={formatEuro(ghl.dealValue)} caption={`${formatCount(ghl.openLeads)} leads nog in salestraject`} />
      </div>

      {alerts.length ? (
        <Panel title={`Signalen (${alerts.length})`} description="Wat vandaag aandacht vraagt. Klik op een klant voor details." className="mb-6">
          <ul className="divide-y divide-border">
            {alerts.slice(0, 12).map((a, i) => (
              <li key={i} className="flex items-start gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", a.level === "hoog" ? "text-bad" : "text-warn")} aria-hidden />
                <span>
                  <Link href={`/command-center/${a.client.slug}?${pq}`} className="font-medium hover:underline">{a.client.name}</Link>
                  <span className="text-muted-foreground"> · {a.text}</span>
                </span>
              </li>
            ))}
          </ul>
          {alerts.length > 12 ? <p className="mt-3 text-xs text-muted-foreground">En nog {alerts.length - 12} signalen; zie de klantpagina&apos;s.</p> : null}
        </Panel>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState title="Geen klanten" reason="Er zijn geen actieve klanten of klanten in onboarding." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="px-4 py-3 font-medium">Klant</th>
                <Th>Spend</Th><Th>CPL</Th><Th>CPM</Th><Th>CTR</Th><Th>Freq.</Th>
                <Th>Meta-leads</Th><Th>GHL-leads</Th><Th>Intakes</Th><Th>Shows</Th><Th>Klanten</Th>
                <Th>Kosten/klant</Th><Th>Dealwaarde</Th><Th>Open</Th>
                <th className="px-4 py-3 font-medium">Signalen</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => <Row key={s.client.id} s={s} pq={pq} />)}
            </tbody>
          </table>
        </Card>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        N/B = onbekend (geen koppeling of geen data). Frequentie = gemiddelde per dag, gewogen naar vertoningen. Open = leads in nieuwe lead, follow-up, intake gepland of no-show met open deal.
      </p>
    </>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-3 py-3 text-right font-medium">{children}</th>;
}
function Td({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return <td className={cn("px-3 py-3 text-right tabular-nums", strong && "font-semibold")}>{children}</td>;
}

function Row({ s, pq }: { s: ClientSummary; pq: string }) {
  const k = kpis(s.meta, s.ghl);
  const high = s.alerts.filter((a) => a.level === "hoog").length;
  const mid = s.alerts.filter((a) => a.level === "middel").length;
  const g = s.ghl;
  const noMeta = !s.client.meta_ad_account_id;
  return (
    <tr className="border-b border-border last:border-0 hover:bg-muted/50">
      <td className="min-w-52 px-4 py-3">
        <Link href={`/command-center/${s.client.slug}?${pq}`} className="font-medium hover:underline">{s.client.name}</Link>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <StatusDot tone={STATUS_TONE[s.client.status]} /> {STATUS_LABEL[s.client.status]}
        </div>
        {s.lastSpendDate ? <div className="text-xs text-muted-foreground">laatste spend {fmt(s.lastSpendDate)}</div> : null}
      </td>
      <Td>{noMeta ? "N/B" : formatEuro(s.meta ? k.spend : 0)}</Td>
      <Td>{formatEuro(k.cpl)}</Td>
      <Td>{formatEuro(k.cpm)}</Td>
      <Td>{pct(k.ctr)}</Td>
      <Td>{k.frequency === null ? "N/B" : k.frequency.toFixed(2)}</Td>
      <Td>{noMeta ? "N/B" : formatCount(s.meta?.metaLeads ?? 0)}</Td>
      <Td>{g ? formatCount(g.leads) : "N/B"}</Td>
      <Td>{g ? formatCount(g.intakes) : "N/B"}</Td>
      <Td>{g ? formatCount(g.shows) : "N/B"}</Td>
      <Td strong>{g ? formatCount(g.clients) : "N/B"}</Td>
      <Td strong>{g ? (g.clients > 0 && s.meta?.spend ? formatEuro(k.costPerClient) : s.meta?.spend ? "geen klant" : "–") : "N/B"}</Td>
      <Td>{g ? formatEuro(g.dealValue) : "N/B"}</Td>
      <Td>{g ? formatCount(g.openLeads) : "N/B"}</Td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2 text-xs">
          {high ? <span className="inline-flex items-center gap-1 text-bad"><AlertTriangle className="size-3.5" aria-hidden />{high}</span> : null}
          {mid ? <span className="inline-flex items-center gap-1 text-warn"><AlertTriangle className="size-3.5" aria-hidden />{mid}</span> : null}
          {!high && !mid ? <span className="inline-flex items-center gap-1 text-muted-foreground"><Info className="size-3.5" aria-hidden />geen</span> : null}
        </div>
      </td>
    </tr>
  );
}
