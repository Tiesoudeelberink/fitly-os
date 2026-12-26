import Link from "next/link";
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, CircleHelp, RefreshCw, UserRound, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { CATEGORIES, PERIODS, loadHistory, loadPerformance, type Category, type Period, type Row } from "@/lib/performance-overview";
import { restText, weekText } from "@/lib/trajecten";
import { cn } from "@/lib/utils";
import { PerformanceHistory } from "./history";
import { GuaranteeBar, TrajectPanel } from "./traject-panel";

/**
 * Performance Overview: every account in one table, like Meta Ads Manager, with the Daily Action Radar,
 * column views, the guarantee per traject and the weekly history. Trial with Balans Studio as the only
 * real account; "Voorbeeld" rows show how a full page looks and never count in the totals.
 */

type N = number | null;
const ratio = (a: N, b: N) => (a === null || b === null || b === 0 ? null : a / b);
const eur = (v: N, d = 2) => (v === null ? "N/B" : `€${v.toLocaleString("nl-NL", { minimumFractionDigits: d, maximumFractionDigits: d })}`);
const int = (v: N) => (v === null ? "N/B" : v.toLocaleString("nl-NL"));
const pct = (v: N) => (v === null ? "N/B" : `${Math.round(v * 100)}%`);
const dur = (min: N) =>
  min === null ? "N/B" : min < 60 ? `${Math.round(min)}m` : min < 2880 ? `${Math.floor(min / 60)}u ${Math.round(min % 60)}m` : `${Math.round(min / 1440)} dagen`;
const nl = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("-") : "N/B");

type Col = { key: string; label: string; get: (r: Row) => N | string; show: (r: Row) => string; tone?: (r: Row) => string; help?: string; render?: (r: Row) => React.ReactNode };

