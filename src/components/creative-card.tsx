import Link from "next/link";
import { Film, Image as ImageIcon, LayoutGrid } from "lucide-react";
import { Card } from "@/components/ui";
import { FORMAT_LABEL, hookOf, type Creative } from "@/lib/creatives";
import { cn, formatCount, formatEuro } from "@/lib/utils";

/** Thumbnail, or a clear placeholder when none is stored yet. */
export function Thumb({ c, className }: { c: Pick<Creative, "id" | "thumbnail_path" | "format" | "name">; className?: string }) {
  if (c.thumbnail_path) {
    // eslint-disable-next-line @next/next/no-img-element -- served through an auth-checked redirect to private storage
    return <img src={`/api/creatives/${c.id}/thumbnail`} alt={`Beeld van ${c.name}`} loading="lazy" className={cn("aspect-square w-full rounded-lg object-cover", className)} />;
  }
  const Icon = c.format === "video" ? Film : c.format === "carrousel" ? LayoutGrid : ImageIcon;
  return (
    <div className={cn("flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg bg-muted text-muted-foreground", className)}>
      <Icon className="size-6" aria-hidden />
      <span className="text-[11px]">Geen beeld opgeslagen</span>
    </div>
  );
}

export function CreativeCard({ c, rank, pq }: { c: Creative; rank?: number; pq?: string }) {
  const hook = hookOf(c.body);
  return (
    <Card className="flex flex-col overflow-hidden">
      <Link href={`/creatives/${c.id}${pq ? `?${pq}` : ""}`} className="relative block p-3 pb-0">
        <Thumb c={c} />
        {rank ? <span className="absolute left-5 top-5 rounded-md bg-brand px-2 py-0.5 text-xs font-semibold text-brand-foreground">#{rank}</span> : null}
        {!c.tested ? <span className="absolute right-5 top-5 rounded-md bg-black/70 px-2 py-0.5 text-[11px] text-white">onder testdrempel</span> : null}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <Link href={`/creatives/${c.id}${pq ? `?${pq}` : ""}`} className="font-medium leading-snug hover:underline">{c.name}</Link>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {c.client.name} · {FORMAT_LABEL[c.format ?? "onbekend"] ?? c.format} · {c.status ?? "status onbekend"}
        </p>
        {c.headline || hook ? (
          <p className="mt-2 line-clamp-2 text-sm">{c.headline ? <span className="font-medium">{c.headline} </span> : null}<span className="text-muted-foreground">{hook}</span></p>
        ) : null}
        <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
          <Stat label="Spend" value={formatEuro(c.r.spend)} />
          <Stat label="Klanten" value={formatCount(c.r.clients)} strong />
          <Stat label="Kosten/klant" value={c.r.clients === null ? "N/B" : c.r.clients ? formatEuro(c.costPerClient) : "–"} strong />
          <Stat label="Meta-leads" value={formatCount(c.r.metaLeads)} />
          <Stat label="CPL" value={formatEuro(c.cpl)} />
          <Stat label="Dealwaarde" value={c.r.clients ? formatEuro(c.r.dealValue) : c.r.clients === null ? "N/B" : "–"} />
        </dl>
      </div>
    </Card>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm tabular-nums", strong && "font-semibold")}>{value}</dd>
    </div>
  );
}

/** Sub-navigation of the creative section. */
export function CreativeTabs({ active }: { active: "bibliotheek" | "analyse" | "battles" | "scripts" }) {
  const tabs = [
    ["bibliotheek", "/creatives", "Bibliotheek & Hall of Fame"],
    ["analyse", "/creatives/analyse", "Analyse"],
    ["battles", "/creatives/battles", "Creative Battles"],
    ["scripts", "/creatives/scripts", "Script Testing Matrix"],
  ] as const;
  return (
    <div className="mb-5 flex gap-5 overflow-x-auto border-b border-border">
      {tabs.map(([key, href, label]) => (
        <Link key={key} href={href} className={cn("whitespace-nowrap border-b-2 px-1 pb-2 text-sm", active === key ? "border-brand font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
          {label}
        </Link>
      ))}
    </div>
  );
}
