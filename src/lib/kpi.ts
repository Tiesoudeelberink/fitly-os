/**
 * The one place where FITLY OS turns counts into KPIs. Every page uses these functions, so a figure
 * means the same on the Command Center, the sales funnel, the guarantees and the client dashboard.
 *
 * Rules: unknown input gives null (shown as N/B / "onbekend"), never 0; a division by zero gives null;
 * a rate needs a minimum base before it is worth showing (see MIN_BASE).
 */

export type Maybe = number | null | undefined;

/** a / b, or null when either is unknown or b is 0. */
export function ratio(a: Maybe, b: Maybe): number | null {
  if (a === null || a === undefined || b === null || b === undefined || b === 0) return null;
  return a / b;
}

/** CPL = ad spend / Meta leads. */
export const cpl = (spend: Maybe, metaLeads: Maybe) => ratio(spend, metaLeads);

/**
 * Cost per client (CPA) = ad spend / won clients attributed to the ads. Without spend there is no
 * cost to report: null, not €0.
 */
export const costPerClient = (spend: Maybe, clients: Maybe) => (spend ? ratio(spend, clients) : null);

/** Booking rate = unique leads that booked an intake / relevant GHL leads. */
export const bookingRate = (bookedLeads: Maybe, ghlLeads: Maybe) => ratio(bookedLeads, ghlLeads);

/**
 * Show-up rate = shows / appointments whose time has passed (shows + no-shows). Appointments still
 * ahead do not count yet. With no recorded no-show at all the result is 100%; pages say so next to
 * it, because that often means no-shows are not being recorded.
 */
export function showRate(shows: Maybe, noShows: Maybe): number | null {
  if (shows === null || shows === undefined || noShows === null || noShows === undefined) return null;
  return ratio(shows, shows + noShows);
}

/** Closing rate = won clients / shows, within the same lead cohort. */
export const closingRate = (clients: Maybe, shows: Maybe) => ratio(clients, shows);

/** Lead → client = won clients / leads (lead cohort). */
export const leadToClient = (clients: Maybe, leads: Maybe) => ratio(clients, leads);

/** Call rate = unique leads with at least one personal outbound call attempt / relevant leads. */
export const callRate = (calledLeads: Maybe, leads: Maybe) => ratio(calledLeads, leads);

/** Guarantee progress = counted revenue / agreed guarantee. */
export const guaranteeProgress = (revenue: Maybe, target: Maybe) => ratio(revenue, target);

/** Percentage change from `before` to `now`; null when either is unknown or before is 0. */
export function change(now: Maybe, before: Maybe): number | null {
  const r = ratio(now, before);
  return r === null ? null : r - 1;
}

/** The smallest base for a rate to be shown as a finding (below it the rate is "te weinig data"). */
export const MIN_BASE = { leads: 20, shows: 8, spend: 100 } as const;

/** True when a rate rests on enough observations to act on. */
export const enoughData = (base: Maybe, min: number) => typeof base === "number" && base >= min;