const COLS: Col[] = [
  { key: "traject", label: "Traject", get: (r) => r.traject?.naam ?? "", show: (r) => r.traject?.naam ?? "Geen traject", help: "Huidig traject: eerste 3 maanden met garantie, daarna verlengingen. In te vullen via het zijpaneel." },
  { key: "trajectWeek", label: "Week", get: (r) => r.traject?.week ?? null, show: (r) => (r.traject ? weekText(r.traject) : "N/B"), help: "Week van het traject op basis van spend: één maand adbudget = één maand. Staat een klant uit, dan loopt de klok niet door." },
  { key: "trajectClients", label: "Klanten traject", get: (r) => r.traject?.clients ?? null, show: (r) => int(r.traject?.clients ?? null), help: "Klanten die sinds de start van het traject tekenden (GHL)." },
  { key: "trajectRevenue", label: "Omzet traject", get: (r) => r.traject?.revenue ?? null, show: (r) => eur(r.traject?.revenue ?? null, 0), help: "Dealwaarde van de klanten die sinds de start van het traject tekenden." },
  {
    key: "garantie", label: "Garantie", get: (r) => r.traject?.revenueShare ?? null,
    show: (r) => (r.traject ? `${pct(r.traject.revenueShare)} van ${eur(r.traject.garantie, 0)}` : "N/B"),
    render: (r) => r.traject ? (
      <div className="w-36 space-y-0.5 text-left">
        <div className="flex justify-between text-xs"><span>{pct(r.traject.revenueShare)}</span><span className="text-muted-foreground">{eur(r.traject.garantie, 0)}</span></div>
        <GuaranteeBar t={r.traject} />
      </div>
    ) : "N/B",
    help: "Omzet van het traject als deel van de garantie. Groen = op schema (omzet loopt voor op de tijd), rood = achter. Het streepje = waar de klant nu staat in de tijd.",
  },
  {
    key: "garantieRest", label: "Nog te gaan", get: (r) => r.traject?.remaining ?? null, show: (r) => (r.traject ? restText(r.traject) : "N/B"),
    tone: (r) => (r.traject?.onTrack === false ? "text-bad font-semibold" : r.traject?.remaining != null && r.traject.remaining <= 0 ? "text-good font-semibold" : ""),
  },
  { key: "trajectEnd", label: "Einde traject", get: (r) => r.traject?.expectedEnd ?? "", show: (r) => (r.traject?.done ? "Afgerond: verlengen?" : nl(r.traject?.expectedEnd ?? null)), help: "Verwachte einddatum bij het spend-tempo van de laatste 4 weken." },
  { key: "buyer", label: "Buyer", get: (r) => r.buyer ?? "", show: (r) => r.buyer ?? "Niet toegewezen" },
  { key: "spend", label: "Spend", get: (r) => r.spend, show: (r) => eur(r.spend) },
  { key: "leads", label: "Leads", get: (r) => r.leads, show: (r) => int(r.leads) },
  { key: "cpl", label: "CPL", get: (r) => ratio(r.spend, r.leads), show: (r) => eur(ratio(r.spend, r.leads)) },
  { key: "locBookings", label: "Locatieboekingen", get: (r) => r.locBookings, show: (r) => int(r.locBookings) },
  { key: "cpb", label: "Kosten per booking", get: (r) => ratio(r.spend, r.locBookings), show: (r) => eur(ratio(r.spend, r.locBookings)), help: "Spend gedeeld door locatieboekingen." },
  {
    key: "callRate", label: "Gebeld", get: (r) => r.callRate, show: (r) => pct(r.callRate),
    tone: (r) => (r.callRate === null ? "" : r.callRate >= 0.85 ? "text-good font-semibold" : r.callRate < 0.6 ? "text-bad font-semibold" : ""),
    help: "Leads van deze periode met minstens één persoonlijke belpoging, gedeeld door alle leads van de periode.",
  },
  { key: "firstCall", label: "Eerste belpoging", get: (r) => r.medianFirstCallMin, show: (r) => dur(r.medianFirstCallMin), help: "Mediaan tijd tussen binnenkomst en eerste persoonlijke belpoging, leads van deze periode." },
  { key: "clients", label: "Nieuwe klanten", get: (r) => r.clients, show: (r) => int(r.clients) },
  { key: "cpc", label: "Kosten per klant", get: (r) => ratio(r.spend, r.clients), show: (r) => eur(ratio(r.spend, r.clients)) },
  { key: "cpm", label: "CPM", get: (r) => r.cpm, show: (r) => eur(r.cpm), help: "Kosten per 1.000 vertoningen (Meta)." },
  { key: "ctr", label: "CTR", get: (r) => r.ctr, show: (r) => (r.ctr === null ? "N/B" : `${(r.ctr * 100).toLocaleString("nl-NL", { maximumFractionDigits: 1 })}%`) },
  { key: "frequency", label: "Frequentie", get: (r) => r.frequency, show: (r) => (r.frequency === null ? "N/B" : r.frequency.toLocaleString("nl-NL")), help: "Gemiddelde dagfrequentie van Meta, gewogen naar vertoningen." },
  { key: "activeAds", label: "Ads met spend", get: (r) => r.activeAds, show: (r) => int(r.activeAds), help: "Aantal ads dat in de periode geld heeft uitgegeven." },
  { key: "leadToClient", label: "Lead → klant", get: (r) => ratio(r.clients, r.leads), show: (r) => pct(ratio(r.clients, r.leads)) },
  { key: "dealValue", label: "Dealwaarde", get: (r) => r.dealValue, show: (r) => eur(r.dealValue, 0), help: "Standaard dealwaarde van de nieuwe klanten uit de leads van deze periode. Geen ontvangen omzet." },
];

const PRESETS: Record<string, { label: string; cols: string[] }> = {
  performance: { label: "Performance", cols: ["buyer", "trajectWeek", "garantie", "spend", "leads", "cpl", "locBookings", "cpb", "callRate", "firstCall", "clients", "cpc"] },
  garantie: { label: "Garantie & verlenging", cols: ["buyer", "traject", "trajectWeek", "trajectClients", "trajectRevenue", "garantie", "garantieRest", "trajectEnd"] },
  marketing: { label: "Marketing", cols: ["buyer", "spend", "leads", "cpl", "cpm", "ctr", "frequency", "activeAds"] },
  followup: { label: "Lead Follow-up", cols: ["buyer", "leads", "callRate", "firstCall", "locBookings"] },
  intake: { label: "Intake Performance", cols: ["buyer", "leads", "locBookings", "cpb", "clients"] },
  sales: { label: "Sales Performance", cols: ["buyer", "clients", "leadToClient", "cpc", "dealValue"] },
};

