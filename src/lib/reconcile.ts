/** Pure check that per-ad Meta rows add up to the account totals (used by the sync, tested). */

export type AccountDay = { date: string; spend: number; impressions: number; leads: number };
type Row = { date: string; spend: number | null; leads: number | null };

/**
 * Compares per-ad daily rows with the account totals. Returns the days that do not add up
 * (more than 5 cent spend, or any difference in leads), so incomplete data is never stored.
 */
export function reconcile(rows: Row[], account: AccountDay[]): string[] {
  const sum = new Map<string, { spend: number; leads: number }>();
  for (const r of rows) {
    const d = sum.get(r.date) ?? { spend: 0, leads: 0 };
    d.spend += r.spend ?? 0;
    d.leads += r.leads ?? 0;
    sum.set(r.date, d);
  }
  const off: string[] = [];
  for (const a of account) {
    const d = sum.get(a.date) ?? { spend: 0, leads: 0 };
    if (Math.abs(d.spend - a.spend) > 0.05 || d.leads !== a.leads) {
      off.push(`${a.date}: advertenties €${d.spend.toFixed(2)}/${d.leads} leads, account €${a.spend.toFixed(2)}/${a.leads} leads`);
    }
  }
  return off;
}
