import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { LogForm } from "@/components/log-form";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/clients";
import { todayAmsterdam } from "@/lib/period";
import { DECISION_LABEL, type Decision } from "@/lib/advice";
import { cn } from "@/lib/utils";

const KINDS = {
  campagnewijziging: "Campagnewijzigingen",
  beslissing: "Beslissingen",
  activiteit: "Werkzaamheden",
  klantcontact: "Klantcontact",
} as const;

export default async function LogPage({ searchParams }: PageProps<"/logboek">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const kind = Object.keys(KINDS).find((k) => k === sp.soort) as keyof typeof KINDS | undefined;
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").order("name");
  const chosen = (clients ?? []).find((c) => c.slug === sp.klant) ?? null;
  let q = supabase
    .from("activity_log")
    .select("id, kind, decision, title, details, happened_on, clients(name, slug), ads(name), profiles:created_by(full_name, email)")
    .order("happened_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (kind) q = q.eq("kind", kind);
  if (chosen) q = q.eq("client_id", chosen.id);
  const { data: log } = await q;

  const chip = (k: string | null, label: string) => {
    const p = new URLSearchParams();
    if (k) p.set("soort", k);
    if (chosen) p.set("klant", chosen.slug);
    return (
      <Link key={label} href={`/logboek${p.size ? `?${p}` : ""}`} className={cn("rounded-md px-3 py-1.5 text-sm", (kind ?? null) === k ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}>
        {label}
      </Link>
    );
  };

  return (
    <>
      <PageHeader
        title="Logboek"
        description="Media Buyer Activity Log en Campaign Change Log: wat er per klant is gedaan, gewijzigd en besloten, door wie en waarom."
      />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <nav className="flex flex-wrap gap-1">{[chip(null, "Alles"), ...Object.entries(KINDS).map(([k, v]) => chip(k, v))]}</nav>
        <form action="/logboek" className="ml-auto flex gap-2">
          {kind ? <input type="hidden" name="soort" value={kind} /> : null}
          <select name="klant" defaultValue={chosen?.slug ?? ""} aria-label="Klant" className="h-9 rounded-md border border-border bg-card px-3 text-sm">
            <option value="">Alle klanten</option>
            {(clients ?? []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
          <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">Filter</button>
        </form>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Panel title={`${log?.length ?? 0} regels`} className="lg:col-span-3">
          {log && log.length ? (
            <ul className="divide-y divide-border">
              {log.map((l) => {
                const c = l.clients as unknown as { name: string; slug: string } | null;
                const ad = l.ads as unknown as { name: string } | null;
                const who = l.profiles as unknown as { full_name: string | null; email: string } | null;
                return (
                  <li key={l.id} className="py-3 text-sm first:pt-0 last:pb-0">
                    <p>
                      <span className="text-xs text-muted-foreground">{formatDate(l.happened_on)} · </span>
                      {c ? <Link href={`/command-center/${c.slug}`} className="font-medium hover:underline">{c.name}</Link> : null}
                      <span className="text-muted-foreground"> · {KINDS[l.kind as keyof typeof KINDS]}{l.decision ? `: ${DECISION_LABEL[l.decision as Decision]}` : ""}</span>
                    </p>
                    <p className="mt-0.5">{l.title}{ad ? <span className="text-muted-foreground"> ({ad.name})</span> : null}</p>
                    {l.details ? <p className="mt-0.5 text-muted-foreground">{l.details}</p> : null}
                    {who ? <p className="mt-0.5 text-xs text-muted-foreground">{who.full_name ?? who.email}</p> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="Nog niets vastgelegd" reason="Leg wijzigingen en werkzaamheden vast; beslissingen per advertentie doe je in het Command Center." />
          )}
        </Panel>
        {viewer.role !== "sales" ? (
          <Panel title="Vastleggen" description="Wijzigingen die in Meta of GHL zijn gedaan, en ander werk voor een klant." className="h-fit lg:col-span-2">
            <LogForm today={todayAmsterdam()} clients={(clients ?? []).map((c) => ({ id: c.id, name: c.name }))} defaultKind="campagnewijziging" />
          </Panel>
        ) : null}
      </div>
    </>
  );
}
