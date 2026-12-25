import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getClientDashboard } from "@/lib/client-dashboard";
import { periodView, weeklyView } from "@/lib/dashboard-export";
import { addDays } from "@/lib/period";
import { demoHistory, demoRows } from "@/lib/demo-accounts";
import { toTraject, trajectViews, type Traject, type TrajectView } from "@/lib/trajecten";

/**
 * Performance Overview – Live Performance. One row per account with the same columns for every account,
 * computed by the same functions as the client dashboard. Trial: only Balans Studio carries real data;
 * four "Voorbeeld" accounts with made-up figures fill the page and never count in totals.
 * Unknown is null (N/B), never 0.
 */

/** The trial: real data for these accounts only. */
export const TRIAL_SLUGS = ["balans-studio-oisterwijk"];
/** Media buyer per trial account when none is assigned in FITLY OS. */
const BUYER: Record<string, string> = { "balans-studio-oisterwijk": "Ties" };

export const PERIODS = {
  vorige_week: "Vorige week",
  "14d": "Afgelopen 14 dagen",
  "30d": "Afgelopen 30 dagen",
  start: "Sinds start samenwerking",
} as const;
export type Period = keyof typeof PERIODS;

export const CATEGORIES = ["Actie nodig", "Klantactie nodig", "Evalueren", "Gezond", "Onvoldoende data"] as const;
export type Category = (typeof CATEGORIES)[number];

type N = number | null;
export type Row = {
  id: string;
  slug: string | null;
  clientId: string | null;
  name: string;
  demo: boolean;
  buyer: string | null;
  type: string | null;
  category: Category;
  spend: N;
  leads: N;
  locBookings: N;
  clients: N;
  callRate: N;
  medianFirstCallMin: N;
  cpm: N;
  ctr: N;
  frequency: N;
  activeAds: N;
  dealValue: N;
  prev: { spend: N; leads: N; locBookings: N; clients: N };
  action: string;
  why: string;
  facts: string[];
  evaluateOn: string | null;
  basisNote: string;
  /** The current phase on the spend clock; null = no traject entered. */
  traject: TrajectView | null;
  trajecten: TrajectView[];
  /** The entered trajecten, for editing (real accounts only). */
  trajectRecords: Traject[];
};

type PV = ReturnType<typeof periodView>;

const before = (v: N, change: N | undefined) =>
  v === null || change === null || change === undefined || change <= -1 ? null : Math.round((v / (1 + change)) * 100) / 100;

function category(d: PV["decision"] | undefined): Category {
  if (!d || d.decision === "onvoldoende_data") return "Onvoldoende data";
  if (d.decision === "behouden") return "Gezond";
  if (d.decision === "monitoren") return "Evalueren";
  if (d.basis === "opvolging" || d.basis === "sales") return "Klantactie nodig";
  return "Actie nodig";
}

const BASIS_NOTE =
  "Cohort: locatieboekingen, nieuwe klanten en dealwaarde uit de leads van deze periode (kunnen nog groeien). Gebeld en eerste belpoging: leads van deze periode. CPM, CTR en frequentie: Meta, frequentie = gemiddelde dagfrequentie.";

