import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Info } from "lucide-react";
import { EmptyState, KpiTile, PageHeader, Panel, StatusDot } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { DailyChart } from "@/components/daily-chart";
import { LogForm } from "@/components/log-form";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABEL, STATUS_TONE, formatDate } from "@/lib/clients";
import { addDays, parsePeriod, periodQuery, todayAmsterdam } from "@/lib/period";
import { adviseAd, DECISION_LABEL, type Decision } from "@/lib/advice";
import { getAdStats, getCommandCenter, getFunnelRows, kpis, syncLabel } from "@/lib/performance";
import { cn, formatCount, formatEuro, formatPct } from "@/lib/utils";

const LOG_LABEL: Record<string, string> = {
  beslissing: "Beslissing",
  campagnewijziging: "Campagnewijziging",
  activiteit: "Werkzaamheden",
  klantcontact: "Klantcontact",
};

const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export default async function AccountPage({ params, searchParams }: PageProps<"/command-center/[slug]">) {
  const viewer = await requireViewer();
  const { slug } = await params;
  const sp = await searchParams;
  const today = todayAmsterdam();
  const period = parsePeriod(sp, today);
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id, slug, name").eq("slug", slug).maybeSingle();
  if (!client) notFound();

  const lifetime = { key: "lifetime" as const, label: "Lifetime", since: null, until: today };
  const [[summary], stats, funnel, lifeStats, lifeFunnel, { data: ads }, { data: daily }, { data: log }] = await Promise.all([
    getCommandCenter(period, client.id),
    getAdStats(period, client.id),
    getFunnelRows(period, client.id),
    getAdStats(lifetime, client.id),
    getFunnelRows(lifetime, client.id),
    supabase.from("ads").select("id, meta_ad_id, name, status, campaign_name, headline, started_on").eq("client_id", client.id).order("name"),
    supabase.rpc("client_daily_stats", { p_client: client.id, p_since: period.since ?? "2026-08-01", p_until: period.until }),
    supabase
      .from("activity_log")
      .select("id, kind, decision, title, details, happened_on, ad_id, profiles:created_by(full_name, email)")
      .eq("client_id", client.id)
      .order("happened_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const s = summary;
  const k = kpis(s.meta, s.ghl);
  const hasGhl = s.ghl !== null;
  const hasMeta = s.meta !== null;
  const pq = periodQuery(period);

  // Per ad: numbers in the chosen period, advice on everything known about the ad.
  const statOf = new Map(stats.filter((r) => r.client_id === client.id).map((r) => [r.ad_id, r]));
  const lifeOf = new Map(lifeStats.filter((r) => r.client_id === client.id).map((r) => [r.ad_id, r]));
  const funnelOf = new Map(funnel.filter((r) => r.client_id === client.id).map((r) => [r.meta_ad_id, r]));
  const lifeFunnelOf = new Map(lifeFunnel.filter((r) => r.client_id === client.id).map((r) => [r.meta_ad_id, r]));
  const lifeSpend = [...lifeOf.values()].reduce((t, r) => t + n(r.spend), 0);
  const lifeMetaLeads = [...lifeOf.values()].reduce((t, r) => t + n(r.meta_leads), 0);
  // Benchmark on attributed clients only (with a Meta ad ID), the same base as an ad's own cost per client.
  const lifeClients = [...lifeFunnelOf.entries()].filter(([id]) => id !== null).reduce((t, [, r]) => t + n(r.clients), 0);
  const account = {
    costPerClient: hasGhl && lifeClients > 0 ? lifeSpend / lifeClients : null,
    cpl: lifeMetaLeads > 0 ? lifeSpend / lifeMetaLeads : null,
  };

  const adRows = (ads ?? [])
    .map((a) => {
      const st = statOf.get(a.id);
      const fu = funnelOf.get(a.meta_ad_id);
      const lst = lifeOf.get(a.id);
      const lfu = lifeFunnelOf.get(a.meta_ad_id);
      const advice = lst
        ? adviseAd(
            {
              spend: n(lst.spend), impressions: n(lst.impressions), clicks: lst.clicks === null ? null : n(lst.clicks),
              metaLeads: n(lst.meta_leads), frequency: lst.freq_avg === null ? null : Number(lst.freq_avg),
              ghl: hasGhl ? { leads: n(lfu?.leads), intakes: n(lfu?.intakes), clients: n(lfu?.clients), openLeads: n(lfu?.open_leads) } : null,
            },
            account,
          )
        : null;
      return { a, st, fu, advice, active: a.status === "Actief" };
    })
    .filter((r) => r.st || r.fu || r.active);
  const activeRows = adRows.filter((r) => r.active).sort((x, y) => n(y.st?.spend) - n(x.st?.spend));
  const offRows = adRows.filter((r) => !r.active).sort((x, y) => n(y.st?.spend) - n(x.st?.spend));
  const unattributed = funnelOf.get(null);
  // Leads with an ad ID that is not (yet) among this client's ads: shown separately, never dropped.
  const knownAdIds = new Set((ads ?? []).map((a) => a.meta_ad_id));
  const unmatched = funnel.filter((r) => r.meta_ad_id !== null && !knownAdIds.has(r.meta_ad_id));
  const unmatchedLeads = unmatched.reduce((t, r) => t + n(r.leads), 0);
  const unmatchedClients = unmatched.reduce((t, r) => t + n(r.clients), 0);
  const adName = new Map((ads ?? []).map((a) => [a.id, a.name]));

  const days: { date: string; spend: number; leads: number }[] = [];
  if (daily && daily.length) {
    const byDate = new Map((daily as { date: string; spend: number; meta_leads: number }[]).map((d) => [d.date, d]));
    const start = period.since ?? (daily[0] as { date: string }).date;
    for (let d = start; d <= period.until; d = addDays(d, 1)) {
      const row = byDate.get(d);
      days.push({ date: d, spend: n(row?.spend), leads: n(row?.meta_leads) });
    }
  }

  return (
    <>
      <Link href={`/command-center?${pq}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Command Center
      </Link>
      <PageHeader title={client.name} description="Advertenties, resultaten en beslissingen van dit account.">
        {viewer.role === "manager" ? (
          <Link href={`/dashboard/${slug}`} className="inline-flex h-9 items-center rounded-md bg-brand px-3 text-sm font-medium text-brand-foreground hover:opacity-90">
            Klantdashboard (pilot)
          </Link>
        ) : null}
        <Link href={`/klanten/${slug}`} className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm hover:bg-muted">
          Klantprofiel
        </Link>
      </PageHeader>
      <div className="mb-3 flex items-center gap-2 text-sm">
        <StatusDot tone={STATUS_TONE[s.client.status]} /> {STATUS_LABEL[s.client.status]}
        <span className="text-muted-foreground">· {s.activeAds} actieve advertenties{s.lastSpendDate ? ` · laatste spend ${formatDate(s.lastSpendDate)}` : ""}</span>
      </div>
      <div className="mb-4"><PeriodFilter period={period} base={`/command-center/${slug}`} /></div>
      <p className="mb-4 text-xs text-muted-foreground">
        Bron: Meta Ads ({syncLabel(s.metaSync)})
        {s.client.ghl_location_id ? `; GoHighLevel (${syncLabel(s.ghlSync)}), gekoppeld via Meta-ad-ID.` : ". Geen GHL gekoppeld: klanten en kosten per klant zijn onbekend."} Periode: {period.label}.
      </p>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <KpiTile label="Ad spend" value={formatEuro(k.spend)} caption={`CPM ${formatEuro(k.cpm)} · CTR ${formatPct(k.ctr)} · freq. ${k.frequency?.toFixed(2) ?? "N/B"}`} />
        <KpiTile label="Meta-leads" value={formatCount(s.meta?.metaLeads ?? null)} caption={`CPL ${formatEuro(k.cpl)}`} />
        <KpiTile label="Nieuwe klanten" value={hasGhl ? formatCount(s.ghl!.clients) : "N/B"} caption={hasGhl ? `${s.ghl!.leads} leads · ${s.ghl!.intakes} intakes · ${s.ghl!.shows} shows` : "geen GHL-data"} />
        <KpiTile label="Kosten per klant" value={hasGhl && hasMeta ? (s.ghl!.clients ? formatEuro(k.costPerClient) : "geen klant") : "N/B"} caption={hasGhl ? `dealwaarde ${s.ghl!.clients ? formatEuro(s.ghl!.dealValue) : "–"}${s.ghl!.clientsWithoutValue ? ` (${s.ghl!.clientsWithoutValue} zonder waarde)` : ""}` : undefined} />
        <KpiTile
          label="Salestraject"
          value={hasGhl ? `${s.ghl!.openLeads} open` : "N/B"}
          caption={hasGhl ? (s.ghl!.medianDaysToClient !== null ? `lead → klant duurt mediaan ${Math.round(s.ghl!.medianDaysToClient)} dagen` : "conversietijd nog onbekend") : undefined}
        />
      </div>

      {s.alerts.length ? (
        <Panel title="Signalen" className="mb-6">
          <ul className="space-y-2">
            {s.alerts.map((a, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm">
                {a.level === "info" ? (
                  <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                ) : (
                  <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", a.level === "hoog" ? "text-bad" : "text-warn")} aria-hidden />
                )}
                <span className={a.level === "info" ? "text-muted-foreground" : ""}>{a.text}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {days.length ? (
        <Panel title="Per dag" description={period.label} className="mb-6">
          <DailyChart days={days} />
        </Panel>
      ) : null}

      <Panel
        title={`Actieve advertenties (${activeRows.length})`}
        description="Cijfers in de gekozen periode. Het advies kijkt naar alle data van de advertentie sinds 1-8-2026 en is een suggestie: FITLY OS wijzigt niets in Meta."
        className="mb-6"
      >
        {activeRows.length ? <AdTable rows={activeRows} hasGhl={hasGhl} showAdvice /> : <EmptyState title="Geen actieve advertenties" reason="Volgens de laatste Meta-gegevens staat er niets aan." />}
      </Panel>

      <Panel title={`Uitgeschakeld (${offRows.length})`} description="Ter vergelijking: advertenties die in deze periode liepen of resultaat hadden, en nu uit staan." className="mb-6">
        {offRows.length ? <AdTable rows={offRows} hasGhl={hasGhl} /> : <p className="text-sm text-muted-foreground">Geen uitgeschakelde advertenties met data in deze periode.</p>}
        {hasGhl && unattributed ? (
          <p className="mt-3 text-xs text-muted-foreground">
            Plus {unattributed.leads} GHL-leads zonder Meta-ad-ID ({unattributed.clients} klanten) in deze periode: niet toe te wijzen aan een advertentie.
          </p>
        ) : null}
        {hasGhl && unmatchedLeads ? (
          <p className="mt-1 text-xs text-muted-foreground">
            En {unmatchedLeads} GHL-leads ({unmatchedClients} klanten) met een Meta-ad-ID dat (nog) niet bij de advertenties van deze klant staat.
          </p>
        ) : null}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Logboek" description="Beslissingen, campagnewijzigingen en werkzaamheden voor dit account." className="lg:col-span-3">
          {log && log.length ? (
            <ul className="divide-y divide-border">
              {log.map((l) => {
                const who = (l.profiles as unknown as { full_name: string | null; email: string } | null);
                return (
                  <li key={l.id} className="py-3 text-sm first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-border px-1.5 py-0.5 text-xs">{LOG_LABEL[l.kind]}</span>
                      {l.decision ? <DecisionBadge d={l.decision as Decision} /> : null}
                      <span className="font-medium">{l.title}</span>
                    </div>
                    {l.details ? <p className="mt-1 text-muted-foreground">{l.details}</p> : null}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(l.happened_on)}{l.ad_id ? ` · ${adName.get(l.ad_id) ?? "advertentie"}` : ""}{who ? ` · ${who.full_name ?? who.email}` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="Nog niets vastgelegd" reason="Leg beslissingen en wijzigingen vast, dan kun je later zien wat werkte." />
          )}
        </Panel>
        {viewer.role !== "sales" ? (
          <Panel title="Vastleggen" className="lg:col-span-2">
            <LogForm clientId={client.id} slug={slug} today={today} ads={(ads ?? []).filter((a) => a.status === "Actief" || statOf.has(a.id)).map((a) => ({ id: a.id, name: a.name, status: a.status }))} />
          </Panel>
        ) : null}
      </div>
    </>
  );
}

const DECISION_TONE: Record<Decision, string> = {
  opschalen: "bg-good/15 text-good",
  behouden: "bg-muted text-foreground",
  monitoren: "bg-muted text-muted-foreground",
  onderzoeken: "bg-warn/15 text-[#8a6300]",
  pauzeren: "bg-bad/15 text-bad",
};

function DecisionBadge({ d }: { d: Decision }) {
  return <span className={cn("whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium", DECISION_TONE[d])}>{DECISION_LABEL[d]}</span>;
}

type AdRow = {
  a: { id: string; name: string; campaign_name: string | null; headline: string | null; started_on: string | null; meta_ad_id: string };
  st?: { spend: number | null; impressions: number | null; clicks: number | null; meta_leads: number | null; freq_avg: number | null };
  fu?: { leads: number; intakes: number; clients: number; deal_value: number | null; open_leads: number };
  advice: { decision: Decision; reasons: string[] } | null;
};

function AdTable({ rows, hasGhl, showAdvice }: { rows: AdRow[]; hasGhl: boolean; showAdvice?: boolean }) {
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[980px] text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-5 py-2 font-medium">Advertentie</th>
            {["Spend", "Meta-leads", "CPL", "CTR", "Freq.", "GHL-leads", "Intakes", "Klanten", "Kosten/klant", "Dealwaarde", "Open"].map((h) => (
              <th key={h} className="px-2.5 py-2 text-right font-medium">{h}</th>
            ))}
            {showAdvice ? <th className="px-5 py-2 font-medium">Advies</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ a, st, fu, advice }) => {
            const spend = n(st?.spend);
            const ml = n(st?.meta_leads);
            const clients = n(fu?.clients);
            return (
              <tr key={a.id} className="border-b border-border align-top last:border-0">
                <td className="max-w-64 px-5 py-3">
                  <p className="font-medium">{a.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{a.campaign_name ?? "Campagne onbekend"}{a.started_on ? ` · sinds ${formatDate(a.started_on)}` : ""}</p>
                </td>
                <N>{st ? formatEuro(spend) : "€ 0"}</N>
                <N>{formatCount(ml)}</N>
                <N>{ml ? formatEuro(spend / ml) : "–"}</N>
                <N>{st && n(st.impressions) ? formatPct(n(st.clicks) / n(st.impressions)) : "–"}</N>
                <N>{st?.freq_avg != null ? Number(st.freq_avg).toFixed(2) : "–"}</N>
                <N>{hasGhl ? formatCount(n(fu?.leads)) : "N/B"}</N>
                <N>{hasGhl ? formatCount(n(fu?.intakes)) : "N/B"}</N>
                <N strong>{hasGhl ? formatCount(clients) : "N/B"}</N>
                <N strong>{hasGhl ? (clients ? formatEuro(spend / clients) : "–") : "N/B"}</N>
                <N>{hasGhl ? (clients ? formatEuro(fu?.deal_value ?? null) : "–") : "N/B"}</N>
                <N>{hasGhl ? formatCount(n(fu?.open_leads)) : "N/B"}</N>
                {showAdvice ? (
                  <td className="w-72 px-5 py-3">
                    {advice ? (
                      <details>
                        <summary className="cursor-pointer list-none"><DecisionBadge d={advice.decision} /> <span className="text-xs text-muted-foreground">waarom?</span></summary>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                          {advice.reasons.map((r) => <li key={r}>{r}</li>)}
                        </ul>
                      </details>
                    ) : (
                      <span className="text-xs text-muted-foreground">Nog geen data</span>
                    )}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function N({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return <td className={cn("px-2.5 py-3 text-right tabular-nums", strong && "font-semibold")}>{children}</td>;
}

