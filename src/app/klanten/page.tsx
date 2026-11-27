import Link from "next/link";
import { Plus } from "lucide-react";
import { Card, EmptyState, PageHeader, StatusDot } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  CLIENT_SELECT,
  STATUSES,
  STATUS_LABEL,
  STATUS_TONE,
  TYPE_LABEL,
  currentContract,
  dataGaps,
  formatDate,
  type ClientRow,
  type ClientStatus,
} from "@/lib/clients";
import { cn } from "@/lib/utils";

export default async function ClientsPage({ searchParams }: PageProps<"/klanten">) {
  const viewer = await requireViewer();
  const params = await searchParams;
  const status = STATUSES.find((s) => s === params.status) ?? null;
  const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";

  const supabase = await createClient();
  const [{ data, error }, { data: leadRows }] = await Promise.all([
    supabase.from("clients").select(CLIENT_SELECT).order("name"),
    supabase.from("leads").select("client_id, stage"),
  ]);
  const leadStats = new Map<string, { leads: number; clients: number }>();
  for (const l of leadRows ?? []) {
    const s = leadStats.get(l.client_id) ?? { leads: 0, clients: 0 };
    s.leads++;
    if (l.stage === "klant") s.clients++;
    leadStats.set(l.client_id, s);
  }
  const all = (data ?? []) as unknown as ClientRow[];
  const counts = Object.fromEntries(
    STATUSES.map((s) => [s, all.filter((c) => c.status === s && !c.is_demo).length]),
  ) as Record<ClientStatus, number>;
  const rows = all.filter(
    (c) => (status === null || c.status === status) && (q === "" || c.name.toLowerCase().includes(q)),
  );

  const tab = (s: ClientStatus | null, label: string, n: number) => {
    const sp = new URLSearchParams();
    if (s) sp.set("status", s);
    if (q) sp.set("q", q);
    const href = `/klanten${sp.size ? `?${sp}` : ""}`;
    return (
      <Link
        key={label}
        href={href}
        className={cn(
          "rounded-md px-3 py-1.5 text-sm transition-colors",
          status === s ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
        )}
      >
        {label} <span className="tabular-nums opacity-70">{n}</span>
      </Link>
    );
  };

  return (
    <>
      <PageHeader
        title="Klanten"
        description="Alle klanten van Fitly: actief, in onboarding, gepauzeerd en gestopt. Gestopte klanten blijven met hun historie bewaard."
      >
        {viewer.role === "manager" ? (
          <Link
            href="/klanten/nieuw"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground hover:brightness-95"
          >
            <Plus className="size-4" aria-hidden /> Nieuwe klant
          </Link>
        ) : null}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1" aria-label="Filter op status">
          {tab(null, "Alle", all.filter((c) => !c.is_demo).length)}
          {STATUSES.map((s) => tab(s, STATUS_LABEL[s], counts[s]))}
        </nav>
        <form className="w-full sm:w-64">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <input
            name="q"
            defaultValue={q}
            placeholder="Zoek klant…"
            aria-label="Zoek klant"
            className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-none focus:ring-2 focus:ring-brand/60"
          />
        </form>
      </div>

      {error ? (
        <EmptyState title="Klanten laden lukte niet" reason={error.message} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Geen klanten gevonden"
          reason={
            all.length === 0
              ? viewer.role === "media_buyer"
                ? "Er zijn nog geen klanten aan jou toegewezen."
                : "Er staan nog geen klanten in FITLY OS."
              : "Geen klant past bij dit filter."
          }
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Klant</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Leads</th>
                <th className="px-4 py-3 text-right font-medium">Klanten</th>
                <th className="px-4 py-3 font-medium">Contract</th>
                <th className="px-4 py-3 font-medium">Media buyer</th>
                <th className="px-4 py-3 font-medium">Datagaten</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((c) => {
                const contract = currentContract(c.contracts);
                const gaps = dataGaps(c);
                const buyers = c.client_assignments
                  .map((a) => a.profiles?.full_name ?? a.profiles?.email)
                  .filter(Boolean);
                return (
                  <tr key={c.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <Link href={`/klanten/${c.slug}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {[c.type ? TYPE_LABEL[c.type] : "Type onbekend", c.city].filter(Boolean).join(" · ")}
                        {c.is_demo ? " · demo" : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2">
                        <StatusDot tone={STATUS_TONE[c.status]} />
                        {STATUS_LABEL[c.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{leadStats.get(c.id)?.leads ?? "N/B"}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{leadStats.get(c.id)?.clients ?? "N/B"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {contract
                        ? `${formatDate(contract.start_date)} – ${contract.end_date ? formatDate(contract.end_date) : "lopend"}`
                        : "N/B"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {buyers.length ? buyers.join(", ") : "N/B"}
                    </td>
                    <td className="px-4 py-3">
                      {gaps.length === 0 ? (
                        <span className="text-good">Compleet</span>
                      ) : (
                        <span className="text-warn" title={gaps.join("\n")}>
                          {gaps.length} {gaps.length === 1 ? "gat" : "gaten"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
