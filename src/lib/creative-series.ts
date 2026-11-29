/**
 * Creative performance per week, for Content & Scripts: Meta spend and leads per ad per week, and from GHL
 * the intakes and won clients of the leads that came in that week (cohort by lead week, linked through the
 * Meta ad ID). A week without Meta rows is left out; unknown is never 0.
 */

export type DailyRow = { ad_id: string; date: string; spend: number | string | null; leads: number | null };
export type LeadRow = { meta_ad_id: string | null; lead_date: string; reached_intake: boolean | null; stage: string | null };

/** Monday of the week of an ISO date. */
export function mondayOf(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** One week of one creative: [monday, spend, Meta leads, intakes, clients]. */
export type WeekPoint = [string, number, number, number, number];

/**
 * Weekly series for a creative made of several ads (one video, several ads): the ads are added up.
 * `adIds` are the internal ad ids (for the Meta rows), `metaAdIds` the Meta ids (for the GHL leads).
 */
export function creativeWeeks(input: { adIds: string[]; metaAdIds: string[]; daily: DailyRow[]; leads: LeadRow[] }): WeekPoint[] {
  const ads = new Set(input.adIds);
  const metas = new Set(input.metaAdIds);
  const weeks = new Map<string, WeekPoint>();
  const at = (w: string) => {
    let p = weeks.get(w);
    if (!p) {
      p = [w, 0, 0, 0, 0];
      weeks.set(w, p);
    }
    return p;
  };
  for (const r of input.daily) {
    if (!ads.has(r.ad_id)) continue;
    const p = at(mondayOf(r.date));
    p[1] += Number(r.spend ?? 0);
    p[2] += Number(r.leads ?? 0);
  }
  for (const l of input.leads) {
    if (!l.meta_ad_id || !metas.has(l.meta_ad_id)) continue;
    const w = mondayOf(l.lead_date);
    if (!weeks.has(w)) continue; // a lead in a week without Meta rows: no basis to compare, left out
    const p = at(w);
    if (l.reached_intake) p[3] += 1;
    if (l.stage === "klant") p[4] += 1;
  }
  return [...weeks.values()]
    .filter((p) => p[1] > 0 || p[2] > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map((p) => [p[0], Math.round(p[1] * 100) / 100, p[2], p[3], p[4]]);
}