/** The last complete Monday–Sunday week before the end of the data. */
function lastWeekOf(dataEnd: string | null, today: string) {
  const end = dataEnd && dataEnd < today ? dataEnd : today;
  const dow = new Date(`${end}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const until = addDays(end, dow === 0 ? 0 : -dow);
  return { since: addDays(until, -6), until };
}

type Weeks = NonNullable<ReturnType<typeof weeklyView>>["weeks"];

async function realAccount(slug: string, period: Period) {
  const whole = await getClientDashboard(slug, { periode: "lifetime" });
  if (!whole) return null;
  let d = whole;
  if (period === "14d" || period === "30d") d = (await getClientDashboard(slug, { periode: period })) ?? whole;
  if (period === "vorige_week") {
    const w = lastWeekOf(whole.dataEnd, whole.today);
    d = (await getClientDashboard(slug, { periode: "eigen", van: w.since, tot: w.until })) ?? whole;
  }
  return { whole, p: periodView(d), weeks: (weeklyView(whole)?.weeks ?? []) as Weeks };
}

export async function loadPerformance(period: Period) {
  const supabase = await createClient();
  const rows: Row[] = [];
  let since: string | null = null;
  let until: string | null = null;
  let dataEnd: string | null = null;
  const { data: tr } = await supabase.from("trajecten").select("*").order("start_date");
  const allTrajecten = (tr ?? []).map(toTraject);
  for (const slug of TRIAL_SLUGS) {
    const a = await realAccount(slug, period);
    if (!a) continue;
    const { whole, p, weeks } = a;
    const k = p.kpi;
    const m = p.meta;
    const decision = p.decision;
    const action = decision?.actions[0];
    const own = allTrajecten.filter((t) => t.clientId === whole.client.id);
    const views = trajectViews(
      own,
      weeks.map((w) => ({ since: w.since, until: w.until, complete: w.complete, spend: w.spend, clients: w.activity.won, dealValue: w.activity.dealValue })),
      whole.dataEnd,
    );
    const end = whole.dataEnd ?? whole.today;
    rows.push({
      id: slug, slug, clientId: whole.client.id, name: whole.client.name, demo: false,
      buyer: whole.mediaBuyer ?? BUYER[slug] ?? null, type: whole.client.type ?? null,
      category: category(decision),
      spend: k.spend, leads: k.metaLeads, locBookings: k.locIntakes ?? null, clients: k.clients,
      callRate: p.followUp?.callRate ?? null, medianFirstCallMin: p.followUp?.medianFirstCallMinutes ?? null,
      cpm: m?.cpm ?? null, ctr: m?.ctr ?? null, frequency: m?.frequency ?? null, activeAds: m ? m.adsWithSpend : null,
      dealValue: k.revenue,
      prev: { spend: p.prev?.spend ?? null, leads: p.prev?.metaLeads ?? null, locBookings: before(k.locIntakes ?? null, k.locIntakesChange), clients: p.prev?.clients ?? null },
      action: decision?.decision === "behouden" ? "Geen actie nodig" : action?.title ?? "N/B",
      why: action?.why ?? "Geen beslisregel van toepassing.",
      facts: decision?.facts ?? [],
      evaluateOn: action?.evaluateOn ?? null,
      basisNote: BASIS_NOTE,
      traject: views.filter((v) => v.start <= end).at(-1) ?? null,
      trajecten: views,
      trajectRecords: own,
    });
    since ??= p.since;
    until ??= p.until;
    dataEnd ??= whole.dataEnd;
  }
  for (const d of demoRows(period))
    rows.push({
      id: d.id, slug: null, clientId: null, name: d.name, demo: true, buyer: d.buyer, type: d.type, category: d.status,
      spend: d.spend, leads: d.leads, locBookings: d.locBookings, clients: d.clients, callRate: d.callRate,
      medianFirstCallMin: d.medianFirstCallMin, cpm: d.cpm, ctr: d.ctr, frequency: d.frequency, activeAds: d.activeAds,
      dealValue: d.dealValue, prev: d.prev, action: d.action, why: d.why,
      facts: ["Voorbeelddata: deze cijfers zijn verzonnen om de pagina te vullen."],
      evaluateOn: null, basisNote: "Voorbeelddata – niet echt.",
      traject: demoTraject(d.id), trajecten: [], trajectRecords: [],
    });
  return { period, label: PERIODS[period], since, until, dataEnd, rows };
}

/** Made-up phases for the Voorbeeld accounts (never real, never in totals). */
function demoTraject(id: string): TrajectView | null {
  const make = (naam: string, soort: TrajectView["soort"], week: number, garantie: number, revenue: number, clients: number): TrajectView => {
    const spent = Math.round((week - 0.5) * (1500 / 13));
    const timeShare = spent / 1500;
    const revenueShare = revenue / garantie;
    return {
      id: null, naam, soort, start: "2026-09-01", maanden: 3, budget: 500, garantie, spent, totalSpend: 1500, totalWeeks: 13,
      week, done: false, clients, revenue, remaining: garantie - revenue, timeShare, revenueShare,
      onTrack: revenueShare >= 1 || revenueShare >= timeShare, expectedEnd: null,
    };
  };
  if (id === "demo-fitlab") return make("Traject 1", "eerste", 9, 6000, 2100, 3);
  if (id === "demo-core") return make("Traject 1", "eerste", 11, 5000, 3900, 5);
  if (id === "demo-pulse") return make("Verlenging 1", "verlenging", 4, 3000, 1240, 1);
  if (id === "demo-move") return make("Traject 1", "eerste", 12, 6000, 8010, 9);
  return null;
}

export type HistoryWeek = { n: number; since: string; until: string; complete: boolean; spend: N; leads: N; locBookings: N; clients: N; signed: N; signedValue: N };
export type HistoryAccount = { id: string; slug: string | null; name: string; demo: boolean; buyer: string | null; weeks: HistoryWeek[] };

/** Historical Performance: per account the reporting weeks since the start (real) or made-up weeks (Voorbeeld). */
export async function loadHistory() {
  const accounts: HistoryAccount[] = [];
  let dataEnd: string | null = null;
  for (const slug of TRIAL_SLUGS) {
    const whole = await getClientDashboard(slug, { periode: "lifetime" });
    if (!whole) continue;
    dataEnd ??= whole.dataEnd;
    const weeks = (weeklyView(whole)?.weeks ?? []) as Weeks;
    accounts.push({
      id: slug, slug, name: whole.client.name, demo: false, buyer: whole.mediaBuyer ?? BUYER[slug] ?? null,
      weeks: weeks.map((w) => ({
        n: w.n, since: w.since, until: w.until, complete: w.complete, spend: w.spend, leads: w.metaLeads,
        locBookings: w.cohort.locIntakes, clients: w.cohort.clients, signed: w.activity.won, signedValue: w.activity.dealValue,
      })),
    });
  }
  const real = accounts[0]?.weeks ?? [];
  for (const d of demoHistory(real.map((w) => ({ n: w.n, since: w.since, until: w.until, complete: w.complete }))))
    accounts.push({ ...d, slug: null, demo: true });
  return { dataEnd, accounts };
}
