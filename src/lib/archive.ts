/** Metrics a historical report snapshot can hold. A missing key means unknown, never 0. */
export const METRICS = [
  { key: "spend", label: "Spend", money: true },
  { key: "impressions", label: "Impressies", money: false },
  { key: "clicks", label: "Klikken", money: false },
  { key: "meta_leads", label: "Leads (Meta)", money: false },
  { key: "leads", label: "Leads (GHL)", money: false },
  { key: "intakes", label: "Intakes", money: false },
  { key: "shows", label: "Shows", money: false },
  { key: "clients", label: "Klanten", money: false },
  { key: "revenue", label: "Omzet (dealwaarde)", money: true },
] as const;
export type MetricKey = (typeof METRICS)[number]["key"];
export type Metrics = Partial<Record<MetricKey, number>>;

export const SOURCE_LABEL: Record<string, string> = {
  performance_report_pdf: "Performance Report (PDF)",
  csv: "CSV / Google Sheet",
  softr_prototype_meta: "Meta API via prototype-app",
  meta_api: "Meta API (eenmalig opgehaald)",
};

/**
 * Parses a number as people type it in Dutch or English sheets: "€ 1.234,56", "1,234.56",
 * "12%". Returns null for empty or unreadable input, so it stays unknown.
 */
export function parseNumber(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim().replace(/[€\s%]/g, "");
  if (s === "" || s === "-" || /^n\/?b$/i.test(s)) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else if (lastDot > lastComma && lastComma !== -1) s = s.replace(/,/g, "");
  else if (lastComma === -1 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Accepts 2026-11, 2026-11-01, 1-11-2026, 01/11/2026 or "nov 2026"; returns the period it covers. */
export function parsePeriod(raw: string): { start: string; end: string } | null {
  const s = raw.trim().toLowerCase();
  const pad = (n: number) => String(n).padStart(2, "0");
  const monthEnd = (y: number, m: number) => `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
  let m = s.match(/^(\d{4})-(\d{1,2})$/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]);
    if (mo >= 1 && mo <= 12) return { start: `${y}-${pad(mo)}-01`, end: monthEnd(y, mo) };
  }
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const d = `${m[1]}-${pad(Number(m[2]))}-${pad(Number(m[3]))}`;
    return { start: d, end: d };
  }
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const d = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
    return { start: d, end: d };
  }
  const names = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  const alt: Record<string, number> = { mar: 3, may: 5, oct: 10 };
  m = s.match(/^([a-z]+)\.?\s+(\d{4})$/);
  if (m) {
    const key = m[1].slice(0, 3);
    const mo = names.indexOf(key) + 1 || alt[key] || 0;
    const y = Number(m[2]);
    if (mo) return { start: `${y}-${pad(mo)}-01`, end: monthEnd(y, mo) };
  }
  return null;
}

/** Minimal CSV parser (quotes, commas or semicolons). */
export function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : firstLine.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export function overlaps(a: { start: string; end: string }, b: { start: string; end: string }): boolean {
  return a.start <= b.end && b.start <= a.end;
}
