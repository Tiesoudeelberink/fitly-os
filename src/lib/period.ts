/** Reporting periods for the Command Center. Dates are calendar days in Amsterdam time. */

export const PERIODS = {
  vandaag: "Vandaag",
  "7d": "7 dagen",
  "14d": "14 dagen",
  "30d": "30 dagen",
  lifetime: "Lifetime",
  eigen: "Eigen periode",
} as const;
export type PeriodKey = keyof typeof PERIODS;

export type Period = {
  key: PeriodKey;
  label: string;
  since: string | null; // null = from the first known day
  until: string;
};

/** Today's date (YYYY-MM-DD) in Amsterdam. */
export function todayAmsterdam(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(now);
}

/** Calendar date (YYYY-MM-DD) in Amsterdam for an ISO timestamp, e.g. a GHL createdAt in UTC. */
export function amsterdamDate(iso: string): string {
  return todayAmsterdam(new Date(iso));
}

/** First day of stored Meta and GHL data (start of the connection). */
export const DATA_START = "2026-08-01";

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Reads ?periode=7d (or ?periode=eigen&van=…&tot=…) into a period. "X dagen" includes today. */
export function parsePeriod(
  params: { periode?: string | string[]; van?: string | string[]; tot?: string | string[] },
  today: string,
): Period {
  const raw = typeof params.periode === "string" ? params.periode : "30d";
  const key = (raw in PERIODS ? raw : "30d") as PeriodKey;
  if (key === "eigen") {
    const van = typeof params.van === "string" && ISO.test(params.van) ? params.van : null;
    const tot = typeof params.tot === "string" && ISO.test(params.tot) ? params.tot : today;
    if (van && van <= tot) {
      return { key, label: `${fmt(van)} – ${fmt(tot)}`, since: van, until: tot };
    }
    return { key: "30d", label: PERIODS["30d"], since: addDays(today, -29), until: today };
  }
  const days = { vandaag: 1, "7d": 7, "14d": 14, "30d": 30 } as Record<string, number>;
  return {
    key,
    label: PERIODS[key],
    since: key === "lifetime" ? null : addDays(today, -(days[key] - 1)),
    until: today,
  };
}

function fmt(d: string) {
  const [y, m, day] = d.split("-");
  return `${Number(day)}-${Number(m)}-${y}`;
}

/** Query string for a period, to keep it when navigating. */
export function periodQuery(p: Period): string {
  if (p.key === "eigen" && p.since) return `periode=eigen&van=${p.since}&tot=${p.until}`;
  return `periode=${p.key}`;
}
