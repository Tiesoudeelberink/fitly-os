import { addDays } from "@/lib/period";

/**
 * Trajecten: per client the contract phases (first months with a revenue guarantee, then extensions),
 * each with its own ad budget per month and guarantee. The clock runs on spend, not on calendar days:
 * one month's ad budget spent = one month done, so a client that pauses does not lose time.
 * Revenue = deal value of the clients won (GHL) since the start of the phase. Unknown stays null.
 */

type N = number | null;
export type Soort = "eerste" | "verlenging";

export type Traject = {
  id: string;
  clientId: string;
  naam: string;
  soort: Soort;
  start: string;
  maanden: number;
  budget: number;
  garantie: N;
  notitie: string;
};

export type TrajectWeek = { since: string; until: string; complete: boolean; spend: N; clients: number; dealValue: N };

export type TrajectView = {
  id: string | null;
  naam: string;
  soort: Soort;
  start: string;
  maanden: number;
  budget: number;
  garantie: N;
  /** Spend since the start of this phase (up to the next phase). */
  spent: N;
  totalSpend: number;
  totalWeeks: number;
  /** Week of the phase on the spend clock, 1…totalWeeks. */
  week: N;
  done: boolean;
  clients: N;
  revenue: N;
  /** Target minus revenue: positive = still to go, negative = above the guarantee. */
  remaining: N;
  timeShare: N;
  revenueShare: N;
  onTrack: boolean | null;
  /** Expected end of the phase at the spend pace of the last 4 complete weeks. */
  expectedEnd: string | null;
};

type DbRow = { id: string; client_id: string; naam: string; soort: Soort; start_date: string; maanden: number; budget_per_maand: number | string; garantie: number | string | null; notitie: string | null };

export function toTraject(r: DbRow): Traject {
  return {
    id: r.id, clientId: r.client_id, naam: r.naam, soort: r.soort, start: r.start_date, maanden: r.maanden,
    budget: Number(r.budget_per_maand), garantie: r.garantie === null ? null : Number(r.garantie), notitie: r.notitie ?? "",
  };
}

/** The state of each phase of one client, from its weekly figures. `trajecten` sorted by start. */
export function trajectViews(trajecten: Traject[], weeks: TrajectWeek[], dataEnd: string | null): TrajectView[] {
  const recent = weeks.filter((w) => w.complete).slice(-4);
  const pace = recent.length && recent.every((w) => w.spend !== null) ? recent.reduce((t, w) => t + (w.spend ?? 0), 0) / recent.length : null;
  return trajecten.map((t, i) => {
    const next = trajecten.at(i + 1)?.start ?? null;
    const inPhase = weeks.filter((w) => w.since >= t.start && (next === null || w.since < next));
    const known = inPhase.length > 0 && inPhase.every((w) => w.spend !== null);
    const spent = known ? inPhase.reduce((s, w) => s + (w.spend ?? 0), 0) : null;
    const totalSpend = t.budget * t.maanden;
    const totalWeeks = Math.round((t.maanden * 52) / 12);
    const weekly = totalSpend / totalWeeks;
    const done = spent !== null && (spent >= totalSpend || next !== null);
    const week = spent === null ? null : Math.min(totalWeeks, Math.floor(spent / weekly) + 1);
    const revKnown = inPhase.every((w) => w.dealValue !== null);
    const revenue = inPhase.length && revKnown ? inPhase.reduce((s, w) => s + (w.dealValue ?? 0), 0) : null;
    const clients = inPhase.length ? inPhase.reduce((s, w) => s + w.clients, 0) : null;
    const timeShare = spent === null ? null : Math.min(1, spent / totalSpend);
    const revenueShare = revenue === null || !t.garantie ? null : revenue / t.garantie;
    const left = spent === null ? null : Math.max(0, totalSpend - spent);
    const expectedEnd = done || left === null || !pace || !dataEnd ? null : addDays(dataEnd, Math.ceil((left / pace) * 7));
    return {
      id: t.id, naam: t.naam, soort: t.soort, start: t.start, maanden: t.maanden, budget: t.budget, garantie: t.garantie,
      spent, totalSpend, totalWeeks, week, done, clients, revenue,
      remaining: revenue === null || t.garantie === null ? null : t.garantie - revenue,
      timeShare, revenueShare,
      onTrack: timeShare === null || revenueShare === null ? null : revenueShare >= 1 || revenueShare >= timeShare,
      expectedEnd,
    };
  });
}

const eur0 = (v: number) => `€${Math.round(Math.abs(v)).toLocaleString("nl-NL")}`;
export const weekText = (t: TrajectView) => (t.week === null ? "N/B" : t.done ? `Afgerond (${t.totalWeeks} wk)` : `Wk ${t.week} van ${t.totalWeeks}`);
export const restText = (t: TrajectView) => (t.remaining === null ? "N/B" : t.remaining > 0 ? `${eur0(t.remaining)} te gaan` : `${eur0(t.remaining)} erboven`);