const CAT_TONE: Record<Category, { dot: string; box: string; icon: LucideIcon }> = {
  "Actie nodig": { dot: "bg-bad", box: "border-bad/30 bg-bad/10 text-bad", icon: AlertTriangle },
  "Klantactie nodig": { dot: "bg-warn", box: "border-warn/40 bg-warn/10 text-warn", icon: UserRound },
  Evalueren: { dot: "bg-ai", box: "border-ai/30 bg-ai-soft text-ai", icon: RefreshCw },
  Gezond: { dot: "bg-good", box: "border-good/30 bg-good/10 text-good", icon: CheckCircle2 },
  "Onvoldoende data": { dot: "bg-muted-foreground/40", box: "border-border bg-muted text-muted-foreground", icon: CircleHelp },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Delta({ cur, prev, good }: { cur: N; prev: N; good: "up" | "down" }) {
  if (cur === null || prev === null || prev === 0) return <span className="text-[11px] text-muted-foreground">vs. vorige: N/B</span>;
  const ch = (cur - prev) / prev;
  const better = good === "up" ? ch >= 0 : ch <= 0;
  const Icon = ch >= 0 ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded px-1 text-[11px] font-semibold", better ? "bg-good/10 text-good" : "bg-bad/10 text-bad")}>
      <Icon className="size-3" />
      {Math.abs(Math.round(ch * 1000) / 10).toLocaleString("nl-NL")}%
    </span>
  );
}

function Pill({ href, active, children, title }: { href: string; active: boolean; children: React.ReactNode; title?: string }) {
  return (
    <Link href={href} title={title} scroll={false}
      className={cn("rounded-lg border px-2.5 py-1 text-xs whitespace-nowrap", active ? "border-brand bg-brand font-semibold text-brand-foreground" : "border-border bg-card hover:bg-muted")}>
      {children}
    </Link>
  );
}

