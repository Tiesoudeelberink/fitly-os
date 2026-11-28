import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, Clock, Database, History, MapPin, RefreshCw, Siren, UserRound, X } from "lucide-react";
import { requireViewer } from "@/lib/auth";
import { getClientDashboard, type ClientDashboard } from "@/lib/client-dashboard";
import { DASH_PERIODS, dashPeriodQuery, type DashPeriodKey } from "@/lib/dashboard-period";
import { bottleneck, briefing, type EngineInput } from "@/lib/decision-engine";
import { STATUS_LABEL, STATUS_TONE, TYPE_LABEL } from "@/lib/clients";
import { DECISION_LABEL } from "@/lib/advice";
import { bookingRate, change, closingRate, showRate } from "@/lib/kpi";
import { cn } from "@/lib/utils";
import { KpiTrend } from "@/components/kpi-trend";
import { setCreativeLinkAction, setPlanStatusAction } from "@/app/dashboard/actions";
import { PlanForm } from "@/components/plan-form";
import { Bar, Briefing, BottleneckBox, Chip, DCard, Delta, FunnelSteps, Kpi, PanelLink, Row, icons } from "@/components/client-dashboard";

/**
 * Master Client Dashboard: one page per client with the business progress, the decision of the day,
 * performance and sales, creatives and the plan ahead. Details open in a side panel on the same page.
 * Open to the whole team; row-level security decides which clients a media buyer sees. Sales reads only.
 */

const eur = (v: number | null | undefined, dec = false) =>
  v === null || v === undefined ? "onbekend" : `€${v.toLocaleString("nl-NL", { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 })}`;
const num = (v: number | null | undefined) => (v === null || v === undefined ? "onbekend" : v.toLocaleString("nl-NL"));
const pct = (v: number | null | undefined) => (v === null || v === undefined ? "onbekend" : `${Math.round(v * 100)}%`);
const date = (d: string | null | undefined) => (d ? d.split("-").reverse().join("-") : "onbekend");
const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

const SEGMENT: Record<string, string> = { ems: "EMS", personal_training: "PT", gym: "Sportschool" };

const PANELS = {
  campagnes: "Campagne- en adsetstructuur",
  creatives: "Alle creatives",
  scripts: "Scripts, hooks en angles",
  platform: "Facebook vs Instagram en plaatsingen",
  doelgroep: "Leeftijd en geslacht",
  funnel: "Funnelversies en formuliervragen",
  historie: "Historische resultaten",
  benchmarks: "Branchebenchmarks",
  logboek: "Optimalisatielogboek",
  contract: "Contractgegevens",
  updates: "Wekelijkse klantupdates",
  koppelingen: "Video ↔ advertentie koppelen",
  plannen: "Strategie 30 dagen en volgende test",
} as const;
type PanelKey = keyof typeof PANELS;

const CREATIVE_FILTERS = { alle: "Alle", live: "Live", historisch: "Historisch", retest: "Retest", ongebruikt: "Ongebruikt" } as const;
type CreativeFilter = keyof typeof CREATIVE_FILTERS;

