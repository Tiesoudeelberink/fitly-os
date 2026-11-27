import Link from "next/link";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { aiConfigured } from "@/lib/ai";
import { getClientRisks } from "@/lib/risk-data";
import { syncLabel } from "@/lib/performance";
import { cn } from "@/lib/utils";

const LEVEL = {
  hoog: { label: "Hoog risico", className: "bg-bad/15 text-bad" },
  middel: { label: "Let op", className: "bg-warn/15 text-warn" },
  laag: { label: "Laag", className: "bg-muted text-muted-foreground" },
  geen: { label: "Geen signalen", className: "bg-good/15 text-good" },
} as const;
const KIND = { behoud: "Behoud", performance: "Performance", operatie: "Operatie" } as const;

export default async function RiskPage() {
  await requireViewer();
  const risks = await getClientRisks();
  const ai = aiConfigured();
  const count = (l: keyof typeof LEVEL) => risks.filter((r) => r.risk.level === l).length;

  return (
    <>
      <PageHeader
        title="Risicosignalen"
        description="Welke klanten dreigen weg te gaan of slechter te presteren, met de reden erbij. Regels: contract en verlenging, tevredenheid, klantupdates, taken over de deadline, en Meta-leads en CPL van de laatste 30 dagen t.o.v. de 30 dagen ervoor (alleen boven de testdrempel). Kosten per klant worden niet zo vergeleken: recente leads hebben nog minder tijd gehad om klant te worden."
      />
      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        {(Object.keys(LEVEL) as (keyof typeof LEVEL)[]).map((l) => (
          <span key={l} className={cn("rounded-md px-2.5 py-1 font-medium", LEVEL[l].className)}>{LEVEL[l].label}: {count(l)}</span>
        ))}
      </div>
      {risks.length ? (
        <div className="space-y-3">
          {risks.map(({ summary: s, risk }) => (
            <Card key={s.client.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/klanten/${s.client.slug}`} className="font-semibold hover:underline">{s.client.name}</Link>
                  <p className="text-xs text-muted-foreground">Meta: {syncLabel(s.metaSync)} · GHL: {syncLabel(s.ghlSync)}</p>
                </div>
                <div className="flex items-center gap-3">
                  {ai && risk.score >= 3 ? (
                    <Link href={`/ai?klant=${s.client.id}&soort=${risk.reasons[0]?.kind === "behoud" ? "verlengingsplan" : "account_analyse"}`} className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                      {risk.reasons[0]?.kind === "behoud" ? "Verlengingsplan met Fitly AI" : "Analyse met Fitly AI"}
                    </Link>
                  ) : null}
                  <span className={cn("rounded-md px-2 py-0.5 text-xs font-medium", LEVEL[risk.level].className)}>{LEVEL[risk.level].label}{risk.score ? ` · ${risk.score}` : ""}</span>
                </div>
              </div>
              {risk.reasons.length ? (
                <ul className="mt-3 space-y-1 text-sm">
                  {risk.reasons.map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-28 shrink-0 whitespace-nowrap text-xs leading-5 text-muted-foreground">{KIND[r.kind]} +{r.points}</span>
                      <span>{r.text}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {risk.gaps.length ? <p className="mt-2 text-xs text-muted-foreground">Onbekend: {risk.gaps.join(" ")}</p> : null}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState title="Geen klanten" reason="Er zijn geen actieve, onboarding- of gepauzeerde klanten die je mag zien." />
      )}
      <p className="mt-6 text-xs text-muted-foreground">
        Score: hoog vanaf 5 punten, let op vanaf 3. Ontbrekende data geeft geen punten maar staat als onbekend vermeld: een klant zonder data is niet veilig, alleen onbekend.
        Klanten tellen bij de periode van hun lead; leads van de laatste weken kunnen nog klant worden.
      </p>
    </>
  );
}
