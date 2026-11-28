import { ratio } from "@/lib/kpi";
import { KpiTile, Panel } from "@/components/ui";
import { STAGE_LABEL, type Funnel } from "@/lib/funnel";
import { formatEuro } from "@/lib/utils";
import { confirmStageMappingsAction } from "@/app/klanten/actions";

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const pct = (a: number, b: number) => {
  const r = ratio(a, b);
  return r === null ? "N/B" : `${Math.round(r * 100)}%`;
};

export function FunnelPanel({ funnel, clientId, isManager }: { funnel: Funnel; clientId: string; isManager: boolean }) {
  if (!funnel) {
    return (
      <Panel title="Funnel uit GoHighLevel" description="Nog geen GHL-leads voor deze klant in FITLY OS.">
        <p className="text-sm text-muted-foreground">Klanten, intakes en dealwaarde verschijnen hier zodra GHL gekoppeld is.</p>
      </Panel>
    );
  }
  const t = funnel.total;
  const steps = [
    { label: "Leads", value: t.leads },
    { label: "Intake gepland", value: t.intakes },
    { label: "Show", value: t.shows },
    { label: "Klant", value: t.clients },
  ];
  const top = Math.max(1, t.leads);
  return (
    <Panel
      title="Funnel uit GoHighLevel"
      description={`Zonder persoonsgegevens. Bron: ${funnel.source}. Klanten tellen in de maand waarin de lead binnenkwam.`}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Nieuwe klanten" value={String(t.clients)} caption={`Lead → klant ${pct(t.clients, t.leads)}`} />
        <KpiTile label="Dealwaarde klanten" value={t.clients ? formatEuro(t.dealValue) : "–"} caption={t.clientsWithoutValue ? `${t.clientsWithoutValue} klant(en) zonder dealwaarde in GHL` : t.clients && t.dealValue !== null ? `Gem. ${formatEuro(t.dealValue / t.clients)} per klant` : undefined} />
        <KpiTile label="Kosten per klant" value={t.spend === null ? "N/B" : t.clients === 0 ? "geen klant" : formatEuro(t.spend / t.clients)} caption={t.spend === null ? "Spend niet voor elke maand bekend" : `Spend ${formatEuro(t.spend)}`} />
        <KpiTile label="Show-rate" value={pct(t.shows, t.shows + t.noShows)} caption={`${t.shows} shows, ${t.noShows} no-shows`} />
      </div>

      <ul className="mt-6 space-y-3">
        {steps.map((s, i) => (
          <li key={s.label}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{s.label}</span>
              <span className="tabular-nums">
                <strong>{s.value}</strong>
                {i > 0 ? <span className="ml-2 text-xs text-muted-foreground">{pct(s.value, steps[i - 1].value)} van vorige stap</span> : null}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-brand" style={{ width: `${(s.value / top) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-2 pr-4 font-medium">Maand (lead)</th>
              <th className="py-2 pr-4 text-right font-medium">Leads</th>
              <th className="py-2 pr-4 text-right font-medium">Intakes</th>
              <th className="py-2 pr-4 text-right font-medium">Klanten</th>
              <th className="py-2 pr-4 text-right font-medium">Lead → klant</th>
              <th className="py-2 pr-4 text-right font-medium">Spend</th>
              <th className="py-2 pr-4 text-right font-medium">Kosten/klant</th>
              <th className="py-2 text-right font-medium">Dealwaarde</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {funnel.months.map((m) => (
              <tr key={m.month}>
                <td className="py-2 pr-4">{monthLabel(m.month)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{m.leads}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{m.intakes}</td>
                <td className="py-2 pr-4 text-right font-medium tabular-nums">{m.clients}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{pct(m.clients, m.leads)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{formatEuro(m.spend)}</td>
                <td className="py-2 pr-4 text-right tabular-nums">{m.spend === null ? "N/B" : m.clients === 0 ? "–" : formatEuro(m.spend / m.clients)}</td>
                <td className="py-2 text-right tabular-nums">{m.clients === 0 ? "–" : formatEuro(m.dealValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {funnel.withAdId} van {t.leads} leads hebben een Meta-ad-ID. Recente maanden lopen nog: leads kunnen later alsnog klant worden. Intakes en shows: leads die die fase ooit bereikten.
      </p>

      <details className="mt-5 rounded-lg border border-border p-4">
        <summary className="cursor-pointer text-sm font-medium">Hoe GHL-fases zijn vertaald ({funnel.mappings.length})</summary>
        {funnel.mappings.every((m) => m.confirmed) ? (
          <p className="mt-2 text-xs text-good">Bevestigd.</p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">
            Automatisch vertaald op naam, nog niet bevestigd. Klopt een vertaling niet, laat het weten: dan rekenen alle cijfers opnieuw.
          </p>
        )}
        <table className="mt-3 w-full text-sm">
          <tbody className="divide-y divide-border">
            {funnel.mappings.map((m) => (
              <tr key={m.ghl_stage_name + m.stage}>
                <td className="py-1.5 pr-4">{m.ghl_stage_name}</td>
                <td className="py-1.5 text-muted-foreground">→ {STAGE_LABEL[m.stage] ?? m.stage}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {isManager && !funnel.mappings.every((m) => m.confirmed) ? (
          <form action={confirmStageMappingsAction} className="mt-3">
            <input type="hidden" name="client_id" value={clientId} />
            <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">
              Vertaling klopt, bevestigen
            </button>
          </form>
        ) : null}
      </details>
    </Panel>
  );
}
