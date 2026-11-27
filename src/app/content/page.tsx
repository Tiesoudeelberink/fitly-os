import Link from "next/link";
import { Card, EmptyState, PageHeader, Panel } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/form";
import { addContentAction, addShootDayAction, setContentStatusAction } from "@/app/ops-actions";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { formatDate } from "@/lib/clients";
import { addDays, todayAmsterdam } from "@/lib/period";
import { cn, formatEuro, formatPct } from "@/lib/utils";

const STATUSES = ["idee", "script", "gefilmd", "gemonteerd", "live"] as const;
const STATUS_LABEL: Record<string, string> = { idee: "Idee", script: "Script", gefilmd: "Gefilmd", gemonteerd: "Gemonteerd", live: "Live" };
const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

type Stat = { ad_id: string; client_id: string; spend: number; impressions: number; clicks: number | null; freq_avg: number | null };

export default async function ContentPage({ searchParams }: PageProps<"/content">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const today = todayAmsterdam();
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").in("status", ["actief", "onboarding"]).eq("is_demo", false).order("name");
  const chosen = (clients ?? []).find((c) => c.slug === sp.klant) ?? null;
  const ids = (chosen ? [chosen] : clients ?? []).map((c) => c.id);

  let itemsQ = supabase.from("content_items").select("id, client_id, title, format, status, drive_url, notes, shoot_day_id, updated_at").in("client_id", ids).order("updated_at", { ascending: false });
  if (!chosen) itemsQ = itemsQ.limit(100);
  const [{ data: items }, allItems, { data: shoots }, { data: last7 }, { data: prev14 }, { data: ads }] = await Promise.all([
    itemsQ,
    // Stock counts over all items, not just the listed ones.
    fetchAll<{ client_id: string; status: string }>((from, to) =>
      supabase.from("content_items").select("client_id, status").in("client_id", ids).order("id").range(from, to)),
    supabase.from("shoot_days").select("id, client_id, shoot_date, location, notes").in("client_id", ids).gte("shoot_date", addDays(today, -30)).order("shoot_date"),
    supabase.rpc("ad_period_stats", { p_since: addDays(today, -6), p_until: today }),
    supabase.rpc("ad_period_stats", { p_since: addDays(today, -20), p_until: addDays(today, -7) }),
    fetchAll<{ id: string; client_id: string; name: string; status: string }>((from, to) =>
      supabase.from("ads").select("id, client_id, name, status").eq("status", "Actief").in("client_id", ids).order("id").range(from, to)).then((data) => ({ data })),
  ]);
  const nameOf = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const prevOf = new Map(((prev14 ?? []) as Stat[]).map((s) => [s.ad_id, s]));
  const lastOf = new Map(((last7 ?? []) as Stat[]).map((s) => [s.ad_id, s]));

  // Creative fatigue: active ads with high frequency, or a link CTR that fell by a third.
  const fatigue = (ads ?? [])
    .map((a) => {
      const l = lastOf.get(a.id);
      const p = prevOf.get(a.id);
      if (!l || n(l.impressions) < 500) return null;
      const ctr = l.clicks !== null ? n(l.clicks) / n(l.impressions) : null;
      const prevCtr = p && p.clicks !== null && n(p.impressions) >= 500 ? n(p.clicks) / n(p.impressions) : null;
      const reasons: string[] = [];
      if (l.freq_avg !== null && Number(l.freq_avg) > 2.5) reasons.push(`frequentie ${Number(l.freq_avg).toFixed(1)} per dag`);
      if (ctr !== null && prevCtr !== null && prevCtr > 0 && ctr < prevCtr * 0.67) reasons.push(`CTR ${formatPct(prevCtr)} → ${formatPct(ctr)}`);
      return reasons.length ? { a, l, reasons } : null;
    })
    .filter(Boolean) as { a: { id: string; client_id: string; name: string }; l: Stat; reasons: string[] }[];

  const stock = (chosen ? [chosen] : clients ?? []).map((c) => {
    const own = allItems.filter((i) => i.client_id === c.id);
    const counts = Object.fromEntries(STATUSES.map((s) => [s, own.filter((i) => i.status === s).length])) as Record<string, number>;
    const activeAds = (ads ?? []).filter((a) => a.client_id === c.id).length;
    const nextShoot = (shoots ?? []).find((s) => s.client_id === c.id && s.shoot_date >= today);
    return { c, counts, activeAds, nextShoot, total: own.length };
  });
  const canWrite = viewer.role !== "sales";

  return (
    <>
      <PageHeader
        title="Content & filmdagen"
        description="Contentvoorraad per klant, creative-moeheid van lopende advertenties en de planning van filmdagen."
      />
      <form action="/content" className="mb-5 flex gap-2">
        <select name="klant" defaultValue={chosen?.slug ?? ""} aria-label="Klant" className="h-9 rounded-md border border-border bg-card px-3 text-sm">
          <option value="">Alle actieve klanten</option>
          {(clients ?? []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">Toon</button>
      </form>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel title={`Creative-moeheid (${fatigue.length})`} description="Actieve advertenties, laatste 7 dagen: frequentie boven 2,5 per dag of een link-CTR die een derde lager ligt dan de 14 dagen ervoor. Bron: Meta.">
          {fatigue.length ? (
            <ul className="divide-y divide-border">
              {fatigue.map(({ a, l, reasons }) => (
                <li key={a.id} className="py-2.5 text-sm first:pt-0 last:pb-0">
                  <p className="font-medium">{a.name} <span className="font-normal text-muted-foreground">· {nameOf.get(a.client_id)}</span></p>
                  <p className="text-xs text-muted-foreground">{reasons.join(" · ")} · {formatEuro(n(l.spend))} spend in 7 dagen</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Geen tekenen van moeheid bij de actieve advertenties.</p>
          )}
        </Panel>
        <Panel title="Filmdagen" description="Gepland en de afgelopen 30 dagen.">
          {(shoots ?? []).length ? (
            <ul className="space-y-2 text-sm">
              {(shoots ?? []).map((s) => (
                <li key={s.id} className={cn("flex justify-between gap-3", s.shoot_date < today && "text-muted-foreground")}>
                  <span>{formatDate(s.shoot_date)} · {nameOf.get(s.client_id)}{s.location ? ` · ${s.location}` : ""}</span>
                  <span className="text-xs text-muted-foreground">{(items ?? []).filter((i) => i.shoot_day_id === s.id).length} stuks content</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nog geen filmdagen gepland.</p>
          )}
        </Panel>
      </div>

      <Card className="mb-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-5 py-3 font-medium">Klant</th>
              {STATUSES.map((s) => <th key={s} className="px-3 py-3 text-right font-medium">{STATUS_LABEL[s]}</th>)}
              <th className="px-3 py-3 text-right font-medium">Actieve ads</th>
              <th className="px-5 py-3 font-medium">Volgende filmdag</th>
            </tr>
          </thead>
          <tbody>
            {stock.map((r) => (
              <tr key={r.c.id} className="border-b border-border last:border-0">
                <td className="px-5 py-3"><Link href={`/content?klant=${r.c.slug}`} className="font-medium hover:underline">{r.c.name}</Link></td>
                {STATUSES.map((s) => (
                  <td key={s} className={cn("px-3 py-3 text-right tabular-nums", s === "gemonteerd" && r.total > 0 && r.counts[s] === 0 && "text-warn")}>{r.total ? r.counts[s] : "–"}</td>
                ))}
                <td className="px-3 py-3 text-right tabular-nums">{r.activeAds}</td>
                <td className="px-5 py-3 text-muted-foreground">{r.nextShoot ? formatDate(r.nextShoot.shoot_date) : "niet gepland"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="-mt-3 mb-6 text-xs text-muted-foreground">&quot;–&quot; = nog geen content vastgelegd voor deze klant. Gemonteerd = klaar om live te zetten (voorraad).</p>

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Panel title={chosen ? `Content ${chosen.name}` : "Laatst bijgewerkte content"} className="lg:col-span-3">
          {(items ?? []).length ? (
            <ul className="divide-y divide-border">
              {(items ?? []).map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="font-medium">{i.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {chosen ? "" : `${nameOf.get(i.client_id)} · `}{i.format}
                      {i.drive_url ? <> · <a href={i.drive_url} target="_blank" rel="noreferrer" className="underline">Drive</a></> : null}
                      {i.notes ? ` · ${i.notes}` : ""}
                    </p>
                  </div>
                  {canWrite ? (
                    <form action={setContentStatusAction} className="flex shrink-0 gap-1">
                      <input type="hidden" name="id" value={i.id} />
                      <select name="status" defaultValue={i.status} aria-label="Status" className="h-8 rounded-md border border-border bg-card px-2 text-xs">
                        {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select>
                      <button type="submit" className="h-8 rounded-md border border-border px-2 text-xs hover:bg-muted">Opslaan</button>
                    </form>
                  ) : <span className="text-xs">{STATUS_LABEL[i.status]}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nog geen content vastgelegd" reason="Leg ideeën, scripts en opnames vast; zo zie je per klant hoeveel voorraad er is." />
          )}
        </Panel>
        {canWrite ? (
          <div className="space-y-6 lg:col-span-2">
            <Panel title="Content toevoegen">
              <ActionForm action={addContentAction} submit="Toevoegen">
                <Field label="Klant" htmlFor="c_client">
                  <Select id="c_client" name="client_id" required defaultValue={chosen?.id ?? ""}>
                    <option value="" disabled>Kies…</option>
                    {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </Field>
                <Field label="Titel" htmlFor="c_title"><Input id="c_title" name="title" required placeholder="Bijv. testimonial Linda – 12 weken" /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Vorm" htmlFor="format">
                    <Select id="format" name="format" defaultValue="video">
                      <option value="video">Video</option><option value="static">Static</option><option value="carrousel">Carrousel</option>
                    </Select>
                  </Field>
                  <Field label="Status" htmlFor="c_status">
                    <Select id="c_status" name="status" defaultValue="idee">
                      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                    </Select>
                  </Field>
                </div>
                <Field label="Filmdag" htmlFor="shoot_day_id">
                  <Select id="shoot_day_id" name="shoot_day_id" defaultValue="">
                    <option value="">—</option>
                    {(shoots ?? []).map((s) => <option key={s.id} value={s.id}>{formatDate(s.shoot_date)} · {nameOf.get(s.client_id)}</option>)}
                  </Select>
                </Field>
                <Field label="Drive-link" htmlFor="drive_url"><Input id="drive_url" name="drive_url" type="url" placeholder="https://drive.google.com/…" /></Field>
                <Field label="Notitie" htmlFor="c_notes"><Input id="c_notes" name="notes" placeholder="Hook, angle of aanbod" /></Field>
              </ActionForm>
            </Panel>
            <Panel title="Filmdag plannen">
              <ActionForm action={addShootDayAction} submit="Filmdag plannen">
                <Field label="Klant" htmlFor="s_client">
                  <Select id="s_client" name="client_id" required defaultValue={chosen?.id ?? ""}>
                    <option value="" disabled>Kies…</option>
                    {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Datum" htmlFor="shoot_date"><Input id="shoot_date" name="shoot_date" type="date" required /></Field>
                  <Field label="Locatie" htmlFor="location"><Input id="location" name="location" /></Field>
                </div>
                <Field label="Draaiboek / notities" htmlFor="s_notes"><Textarea id="s_notes" name="notes" rows={3} placeholder="Welke scripts, wie staat erop, wat moet mee?" /></Field>
              </ActionForm>
            </Panel>
          </div>
        ) : null}
      </div>
    </>
  );
}
