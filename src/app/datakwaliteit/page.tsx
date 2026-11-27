import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Card, KpiTile, PageHeader, StatusDot } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getLatestSyncs } from "@/lib/performance";
import { CLIENT_SELECT, STATUS_LABEL, STATUS_TONE, currentContract, formatDate, type ClientRow } from "@/lib/clients";
import { cn } from "@/lib/utils";

type Check = { key: string; label: string; ok: boolean | null; detail?: string };

const DAY = 86_400_000;

/** Days between a date and now; request-time data, read on the server. */
function daysAgo(date: string): number {
  return (Date.now() - Date.parse(date)) / DAY;
}

export default async function DataQualityPage() {
  await requireViewer();
  const supabase = await createClient();
  const [{ data: clientData }, { data: quality }, syncs, { data: maps }, { data: gaps }] = await Promise.all([
    supabase.from("clients").select(CLIENT_SELECT).order("name"),
    supabase.rpc("client_data_quality"),
    getLatestSyncs(),
    supabase.from("stage_mappings").select("client_id, confirmed"),
    supabase.from("knowledge_items").select("client_id, title").eq("evidence", "datagat"),
  ]);
  const clients = ((clientData ?? []) as unknown as ClientRow[]).filter((c) => !c.is_demo);

  const rows = clients.map((c) => {
    type Q = { client_id: string; leads: number; with_ad_id: number; linked_to_ad: number; stage_status_conflicts: number; clients_without_value: number };
    const q = ((quality ?? []) as Q[]).find((x) => x.client_id === c.id);
    const total = Number(q?.leads ?? 0), withAd = Number(q?.with_ad_id ?? 0), linked = Number(q?.linked_to_ad ?? 0);
    const conflicts = Number(q?.stage_status_conflicts ?? 0), noValue = Number(q?.clients_without_value ?? 0);
    const m = (maps ?? []).filter((x) => x.client_id === c.id);
    // Freshness from the syncs themselves: the oldest "data up to" of the connected sources.
    const ends = syncs.filter((x) => x.client_id === c.id && ((x.source === "meta" && c.meta_ad_account_id) || (x.source === "ghl" && c.ghl_location_id))).map((x) => x.range_end as string);
    const lastData = ends.length ? ends.sort()[0] : null;
    const contract = currentContract(c.contracts);
    const checks: Check[] = [
      { key: "meta", label: "Meta-account", ok: !!c.meta_ad_account_id },
      { key: "ghl", label: "GHL-subaccount", ok: !!c.ghl_location_id },
      { key: "contract", label: "Contract + garantiedoel", ok: !!contract && contract.guarantee_target != null },
      { key: "buyer", label: "Media buyer", ok: c.client_assignments.length > 0 },
      { key: "leads", label: "GHL-leads in FITLY OS", ok: c.ghl_location_id ? total > 0 : null, detail: total ? `${total} leads` : undefined },
      {
        key: "adid", label: "Leads met Meta-ad-ID", ok: total ? withAd / total >= 0.9 : null,
        detail: total ? `${Math.round((withAd / total) * 100)}% (${linked} gekoppeld aan een ad)` : undefined,
      },
      {
        key: "consistent", label: "GHL-status klopt met fase", ok: total ? conflicts === 0 && noValue === 0 : null,
        detail: total ? [conflicts ? `${conflicts}× klant maar afgebroken/verloren` : null, noValue ? `${noValue}× klant zonder dealwaarde` : null].filter(Boolean).join(", ") || "in orde" : undefined,
      },
      {
        key: "stages", label: "Fase-vertaling bevestigd", ok: m.length ? m.every((x) => x.confirmed) : null,
        detail: m.length ? `${m.filter((x) => x.confirmed).length}/${m.length}` : undefined,
      },
      {
        key: "fresh", label: "Data bijgewerkt (≤ 2 dagen)", ok: c.meta_ad_account_id || c.ghl_location_id ? (lastData ? daysAgo(lastData) <= 2 : false) : null,
        detail: lastData ? `data t/m ${formatDate(lastData)}` : "nog nooit gesynchroniseerd",
      },
    ];
    const scored = checks.filter((x) => x.ok !== null);
    const score = scored.filter((x) => x.ok).length;
    return { c, checks, score, max: scored.length, reportGaps: (gaps ?? []).filter((g) => g.client_id === c.id).map((g) => g.title) };
  });
  rows.sort((a, b) => a.score / a.max - b.score / b.max);
  const complete = rows.filter((r) => r.score === r.max).length;
  const columns = rows[0]?.checks.map((x) => ({ key: x.key, label: x.label })) ?? [];
  const missing = (key: string) => rows.filter((r) => r.checks.find((x) => x.key === key)?.ok === false).length;

  return (
    <>
      <PageHeader
        title="Datakwaliteit"
        description="Wat er per klant ontbreekt of niet klopt. Zonder deze basis zijn cijfers als kosten per klant en garantie-omzet onbetrouwbaar."
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Klanten compleet" value={`${complete} / ${rows.length}`} caption="Alle controles in orde" />
        <KpiTile label="Zonder GHL-koppeling" value={String(missing("ghl"))} caption="Geen klanten of omzet te meten" />
        <KpiTile label="Zonder contract/garantie" value={String(missing("contract"))} caption="Garantiemeter niet te berekenen" />
        <KpiTile label="Zonder media buyer" value={String(missing("buyer"))} caption="Niemand verantwoordelijk" />
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Klant</th>
              {columns.map((col) => (
                <th key={col.key} className="px-2 py-3 text-center font-medium">{col.label}</th>
              ))}
              <th className="px-4 py-3 text-right font-medium">Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.c.id} className="align-top hover:bg-muted/50">
                <td className="px-4 py-3">
                  <Link href={`/klanten/${r.c.slug}`} className="font-medium hover:underline">{r.c.name}</Link>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <StatusDot tone={STATUS_TONE[r.c.status]} /> {STATUS_LABEL[r.c.status]}
                  </p>
                  {r.reportGaps.length ? (
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer text-bad">{r.reportGaps.length} datagat uit rapport</summary>
                      <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                        {r.reportGaps.map((g) => <li key={g}>{g}</li>)}
                      </ul>
                    </details>
                  ) : null}
                </td>
                {r.checks.map((x) => (
                  <td key={x.key} className="px-2 py-3 text-center" title={x.detail}>
                    {x.ok === null ? (
                      <Minus className="mx-auto size-4 text-muted-foreground" aria-label="Niet van toepassing" />
                    ) : x.ok ? (
                      <Check className="mx-auto size-4 text-good" aria-label="In orde" />
                    ) : (
                      <span className="mx-auto block size-2.5 rounded-full bg-bad" aria-label="Ontbreekt" />
                    )}
                    {x.detail ? <span className="mt-1 block text-[11px] text-muted-foreground">{x.detail}</span> : null}
                  </td>
                ))}
                <td className={cn("px-4 py-3 text-right font-semibold tabular-nums", r.score === r.max ? "text-good" : "")}>
                  {r.score}/{r.max}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">
        Rood = ontbreekt · streepje = nog niet te beoordelen. &ldquo;Data bijgewerkt&rdquo; kijkt naar de laatste geslaagde Meta- en GHL-sync; die wordt groen zodra de dagelijkse sync draait.
      </p>
    </>
  );
}
