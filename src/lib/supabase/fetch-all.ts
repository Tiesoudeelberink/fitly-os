import "server-only";

/**
 * Reads every row of a query in pages of 1000 (the API maximum per response), so lists and counts
 * are never silently cut off. `page(from, to)` must return the query with `.range(from, to)` applied
 * and a stable order.
 */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
    if (from > 200_000) throw new Error("Meer dan 200.000 rijen: query te groot");
  }
}
