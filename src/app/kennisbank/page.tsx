import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Card, EmptyState, PageHeader, Panel } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getFunnelRows } from "@/lib/performance";
import { todayAmsterdam } from "@/lib/period";
import { EVIDENCE_LABEL, KINDS, KIND_LABEL, opening, type Evidence, type Kind } from "@/lib/knowledge";
import { formatDate } from "@/lib/clients";
import { cn, formatEuro } from "@/lib/utils";
import { KnowledgeForm } from "./knowledge-form";

type Ad = {
  id: string;
  name: string;
  campaign_name: string | null;
  status: string | null;
  started_on: string | null;
  format: string | null;
  headline: string | null;
  body: string | null;
  post_url: string | null;
  client_id: string;
};
type Item = {
  id: string;
  kind: Kind;
  title: string;
  body: string | null;
  url: string | null;
  tags: string[];
  evidence: Evidence | null;
  client_id: string | null;
  created_at: string;
};
type Stats = { leads: number; intakes: number; clients: number; value: number };

const SORTS = { klanten: "Meeste klanten", leads: "Meeste leads", conversie: "Hoogste lead → klant" } as const;
type Sort = keyof typeof SORTS;

export default async function KnowledgePage({ searchParams }: PageProps<"/kennisbank">) {
  const viewer = await requireViewer();
  const p = await searchParams;
  const tab = p.tab === "kennis" ? "kennis" : "creatives";
  const q = typeof p.q === "string" ? p.q.trim() : "";
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").order("name");
  const clientList = clients ?? [];
  const chosen = clientList.find((c) => c.slug === p.klant) ?? null;
  const nameOf = new Map(clientList.map((c) => [c.id, c.name]));

  const tabLink = (t: string, label: string) => (
    <Link
      href={`/kennisbank?tab=${t}${chosen ? `&klant=${chosen.slug}` : ""}`}
      className={cn("border-b-2 px-1 pb-2 text-sm", tab === t ? "border-brand font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}
    >
      {label}
    </Link>
  );
  const clientFilter = (
    <form className="flex flex-wrap gap-2">
      <input type="hidden" name="tab" value={tab} />
      <select name="klant" defaultValue={chosen?.slug ?? ""} aria-label="Klant" className="h-9 rounded-md border border-border bg-card px-3 text-sm">
        <option value="">Alle klanten</option>
        {clientList.map((c) => (
          <option key={c.id} value={c.slug}>{c.name}</option>
        ))}
      </select>
      {tab === "creatives" ? (
        <select name="sort" defaultValue={typeof p.sort === "string" ? p.sort : "klanten"} aria-label="Sorteren" className="h-9 rounded-md border border-border bg-card px-3 text-sm">
          {Object.entries(SORTS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      ) : null}
      <input name="q" defaultValue={q} placeholder="Zoek in tekst…" aria-label="Zoeken" className="h-9 w-48 rounded-md border border-border bg-card px-3 text-sm" />
      <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">Filter</button>
    </form>
  );

  return (
    <>
      <PageHeader
        title="Kennisbank"
        description="Alle creatives met hun teksten en resultaten, plus scripts, funnels en learnings. Zo wordt elke klant de volgende slimmer."
      />
      <div className="mb-5 flex gap-5 border-b border-border">
        {tabLink("creatives", "Creatives")}
        {tabLink("kennis", "Learnings & scripts")}
      </div>
      <div className="mb-5">{clientFilter}</div>
      {tab === "creatives" ? (
        <Creatives
          clientId={chosen?.id ?? null}
          q={q}
          sort={(p.sort as Sort) in SORTS ? (p.sort as Sort) : "klanten"}
          nameOf={nameOf}
          showAll={p.alle === "1"}
          allHref={`/kennisbank?${new URLSearchParams({ ...(chosen ? { klant: chosen.slug } : {}), ...(typeof p.sort === "string" ? { sort: p.sort } : {}), ...(q ? { q } : {}), alle: "1" }).toString()}`}
        />
      ) : (
        <Knowledge
          clientId={chosen?.id ?? null}
          q={q}
          kind={KINDS.find((k) => k === p.soort) ?? null}
          nameOf={nameOf}
          canAdd={viewer.role !== "sales"}
          clients={clientList}
          chosenSlug={chosen?.slug ?? null}
        />
      )}
    </>
  );
}

const PAGE_SIZE = 24;

async function Creatives({
  clientId, q, sort, nameOf, showAll, allHref,
}: {
  clientId: string | null; q: string; sort: Sort; nameOf: Map<string, string>; showAll: boolean; allHref: string;
}) {
  const supabase = await createClient();
  // Ads in pages of 1000 and GHL results per ad summed in the database: nothing gets cut off.
  const [adData, funnel] = await Promise.all([
    fetchAll<Ad & { meta_ad_id: string }>((from, to) => {
      let query = supabase
        .from("ads")
        .select("id, meta_ad_id, name, campaign_name, status, started_on, format, headline, body, post_url, client_id")
        .order("started_on", { ascending: false })
        .order("id");
      if (clientId) query = query.eq("client_id", clientId);
      return query.range(from, to);
    }),
    getFunnelRows({ since: null, until: todayAmsterdam() }, clientId ?? undefined),
  ]);
  const byAdId = new Map(funnel.filter((r) => r.meta_ad_id).map((r) => [r.meta_ad_id as string, r]));
  const stats = new Map<string, Stats>();
  for (const a of adData) {
    const r = byAdId.get(a.meta_ad_id);
    if (r) stats.set(a.id, { leads: Number(r.leads), intakes: Number(r.intakes), clients: Number(r.clients), value: Number(r.deal_value ?? 0) });
  }
  const needle = q.toLowerCase();
  const ads = (adData as Ad[]).filter(
    (a) => !needle || [a.name, a.headline, a.body, a.campaign_name].some((t) => (t ?? "").toLowerCase().includes(needle)),
  );
  const st = (a: Ad) => stats.get(a.id) ?? { leads: 0, intakes: 0, clients: 0, value: 0 };
  const conv = (s: Stats) => (s.leads >= 5 ? s.clients / s.leads : -1);
  ads.sort((a, b) =>
    sort === "leads" ? st(b).leads - st(a).leads : sort === "conversie" ? conv(st(b)) - conv(st(a)) : st(b).clients - st(a).clients || st(b).leads - st(a).leads,
  );

  // Same headline + opening line = same message, whatever the video.
  const messages = new Map<string, { client: string; headline: string; opening: string; ads: number } & Stats>();
  for (const a of ads) {
    if (!a.body && !a.headline) continue;
    const key = `${a.client_id}|${a.headline ?? ""}|${opening(a.body)}`;
    const m = messages.get(key) ?? { client: nameOf.get(a.client_id) ?? "", headline: a.headline ?? "", opening: opening(a.body), ads: 0, leads: 0, intakes: 0, clients: 0, value: 0 };
    const s = st(a);
    m.ads++;
    m.leads += s.leads;
    m.intakes += s.intakes;
    m.clients += s.clients;
    m.value += s.value;
    messages.set(key, m);
  }
  const messageList = [...messages.values()].filter((m) => m.leads > 0).sort((a, b) => b.clients - a.clients || b.leads - a.leads).slice(0, 12);

  if (ads.length === 0) return <EmptyState title="Geen creatives gevonden" reason={q ? "Niets past bij je zoekopdracht." : "Voor deze klant staan nog geen ads in FITLY OS."} />;
  return (
    <div className="space-y-5">
      {messageList.length ? (
        <Panel title="Welke boodschap werkt?" description="Ads gegroepeerd op headline en openingszin. Kosten per klant per ad volgen met de Meta-sync in fase 2; nu tellen leads en klanten uit GHL.">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4 font-medium">Boodschap</th>
                  <th className="py-2 pr-4 text-right font-medium">Ads</th>
                  <th className="py-2 pr-4 text-right font-medium">Leads</th>
                  <th className="py-2 pr-4 text-right font-medium">Klanten</th>
                  <th className="py-2 pr-4 text-right font-medium">Lead → klant</th>
                  <th className="py-2 text-right font-medium">Dealwaarde</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {messageList.map((m) => (
                  <tr key={m.client + m.headline + m.opening}>
                    <td className="max-w-md py-2 pr-4">
                      <span className="block truncate font-medium">{m.headline || "(geen headline)"}</span>
                      <span className="block truncate text-xs text-muted-foreground">{m.opening} · {m.client}</span>
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{m.ads}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{m.leads}</td>
                    <td className="py-2 pr-4 text-right font-medium tabular-nums">{m.clients}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{m.leads >= 5 ? `${Math.round((m.clients / m.leads) * 100)}%` : "te weinig data"}</td>
                    <td className="py-2 text-right tabular-nums">{formatEuro(m.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      <p className="text-sm text-muted-foreground">
        {showAll || ads.length <= PAGE_SIZE ? `${ads.length} creatives` : `Top ${PAGE_SIZE} van ${ads.length} creatives (${SORTS[sort].toLowerCase()})`}
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(showAll ? ads : ads.slice(0, PAGE_SIZE)).map((a) => {
          const s = st(a);
          return (
            <Card key={a.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold" title={a.name}>{a.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {nameOf.get(a.client_id)} · {a.format ?? "Format onbekend"} · {a.started_on ? `sinds ${formatDate(a.started_on)}` : "startdatum onbekend"}
                  </p>
                </div>
                {a.status ? <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs">{a.status}</span> : null}
              </div>
              {a.headline ? <p className="mt-3 text-sm font-medium">{a.headline}</p> : null}
              {a.body ? (
                <details className="mt-1 text-sm text-muted-foreground">
                  <summary className="cursor-pointer list-none">
                    <span className="line-clamp-3 whitespace-pre-line">{a.body}</span>
                    <span className="mt-1 block text-xs font-medium text-foreground underline">Hele tekst</span>
                  </summary>
                  <p className="mt-2 whitespace-pre-line">{a.body}</p>
                </details>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">Tekst staat alleen in de post zelf.</p>
              )}
              <div className="mt-auto grid grid-cols-4 gap-2 border-t border-border pt-3 text-center">
                {[["Leads", s.leads], ["Intakes", s.intakes], ["Klanten", s.clients]].map(([l, v]) => (
                  <div key={l as string}>
                    <p className="text-[11px] text-muted-foreground">{l}</p>
                    <p className="font-semibold tabular-nums">{v}</p>
                  </div>
                ))}
                <div>
                  <p className="text-[11px] text-muted-foreground">Dealwaarde</p>
                  <p className="font-semibold tabular-nums">{formatEuro(s.value)}</p>
                </div>
              </div>
              {a.post_url ? (
                <a href={a.post_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs underline">
                  Bekijk op Facebook <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : null}
            </Card>
          );
        })}
      </div>
      {!showAll && ads.length > PAGE_SIZE ? (
        <div className="flex justify-center">
          <Link href={allHref} className="rounded-md border border-border px-4 py-2 text-sm hover:bg-muted">
            Toon alle {ads.length} creatives
          </Link>
        </div>
      ) : null}
    </div>
  );
}

async function Knowledge({
  clientId, q, kind, nameOf, canAdd, clients, chosenSlug,
}: {
  clientId: string | null; q: string; kind: Kind | null; nameOf: Map<string, string>; canAdd: boolean;
  clients: { id: string; name: string }[]; chosenSlug: string | null;
}) {
  const supabase = await createClient();
  let query = supabase.from("knowledge_items").select("id, kind, title, body, url, tags, evidence, client_id, created_at").order("created_at", { ascending: false });
  if (clientId) query = query.or(`client_id.eq.${clientId},client_id.is.null`);
  if (kind) query = query.eq("kind", kind);
  const { data } = await query;
  const needle = q.toLowerCase();
  const items = ((data ?? []) as Item[]).filter(
    (i) => !needle || [i.title, i.body, i.tags.join(" ")].some((t) => (t ?? "").toLowerCase().includes(needle)),
  );
  const chip = (k: Kind | null, label: string) => (
    <Link
      key={label}
      href={`/kennisbank?tab=kennis${k ? `&soort=${k}` : ""}${chosenSlug ? `&klant=${chosenSlug}` : ""}`}
      className={cn("rounded-md px-3 py-1.5 text-sm", kind === k ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}
    >
      {label}
    </Link>
  );
  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap gap-1">{[chip(null, "Alles"), ...KINDS.map((k) => chip(k, KIND_LABEL[k]))]}</nav>
      {items.length === 0 ? (
        <EmptyState title="Nog niets vastgelegd" reason="Leg learnings, scripts en funnels vast, zodat het team ze bij de volgende klant terugvindt." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((i) => (
            <Card key={i.id} className="p-5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-muted px-2 py-0.5 font-medium">{KIND_LABEL[i.kind]}</span>
                {i.evidence ? (
                  <span className={cn("rounded px-2 py-0.5", i.evidence === "bewezen" ? "bg-good/15 text-good" : i.evidence === "hypothese" ? "bg-warn/15 text-warn" : i.evidence === "datagat" ? "bg-bad/10 text-bad" : "bg-muted")}>
                    {EVIDENCE_LABEL[i.evidence]}
                  </span>
                ) : null}
                <span className="text-muted-foreground">{i.client_id ? nameOf.get(i.client_id) : "Algemeen"} · {formatDate(i.created_at.slice(0, 10))}</span>
              </div>
              <p className="mt-2 font-semibold">{i.title}</p>
              {i.body ? <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{i.body}</p> : null}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {i.tags.map((t) => (
                  <span key={t} className="rounded-full border border-border px-2 py-0.5 text-xs">{t}</span>
                ))}
                {i.url ? (
                  <a href={i.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs underline">
                    Openen <ExternalLink className="size-3" aria-hidden />
                  </a>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
      {canAdd ? (
        <details className="rounded-xl border border-border bg-card p-5">
          <summary className="cursor-pointer text-sm font-semibold">Iets toevoegen aan de kennisbank</summary>
          <div className="mt-4">
            <KnowledgeForm clients={clients} />
          </div>
        </details>
      ) : null}
    </div>
  );
}
