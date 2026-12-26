import Link from "next/link";
import { Clapperboard } from "lucide-react";

/**
 * Content progress in Weekly: the content advice and the tested creatives of the collaboration, from the
 * client document (lib/content-intel). Test plans and scripts follow with Content & Scripts.
 */
export type Pulse = {
  advice: { kind: string; nextAction: string } | null;
  live: number;
  tested: number;
  winners: number;
  toEvaluate: number;
} | null;

export function ContentPulse({ slug, pulse }: { slug: string; pulse: Pulse }) {
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4">
      <header className="mb-3 flex items-center gap-2">
        <Clapperboard className="size-4 shrink-0 text-ai" />
        <h2 className="truncate text-[15px] font-semibold">Content &amp; tests</h2>
        <Link href={`/content-scripts/${slug}?tab=testplan`} className="ml-auto shrink-0 text-xs text-muted-foreground hover:underline">
          Testplan
        </Link>
      </header>
      {!pulse ? (
        <p className="text-sm text-muted-foreground">Nog geen contentgegevens voor deze klant.</p>
      ) : (
        <div className="space-y-2 text-sm">
          {pulse.advice ? (
            <p>
              <span className="font-semibold">{pulse.advice.kind}</span>
              <span className="text-muted-foreground"> · {pulse.advice.nextAction}</span>
            </p>
          ) : null}
          <div className="grid grid-cols-4 gap-1 text-center text-xs">
            {([
              ["Getest", pulse.tested],
              ["Live", pulse.live],
              ["Winnaars", pulse.winners],
              ["Te vroeg", pulse.toEvaluate],
            ] as const).map(([l, v]) => (
              <div key={l} className="rounded-lg bg-unknown-soft py-1">
                <p className="text-base font-semibold tabular-nums">{v}</p>
                <p className="text-[10px] text-muted-foreground">{l}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
