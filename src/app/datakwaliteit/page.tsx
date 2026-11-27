import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Card, KpiTile, PageHeader, StatusDot } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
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
  const [{ data: clientData }, { data: leads }, { data: snaps }, { data: maps }, { data: gaps }] = await Promise.all([
    supabase.from("clients").select(CLIENT_SELECT).order("name"),
    supabase.from("leads").select("client_id, ad_id, meta_ad_id, lead_date"),
    supabase.from("report_snapshots").select("client_id, period_end"),
    supabase.from("stage_mappings").select("client_id, confirmed"),
    supabase.from("knowledge_items").select("client_id, title").eq("evidence", "datagat"),
  ]);
  const clients = ((clientData ?? []) as unknown as ClientRow[]).filter((c) => !c.is_demo);

  const rows = clients.map((c) => {
    const l = (leads ?? []).filter((x) => x.client_id === c.id);
    const withAd = l.filter((x) => x.meta_ad_id).length;
    const linked = l.filter((x) => x.ad_id).length;
    const m = (maps ?? []).filter((x) => x.client_id === c.id);
    const lastLead = l.map((x) => x.lead_date as string).sort().at(-1) ?? null;
    const lastReport = (snaps ?? []).filter((x) => x.client_id === c.id).map((x) => x.period_end as string).sort().at(-1) ?? null;
    const lastData = [lastLead, lastReport].filter(Boolean).sort().at(-1) ?? null;
    const contract = currentContract(c.contracts);
    const checks: Check[] = [
      { key: "meta", label: "Meta-account", ok: !!c.meta_ad_account_id },
      { key: "ghl", label: "GHL-subaccount", ok: !!c.ghl_location_id },
      { key: "contract", label: "Contract + garantiedoel", ok: !!contract && contract.guarantee_target != null },
      { key: "buyer", label: "Media buyer", ok: c.client_assignments.length > 0 },
      { key: "leads", label: "GHL-leads in FITLY OS", ok: l.length > 0, detail: l.length ? `${l.length} leads` : undefined },
      {
        key: "adid", label: "Leads met Meta-ad-ID", ok: l.length ? withAd / l.length >= 0.9 : null,
        detail: l.length ? `${Math.round((withAd / l.length) * 100)}% (${linked} gekoppeld aan een ad)` : undefined,
      },
      {
        key: "stages", label: "Fase-vertaling bevestigd", ok: m.length ? m.every((x) => x.confirmed) : null,
        detail: m.length ? `${m.filter((x) => x.confirmed).length}/${m.length}` : undefined,
      },
      {
        key: "fresh", label: "Data van de laatste 7 dagen", ok: lastData ? daysAgo(lastData) <= 7 : false,
        detail: lastData ? `laatste ${formatDate(lastData)}` : "geen data",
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
        Rood = ontbreekt · streepje = nog niet te beoordelen. &ldquo;Data van de laatste 7 dagen&rdquo; wordt pas groen met de dagelijkse sync (fase 2).
      </p>
    </>
  );
}
