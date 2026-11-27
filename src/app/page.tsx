import { aiConfigured } from "@/lib/ai";
import { CheckCircle2, CircleDashed } from "lucide-react";
import { Card, Panel, PageHeader, StatusDot } from "@/components/ui";
import { SyncControls } from "@/components/sync-controls";
import { getConnections } from "@/lib/connections";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { syncConfigured } from "@/lib/sync";
import { formatDate } from "@/lib/clients";

/** What has been built, per phase of the roadmap. Only finished, working parts are ticked. */
const PHASES: { title: string; items: { name: string; done: boolean }[] }[] = [
  {
    title: "Fase 1 – Foundation & Performance Archive",
    items: [
      { name: "Datamodel, rollen, inloggen en huisstijl", done: true },
      { name: "Klantprofielen (actief, gepauzeerd, gestopt)", done: true },
      { name: "Performance Archive: CSV- en PDF-import, snapshots", done: true },
      { name: "Kennisbank: creatives, scripts, funnels, learnings", done: true },
      { name: "Datakwaliteit per klant", done: true },
      { name: "Meta- en GHL-koppeling voorbereid en testbaar", done: true },
    ],
  },
  {
    title: "Fase 2 – Live Media Buyer Command Center",
    items: [
      { name: "Command Center voor alle actieve klanten", done: true },
      { name: "Periodes: vandaag, 7, 14, 30 dagen, lifetime, eigen", done: true },
      { name: "Advertenties actief vs. uitgeschakeld, met GHL-resultaat per ad", done: true },
      { name: "Signalen: budget, tracking, contract, geen spend, creative-moeheid", done: true },
      { name: "Advies per advertentie (behouden, monitoren, opschalen, onderzoeken, pauzeren)", done: true },
      { name: "Dagelijkse automatische sync (klaar; start zodra de sleutels in Vercel staan)", done: false },
    ],
  },
  {
    title: "Fase 3 – Daily Operations & Client Management",
    items: [
      { name: "Vandaag: signalen, taken, updates, contracten en filmdagen", done: true },
      { name: "Taken met deadlines, prioriteit en toewijzing", done: true },
      { name: "Week- en maandupdates, kopieerbaar voor WhatsApp", done: true },
      { name: "Media Buyer Activity Log en Campaign Change Log", done: true },
      { name: "Resultaatgarantie, contracten, verlengingen en tevredenheid", done: true },
      { name: "Sales- en funnelanalyse", done: true },
      { name: "Contentvoorraad, creative-moeheid en filmdagplanning", done: true },
      { name: "Klantroadmaps (3, 6, 12 maanden) en on-/offboarding", done: true },
      { name: "Team: uitnodigen, activiteit en evaluaties", done: true },
    ],
  },
  {
    title: "Fase 4 – Creative & Agency Intelligence",
    items: [
      { name: "Creative Library met beeld, tekst, Drive-link en resultaat tot klant", done: true },
      { name: "Hall of Fame en ranking op klanten, kosten per klant en dealwaarde", done: true },
      { name: "Analyse van boodschap, hook, vorm, CTA, bestemming en tags", done: true },
      { name: "Doelgroep- en plaatsinganalyse", done: true },
      { name: "Creative Battles met significantietoets", done: true },
      { name: "Script Testing Matrix (geschreven t/m getest)", done: true },
      { name: "Benchmarks per klanttype en eerste 3 maanden vs. daarna", done: true },
      { name: "Doorzoekbare Knowledge Hub", done: true },
      { name: "Formulieranalyse en AI-setterflows (nog geen databron)", done: false },
    ],
  },
  {
    title: "Fase 5 – Fitly AI & Automation",
    items: [
      { name: "Fitly AI: accountanalyse, creative-briefing, filmdag, verlengings- en salesplan, vrije vraag", done: true },
      { name: "Bewijsniveau per inzicht (bewezen, mogelijke verklaring, hypothese) en datagaten", done: true },
      { name: "AI-acties omzetten in taken en learnings (altijd door het team)", done: true },
      { name: "Risicosignalen per klant: behoud, performance en operatie", done: true },
      { name: "Beslissingsevaluatie: 14 dagen voor en na elke beslissing", done: true },
      { name: "Managementdashboard: teamcapaciteit en klanteconomie", done: true },
      { name: "Automatische conceptupdates elke maandag (nooit automatisch verstuurd)", done: true },
      { name: "Fitly AI actief (klaar; start zodra ANTHROPIC_API_KEY in Vercel staat)", done: aiConfigured() },
    ],
  },
];

