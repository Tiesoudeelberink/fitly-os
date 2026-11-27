import Link from "next/link";
import { Upload } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { METRICS, SOURCE_LABEL, type MetricKey, type Metrics } from "@/lib/archive";
import { formatDate } from "@/lib/clients";
import { cn, formatCount, formatEuro } from "@/lib/utils";

type Snapshot = {
  id: string;
  period_start: string;
  period_end: string;
  source: string;
  file_path: string | null;
  metrics: Metrics;
  confirmed_at: string | null;
};

const fmt = (key: MetricKey, v: number | undefined) => {
  const money = METRICS.find((m) => m.key === key)?.money;
  return money ? formatEuro(v) : formatCount(v);
};

/** Derived ratios, only when both parts are known. */
function ratio(m: Metrics, top: MetricKey, bottom: MetricKey): number | null {
  const a = m[top];
  const b = m[bottom];
  return a === undefined || b === undefined || b === 0 ? null : a / b;
}

export default async function ArchivePage({ searchParams }: PageProps<"/archief">) {
  const viewer = await requireViewer();
  const params = await searchParams;
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").order("name");
  const list = clients ?? [];
  const chosen = list.find((c) => c.slug === params.klant) ?? list[0] ?? null;

  const { data } = chosen
    ? await supabase
        .from("report_snapshots")
        .select("id, period_start, period_end, source, file_path, metrics, confirmed_at")
        .eq("client_id", chosen.id)
        .order("period_start")
    : { data: [] };
  const snapshots = (data ?? []) as Snapshot[];
  // Only show metric columns that at least one period knows.
  const shown = METRICS.filter((m) => snapshots.some((s) => s.metrics[m.key] !== undefined));
  const totals = Object.fromEntries(
    shown.map((m) => {
      const known = snapshots.filter((s) => s.metrics[m.key] !== undefined);
      return [m.key, { sum: known.reduce((t, s) => t + (s.metrics[m.key] ?? 0), 0), missing: snapshots.length - known.length }];
    }),
  ) as Record<MetricKey, { sum: number; missing: number }>;
  const totalMetrics = Object.fromEntries(
    shown.filter((m) => totals[m.key].missing === 0).map((m) => [m.key, totals[m.key].sum]),
  ) as Metrics;

  return (
    <>
      <PageHeader
        title="Performance Archive"
        description="Historische resultaten per klant, per periode, met de bron van elk cijfer. Lege cellen zijn onbekend, niet nul."
      >
        {viewer.role === "manager" ? (
          <Link
            href={`/archief/import${chosen ? `?klant=${chosen.slug}` : ""}`}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground hover:brightness-95"
          >
            <Upload className="size-4" aria-hidden /> Importeren
          </Link>
        ) : null}
      </PageHeader>

      {list.length === 0 ? (
        <EmptyState title="Nog geen klanten" reason="Voeg eerst klanten toe; het archief hoort bij een klant." />
      ) : (
        <>
          <nav className="mb-4 flex flex-wrap gap-1" aria-label="Kies klant">
            {list.map((c) => (
              <Link
                key={c.id}
                href={`/archief?klant=${c.slug}`}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm",
                  chosen?.id === c.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
                )}
              >
                {c.name}
              </Link>
            ))}
          </nav>

          {snapshots.length === 0 ? (
            <EmptyState
              title={`Nog geen historie voor ${chosen?.name}`}
              reason="Importeer een Performance Report (PDF) of een CSV/Google Sheet met cijfers per periode."
            />
          ) : (
            <>
              <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {(["spend", "meta_leads", "clients", "revenue"] as const)
                  .filter((k) => totals[k])
                  .map((k) => (
                    <Card key={k} className="p-5">
                      <p className="text-sm text-muted-foreground">{METRICS.find((m) => m.key === k)?.label} (totaal)</p>
                      <p className="mt-2 text-2xl font-semibold tabular-nums">{fmt(k, totals[k].sum)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {totals[k].missing === 0
                          ? `${snapshots.length} periodes`
                          : `${totals[k].missing} van ${snapshots.length} periodes onbekend: totaal is onvolledig`}
                      </p>
                    </Card>
                  ))}
              </div>
              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-medium">Periode</th>
                      {shown.map((m) => (
                        <th key={m.key} className="px-4 py-3 text-right font-medium">{m.label}</th>
                      ))}
                      <th className="px-4 py-3 text-right font-medium">CPL</th>
                      <th className="px-4 py-3 text-right font-medium">Kosten/klant</th>
                      <th className="px-4 py-3 font-medium">Bron</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {snapshots.map((s) => {
                      const cpl = ratio(s.metrics, "spend", "meta_leads");
                      const cpk = ratio(s.metrics, "spend", "clients");
                      return (
                        <tr key={s.id}>
                          <td className="whitespace-nowrap px-4 py-3">
                            {formatDate(s.period_start)} – {formatDate(s.period_end)}
                          </td>
                          {shown.map((m) => (
                            <td key={m.key} className="px-4 py-3 text-right tabular-nums">
                              {s.metrics[m.key] === undefined ? (
                                <span className="text-muted-foreground">N/B</span>
                              ) : (
                                fmt(m.key, s.metrics[m.key])
                              )}
                            </td>
                          ))}
                          <td className="px-4 py-3 text-right tabular-nums">{cpl === null ? "N/B" : formatEuro(cpl)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{cpk === null ? "N/B" : formatEuro(cpk)}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {SOURCE_LABEL[s.source] ?? s.source}
                            {s.file_path ? (
                              <>
                                {" · "}
                                <a href={`/archief/bestand/${s.id}`} className="underline" target="_blank" rel="noreferrer">
                                  PDF
                                </a>
                              </>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t border-border font-medium">
                    <tr>
                      <td className="px-4 py-3">Totaal</td>
                      {shown.map((m) => (
                        <td key={m.key} className="px-4 py-3 text-right tabular-nums">
                          {totals[m.key].missing === 0 ? fmt(m.key, totals[m.key].sum) : <span className="text-muted-foreground">onvolledig</span>}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right tabular-nums">
                        {ratio(totalMetrics, "spend", "meta_leads") === null ? "N/B" : formatEuro(ratio(totalMetrics, "spend", "meta_leads"))}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {ratio(totalMetrics, "spend", "clients") === null ? "N/B" : formatEuro(ratio(totalMetrics, "spend", "clients"))}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </Card>
              <p className="mt-2 text-xs text-muted-foreground">
                Historische cijfers staan los van live data. Per klant en periode telt één bron, zodat niets dubbel meetelt.
              </p>
            </>
          )}
        </>
      )}
    </>
  );
}
