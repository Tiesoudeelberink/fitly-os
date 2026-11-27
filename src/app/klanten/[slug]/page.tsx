import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Card, EmptyState, PageHeader, Panel, StatusDot } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  CLIENT_SELECT,
  STATUS_LABEL,
  STATUS_TONE,
  TYPE_LABEL,
  currentContract,
  dataGaps,
  formatDate,
  type ClientRow,
} from "@/lib/clients";
import { cn, formatEuro } from "@/lib/utils";
import { todayAmsterdam } from "@/lib/period";
import { ChecklistSection, RoadmapSection } from "./sections";
import { ClientForm } from "../client-form";
import { FunnelPanel } from "@/components/funnel-panel";
import { getFunnel } from "@/lib/funnel";
import { ContractForm } from "../contract-form";
import { deleteContractAction, setAssignmentAction } from "../actions";

export default async function ClientPage({ params, searchParams }: PageProps<"/klanten/[slug]">) {
  const viewer = await requireViewer();
  const { slug } = await params;
  const sp = await searchParams;
  const tab = sp.tab === "roadmap" || sp.tab === "onboarding" ? sp.tab : "overzicht";
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select(CLIENT_SELECT).eq("slug", slug).maybeSingle();
  if (!data) notFound();
  const client = data as unknown as ClientRow;
  const isManager = viewer.role === "manager";
  const contract = currentContract(client.contracts);
  const gaps = dataGaps(client);
  const contracts = [...client.contracts].sort((a, b) => b.start_date.localeCompare(a.start_date));

  const [{ count: snapshotCount }, { data: buyers }, funnel] = await Promise.all([
    supabase.from("report_snapshots").select("id", { count: "exact", head: true }).eq("client_id", client.id),
    isManager
      ? supabase.from("profiles").select("user_id, full_name, email").eq("role", "media_buyer").order("email")
      : Promise.resolve({ data: [] as { user_id: string; full_name: string | null; email: string }[] }),
    getFunnel(client.id, Boolean(client.meta_ad_account_id)),
  ]);
  const assigned = new Set(client.client_assignments.map((a) => a.profile_id));

  return (
    <>
      <Link href="/klanten" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Klanten
      </Link>
      <PageHeader
        title={client.name}
        description={[client.type ? TYPE_LABEL[client.type] : "Type onbekend", client.city ?? "Plaats onbekend"].join(" · ")}
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-sm">
          <StatusDot tone={STATUS_TONE[client.status]} />
          {STATUS_LABEL[client.status]}
        </span>
        <Link href={`/command-center/${client.slug}`} className="inline-flex h-9 items-center rounded-md border border-border px-3 text-sm hover:bg-muted">
          Command Center
        </Link>
      </PageHeader>
      <div className="mb-5 flex gap-5 border-b border-border">
        {([["overzicht", "Overzicht"], ["roadmap", "Roadmap"], ["onboarding", "On- & offboarding"]] as const).map(([t, label]) => (
          <Link
            key={t}
            href={`/klanten/${client.slug}${t === "overzicht" ? "" : `?tab=${t}`}`}
            className={cn("border-b-2 px-1 pb-2 text-sm", tab === t ? "border-brand font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {label}
          </Link>
        ))}
      </div>
      {tab === "roadmap" ? (
        <RoadmapSection clientId={client.id} slug={client.slug} canWrite={viewer.role !== "sales"} />
      ) : tab === "onboarding" ? (
        <ChecklistSection clientId={client.id} slug={client.slug} canWrite={viewer.role !== "sales"} today={todayAmsterdam()} viewerId={viewer.userId} isManager={viewer.role === "manager"} />
      ) : (
      <>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Huidig contract</p>
          <p className="mt-2 text-lg font-semibold">
            {contract ? `${formatDate(contract.start_date)} – ${contract.end_date ? formatDate(contract.end_date) : "lopend"}` : "N/B"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {contract?.offer ?? (contract ? "Aanbod niet ingevuld" : "Nog geen contract vastgelegd")}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Garantiedoel</p>
          <p className="mt-2 text-lg font-semibold">{formatEuro(contract?.guarantee_target)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{contract?.guarantee_type ?? "Garantievoorwaarde niet ingevuld"}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Datakwaliteit</p>
          {gaps.length === 0 ? (
            <p className="mt-2 text-lg font-semibold text-good">Compleet</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {gaps.map((g) => (
                <li key={g} className="flex items-center gap-2">
                  <StatusDot tone="warn" /> {g}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4">
        <FunnelPanel funnel={funnel} clientId={client.id} isManager={isManager} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Koppelingen" description="Waar de data van deze klant vandaan komt. Meta en GHL worden alleen gelezen.">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Meta-advertentieaccount</dt>
              <dd className="font-mono text-xs">{client.meta_ad_account_id ?? "N/B"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">GHL-subaccount</dt>
              <dd className="font-mono text-xs">{client.ghl_location_id ?? "N/B"}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Drive-map</dt>
              <dd>
                {client.drive_folder_url ? (
                  <a href={client.drive_folder_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                    Openen <ExternalLink className="size-3" aria-hidden />
                  </a>
                ) : (
                  "N/B"
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Performance Archive</dt>
              <dd>
                <Link href={`/archief?klant=${client.slug}`} className="underline">
                  {snapshotCount ?? 0} {snapshotCount === 1 ? "periode" : "periodes"}
                </Link>
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Team" description="Media buyers die deze klant beheren en de klant in FITLY OS zien.">
          {client.client_assignments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen media buyer toegewezen.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {client.client_assignments.map((a) => (
                <li key={a.profile_id}>{a.profiles?.full_name ?? a.profiles?.email ?? "Onbekend"}</li>
              ))}
            </ul>
          )}
          {isManager ? (
            (buyers ?? []).length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Er zijn nog geen gebruikers met de rol media buyer. Voeg die eerst toe.
              </p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                {(buyers ?? []).map((b) => (
                  <form key={b.user_id} action={setAssignmentAction}>
                    <input type="hidden" name="client_id" value={client.id} />
                    <input type="hidden" name="profile_id" value={b.user_id} />
                    <input type="hidden" name="assign" value={assigned.has(b.user_id) ? "0" : "1"} />
                    <button type="submit" className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted">
                      {assigned.has(b.user_id) ? "✓ " : "+ "}
                      {b.full_name ?? b.email}
                    </button>
                  </form>
                ))}
              </div>
            )
          ) : null}
        </Panel>
      </div>

      <Panel
        className="mt-4"
        title="Contracten"
        description="Contractwaarde, adbudget, standaard dealwaarde en garantie apart vastgelegd. De resultaatgarantie rekent met het contract dat op dat moment loopt."
      >
        {contracts.length === 0 ? (
          <EmptyState title="Nog geen contract" reason="Zonder contract kan FITLY OS de resultaatgarantie niet berekenen." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4 font-medium">Periode</th>
                  <th className="py-2 pr-4 font-medium">Aanbod</th>
                  <th className="py-2 pr-4 text-right font-medium">Contractwaarde</th>
                  <th className="py-2 pr-4 text-right font-medium">Adbudget</th>
                  <th className="py-2 pr-4 text-right font-medium">Std. dealwaarde</th>
                  <th className="py-2 pr-4 font-medium">Garantie</th>
                  {isManager ? <th className="py-2" /> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {contracts.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 pr-4">
                      {formatDate(c.start_date)} – {c.end_date ? formatDate(c.end_date) : "lopend"}
                    </td>
                    <td className="py-2 pr-4">{c.offer ?? "N/B"}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatEuro(c.contract_value)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatEuro(c.ad_budget)}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatEuro(c.standard_deal_value)}</td>
                    <td className="py-2 pr-4">
                      {c.guarantee_target != null ? formatEuro(c.guarantee_target) : "N/B"}
                      {c.guarantee_type ? <span className="text-muted-foreground"> · {c.guarantee_type}</span> : null}
                    </td>
                    {isManager ? (
                      <td className="py-2 text-right">
                        <form action={deleteContractAction}>
                          <input type="hidden" name="id" value={c.id} />
                          <button type="submit" className="text-xs text-muted-foreground hover:text-bad">
                            Verwijderen
                          </button>
                        </form>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {isManager ? (
          <details className="mt-5 rounded-lg border border-border p-4">
            <summary className="cursor-pointer text-sm font-medium">Contract toevoegen</summary>
            <div className="mt-4">
              <ContractForm clientId={client.id} />
            </div>
          </details>
        ) : null}
      </Panel>

      {client.notes ? (
        <Panel className="mt-4" title="Notities">
          <p className="whitespace-pre-line text-sm">{client.notes}</p>
        </Panel>
      ) : null}

      {isManager ? (
        <details className="mt-4 rounded-xl border border-border bg-card p-5">
          <summary className="cursor-pointer text-sm font-semibold">Klantgegevens bewerken</summary>
          <div className="mt-4">
            <ClientForm client={client} />
          </div>
        </details>
      ) : null}
      </>
      )}
    </>
  );
}
