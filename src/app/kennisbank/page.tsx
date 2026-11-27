import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Card, EmptyState, PageHeader, Panel } from "@/components/ui";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EVIDENCE_LABEL, KINDS, KIND_LABEL, type Evidence, type Kind } from "@/lib/knowledge";
import { formatDate } from "@/lib/clients";
import { cn } from "@/lib/utils";
import { KnowledgeForm } from "./knowledge-form";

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


const KIND_HUB: Record<string, string> = { kennis: "Kennis", creative: "Creative", script: "Script", logboek: "Logboek" };

/** ts_headline marks matches with <b>…</b>; rendered as <mark> without injecting HTML. */
function Highlight({ text }: { text: string }) {
  const parts = text.split(/(<b>.*?<\/b>)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("<b>") ? <mark key={i} className="rounded bg-brand/40 px-0.5">{part.slice(3, -4)}</mark> : <span key={i}>{part}</span>,
      )}
    </>
  );
}

export default async function KnowledgePage({ searchParams }: PageProps<"/kennisbank">) {
  const viewer = await requireViewer();
  const p = await searchParams;
  const q = typeof p.q === "string" ? p.q.trim() : "";
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").order("name");
  const clientList = clients ?? [];
  const chosen = clientList.find((c) => c.slug === p.klant) ?? null;
  const nameOf = new Map(clientList.map((c) => [c.id, c.name]));
  type Hit = { kind: string; id: string; client_id: string | null; title: string; snippet: string; rank: number; created: string | null };
  const { data: hitData } = q ? await supabase.rpc("search_knowledge", { p_query: q }) : { data: null };
  const hits = ((hitData ?? []) as Hit[]).filter((h) => !chosen || h.client_id === chosen.id || h.client_id === null);
  const linkOf = (h: Hit) =>
    h.kind === "creative" ? `/creatives/${h.id}` : h.kind === "script" ? "/creatives/scripts" : h.kind === "logboek" ? `/logboek${h.client_id ? `?klant=${clientList.find((c) => c.id === h.client_id)?.slug ?? ""}` : ""}` : `#k-${h.id}`;

  return (
    <>
      <PageHeader
        title="Knowledge Hub"
        description="Alles wat Fitly leerde, doorzoekbaar: learnings uit rapporten, scripts, creatives en het logboek. Zo wordt elke klant de volgende slimmer."
      />
      <form className="mb-6 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Zoek op bijv. resultaatgarantie, no-show, vrouwen 40+…" aria-label="Zoeken" className="h-10 w-full max-w-xl rounded-md border border-border bg-card px-3 text-sm" />
        <select name="klant" defaultValue={chosen?.slug ?? ""} aria-label="Klant" className="h-10 rounded-md border border-border bg-card px-3 text-sm">
          <option value="">Alle klanten</option>
          {clientList.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <button type="submit" className="h-10 rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground hover:brightness-95">Zoeken</button>
      </form>
      {q ? (
        <Panel title={`${hits.length} resultaten voor “${q}”`} description="Gesorteerd op relevantie, over learnings, creatives, scripts en het logboek." className="mb-6">
          {hits.length ? (
            <ul className="divide-y divide-border">
              {hits.map((h) => (
                <li key={h.kind + h.id} className="py-3 text-sm first:pt-0 last:pb-0">
                  <p>
                    <span className="mr-2 rounded border border-border px-1.5 py-0.5 text-xs">{KIND_HUB[h.kind] ?? h.kind}</span>
                    <Link href={linkOf(h)} className="font-medium hover:underline">{h.title}</Link>
                    <span className="text-xs text-muted-foreground"> · {h.client_id ? nameOf.get(h.client_id) ?? "klant" : "Algemeen"}{h.created ? ` · ${formatDate(h.created)}` : ""}</span>
                  </p>
                  {h.snippet ? <p className="mt-1 text-muted-foreground"><Highlight text={h.snippet} /></p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Niets gevonden" reason="Probeer een ander woord, of zoek zonder klantfilter." />
          )}
        </Panel>
      ) : null}
      <Knowledge
        clientId={chosen?.id ?? null}
        q=""
        kind={KINDS.find((k) => k === p.soort) ?? null}
        nameOf={nameOf}
        canAdd={viewer.role !== "sales"}
        clients={clientList}
        chosenSlug={chosen?.slug ?? null}
      />
    </>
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
            <Card key={i.id} className="scroll-mt-6 p-5"><span id={`k-${i.id}`} />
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
