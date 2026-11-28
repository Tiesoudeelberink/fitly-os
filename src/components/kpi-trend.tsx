"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type TrendPoint = { week: string; spend: number | null; metaLeads: number | null; cpl: number | null; ghlLeads: number | null; intakes: number | null; clients: number | null };

const METRICS = {
  cpl: { label: "CPL", money: true },
  spend: { label: "Spend", money: true },
  metaLeads: { label: "Leads", money: false },
  intakes: { label: "Intakes", money: false },
  clients: { label: "Klanten", money: false },
} as const;
type Metric = keyof typeof METRICS;

const fmt = (v: number | null, money: boolean) =>
  v === null ? "onbekend" : money ? `€${v.toLocaleString("nl-NL", { minimumFractionDigits: v < 100 ? 2 : 0, maximumFractionDigits: v < 100 ? 2 : 0 })}` : v.toLocaleString("nl-NL");

/** One compact weekly trend; the KPI is chosen with the tabs. Unknown weeks leave a gap, never 0. */
export function KpiTrend({ points }: { points: TrendPoint[] }) {
  const [metric, setMetric] = useState<Metric>("cpl");
  const { money, label } = METRICS[metric];
  const values = points.map((p) => p[metric]);
  const known = values.filter((v): v is number => v !== null);
  const max = known.length ? Math.max(...known) * 1.15 : 1;
  const W = 520, H = 150, left = 44, bottom = 22, top = 10;
  const step = points.length > 1 ? (W - left - 8) / (points.length - 1) : 0;
  const x = (i: number) => left + i * step;
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const ticks = [0, max / 2, max].map((t) => (money ? Math.round(t) : Math.round(t)));
  const path = values
    .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
    .reduce<string[][]>((acc, pt) => {
      if (pt === null) acc.push([]);
      else acc[acc.length - 1].push(pt);
      return acc;
    }, [[]])
    .filter((seg) => seg.length > 0)
    .map((seg) => `M${seg.join("L")}`)
    .join(" ");
  const last = [...values].reverse().find((v) => v !== null) ?? null;
  const label2 = (w: string) => `${Number(w.slice(8))}-${Number(w.slice(5, 7))}`;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1" role="tablist" aria-label="Kies KPI">
        {(Object.keys(METRICS) as Metric[]).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={metric === m}
            onClick={() => setMetric(m)}
            className={cn("rounded-md px-2 py-0.5 text-xs", metric === m ? "bg-ai text-white" : "text-muted-foreground hover:bg-muted")}
          >
            {METRICS[m].label}
          </button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">laatste week: <span className="font-semibold text-foreground">{fmt(last, money)}</span></span>
      </div>
      {known.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{label}: geen data in deze periode</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[150px] w-full" role="img" aria-label={`${label} per week`}>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={left} x2={W - 4} y1={y(t)} y2={y(t)} className="stroke-border" strokeWidth="1" />
              <text x={left - 6} y={y(t) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">{money ? `€${t}` : t}</text>
            </g>
          ))}
          {values.map((v, i) =>
            v === null ? null : (
              <rect key={i} x={x(i) - Math.min(14, step / 3)} width={Math.min(28, (step * 2) / 3) || 20} y={y(v)} height={H - bottom - y(v)} rx="3" className="fill-ai/15" />
            ),
          )}
          <path d={path} fill="none" className="stroke-ai" strokeWidth="2" />
          {values.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r="3" className="fill-card stroke-ai" strokeWidth="2"><title>{`${label2(points[i].week)}: ${fmt(v, money)}`}</title></circle>))}
          {points.map((p, i) => (points.length <= 8 || i % Math.ceil(points.length / 8) === 0 ? (
            <text key={p.week} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">{label2(p.week)}</text>
          ) : null))}
        </svg>
      )}
      <p className="text-[11px] text-muted-foreground">Per week (maandag). Spend en leads uit Meta; intakes en klanten in het cohort van de leadweek.</p>
    </div>
  );
}