export default async function PerformancePage({ searchParams }: PageProps<"/performance">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const tab = one(sp.tab) === "historie" ? "historie" : "live";
  const periodParam = one(sp.period);
  const period: Period = periodParam && periodParam in PERIODS ? (periodParam as Period) : "vorige_week";
  const view = one(sp.view) && one(sp.view)! in PRESETS ? one(sp.view)! : "performance";
  const cat = CATEGORIES.find((c) => c === one(sp.cat)) ?? null;
  const buyer = one(sp.buyer) ?? null;
  const q = (one(sp.q) ?? "").trim().toLowerCase();
  const sort = one(sp.sort) ?? null;
  const dir = one(sp.dir) === "asc" ? "asc" : "desc";
  const open = one(sp.open) ?? null;
  const voorbeeld = one(sp.voorbeeld) !== "uit";

  const base = { tab, period, view, cat: cat ?? undefined, buyer: buyer ?? undefined, q: q || undefined, sort: sort ?? undefined, dir: sort ? dir : undefined, voorbeeld: voorbeeld ? undefined : "uit" };
  const href = (over: Partial<Record<keyof typeof base | "open", string | undefined>>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, ...over })) if (v) u.set(k, String(v));
    return `/performance?${u.toString()}`;
  };

  const header = (
    <PageHeader title="Performance Overview" description="Alle accounts in één overzicht: wat moet er vandaag gebeuren, en loopt de garantie op schema?">
      <span className="rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-1 text-xs font-medium text-warn"
        title="Proefperiode: alleen Balans Studio heeft echte data. De rijen met 'Voorbeeld' zijn verzonnen en tellen niet mee in de totalen.">
        Proefperiode: alleen Balans Studio is echt
      </span>
    </PageHeader>
  );
  const tabs = (
    <div className="mb-4 flex gap-1 border-b border-border">
      {([["live", "Live Performance"], ["historie", "Historical Performance"]] as const).map(([k, label]) => (
        <Link key={k} href={href({ tab: k, open: undefined })} scroll={false}
          className={cn("-mb-px border-b-2 px-3 py-2 text-sm", tab === k ? "border-brand font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}>
          {label}
        </Link>
      ))}
    </div>
  );

  if (tab === "historie") {
    const h = await loadHistory();
    return (
      <div>
        {header}
        {tabs}
        <PerformanceHistory accounts={voorbeeld ? h.accounts : h.accounts.filter((a) => !a.demo)} dataEnd={h.dataEnd} />
      </div>
    );
  }

  const data = await loadPerformance(period);
  const all = data.rows.filter((r) => voorbeeld || !r.demo);
  const buyers = [...new Set(all.map((r) => r.buyer ?? "Niet toegewezen"))].sort();
  let rows = all.filter((r) => (!buyer || (r.buyer ?? "Niet toegewezen") === buyer) && (!q || r.name.toLowerCase().includes(q)));
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, rows.filter((r) => r.category === c).length])) as Record<Category, number>;
  if (cat) rows = rows.filter((r) => r.category === cat);
  const cols = PRESETS[view].cols.map((k) => COLS.find((c) => c.key === k)!).filter(Boolean);
  const sortCol = COLS.find((c) => c.key === sort);
  rows = [...rows].sort((a, b) => {
    if (sortCol) {
      const x = sortCol.get(a), y = sortCol.get(b);
      if (x === null || x === "") return 1;
      if (y === null || y === "") return -1;
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return dir === "asc" ? c : -c;
    }
    return CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || Number(a.demo) - Number(b.demo) || a.name.localeCompare(b.name);
  });

  // Totals over the real accounts only; unknown stays unknown.
  const real = all.filter((r) => !r.demo);
  const sum = (f: (r: Row) => N) => (real.length && real.every((r) => f(r) !== null) ? real.reduce((t, r) => t + (f(r) ?? 0), 0) : null);
  const tot = { spend: sum((r) => r.spend), leads: sum((r) => r.leads), loc: sum((r) => r.locBookings), clients: sum((r) => r.clients) };
  const prev = { spend: sum((r) => r.prev.spend), leads: sum((r) => r.prev.leads), loc: sum((r) => r.prev.locBookings), clients: sum((r) => r.prev.clients) };
  const kpis: { label: string; value: string; cur: N; prev: N; good: "up" | "down" }[] = [
    { label: "Spend", value: eur(tot.spend, 0), cur: tot.spend, prev: prev.spend, good: "up" },
    { label: "Leads", value: int(tot.leads), cur: tot.leads, prev: prev.leads, good: "up" },
    { label: "CPL", value: eur(ratio(tot.spend, tot.leads)), cur: ratio(tot.spend, tot.leads), prev: ratio(prev.spend, prev.leads), good: "down" },
    { label: "Locatieboekingen", value: int(tot.loc), cur: tot.loc, prev: prev.loc, good: "up" },
    { label: "Nieuwe klanten", value: int(tot.clients), cur: tot.clients, prev: prev.clients, good: "up" },
    { label: "Kosten per klant", value: eur(ratio(tot.spend, tot.clients), 0), cur: ratio(tot.spend, tot.clients), prev: ratio(prev.spend, prev.clients), good: "down" },
  ];
  const selected = open ? all.find((r) => r.id === open) ?? null : null;

  return (
    <div>
      {header}
      {tabs}

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {(Object.keys(PERIODS) as Period[]).map((p) => <Pill key={p} href={href({ period: p })} active={p === period}>{PERIODS[p]}</Pill>)}
        <span className="ml-auto text-xs text-muted-foreground">
          {data.since ? `${nl(data.since)} – ${nl(data.until)}` : null} · Bron: Meta en GoHighLevel via FITLY OS · data t/m {nl(data.dataEnd)}
        </span>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-xl border border-border bg-card p-3">
            <p className="text-xs text-muted-foreground">{k.label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{k.value}</p>
            <Delta cur={k.cur} prev={k.prev} good={k.good} />
          </div>
        ))}
      </div>
      <p className="-mt-2 mb-4 text-[11px] text-muted-foreground">Totalen alleen over echte accounts (nu Balans Studio). Voorbeeldaccounts tellen niet mee.</p>

      <section className="mb-4 rounded-xl border border-border bg-card p-3">
        <p className="mb-2 text-sm font-semibold">Daily Action Radar</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {CATEGORIES.map((c) => {
            const t = CAT_TONE[c];
            const Icon = t.icon;
            return (
              <Link key={c} href={href({ cat: cat === c ? undefined : c })} scroll={false}
                className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm", t.box, cat === c && "ring-2 ring-foreground/40")}>
                <Icon className="size-4 shrink-0" />
                <span className="flex-1 font-medium">{c}</span>
                <span className="text-lg font-bold tabular-nums">{counts[c]}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {Object.entries(PRESETS).map(([k, p]) => <Pill key={k} href={href({ view: k })} active={k === view}>{p.label}</Pill>)}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <Pill href={href({ buyer: undefined })} active={!buyer}>Alle buyers</Pill>
        {buyers.map((b) => <Pill key={b} href={href({ buyer: b })} active={buyer === b}>{b}</Pill>)}
        <Pill href={href({ voorbeeld: voorbeeld ? "uit" : undefined })} active={voorbeeld} title="Voorbeeldaccounts zijn verzonnen en dienen alleen om de pagina te vullen.">
          Voorbeelden {voorbeeld ? "aan" : "uit"}
        </Pill>
        <form action="/performance" className="ml-auto flex items-center gap-1">
          {Object.entries(base).filter(([k, v]) => v && k !== "q").map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)}
          <input name="q" defaultValue={q} placeholder="Zoek account" aria-label="Zoek account" className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs" />
        </form>
      </div>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left whitespace-nowrap">
                  <Link href={href({ sort: undefined, dir: undefined })} scroll={false} title="Sorteren op status">Account</Link>
                </th>
                {cols.map((c) => (
                  <th key={c.key} className="px-3 py-2 text-right whitespace-nowrap" title={c.help}>
                    <Link href={href({ sort: c.key, dir: sort === c.key && dir === "desc" ? "asc" : "desc" })} scroll={false} className="hover:text-foreground">
                      {c.label}{sort === c.key ? (dir === "desc" ? " ↓" : " ↑") : ""}
                    </Link>
                  </th>
                ))}
                <th className="px-3 py-2 text-left whitespace-nowrap">Actie</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={cols.length + 2} className="px-3 py-8 text-center text-muted-foreground">Geen accounts met deze filters.</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id} className={cn("border-b border-border last:border-0 hover:bg-muted/40", r.demo && "text-muted-foreground", selected?.id === r.id && "bg-muted/50")}>
                  <td className="sticky left-0 z-10 bg-card px-3 py-2 whitespace-nowrap">
                    <span className={cn("mr-2 inline-block size-2 rounded-full", CAT_TONE[r.category].dot)} title={r.category} />
                    <Link href={href({ open: r.id })} scroll={false} className="font-medium hover:underline">{r.name}</Link>
                    {r.demo ? <span className="ml-1.5 rounded border border-border px-1 text-[10px]" title="Voorbeeldaccount: geen echte klant">Voorbeeld</span> : null}
                  </td>
                  {cols.map((c) => (
                    <td key={c.key} className={cn("px-3 py-2 text-right whitespace-nowrap tabular-nums", c.tone?.(r))}>{c.render ? c.render(r) : c.show(r)}</td>
                  ))}
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Link href={href({ open: r.id })} scroll={false} className="rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted">{r.action}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">
          N/B = onbekend (geen data), nooit 0. Klik op een account of actie voor het waarom, de feiten en de trajecten.
        </p>
      </section>

      {selected ? (
        <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md overflow-y-auto border-l border-border bg-background p-5 shadow-xl">
          <div className="mb-4 flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{selected.name}</p>
              <p className="text-xs text-muted-foreground">{selected.buyer ?? "Niet toegewezen"}{selected.type ? ` · ${selected.type}` : ""} · {data.label}</p>
            </div>
            <Link href={href({ open: undefined })} scroll={false} aria-label="Sluiten" className="rounded-md p-1 hover:bg-muted"><X className="size-5" /></Link>
          </div>
          <div className="space-y-4">
            <div className={cn("rounded-xl border p-3", CAT_TONE[selected.category].box)}>
              <p className="text-xs font-semibold">{selected.category}</p>
              <p className="mt-1 text-base font-semibold text-foreground">{selected.action}</p>
              <p className="mt-1 text-sm text-foreground/80">{selected.why}</p>
              {selected.evaluateOn ? <p className="mt-1 text-xs text-foreground/70">Evalueren op {nl(selected.evaluateOn)}</p> : null}
            </div>
            <TrajectPanel clientId={selected.clientId} views={selected.trajecten.length ? selected.trajecten : selected.traject ? [selected.traject] : []}
              records={selected.trajectRecords} demo={selected.demo} canWrite={viewer.role === "manager"} />
            {selected.facts.length ? (
              <div className="rounded-xl border border-border p-4">
                <p className="mb-2 text-xs font-semibold text-muted-foreground">Feiten</p>
                <ul className="list-disc space-y-1 pl-4 text-sm">{selected.facts.map((f) => <li key={f}>{f}</li>)}</ul>
              </div>
            ) : null}
            {selected.slug ? (
              <Link href={`/klantdashboard/${selected.slug}`} className="block rounded-lg bg-brand px-3 py-2 text-center text-sm font-semibold text-brand-foreground">Open klantdashboard</Link>
            ) : null}
            <p className="text-[11px] text-muted-foreground">{selected.basisNote}</p>
          </div>
        </aside>
      ) : null}
    </div>
  );
}
