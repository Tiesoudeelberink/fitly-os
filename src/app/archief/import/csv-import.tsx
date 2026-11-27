"use client";

import { useMemo, useState, useTransition } from "react";
import { Button, Field, Select } from "@/components/form";
import { METRICS, parseCsv, parseNumber, parsePeriod, type MetricKey, type Metrics } from "@/lib/archive";
import { formatCount, formatEuro } from "@/lib/utils";
import { importCsvAction, type ImportResult } from "../actions";

type ClientOption = { id: string; name: string };
type Parsed = { line: number; start?: string; end?: string; metrics: Metrics; problem?: string };

/** Guess which column holds which metric from its header. */
function guess(header: string): MetricKey | "period" | "" {
  const h = header.toLowerCase();
  if (/(maand|periode|month|period|datum|date)/.test(h)) return "period";
  if (/(spend|besteed|uitgave|kosten advert|ad spend|bedrag)/.test(h)) return "spend";
  if (/(impress|vertoning)/.test(h)) return "impressions";
  if (/(klik|click)/.test(h)) return "clicks";
  if (/(meta.?lead|lead.*meta|formulier)/.test(h)) return "meta_leads";
  if (/(intake|afspra)/.test(h)) return "intakes";
  if (/show/.test(h)) return "shows";
  if (/(omzet|revenue|dealwaarde|deal value)/.test(h)) return "revenue";
  if (/(klant|client|sale)/.test(h)) return "clients";
  if (/lead/.test(h)) return "leads";
  return "";
}

export function CsvImport({ clients, defaultClientId }: { clients: ClientOption[]; defaultClientId?: string }) {
  const [clientId, setClientId] = useState(defaultClientId ?? clients[0]?.id ?? "");
  const [fileName, setFileName] = useState("");
  const [table, setTable] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<(MetricKey | "period" | "")[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  const header = table[0] ?? [];
  const body = table.slice(1);
  const periodCol = mapping.indexOf("period");

  const parsed: Parsed[] = useMemo(() => {
    if (periodCol === -1) return [];
    return body.map((row, i) => {
      const period = parsePeriod(row[periodCol] ?? "");
      const metrics: Metrics = {};
      mapping.forEach((m, col) => {
        if (m === "" || m === "period") return;
        const n = parseNumber(row[col]);
        if (n !== null) metrics[m] = n;
      });
      if (!period) return { line: i + 2, metrics, problem: `Periode "${row[periodCol] ?? ""}" niet herkend` };
      if (Object.keys(metrics).length === 0) return { line: i + 2, metrics, start: period.start, end: period.end, problem: "Geen cijfers" };
      return { line: i + 2, metrics, start: period.start, end: period.end };
    });
  }, [body, mapping, periodCol]);
  const valid = parsed.filter((p) => !p.problem);
  const dupesInFile = valid.length - new Set(valid.map((p) => `${p.start}|${p.end}`)).size;
  const mapped = mapping.filter((m) => m !== "" && m !== "period") as MetricKey[];

  async function onFile(file: File | undefined) {
    setResult(null);
    if (!file) return;
    const rows = parseCsv(await file.text());
    setFileName(file.name);
    setTable(rows);
    const guesses = (rows[0] ?? []).map(guess);
    // Each metric maps to one column at most: keep the first guess.
    const used = new Set<string>();
    setMapping(guesses.map((g) => (g && !used.has(g) ? (used.add(g), g) : "")));
  }

  function submit() {
    start(async () => {
      const rows = valid.map((p) => ({ start: p.start!, end: p.end!, metrics: p.metrics }));
      setResult(await importCsvAction({ clientId, fileName, rows }));
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Klant" htmlFor="csv-client">
          <Select id="csv-client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Bestand" hint="CSV, of een Google Sheet via Bestand → Downloaden → CSV. Eén rij per periode." htmlFor="csv-file">
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv,.tsv"
            onChange={(e) => onFile(e.target.files?.[0])}
            className="block w-full text-sm file:mr-3 file:h-9 file:rounded-md file:border-0 file:bg-muted file:px-3 file:text-sm"
          />
        </Field>
      </div>

      {header.length > 0 ? (
        <>
          <div>
            <p className="mb-2 text-sm font-medium">Kolommen koppelen</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {header.map((h, col) => (
                <Field key={col} label={h || `Kolom ${col + 1}`} htmlFor={`map-${col}`}>
                  <Select
                    id={`map-${col}`}
                    value={mapping[col] ?? ""}
                    onChange={(e) => {
                      const next = [...mapping];
                      const value = e.target.value as MetricKey | "period" | "";
                      // A target can only be used once.
                      next.forEach((m, i) => { if (value && m === value) next[i] = ""; });
                      next[col] = value;
                      setMapping(next);
                    }}
                  >
                    <option value="">Niet importeren</option>
                    <option value="period">Periode (maand of datum)</option>
                    {METRICS.map((m) => (
                      <option key={m.key} value={m.key}>{m.label}</option>
                    ))}
                  </Select>
                </Field>
              ))}
            </div>
          </div>

          {periodCol === -1 ? (
            <p className="text-sm text-warn">Koppel eerst een kolom aan &ldquo;Periode&rdquo;.</p>
          ) : (
            <div>
              <p className="mb-2 text-sm font-medium">
                Voorbeeld: {valid.length} van {parsed.length} rijen klaar om te importeren
                {dupesInFile > 0 ? ` · ${dupesInFile} dubbele periode(s) in het bestand worden overgeslagen` : ""}
              </p>
              <div className="max-h-96 overflow-auto rounded-lg border border-border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Rij</th>
                      <th className="px-3 py-2 font-medium">Periode</th>
                      {mapped.map((k) => (
                        <th key={k} className="px-3 py-2 text-right font-medium">{METRICS.find((m) => m.key === k)?.label}</th>
                      ))}
                      <th className="px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {parsed.map((p) => (
                      <tr key={p.line} className={p.problem ? "text-muted-foreground" : ""}>
                        <td className="px-3 py-2 tabular-nums">{p.line}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{p.start ? `${p.start} – ${p.end}` : "?"}</td>
                        {mapped.map((k) => {
                          const v = p.metrics[k];
                          const money = METRICS.find((m) => m.key === k)?.money;
                          return (
                            <td key={k} className="px-3 py-2 text-right tabular-nums">
                              {v === undefined ? "N/B" : money ? formatEuro(v) : formatCount(v)}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-xs">{p.problem ? <span className="text-warn">{p.problem}</span> : "OK"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <Button type="button" disabled={pending || valid.length === 0 || !clientId} onClick={submit}>
            {pending ? "Importeren…" : `Importeer ${valid.length} periode(s)`}
          </Button>
        </>
      ) : null}

      {result ? (
        result.error ? (
          <p className="text-sm text-bad">{result.error}</p>
        ) : (
          <div className="rounded-lg border border-border p-4 text-sm">
            <p className="font-medium text-good">{result.imported} periode(s) geïmporteerd.</p>
            {result.duplicates ? <p>{result.duplicates} stonden er al en zijn overgeslagen.</p> : null}
            {result.conflicts?.length ? (
              <p className="text-warn">
                Overgeslagen omdat er al data uit een andere bron is (anders dubbel geteld): {result.conflicts.join(", ")}
              </p>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}