export default async function ClientDashboardPage({ params, searchParams }: PageProps<"/dashboard/[slug]">) {
  const viewer = await requireViewer();
  const { slug } = await params;
  const sp = await searchParams;
  const d = await getClientDashboard(slug, sp);
  if (!d) notFound();

  const panel = (typeof sp.paneel === "string" && sp.paneel in PANELS ? sp.paneel : null) as PanelKey | null;
  const cFilter = (typeof sp.creatives === "string" && sp.creatives in CREATIVE_FILTERS ? sp.creatives : "alle") as CreativeFilter;
  const pq = dashPeriodQuery(d.period);
  const base = `/dashboard/${slug}`;
  const href = (extra: Record<string, string | null>) => {
    const q = new URLSearchParams(pq);
    if (cFilter !== "alle") q.set("creatives", cFilter);
    if (panel) q.set("paneel", panel);
    for (const [k, v] of Object.entries(extra)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    return `${base}?${q.toString()}`;
  };

  const g = d.ghlKnown ? d.ghlTotals : null;
  const bench = (metric: string) => {
    const seg = SEGMENT[d.client.type ?? ""] ?? "Overig";
    const row = (d.benchmarks as { segment: string; period: string; metric: string; median: number | null }[]).find((b) => b.segment === seg && b.metric === metric && b.period === "totaal");
    return row?.median != null ? Number(row.median) : null;
  };
  const tired = d.creatives.filter((c) => c.live && c.advice?.reasons.some((r) => r.toLowerCase().includes("frequentie"))).length;
  const pausedWinner = d.creatives
    .filter((c) => !c.live && c.clients !== null && c.clients >= 2 && c.costPerClient !== null)
    .sort((a, b) => a.costPerClient! - b.costPerClient!)[0];
  const engineIn: EngineInput = {
    today: d.today, periodEnd: d.dataEnd ?? d.period.until, historical: d.historical,
    spend: d.k.spend, metaLeads: d.summary.meta?.metaLeads ?? null, cpl: d.k.cpl, prevCpl: d.prevK?.cpl ?? null, prevKnown: d.prevKnown,
    accountCpl: d.account.cpl,
    ghl: g ? { leads: g.leads, intakes: g.intakes, shows: g.shows, noShows: g.noShows, clients: g.clients } : null,
    bench: { bookingRate: bench("booking_rate"), cpl: bench("cpl"), costPerClient: bench("cost_per_client") },
    costPerClient: d.k.costPerClient,
    guarantee: { target: d.guarantee.target, revenue: d.guarantee.revenue, recovery: d.guarantee.recovery, end: d.guarantee.end, daysLeft: d.guarantee.daysLeft },
    tiredAds: tired,
    pausedWinner: pausedWinner ? { name: pausedWinner.name, costPerClient: pausedWinner.costPerClient!, clients: pausedWinner.clients! } : null,
    lastShootDay: (d.shootDays[0] as { shoot_date: string } | undefined)?.shoot_date ?? null,
    unusedAssets: d.unusedAssets.length,
    callDataKnown: d.callDataKnown,
    intakesIncomplete: d.quality.intakesIncomplete,
    showsUnseparated: d.quality.showsUnseparated,
  };
  const b = bottleneck(engineIn);
  const items = briefing(engineIn, b);

  const gq = d.guarantee;
  const gTone = gq.recovery ? "bad" : gq.progress !== null && gq.progress >= 1 ? "good" : "warn";
  const statusTone = STATUS_TONE[d.client.status];
  const plans = d.plans as { id: string; kind: string; title: string; details: string | null; due_date: string | null; status: string }[];
  const nextTest = plans.find((p) => p.kind === "volgende_test") ?? null;
  const strategy = plans.filter((p) => p.kind === "strategie_30d");
  const tasks = d.tasks as unknown as { id: string; title: string; due_date: string | null; urgency: string | null; evaluation_date: string | null; profiles: { full_name: string | null; email: string } | null }[];
  const latestFunnel = (d.funnelVersions[0] as { name: string } | undefined)?.name ?? null;
  const shows = g ? g.shows : null;

  const creativeRows = d.creatives
    .filter((c) => cFilter === "alle" || (cFilter === "live" ? c.live : cFilter === "historisch" ? !c.live && c.assetStatus !== "retest" : cFilter === "retest" ? c.assetStatus === "retest" : false))
    .sort((a, b2) => (a.costPerClient ?? Infinity) - (b2.costPerClient ?? Infinity) || (a.cpl ?? Infinity) - (b2.cpl ?? Infinity));
  const contentCounts = {
    live: d.creatives.filter((c) => c.live).length,
    retest: d.assets.filter((a) => a.status === "retest").length,
    ongebruikt: d.unusedAssets.length,
    totaal: d.assets.length,
  };

  // On large screens the dashboard uses the width next to the sidebar (240px), up to 1680px.
  return (
    <div className="lg:ml-[calc((100%_-_min(1680px,calc(100vw_-_304px)))/2)] lg:w-[min(1680px,calc(100vw_-_304px))]">
    <div className="-m-4 min-h-screen bg-[#f6f6f8] p-4 md:-m-6 md:p-6">
      <Link href={`/command-center/${slug}`} className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" aria-hidden /> Accountpagina
      </Link>

      {/* Header */}
      <div className="mb-4 flex flex-wrap items-start gap-4">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-sidebar text-lg font-bold text-brand" aria-hidden>
          {d.client.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{d.client.name}</h1>
            
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Chip icon={Building2}>{d.client.type ? TYPE_LABEL[d.client.type] : "Branche onbekend"}</Chip>
            <Chip icon={MapPin}>{d.client.city ?? "Locatie onbekend"}</Chip>
            <Chip icon={UserRound}>{d.mediaBuyer ?? "Geen media buyer"}</Chip>
            <Chip icon={CalendarDays}>{d.week ? `Week ${d.week}` : "Week onbekend"}{d.terms.phase ? ` · ${d.terms.phase}` : ""}</Chip>
            <Chip tone={statusTone === "good" ? "good" : statusTone === "bad" ? "bad" : "neutral"}>{STATUS_LABEL[d.client.status]}</Chip>
            {gq.recovery ? <Chip tone="bad" icon={Siren}>Recovery Mode</Chip> : null}
            {d.historical ? (
              <Chip tone="warn" icon={History} title={`Meta t/m ${date(d.metaSync?.range_end)}, GHL t/m ${date(d.ghlSync?.range_end)}`}>Historische modus · data t/m {date(d.dataEnd)}</Chip>
            ) : (
              <Chip tone="good" icon={RefreshCw}>Meta + GHL live</Chip>
            )}
            <Chip icon={Clock}>Laatste optimalisatie: {date(d.lastOptimisation)}</Chip>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <nav className="flex rounded-lg border border-border bg-card p-0.5 text-xs" aria-label="Periode">
            {(Object.keys(DASH_PERIODS) as DashPeriodKey[]).filter((k) => k !== "eigen" && (k !== "eerste3m" || d.guarantee.start)).map((k) => (
              <Link key={k} href={`${base}?periode=${k}`} className={cn("rounded-md px-2.5 py-1.5", d.period.key === k ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
                {DASH_PERIODS[k as keyof typeof DASH_PERIODS]}
              </Link>
            ))}
          </nav>
          <form action={base} className="flex items-center gap-1 text-xs">
            <input type="hidden" name="periode" value="eigen" />
            <input type="date" name="van" required defaultValue={d.period.key === "eigen" ? d.period.since ?? "" : ""} aria-label="Van" className="h-8 rounded-md border border-border bg-card px-1.5" />
            <span className="text-muted-foreground">–</span>
            <input type="date" name="tot" required defaultValue={d.period.key === "eigen" ? d.period.until : ""} aria-label="Tot en met" className="h-8 rounded-md border border-border bg-card px-1.5" />
            <button type="submit" className={cn("h-8 rounded-md border px-2", d.period.key === "eigen" ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:bg-muted")}>Toon</button>
          </form>
          <p className="text-[11px] text-muted-foreground">{d.period.since ? `${date(d.period.since)} t/m ${date(d.period.until)}` : `t/m ${date(d.period.until)}`}</p>
        </div>
      </div>

      {/* Row 1: business progress */}
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <DCard title="Omzetgarantie" icon={icons.Target} action={<span className="text-muted-foreground">{gq.start ? `${date(gq.start)} – ${date(gq.end)}` : ""}</span>}>
          {gq.target === null ? (
            <p className="text-sm text-muted-foreground">Geen omzetgarantie in het contract vastgelegd.</p>
          ) : (
            <>
              <div className="flex items-end justify-between gap-2">
                <p className="text-2xl font-bold tabular-nums">{eur(gq.revenue)} <span className="text-base font-medium text-muted-foreground">/ {eur(gq.target)}</span></p>
                <span className="text-sm text-muted-foreground">{pct(gq.progress)} behaald</span>
              </div>
              <div className="mt-2"><Bar value={gq.progress} tone={gTone} /></div>
              <div className="mt-2 text-xs text-muted-foreground">
                {gq.revenue !== null && gq.remaining === 0 ? "Doel gehaald" : `Nog ${eur(gq.remaining)} nodig`}
                {gq.daysLeft !== null && gq.end && gq.end >= d.today ? ` · nog ${gq.daysLeft} dagen` : gq.end ? ` · termijn liep tot ${date(gq.end)}` : ""}
                {gq.achievedOn ? ` · behaald op ${date(gq.achievedOn)}` : ""}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Telt: {gq.definition}. Bron: {gq.revenueSource}{gq.ghlDealValue !== null && gq.revenueSource !== "GoHighLevel-dealwaarde" ? ` (GHL-dealwaarde incl. standaardwaarde: ${eur(gq.ghlDealValue)})` : ""}.</p>
            </>
          )}
        </DCard>
        <DCard title="Omzetprognose" icon={icons.TrendingUp} action={<span className="text-muted-foreground" title={d.forecast.assumption}>komende 30 dagen</span>}>
          <div className="flex items-end gap-3">
            <p className="text-2xl font-bold tabular-nums">{eur(d.forecast.next30)}</p>
            {d.revenue !== null ? <span className="pb-1 text-xs text-muted-foreground">periode: {eur(d.revenue)} dealwaarde</span> : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {d.forecast.next30 === null
              ? "Onbekend: geen GHL-data."
              : `${d.forecast.basisClients} nieuwe klant(en) in de 30 dagen t/m ${date(d.forecast.windowEnd)} × gemiddelde dealwaarde ${eur(d.forecast.avgDeal)}.`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Aanname: {d.forecast.assumption}</p>
        </DCard>
        <DCard title="Huidige campagne" icon={icons.Layers}>
          <Row label="Actieve campagnes" value={num(d.activeCampaigns)} strong />
          <Row label="Actieve advertenties" value={num(d.activeAds)} />
          <Row label="Aanbod" value={d.contract?.offer ?? "onbekend"} />
          <Row label="Funnelversie" value={latestFunnel ? <span className="rounded bg-ai-soft px-1.5 text-ai">{latestFunnel}</span> : "onbekend"} />
          <Row label="Adbudget (contract)" value={d.contract?.ad_budget != null ? `${eur(Number(d.contract.ad_budget))} per traject` : "onbekend"} />
          <p className="mt-1 text-[11px] text-muted-foreground">Dagbudget wordt nog niet uit Meta opgehaald.</p>
        </DCard>
      </div>

      {/* Row 2: decisions */}
      <div className="mb-4 grid gap-4 lg:grid-cols-12">
        <DCard title="Account Briefing — beslissing van vandaag" icon={icons.Sparkles} className="lg:col-span-5">
          <Briefing items={items} />
        </DCard>
        <DCard title="Grootste knelpunt" icon={icons.Gauge} className="lg:col-span-2"><BottleneckBox b={b} /></DCard>
        <DCard title="Volgende test" icon={icons.FlaskConical} className="lg:col-span-2" action={<Link scroll={false} href={href({ paneel: "plannen" })} className="text-muted-foreground hover:text-foreground">{nextTest ? "Bekijk" : "Vastleggen"}</Link>}>
          {nextTest ? (
            <div className="rounded-xl bg-good/10 px-3 py-4 text-center">
              <p className="font-semibold">{nextTest.title}</p>
              {nextTest.details ? <p className="mt-1 text-xs text-muted-foreground">{nextTest.details}</p> : null}
              {nextTest.due_date ? <p className="mt-1 text-[11px] text-muted-foreground">voor {date(nextTest.due_date)}</p> : null}
            </div>
          ) : (
            <p className="rounded-xl bg-muted px-3 py-4 text-center text-xs text-muted-foreground">Nog geen volgende test vastgelegd.</p>
          )}
        </DCard>
        <DCard title="Actiepunten" icon={icons.ListChecks} className="lg:col-span-3" action={<Link href={`/taken`} className="text-muted-foreground hover:text-foreground">Alle taken</Link>}>
          {tasks.length === 0 ? (
            <p className="text-xs text-muted-foreground">Geen open actiepunten voor deze klant. Het advies hiernaast kan als taak worden vastgelegd.</p>
          ) : (
            <ul className="space-y-1.5">
              {tasks.slice(0, 4).map((t) => (
                <li key={t.id} className={cn("flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-xs", t.urgency === "hoog" ? "bg-bad/10" : t.urgency === "middel" ? "bg-warn/10" : "bg-muted")}>
                  {t.urgency === "hoog" ? <icons.AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-bad" aria-hidden /> : <icons.CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                  <span className="min-w-0">
                    <span className="font-medium">{t.title}</span>
                    <span className="block text-muted-foreground">
                      {t.profiles ? (t.profiles.full_name ?? t.profiles.email) : "geen eigenaar"} · {t.urgency ?? "urgentie onbekend"}
                      {t.due_date ? ` · deadline ${date(t.due_date)}` : ""}{t.evaluation_date ? ` · evalueren ${date(t.evaluation_date)}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DCard>
      </div>

      {/* Row 3: performance and sales */}
      <div className="mb-4 grid gap-4 lg:grid-cols-12">
        <DCard title="Prestaties & trend" icon={icons.LineChart} className="lg:col-span-7" action={<span className="text-muted-foreground">{d.period.label}{d.prevKnown ? " · vs vorige periode" : ""}</span>}>
          <div className="mb-3 grid grid-cols-4 gap-2">
            <Kpi label="Spend" value={eur(d.k.spend)} sub={d.prevKnown ? <Delta value={change(d.k.spend, d.prevK?.spend)} /> : undefined} />
            <Kpi label="Leads (Meta)" value={num(d.summary.meta?.metaLeads)} sub={d.prevKnown ? <Delta value={change(d.summary.meta?.metaLeads, d.prev?.meta?.metaLeads)} /> : undefined} />
            <Kpi label="CPL" value={eur(d.k.cpl, true)} sub={d.prevKnown ? <Delta value={change(d.k.cpl, d.prevK?.cpl)} goodWhenDown /> : undefined} />
            <Kpi label="Intakes" value={num(g?.intakes)} tone={d.quality.intakesIncomplete ? "warn" : undefined} sub={!g ? "geen GHL" : d.quality.intakesIncomplete ? `onvolledig (rapport: ${d.quality.reportIntakes})` : `${pct(bookingRate(g.intakes, g.leads))} van leads`} />
            <Kpi label="Shows" value={d.quality.showsUnseparated ? "onbekend" : num(shows)} sub={d.quality.showsUnseparated ? "niet apart geregistreerd" : g && g.noShows === 0 && g.shows > 0 ? "geen no-shows geregistreerd" : undefined} />
            <Kpi label="Nieuwe klanten" value={num(g?.clients)} sub={g ? `${g.leads} GHL-leads` : undefined} />
            <Kpi label="Kosten per klant" value={eur(d.k.costPerClient)} />
            <Kpi label="Omzet (dealwaarde)" value={eur(d.revenue)} sub="GHL-dealwaarde" />
          </div>
          <KpiTrend points={d.trend} />
        </DCard>
        <DCard title="Sales & opvolging" icon={icons.TrendingUp} className="lg:col-span-5">
          <div className="mb-3 grid grid-cols-3 gap-1.5 xl:grid-cols-5">
            <Kpi label="Gebeld" value={d.callDataKnown ? "–" : "onbekend"} />
            <Kpi label="1e beltijd" value={d.callDataKnown ? "–" : "onbekend"} />
            <Kpi label="Booking" value={d.quality.intakesIncomplete ? "onvolledig" : pct(g ? bookingRate(g.intakes, g.leads) : null)} tone={d.quality.intakesIncomplete ? "warn" : undefined} />
            <Kpi label="Show-up" value={g && g.noShows > 0 ? pct(showRate(g.shows, g.noShows)) : "onbekend"} />
            <Kpi label="Closing" value={d.quality.showsUnseparated ? "onbekend" : pct(g ? closingRate(g.clients, g.shows) : null)} />
          </div>
          <FunnelSteps steps={[
            { label: "GHL-leads", value: g?.leads ?? null },
            { label: "Gebeld", value: null },
            { label: "Bereikt", value: null },
            { label: "Intake", value: g?.intakes ?? null },
            { label: "Show", value: d.quality.showsUnseparated ? null : shows },
            { label: "Klant", value: g?.clients ?? null },
          ]} />
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-muted/60 px-2.5 py-2"><p className="font-medium">Persoonlijke opvolging</p><p className="text-muted-foreground">{d.callDataKnown ? "zie leadactiviteiten" : "onbekend: geen belgegevens"}</p></div>
            <div className="rounded-lg bg-muted/60 px-2.5 py-2"><p className="font-medium">Automatische opvolging</p><p className="text-muted-foreground">{d.callDataKnown ? "zie leadactiviteiten" : "onbekend: geen belgegevens"}</p></div>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Leadcohort {d.period.label.toLowerCase()}. Booking = intakes / GHL-leads; show-up = shows / (shows + no-shows); closing = klanten / shows. Belgegevens komen pas binnen als GoHighLevel live gekoppeld is.{d.quality.intakesIncomplete ? ` Let op: GHL telt ${d.quality.ghlIntakesAllTime} intakes in totaal, het rapport ${d.quality.reportIntakes}.` : ""}
          </p>
        </DCard>
      </div>

      {/* Row 4: creatives and the future */}
      <div className="mb-4 grid gap-4 lg:grid-cols-12">
        <DCard
          title="Creative performance"
          icon={icons.Film}
          className="lg:col-span-6"
          action={
            <span className="flex gap-1">
              {(Object.keys(CREATIVE_FILTERS) as CreativeFilter[]).map((f) => (
                <Link key={f} scroll={false} href={href({ creatives: f === "alle" ? null : f })} className={cn("rounded-md px-2 py-0.5", cFilter === f ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}>{CREATIVE_FILTERS[f]}</Link>
              ))}
            </span>
          }
        >
          {cFilter === "ongebruikt" ? (
            d.unusedAssets.length === 0 ? <p className="py-6 text-center text-xs text-muted-foreground">Geen ongebruikte video&apos;s geregistreerd.</p> : (
              <ul className="max-h-72 divide-y divide-border overflow-auto text-sm">
                {d.unusedAssets.slice(0, 40).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="truncate">{a.file_name}<span className="ml-2 text-xs text-muted-foreground">{a.folder_path}</span></span>
                    {a.drive_url ? <a href={a.drive_url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs text-ai hover:underline">Drive <icons.ExternalLink className="size-3" aria-hidden /></a> : null}
                  </li>
                ))}
              </ul>
            )
          ) : creativeRows.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Geen creatives in dit filter.</p>
          ) : (
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card text-left text-[11px] text-muted-foreground">
                  <tr><th className="py-1 pr-2 font-medium">#</th><th className="py-1 pr-2 font-medium">Creative</th><th className="py-1 pr-2 text-right font-medium">CPL</th><th className="py-1 pr-2 text-right font-medium">Klanten</th><th className="py-1 pr-2 text-right font-medium">Per klant</th><th className="py-1 font-medium">Advies</th></tr>
                </thead>
                <tbody>
                  {creativeRows.slice(0, 12).map((c, i) => (
                    <tr key={c.key} className={cn("border-t border-border", i === 0 && c.costPerClient !== null && "bg-good/5")}>
                      <td className="py-1.5 pr-2 text-xs text-muted-foreground">{i + 1}</td>
                      <td className="py-1.5 pr-2">
                        <div className="flex items-center gap-2">
                          {c.hasThumb && c.thumbAdId ? (
                            // eslint-disable-next-line @next/next/no-img-element -- auth-checked redirect to private storage
                            <img src={`/api/creatives/${c.thumbAdId}/thumbnail`} alt="" loading="lazy" className="size-9 shrink-0 rounded-md object-cover" />
                          ) : <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted"><icons.Film className="size-4 text-muted-foreground" aria-hidden /></span>}
                          <span className="min-w-0">
                            <span className="block max-w-[180px] truncate font-medium">{c.name}</span>
                            <span className="text-[11px] text-muted-foreground">
                              {c.live ? <span className="text-good">live</span> : c.assetStatus ?? "historisch"}
                              {c.adIds.length > 1 ? ` · ${c.adIds.length} ads` : ""}
                              {c.linked ? "" : " · video niet gekoppeld"}
                              {c.driveUrl ? <> · <a href={c.driveUrl} target="_blank" rel="noreferrer" className="text-ai hover:underline">bekijk</a></> : null}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{eur(c.cpl, true)}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{num(c.clients)}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{eur(c.costPerClient)}</td>
                      <td className="py-1.5 text-xs" title={c.advice?.reasons.join(" ")}>{c.advice ? DECISION_LABEL[c.advice.decision] : "te weinig data"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-[11px] text-muted-foreground">Gesorteerd op kosten per klant, dan CPL. Cijfers in de gekozen periode; advies op alles wat bekend is per creative.</p>
        </DCard>
        <DCard title="Contentvoorraad" icon={icons.Clapperboard} className="lg:col-span-3">
          <Row label={<span className="flex items-center gap-2"><span className="size-2 rounded-full bg-good" />Live (advertenties)</span>} value={num(contentCounts.live)} strong />
          <Row label={<span className="flex items-center gap-2"><span className="size-2 rounded-full bg-warn" />Retest</span>} value={num(contentCounts.retest)} strong />
          <Row label={<span className="flex items-center gap-2"><span className="size-2 rounded-full bg-muted-foreground" />Ongebruikte video&apos;s</span>} value={contentCounts.totaal ? num(contentCounts.ongebruikt) : "onbekend"} strong />
          <Row label="Video's in Drive" value={contentCounts.totaal ? num(contentCounts.totaal) : "nog niet geregistreerd"} />
          <div className="mt-2 rounded-xl bg-ai-soft px-3 py-2 text-xs">
            <p className="font-medium text-ai">Laatste filmdag</p>
            <p>{d.shootDays.length ? date((d.shootDays[0] as { shoot_date: string }).shoot_date) : "geen filmdag geregistreerd"}</p>
          </div>
        </DCard>
        <DCard title="Komende 30 dagen" icon={icons.CalendarClock} className="lg:col-span-3" action={<Link scroll={false} href={href({ paneel: "plannen" })} className="text-muted-foreground hover:text-foreground">{strategy.length ? "Bewerken" : "Vastleggen"}</Link>}>
          {gq.target !== null && gq.remaining !== null ? (
            <div className={cn("mb-2 rounded-xl px-3 py-2 text-xs", gq.remaining === 0 ? "bg-good/10" : "bg-warn/10")}>
              <p className="font-semibold">{gq.remaining === 0 ? "Garantie behaald" : `Nog ${eur(gq.remaining)} omzet nodig`}</p>
              <p className="text-muted-foreground">{eur(gq.target)} doel – {eur(gq.revenue)} behaald</p>
            </div>
          ) : null}
          {strategy.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nog geen strategie voor de komende 30 dagen vastgelegd.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {strategy.slice(0, 4).map((p) => <li key={p.id} className="rounded-lg bg-muted/60 px-2.5 py-1.5"><span className="font-medium">{p.title}</span>{p.details ? <span className="block text-muted-foreground">{p.details}</span> : null}</li>)}
            </ul>
          )}
        </DCard>
      </div>

      {/* Deep dives */}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(PANELS) as PanelKey[]).map((p) => (
          <PanelLink key={p} href={href({ paneel: p })} icon={icons.ChevronRight}>{PANELS[p]}</PanelLink>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Database className="size-3.5" aria-hidden />
        Bronnen: Meta Ads ({d.metaSync ? `${d.metaSync.kind === "handmatige_import" ? "import" : "sync"} t/m ${date(d.metaSync.range_end)}` : "geen"}), GoHighLevel ({d.ghlSync ? `${d.ghlSync.kind === "handmatige_import" ? "import" : "sync"} t/m ${date(d.ghlSync.range_end)}` : "geen"}), Performance Report en Google Drive. Ontbreekt: belgegevens, ontvangen omzet{d.assets.length ? "" : ", videobibliotheek"}.
      </p>

      {panel ? <DetailPanel d={d} panel={panel} closeHref={href({ paneel: null })} canEdit={viewer.role !== "sales"} /> : null}
    </div>
    </div>
  );
}

function DetailPanel({ d, panel, closeHref, canEdit }: { d: ClientDashboard; panel: PanelKey; closeHref: string; canEdit: boolean }) {
  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-full max-w-xl flex-col border-l border-border bg-card shadow-2xl" aria-label={PANELS[panel]}>
      <header className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="font-semibold">{PANELS[panel]}</h2>
        <Link href={closeHref} scroll={false} aria-label="Sluiten" className="rounded-md p-1 hover:bg-muted"><X className="size-4" /></Link>
      </header>
      <div className="flex-1 overflow-auto px-5 py-4 text-sm">
        <PanelBody d={d} panel={panel} canEdit={canEdit} />
      </div>
    </aside>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-muted-foreground">{children}</p>;
}

function PanelBody({ d, panel, canEdit }: { d: ClientDashboard; panel: PanelKey; canEdit: boolean }) {
  switch (panel) {
    case "campagnes":
      return d.structure.length === 0 ? <Empty>Geen campagnes bekend.</Empty> : (
        <div className="space-y-4">
          {d.structure.map((c) => (
            <div key={c.campaign}>
              <p className="font-semibold">{c.campaign}</p>
              {[...c.adsets.entries()].map(([set, ads]) => (
                <div key={set} className="mt-2 rounded-lg bg-muted/60 p-2">
                  <p className="text-xs text-muted-foreground">Adset {set}</p>
                  <ul className="mt-1 space-y-0.5">{ads.map((a) => <li key={a.id} className="flex justify-between gap-2"><span className="truncate">{a.name}</span><span className={cn("text-xs", a.status === "Actief" ? "text-good" : "text-muted-foreground")}>{a.status ?? "?"}</span></li>)}</ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      );
    case "creatives":
      return (
        <table className="w-full text-xs">
          <thead className="text-left text-muted-foreground"><tr><th className="py-1">Creative</th><th className="py-1 text-right">Spend</th><th className="py-1 text-right">Leads</th><th className="py-1 text-right">CPL</th><th className="py-1 text-right">Klanten</th><th className="py-1 text-right">Per klant</th></tr></thead>
          <tbody>{d.creatives.map((c) => (
            <tr key={c.key} className="border-t border-border"><td className="py-1 pr-2">{c.name}{c.live ? <span className="ml-1 text-good">live</span> : null}</td><td className="py-1 text-right tabular-nums">{eur(c.spend)}</td><td className="py-1 text-right tabular-nums">{num(c.metaLeads)}</td><td className="py-1 text-right tabular-nums">{eur(c.cpl, true)}</td><td className="py-1 text-right tabular-nums">{num(c.clients)}</td><td className="py-1 text-right tabular-nums">{eur(c.costPerClient)}</td></tr>
          ))}</tbody>
        </table>
      );
    case "scripts": {
      const withScript = d.assets.filter((a) => a.hook || a.script || a.angle);
      const content = (d.content as { id: string; title: string; hook: string | null; angle: string | null; script: string | null }[]).filter((c) => c.hook || c.script);
      return withScript.length + content.length === 0 ? <Empty>Nog geen scripts, hooks of angles vastgelegd.</Empty> : (
        <ul className="space-y-3">
          {withScript.map((a) => (
            <li key={a.id} className="rounded-lg bg-muted/60 p-3">
              <p className="font-medium">{a.file_name}{a.angle ? <span className="ml-2 rounded bg-ai-soft px-1.5 text-xs text-ai">{a.angle}</span> : null}</p>
              {a.hook ? <p className="mt-1"><span className="text-muted-foreground">Hook:</span> {a.hook}</p> : null}
              {a.body ? <p><span className="text-muted-foreground">Body:</span> {a.body}</p> : null}
              {a.cta ? <p><span className="text-muted-foreground">CTA:</span> {a.cta}</p> : null}
              {a.script ? <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{a.script}</p> : null}
            </li>
          ))}
          {content.map((c) => (
            <li key={c.id} className="rounded-lg bg-muted/60 p-3"><p className="font-medium">{c.title}</p>{c.hook ? <p>{c.hook}</p> : null}{c.script ? <p className="whitespace-pre-line text-xs text-muted-foreground">{c.script}</p> : null}</li>
          ))}
        </ul>
      );
    }
    case "platform":
    case "doelgroep": {
      const dim = panel === "platform" ? "plaatsing" : "leeftijd_geslacht";
      const rows = (d.breakdowns as { dimension: string; key1: string; key2: string | null; spend: number; leads: number; period_start: string; period_end: string }[]).filter((r) => r.dimension === dim).sort((a, b) => n(b.spend) - n(a.spend));
      if (rows.length === 0) return <Empty>Geen uitsplitsing opgeslagen.</Empty>;
      const byPlatform = panel === "platform" ? Object.values(rows.reduce<Record<string, { k: string; spend: number; leads: number }>>((acc, r) => { const e = (acc[r.key1] ??= { k: r.key1, spend: 0, leads: 0 }); e.spend += n(r.spend); e.leads += n(r.leads); return acc; }, {})) : [];
      return (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">Totalen {date(rows[0].period_start)} t/m {date(rows[0].period_end)}; niet per gekozen periode beschikbaar.</p>
          {byPlatform.length ? (
            <div className="grid grid-cols-2 gap-2">{byPlatform.map((p) => <div key={p.k} className="rounded-lg bg-muted/60 p-3"><p className="font-medium capitalize">{p.k}</p><p className="text-xs text-muted-foreground">{eur(p.spend)} · {p.leads} leads · CPL {eur(p.leads ? p.spend / p.leads : null, true)}</p></div>)}</div>
          ) : null}
          <table className="w-full text-xs">
            <thead className="text-left text-muted-foreground"><tr><th className="py-1">{panel === "platform" ? "Platform · plaatsing" : "Leeftijd · geslacht"}</th><th className="py-1 text-right">Spend</th><th className="py-1 text-right">Leads</th><th className="py-1 text-right">CPL</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border"><td className="py-1">{r.key1}{r.key2 ? ` · ${r.key2}` : ""}</td><td className="py-1 text-right tabular-nums">{eur(n(r.spend))}</td><td className="py-1 text-right tabular-nums">{n(r.leads)}</td><td className="py-1 text-right tabular-nums">{eur(n(r.leads) ? n(r.spend) / n(r.leads) : null, true)}</td></tr>)}</tbody>
          </table>
        </div>
      );
    }
    case "funnel": {
      const versions = d.funnelVersions as { id: string; name: string; start_date: string | null; end_date: string | null; questions: { vraag: string; opties?: string[] }[]; notes: string | null; source: string | null }[];
      return versions.length === 0 ? <Empty>Nog geen funnelversies vastgelegd.</Empty> : (
        <ul className="space-y-3">{versions.map((v) => (
          <li key={v.id} className="rounded-lg bg-muted/60 p-3">
            <p className="font-medium">{v.name} <span className="text-xs font-normal text-muted-foreground">{v.start_date ? `${date(v.start_date)} – ${v.end_date ? date(v.end_date) : "nu"}` : "periode onbekend"}</span></p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">{v.questions.map((q, i) => <li key={i}>{q.vraag}{q.opties?.length ? <span className="block text-xs text-muted-foreground">{q.opties.join(" · ")}</span> : null}</li>)}</ol>
            {v.notes ? <p className="mt-1 text-xs text-muted-foreground">{v.notes}</p> : null}
            {v.source ? <p className="mt-1 text-[11px] text-muted-foreground">Bron: {v.source}</p> : null}
          </li>
        ))}</ul>
      );
    }
    case "historie":
      return d.snapshots.length === 0 ? <Empty>Geen historische rapporten opgeslagen.</Empty> : (
        <table className="w-full text-xs">
          <thead className="text-left text-muted-foreground"><tr><th className="py-1">Periode</th><th className="py-1 text-right">Spend</th><th className="py-1 text-right">Leads</th><th className="py-1 text-right">Intakes</th><th className="py-1 text-right">Klanten</th><th className="py-1 text-right">Omzet</th></tr></thead>
          <tbody>{d.snapshots.map((s, i) => (
            <tr key={i} className={cn("border-t border-border", s.scope === "total" && "font-semibold")}><td className="py-1">{date(s.period_start)} – {date(s.period_end)}{s.scope === "total" ? " (totaal)" : ""}</td><td className="py-1 text-right tabular-nums">{eur(s.metrics.spend)}</td><td className="py-1 text-right tabular-nums">{num(s.metrics.meta_leads)}</td><td className="py-1 text-right tabular-nums">{num(s.metrics.intakes)}</td><td className="py-1 text-right tabular-nums">{num(s.metrics.clients)}</td><td className="py-1 text-right tabular-nums">{eur(s.metrics.revenue)}</td></tr>
          ))}</tbody>
        </table>
      );
    case "benchmarks": {
      const rows = d.benchmarks as { segment: string; period: string; metric: string; median: number | null; sample_size: number | null; source: string; imported_at: string }[];
      return rows.length === 0 ? <Empty>Nog geen benchmarks opgeslagen. De pagina Benchmarks rekent ze live uit.</Empty> : (
        <table className="w-full text-xs">
          <thead className="text-left text-muted-foreground"><tr><th className="py-1">Segment</th><th className="py-1">Periode</th><th className="py-1">KPI</th><th className="py-1 text-right">Mediaan</th><th className="py-1 text-right">n</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border"><td className="py-1">{r.segment}</td><td className="py-1">{r.period}</td><td className="py-1">{r.metric}</td><td className="py-1 text-right tabular-nums">{r.median === null ? "onbekend" : r.metric.includes("rate") ? pct(Number(r.median)) : eur(Number(r.median), Number(r.median) < 100)}</td><td className="py-1 text-right">{r.sample_size ?? "?"}</td></tr>)}</tbody>
        </table>
      );
    }
    case "logboek": {
      const rows = d.log as { id: string; kind: string; title: string; details: string | null; happened_on: string; source: string }[];
      return rows.length === 0 ? <Empty>Nog geen logboekregels.</Empty> : (
        <ul className="space-y-2">{rows.map((l) => <li key={l.id} className="border-l-2 border-ai/40 pl-3"><p className="text-xs text-muted-foreground">{date(l.happened_on)} · {l.kind}{l.source !== "app" ? ` · ${l.source}` : ""}</p><p className="font-medium">{l.title}</p>{l.details ? <p className="text-xs text-muted-foreground">{l.details}</p> : null}</li>)}</ul>
      );
    }
    case "contract": {
      const c = d.contract;
      if (!c) return <Empty>Geen contract vastgelegd.</Empty>;
      const t = d.terms;
      return (
        <div>
          <Row label="Fase" value={t.phase ?? "onbekend"} />
          <Row label="Looptijd" value={`${date(c.start_date)} – ${date(c.end_date)}`} />
          <Row label="Contractwaarde" value={eur(c.contract_value)} />
          <Row label="Korting" value={t.discount != null ? eur(Number(t.discount)) : "geen vastgelegd"} />
          <Row label="Adbudget" value={eur(c.ad_budget)} />
          <Row label="Standaard dealwaarde" value={eur(c.standard_deal_value)} />
          <Row label="Garantie" value={c.guarantee_type ?? "onbekend"} />
          <Row label="Garantiedoel" value={eur(c.guarantee_target)} />
          <Row label="Garantietermijn" value={`${date(d.guarantee.start)} – ${date(d.guarantee.end)}`} />
          <Row label="Telt mee" value={d.guarantee.definition} />
          <Row label="Doorwerken" value={t.extension_terms ?? "niet vastgelegd"} />
          <Row label="Verlenging" value={t.renewal_terms ?? c.renewal_status ?? "niet vastgelegd"} />
          <p className="mt-3 text-xs text-muted-foreground">Wijzigen via het klantprofiel. Recovery Mode volgt automatisch als de termijn voorbij is zonder dat het doel is gehaald.</p>
        </div>
      );
    }
    case "koppelingen": {
      const adName = new Map(d.ads.map((a) => [a.id, a.name]));
      const assetName = new Map(d.assets.map((a) => [a.id, a]));
      const linkedAds = new Set(d.links.filter((l) => l.match_status === "bevestigd").map((l) => l.ad_id));
      const order = { voorgesteld: 0, bevestigd: 1, afgewezen: 2 } as Record<string, number>;
      return (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">Voorstellen op naam of nummer tellen pas mee in de creative-ranking als iemand ze bevestigt. Een video kan in meerdere advertenties draaien.</p>
          {d.links.length === 0 ? <Empty>Nog geen voorgestelde koppelingen.</Empty> : (
            <ul className="space-y-2">
              {[...d.links].sort((a, b) => order[a.match_status] - order[b.match_status]).map((l) => {
                const asset = assetName.get(l.asset_id);
                return (
                  <li key={`${l.asset_id}-${l.ad_id}`} className="rounded-lg bg-muted/60 p-3">
                    <p className="font-medium">{asset?.file_name ?? "?"} <span className="text-muted-foreground">↔</span> {adName.get(l.ad_id) ?? "?"}</p>
                    <p className="text-xs text-muted-foreground">{l.match_reason ?? "geen reden"} · status: <span className={cn(l.match_status === "bevestigd" && "text-good", l.match_status === "afgewezen" && "text-bad")}>{l.match_status}</span>
                      {asset?.drive_url ? <> · <a href={asset.drive_url} target="_blank" rel="noreferrer" className="text-ai hover:underline">bekijk video</a></> : null}</p>
                    <form action={setCreativeLinkAction} className="mt-2 flex gap-2">
                      <input type="hidden" name="asset_id" value={l.asset_id} />
                      <input type="hidden" name="ad_id" value={l.ad_id} />
                      <input type="hidden" name="slug" value={d.client.slug} />
                      {l.match_status !== "bevestigd" ? <button name="status" value="bevestigd" className="rounded-md bg-good px-2.5 py-1 text-xs font-medium text-white">Bevestigen</button> : null}
                      {l.match_status !== "afgewezen" ? <button name="status" value="afgewezen" className="rounded-md border border-border bg-card px-2.5 py-1 text-xs">Afwijzen</button> : null}
                      {l.match_status !== "voorgesteld" ? <button name="status" value="voorgesteld" className="rounded-md px-2.5 py-1 text-xs text-muted-foreground hover:underline">Terugzetten</button> : null}
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
          <div>
            <p className="text-sm font-medium">Advertenties zonder bevestigde video ({d.ads.filter((a) => !linkedAds.has(a.id)).length})</p>
            <p className="mt-1 text-xs text-muted-foreground">{d.ads.filter((a) => !linkedAds.has(a.id)).map((a) => a.name).join(" · ") || "geen"}</p>
          </div>
        </div>
      );
    }
    case "plannen": {
      const items = d.plans as { id: string; kind: string; title: string; details: string | null; due_date: string | null; status: string }[];
      const NEXT: Record<string, string> = { gepland: "loopt", loopt: "klaar" };
      return (
        <div className="space-y-5">
          {canEdit ? <PlanForm clientId={d.client.id} slug={d.client.slug} /> : <p className="text-xs text-muted-foreground">Alleen managers en media buyers vullen de planning in.</p>}
          {(["volgende_test", "strategie_30d"] as const).map((kind) => (
            <div key={kind}>
              <p className="text-sm font-semibold">{kind === "volgende_test" ? "Volgende test" : "Strategie komende 30 dagen"}</p>
              {items.filter((p) => p.kind === kind).length === 0 ? <p className="mt-1 text-xs text-muted-foreground">Nog niets vastgelegd.</p> : (
                <ul className="mt-2 space-y-2">
                  {items.filter((p) => p.kind === kind).map((p) => (
                    <li key={p.id} className="rounded-lg bg-muted/60 p-3">
                      <p className="font-medium">{p.title} <span className="text-xs font-normal text-muted-foreground">· {p.status}{p.due_date ? ` · voor ${date(p.due_date)}` : ""}</span></p>
                      {p.details ? <p className="text-xs text-muted-foreground">{p.details}</p> : null}
                      {canEdit ? (
                        <form action={setPlanStatusAction} className="mt-2 flex gap-2">
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="slug" value={d.client.slug} />
                          {NEXT[p.status] ? <button name="status" value={NEXT[p.status]} className="rounded-md bg-foreground px-2.5 py-1 text-xs text-background">{NEXT[p.status] === "loopt" ? "Start" : "Afronden"}</button> : null}
                          <button name="status" value="vervallen" className="rounded-md border border-border bg-card px-2.5 py-1 text-xs">Laten vervallen</button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      );
    }
    case "updates": {
      const rows = d.updates as { id: string; kind: string; period_start: string; period_end: string; status: string; body: string }[];
      return rows.length === 0 ? <Empty>Nog geen klantupdates.</Empty> : (
        <ul className="space-y-3">{rows.map((u) => <li key={u.id} className="rounded-lg bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{u.kind} {date(u.period_start)} – {date(u.period_end)} · {u.status}</p><p className="mt-1 whitespace-pre-line">{u.body}</p></li>)}</ul>
      );
    }
  }
}

export const metadata = { title: "Klantdashboard" };