export default async function StatusPage() {
  const viewer = await getViewer();
  const connections = getConnections();
  const ready = connections.filter((c) => c.configured).length;
  const can = syncConfigured();
  const supabase = await createClient();
  const { data: runs } = await supabase
    .from("sync_runs")
    .select("id, source, kind, status, started_at, finished_at, rows_written, range_start, range_end, error, note, clients(name)")
    .order("started_at", { ascending: false })
    .limit(15);
  return (
    <>
      <PageHeader
        title="Systeemstatus"
        description="Koppelingen, synchronisaties en wat er per fase gebouwd is."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Koppelingen"
          description={`${ready} van ${connections.length} ingesteld. Sleutels staan alleen op de server (Vercel), nooit in de app of de code.`}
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
                  {c.configured ? null : <p className="mt-1 text-xs">{c.nextStep}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Synchronisatie"
          description="Elke ochtend om 6:00 haalt FITLY OS de cijfers van de afgelopen 7 dagen (Meta, plus creatives, beelden, doelgroep en plaatsing) en een jaar aan GHL-leads op. Alleen lezen: er wordt niets gewijzigd in Meta of GHL."
        >
          {viewer?.role === "manager" && (can.meta || can.ghl) ? (
            <SyncControls />
          ) : (
            <p className="text-sm text-muted-foreground">
              {can.meta || can.ghl
                ? "Alleen managers kunnen handmatig synchroniseren."
                : "Zodra de Meta- en GHL-sleutels in Vercel staan, kun je hier de koppelingen testen en handmatig synchroniseren. Tot dan komen de cijfers uit de eenmalige import van 27-11-2026."}
            </p>
          )}
        </Panel>
      </div>

      <Card className="mt-4 overflow-x-auto">
        <div className="px-5 pt-5">
          <h2 className="text-sm font-semibold">Laatste synchronisaties</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Per klant en bron, met het datumbereik en het resultaat.</p>
        </div>
        <table className="mt-3 w-full min-w-[760px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-y border-border">
              <th className="px-5 py-2 font-medium">Klant</th>
              <th className="px-3 py-2 font-medium">Bron</th>
              <th className="px-3 py-2 font-medium">Soort</th>
              <th className="px-3 py-2 font-medium">Periode</th>
              <th className="px-3 py-2 font-medium">Tijdstip</th>
              <th className="px-3 py-2 text-right font-medium">Rijen</th>
              <th className="px-5 py-2 font-medium">Resultaat</th>
            </tr>
          </thead>
          <tbody>
            {(runs ?? []).map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0">
                <td className="px-5 py-2">{(r.clients as unknown as { name: string } | null)?.name ?? "—"}</td>
                <td className="px-3 py-2">{r.source === "meta" ? "Meta" : r.source === "meta_doelgroep" ? "Meta (doelgroep, plaatsing)" : "GHL"}</td>
                <td className="px-3 py-2 text-muted-foreground">{r.kind === "api" ? "Automatisch" : "Eenmalige import"}</td>
                <td className="px-3 py-2 text-muted-foreground">{r.range_start ? `${formatDate(r.range_start)} – ${formatDate(r.range_end)}` : "—"}</td>
                <td className="px-3 py-2 text-muted-foreground">{new Date(r.finished_at ?? r.started_at).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", dateStyle: "short", timeStyle: "short" })}</td>
                <td className="px-3 py-2 text-right tabular-nums">{r.rows_written ?? "—"}</td>
                <td className="px-5 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <StatusDot tone={r.status === "ok" ? "good" : r.status === "error" ? "bad" : "warn"} />
                    {r.status === "ok" ? "Gelukt" : r.status === "error" ? `Mislukt: ${r.error}` : "Bezig"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {PHASES.map((phase) => (
          <Panel key={phase.title} title={phase.title}>
            <ul className="space-y-2.5">
              {phase.items.map((p) => (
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
        ))}
      </div>
    </>
  );
}
