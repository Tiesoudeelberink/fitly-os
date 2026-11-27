import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Card, EmptyState, PageHeader, Panel } from "@/components/ui";
import { CreativeTabs } from "@/components/creative-card";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/form";
import { saveScriptAction } from "../actions";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getCreatives, type Creative } from "@/lib/creatives";
import { todayAmsterdam } from "@/lib/period";
import { cn, formatCount, formatEuro } from "@/lib/utils";

const ORDER = ["idee", "script", "gefilmd", "gemonteerd", "live"] as const;
const COLUMNS = ["Geschreven", "Gefilmd", "Gemonteerd", "Live", "Getest"] as const;

type Item = { id: string; client_id: string; title: string; hook: string | null; angle: string | null; script: string | null; status: (typeof ORDER)[number]; ad_id: string | null; updated_at: string };

/** Where a script is in the pipeline; "getest" follows from the linked ad's data, not from a tick. */
function stages(i: Item, ad: Creative | undefined) {
  const at = ORDER.indexOf(i.status);
  const live = at >= 4 || Boolean(ad && (ad.r.spend ?? 0) > 0);
  return {
    Geschreven: at >= 1 || Boolean(i.script),
    Gefilmd: at >= 2 || live,
    Gemonteerd: at >= 3 || live,
    Live: live,
    Getest: ad ? (ad.tested ? "getest" : live ? "onvoldoende" : null) : live ? "geen-ad" : null,
  };
}

