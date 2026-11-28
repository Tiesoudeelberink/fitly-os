import { addDays, parsePeriod, type Period } from "@/lib/period";

/**
 * Periods of the client dashboard: the usual windows plus "Eerste 3 maanden" (from the start of the
 * guarantee or contract) and "Totaal". The result has the same shape as a Command Center period, so
 * all existing period queries can be reused.
 */
export const DASH_PERIODS = {
  "7d": "7 dagen",
  "14d": "14 dagen",
  "30d": "30 dagen",
  eerste3m: "Eerste 3 maanden",
  lifetime: "Totaal",
} as const;
export type DashPeriodKey = keyof typeof DASH_PERIODS | "eigen";

export type DashPeriod = Omit<Period, "key"> & { key: DashPeriodKey };

/** The last day of the first three months from `start` (21-08 → 20-11). */
export function firstThreeMonthsEnd(start: string): string {
  const [y, m, d] = start.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1 + 3, d, 12));
  // 31-01 + 3 months overflows into May in JS; clamp to the last day of the intended month.
  if (end.getUTCDate() !== d) end.setUTCDate(0);
  return addDays(end.toISOString().slice(0, 10), -1);
}

/**
 * Reads ?periode=… for the dashboard. `start` is the start of the guarantee (or contract); without
 * one, "Eerste 3 maanden" is not offered and falls back to 30 days. `dataEnd` is the last day with
 * stored data: in historical mode the windows end there instead of today, so "30 dagen" means the
 * last 30 days of the dataset and not 30 empty days.
 */
export function parseDashPeriod(
  params: { periode?: string | string[]; van?: string | string[]; tot?: string | string[] },
  today: string,
  start: string | null,
  dataEnd: string | null,
): DashPeriod {
  const raw = typeof params.periode === "string" ? params.periode : "eerste3m";
  const end = dataEnd && dataEnd < today ? dataEnd : today;
  if (raw === "eerste3m" && start) {
    const until = firstThreeMonthsEnd(start);
    return { key: "eerste3m", label: DASH_PERIODS.eerste3m, since: start, until: until < end ? until : end };
  }
  if (raw === "lifetime") return { key: "lifetime", label: DASH_PERIODS.lifetime, since: null, until: end };
  const fallback = raw === "eerste3m" ? "30d" : raw;
  const p = parsePeriod({ ...params, periode: fallback }, end);
  if (p.key === "vandaag") return { ...parsePeriod({ periode: "7d" }, end), key: "7d" };
  return p as DashPeriod;
}

/** Query string for a dashboard period. */
export function dashPeriodQuery(p: DashPeriod): string {
  if (p.key === "eigen" && p.since) return `periode=eigen&van=${p.since}&tot=${p.until}`;
  return `periode=${p.key}`;
}

/** The window of the same length right before `p`, for "vs vorige periode"; null for open windows. */
export function previousWindow(p: DashPeriod): { since: string; until: string } | null {
  if (!p.since) return null;
  const days = Math.round((Date.parse(`${p.until}T12:00:00Z`) - Date.parse(`${p.since}T12:00:00Z`)) / 86_400_000) + 1;
  return { since: addDays(p.since, -days), until: addDays(p.since, -1) };
}
