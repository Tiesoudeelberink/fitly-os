import Link from "next/link";
import { cn } from "@/lib/utils";
import { PERIODS, type Period, type PeriodKey } from "@/lib/period";

/** Period tabs plus a custom date range. `base` is the page path, `extra` other query params to keep. */
export function PeriodFilter({ period, base, extra = "" }: { period: Period; base: string; extra?: string }) {
  const keys = Object.keys(PERIODS).filter((k) => k !== "eigen") as PeriodKey[];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <nav className="flex rounded-lg border border-border bg-card p-0.5">
        {keys.map((k) => (
          <Link
            key={k}
            href={`${base}?periode=${k}${extra}`}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm",
              period.key === k ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {PERIODS[k]}
          </Link>
        ))}
      </nav>
      <form action={base} className="flex items-center gap-1.5 text-sm">
        <input type="hidden" name="periode" value="eigen" />
        {extra
          .split("&")
          .filter(Boolean)
          .map((kv) => {
            const [k, v] = kv.split("=");
            return <input key={k} type="hidden" name={k} value={decodeURIComponent(v ?? "")} />;
          })}
        <input
          type="date"
          name="van"
          defaultValue={period.key === "eigen" ? period.since ?? "" : ""}
          aria-label="Van"
          className="h-9 rounded-md border border-border bg-card px-2"
          required
        />
        <span className="text-muted-foreground">–</span>
        <input
          type="date"
          name="tot"
          defaultValue={period.key === "eigen" ? period.until : ""}
          aria-label="Tot en met"
          className="h-9 rounded-md border border-border bg-card px-2"
          required
        />
        <button
          type="submit"
          className={cn(
            "h-9 rounded-md border px-3",
            period.key === "eigen" ? "border-foreground bg-foreground text-background" : "border-border hover:bg-muted",
          )}
        >
          Toon
        </button>
      </form>
    </div>
  );
}
