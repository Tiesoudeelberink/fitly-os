import Link from "next/link";
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, CalendarClock, CheckCircle2, ChevronRight, CircleDot, Clapperboard,
  ExternalLink, Film, FlaskConical, Gauge, Layers, LineChart, ListChecks, Sparkles, Target, TrendingUp, Wand2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { BriefingItem, Bottleneck } from "@/lib/decision-engine";

/** Building blocks of the Master Client Dashboard. Server components; every value arrives formatted. */

export type Tone = "good" | "warn" | "bad" | "neutral" | "ai";

export function DCard({ title, icon: Icon, action, className, children }: { title: string; icon?: React.ComponentType<{ className?: string }>; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(16,16,20,0.04),0_4px_16px_rgba(16,16,20,0.04)]", className)}>
      <header className="mb-3 flex items-center gap-2">
        {Icon ? <Icon className="size-4 text-foreground" aria-hidden /> : null}
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {action ? <div className="ml-auto text-xs">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

export function Chip({ tone = "neutral", icon: Icon, children, title }: { tone?: Tone; icon?: React.ComponentType<{ className?: string }>; children: React.ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        tone === "neutral" && "border-border bg-card text-foreground",
        tone === "good" && "border-good/30 bg-good/10 text-good",
        tone === "warn" && "border-warn/40 bg-warn/10 text-[#9a6b00]",
        tone === "bad" && "border-bad bg-bad text-white",
        tone === "ai" && "border-ai/30 bg-ai-soft text-ai",
      )}
    >
      {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
      {children}
    </span>
  );
}

export function Bar({ value, tone = "good" }: { value: number | null; tone?: Tone }) {
  const w = value === null ? 0 : Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className={cn("h-full rounded-full", tone === "good" ? "bg-good" : tone === "warn" ? "bg-warn" : tone === "bad" ? "bg-bad" : "bg-ai")} style={{ width: `${w}%` }} />
    </div>
  );
}

export function Delta({ value, goodWhenDown = false }: { value: number | null; goodWhenDown?: boolean }) {
  if (value === null) return <span className="text-xs text-muted-foreground">vs vorige: onbekend</span>;
  const up = value > 0;
  const good = goodWhenDown ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold", good ? "bg-good/10 text-good" : "bg-bad/10 text-bad")}>
      <Icon className="size-3.5" aria-hidden />
      {`${up ? "+" : ""}${Math.round(value * 100)}%`}
    </span>
  );
}

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: React.ReactNode; tone?: Tone }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted/60 px-3 py-2.5">
      <p className="text-[11px] font-medium leading-tight text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 whitespace-nowrap text-lg font-semibold tabular-nums", (value === "onbekend" || value === "onvolledig") && "text-sm font-medium text-muted-foreground", tone === "bad" && "text-bad", tone === "good" && "text-good", tone === "warn" && "text-[#9a6b00]")}>{value}</p>
      {sub ? <div className="text-[11px] leading-tight text-muted-foreground">{sub}</div> : null}
    </div>
  );
}

export function Row({ label, value, strong }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("text-right tabular-nums", strong && "font-semibold")}>{value}</span>
    </div>
  );
}

const KIND_LABEL = { feit: "Feit", hypothese: "Hypothese", advies: "Advies" } as const;

export function Briefing({ items }: { items: BriefingItem[] }) {
  return (
    <ul className="space-y-2">
      {items.map((it, i) => (
        <li key={i} className="rounded-xl bg-ai-soft/70 px-3 py-2">
          <div className="flex items-start gap-2">
            <CircleDot className={cn("mt-0.5 size-3.5 shrink-0", it.tone === "bad" ? "text-bad" : it.tone === "warn" ? "text-warn" : it.tone === "good" ? "text-good" : "text-ai")} aria-hidden />
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug">
                <span className="mr-1.5 rounded bg-card px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ai">{KIND_LABEL[it.kind]}</span>
                {it.title}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{it.why}</p>
              {it.action ? <p className="mt-0.5 text-xs"><span className="font-medium">Actie:</span> {it.action}{it.evaluateOn ? <span className="text-muted-foreground"> · evalueren {it.evaluateOn.split("-").reverse().join("-")}</span> : null}</p> : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BottleneckBox({ b }: { b: Bottleneck }) {
  return (
    <div className={cn("flex min-h-28 flex-col items-center justify-center rounded-xl px-3 py-4 text-center",
      b.tone === "bad" ? "bg-bad/10" : b.tone === "warn" ? "bg-warn/10" : b.tone === "good" ? "bg-good/10" : "bg-muted")}>
      <p className={cn("text-lg font-semibold", b.tone === "bad" ? "text-bad" : b.tone === "warn" ? "text-[#9a6b00]" : b.tone === "good" ? "text-good" : "text-foreground")}>{b.label}</p>
      <p className="mt-1 text-xs text-muted-foreground">{b.detail}</p>
    </div>
  );
}

export function FunnelSteps({ steps }: { steps: { label: string; value: number | null }[] }) {
  return (
    <div className="flex">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <div
            key={s.label}
            className={cn("relative flex min-w-0 flex-1 flex-col items-center justify-center py-2 pl-3 pr-1 text-center", last ? "bg-ai text-white" : "bg-ai-soft", i === 0 && "rounded-l-lg", last && "rounded-r-lg")}
            style={{ clipPath: i === steps.length - 1 ? "polygon(0 0, 100% 0, 100% 100%, 0 100%, 8px 50%)" : i === 0 ? "polygon(0 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 0 100%)" : "polygon(0 0, calc(100% - 8px) 0, 100% 50%, calc(100% - 8px) 100%, 0 100%, 8px 50%)" }}
          >
            <span title={s.value === null ? "onbekend" : undefined} className={cn("text-base font-semibold tabular-nums", s.value === null && "text-sm font-medium text-muted-foreground")}>{s.value === null ? "N/B" : s.value.toLocaleString("nl-NL")}</span>
            <span className={cn("truncate text-[10px]", last ? "text-white/90" : "text-muted-foreground")}>{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function PanelLink({ href, icon: Icon, children }: { href: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <Link href={href} scroll={false} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted">
      <Icon className="size-3.5" aria-hidden /> {children}
    </Link>
  );
}

export const icons = {
  AlertTriangle, CalendarClock, CheckCircle2, ChevronRight, Clapperboard, ExternalLink, Film, FlaskConical, Gauge, Layers,
  LineChart, ListChecks, Sparkles, Target, TrendingUp, Wand2,
};
