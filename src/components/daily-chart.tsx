/** Daily spend (bars) with Meta leads (dots). Server-rendered SVG, no client JS. */
export function DailyChart({
  days,
}: {
  days: { date: string; spend: number; leads: number }[];
}) {
  if (days.length === 0) return null;
  const W = 900, H = 180, padL = 44, padB = 22, padT = 10;
  const maxSpend = Math.max(1, ...days.map((d) => d.spend));
  const maxLeads = Math.max(1, ...days.map((d) => d.leads));
  const step = (W - padL) / days.length;
  const bw = Math.max(1, step * 0.7);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / maxSpend);
  const yl = (v: number) => padT + (H - padT - padB) * (1 - v / maxLeads);
  const ticks = [0, maxSpend / 2, maxSpend];
  const labelEvery = Math.ceil(days.length / 8);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" role="img" aria-label="Spend en Meta-leads per dag">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity={0.08} />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" fontSize={10} fill="currentColor" fillOpacity={0.5}>
              €{Math.round(t)}
            </text>
          </g>
        ))}
        {days.map((d, i) => (
          <g key={d.date}>
            <rect x={padL + i * step + (step - bw) / 2} y={y(d.spend)} width={bw} height={Math.max(0, H - padB - y(d.spend))} rx={1.5} fill="#2a2a2e">
              <title>{`${d.date}: €${d.spend.toFixed(2)} · ${d.leads} leads`}</title>
            </rect>
            {d.leads > 0 ? <circle cx={padL + i * step + step / 2} cy={yl(d.leads)} r={3} fill="#FED600" stroke="#0b0b0c" strokeWidth={1} /> : null}
            {i % labelEvery === 0 ? (
              <text x={padL + i * step + step / 2} y={H - 6} textAnchor="middle" fontSize={10} fill="currentColor" fillOpacity={0.5}>
                {Number(d.date.slice(8))}-{Number(d.date.slice(5, 7))}
              </text>
            ) : null}
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 flex gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-sm bg-[#2a2a2e]" /> Spend per dag</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-full border border-black bg-brand" /> Meta-leads (max {maxLeads} per dag)</span>
      </figcaption>
    </figure>
  );
}