export default async function ScriptsPage({ searchParams }: PageProps<"/creatives/scripts">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const supabase = await createClient();
  const [items, creatives, { data: clients }] = await Promise.all([
    fetchAll<Item>((from, to) =>
      supabase.from("content_items").select("id, client_id, title, hook, angle, script, status, ad_id, updated_at").order("updated_at", { ascending: false }).order("id").range(from, to)),
    getCreatives({ since: null, until: todayAmsterdam() }),
    supabase.from("clients").select("id, name").in("status", ["actief", "onboarding"]).eq("is_demo", false).order("name"),
  ]);
  const adOf = new Map(creatives.map((c) => [c.id, c]));
  const nameOf = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const klant = typeof sp.klant === "string" ? sp.klant : "";
  // Only content with a script, hook or angle belongs in the script pipeline (not plain filming items).
  const shown = items.filter((i) => (!klant || i.client_id === klant) && Boolean(i.script?.trim() || i.hook?.trim() || i.angle?.trim()));
  const rows = shown.map((i) => ({ i, ad: i.ad_id ? adOf.get(i.ad_id) : undefined })).map((r) => ({ ...r, st: stages(r.i, r.ad) }));
  const count = (k: (typeof COLUMNS)[number]) => rows.filter((r) => (k === "Getest" ? r.st.Getest === "getest" : r.st[k])).length;
  const adsByClient = [...new Map(creatives.map((c) => [c.client_id, c.client.name])).entries()]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([id, name]) => ({ id, name, ads: creatives.filter((c) => c.client_id === id).sort((a, b) => (b.started_on ?? "").localeCompare(a.started_on ?? "")) }));

  return (
    <>
      <PageHeader title="Creatives" description="Van geschreven script tot geteste advertentie. 'Getest' volgt uit de data van de gekoppelde advertentie (testdrempel), niet uit een vinkje." />
      <CreativeTabs active="scripts" />
      <form action="/creatives/scripts" className="mb-5 flex gap-2">
        <select name="klant" defaultValue={klant} aria-label="Klant" className="h-9 rounded-md border border-border bg-card px-3 text-sm">
          <option value="">Alle klanten</option>
          {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">Toon</button>
      </form>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {COLUMNS.map((c) => (
          <Card key={c} className="p-4">
            <p className="text-xs text-muted-foreground">{c}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{count(c)}</p>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="overflow-x-auto xl:col-span-2">
          {rows.length ? (
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-5 py-3 font-medium">Script</th>
                  {COLUMNS.map((c) => <th key={c} className="px-2 py-3 text-center font-medium">{c}</th>)}
                  <th className="px-3 py-3 text-right font-medium">Klanten</th>
                  <th className="px-3 py-3 text-right font-medium">Kosten/klant</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ i, ad, st }) => (
                  <tr key={i.id} className="border-b border-border align-top last:border-0">
                    <td className="max-w-72 px-5 py-3">
                      <p className="font-medium">{i.title}</p>
                      <p className="text-xs text-muted-foreground">{nameOf.get(i.client_id) ?? "Klant"}{i.angle ? ` · ${i.angle}` : ""}</p>
                      {i.hook ? <p className="mt-1 line-clamp-2 text-xs">“{i.hook}”</p> : null}
                      {ad ? <Link href={`/creatives/${ad.id}`} className="text-xs underline">{ad.name}</Link> : null}
                    </td>
                    {(["Geschreven", "Gefilmd", "Gemonteerd", "Live"] as const).map((k) => (
                      <td key={k} className="px-2 py-3 text-center">{st[k] ? <Check className="mx-auto size-4 text-good" aria-label="ja" /> : <Minus className="mx-auto size-4 text-muted-foreground/40" aria-label="nee" />}</td>
                    ))}
                    <td className="px-2 py-3 text-center text-xs">
                      {st.Getest === "getest" ? <span className="rounded bg-good/15 px-1.5 py-0.5 font-medium text-good">getest</span>
                        : st.Getest === "onvoldoende" ? <span className="rounded bg-warn/15 px-1.5 py-0.5 font-medium text-[#8a6300]">onvoldoende getest</span>
                        : st.Getest === "geen-ad" ? <span className="text-muted-foreground">koppel advertentie</span>
                        : <Minus className="mx-auto size-4 text-muted-foreground/40" aria-label="nee" />}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{ad ? formatCount(ad.r.clients) : "–"}</td>
                    <td className={cn("px-3 py-3 text-right tabular-nums", ad?.r.clients && "font-semibold")}>{ad ? (ad.r.clients === null ? "N/B" : ad.r.clients ? formatEuro(ad.costPerClient) : "–") : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-5"><EmptyState title="Nog geen scripts" reason="Voeg rechts een script toe en koppel het later aan de advertentie die eruit voortkomt." /></div>
          )}
        </Card>
        {viewer.role !== "sales" ? (
          <Panel title="Script toevoegen">
            <ActionForm action={saveScriptAction} submit="Toevoegen">
              <Field label="Klant" htmlFor="client_id">
                <Select id="client_id" name="client_id" required defaultValue={klant}>
                  <option value="" disabled>Kies…</option>
                  {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Titel" htmlFor="title"><Input id="title" name="title" required placeholder="Bijv. Testimonial: 8 kg in 12 weken" /></Field>
              <Field label="Hook (eerste zin)" htmlFor="hook"><Input id="hook" name="hook" /></Field>
              <Field label="Angle" htmlFor="angle" hint="Bijv. resultaatgarantie, pijnpunt, social proof"><Input id="angle" name="angle" /></Field>
              <Field label="Script" htmlFor="script"><Textarea id="script" name="script" rows={5} /></Field>
              <Field label="Status" htmlFor="status">
                <Select id="status" name="status" defaultValue="script">
                  <option value="idee">Idee</option><option value="script">Geschreven</option><option value="gefilmd">Gefilmd</option><option value="gemonteerd">Gemonteerd</option><option value="live">Live</option>
                </Select>
              </Field>
              <Field label="Advertentie (als het live is)" htmlFor="ad_id" hint="Moet bij dezelfde klant horen.">
                <Select id="ad_id" name="ad_id" defaultValue="">
                  <option value="">—</option>
                  {adsByClient.map((g) => (
                    <optgroup key={g.id} label={g.name}>{g.ads.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>
                  ))}
                </Select>
              </Field>
            </ActionForm>
          </Panel>
        ) : null}
      </div>
    </>
  );
}
