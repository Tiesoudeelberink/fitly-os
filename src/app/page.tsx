import { CheckCircle2, CircleDashed } from "lucide-react";
import { Panel, PageHeader, StatusDot } from "@/components/ui";
import { connection } from "next/server";
import { getConnections } from "@/lib/connections";

const PHASE_ONE = [
  { name: "Fundament: datamodel, rollen en inloggen", done: true },
  { name: "Huisstijl en app-shell", done: true },
  { name: "Klantprofielen (actief, gepauzeerd, gestopt)", done: true },
  { name: "Performance Archive: import CSV, Sheets en PDF-snapshots", done: true },
  { name: "Kennisbank: scripts, creatives, campagnes, funnels, learnings", done: true },
  { name: "Datakwaliteit per klant", done: true },
  { name: "Eigen Meta- en GHL-koppeling van de app getest (Balans, Momentum)", done: false },
];

export default async function StatusPage() {
  // Read the configuration per request, not at build time.
  await connection();
  const connections = getConnections();
  const ready = connections.filter((c) => c.configured).length;
  return (
    <>
      <PageHeader
        title="Systeemstatus"
        description="Fase 1 – Foundation & Performance Archive. Welke koppelingen er zijn en wat al gebouwd is."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Koppelingen"
          description={`${ready} van ${connections.length} ingesteld. Alleen gecontroleerd of de configuratie aanwezig is.`}
        >
          <ul className="divide-y divide-border">
            {connections.map((c) => (
              <li key={c.key} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <span className="pt-1.5">
                  <StatusDot tone={c.configured ? "good" : "warn"} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {c.name}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {c.configured ? "ingesteld" : "nog niet ingesteld"}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">{c.purpose}</p>
                  {c.configured ? null : (
                    <p className="mt-1 text-xs">{c.nextStep}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Voortgang fase 1" description="Onderdelen uit het bouwplan">
          <ul className="space-y-2.5">
            {PHASE_ONE.map((p) => (
              <li key={p.name} className="flex items-start gap-2.5 text-sm">
                {p.done ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" aria-hidden />
                ) : (
                  <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className={p.done ? "" : "text-muted-foreground"}>{p.name}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
