import Link from "next/link";
import { PageHeader, Panel } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STATUS_LABEL } from "@/lib/clients";
import { getLatestSyncs } from "@/lib/performance";
import { TRIAL_SLUGS } from "@/lib/performance-overview";

const nl = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split("-").reverse().join("-") : "N/B");

/** Client Intelligence: the clients with a client dashboard (trial: Balans Studio only). */
export default async function KlantdashboardsPage() {
  await requireViewer();
  const supabase = await createClient();
  const [{ data }, syncs] = await Promise.all([
    supabase.from("clients").select("id, slug, name, status").in("slug", TRIAL_SLUGS).order("name"),
    getLatestSyncs(),
  ]);
  const rows = (data ?? []) as { id: string; slug: string; name: string; status: keyof typeof STATUS_LABEL }[];
  return (
    <div className="space-y-6">
      <PageHeader title="Client Intelligence" description="Per klant: garantie, beslissing van vandaag, prestaties, sales en creatives. Live berekend door FITLY OS." />
      <Panel title="Klanten" description={`${rows.length} klant${rows.length === 1 ? "" : "en"} · proefperiode: alleen Balans Studio`}>
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground">
            <tr><th className="py-2">Klant</th><th>Status</th><th>Meta t/m</th><th>GoHighLevel t/m</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const meta = syncs.find((s) => s.client_id === r.id && s.source === "meta");
              const ghl = syncs.find((s) => s.client_id === r.id && s.source === "ghl");
              return (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="py-2 font-medium"><Link href={`/klantdashboard/${r.slug}`} className="hover:underline">{r.name}</Link></td>
                  <td>{STATUS_LABEL[r.status] ?? r.status}</td>
                  <td>{nl(meta?.range_end)}</td>
                  <td>{nl(ghl?.range_end)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}
