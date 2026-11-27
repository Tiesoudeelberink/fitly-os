import Link from "next/link";
import { Bot, KeyRound } from "lucide-react";
import { Card, EmptyState, PageHeader, Panel } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Field, Select, Textarea } from "@/components/form";
import { addTaskAction } from "@/app/ops-actions";
import { addKnowledgeAction } from "@/app/kennisbank/actions";
import { runAiAction } from "./actions";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AI_DAILY_LIMIT, AI_KINDS, AI_MODEL, AiOutput, aiConfigured, type AiKind } from "@/lib/ai";
import { formatDate } from "@/lib/clients";
import { cn } from "@/lib/utils";

// A Fitly AI request can take a minute or more (adaptive thinking on a full account context).
export const maxDuration = 300;

const LEVEL: Record<AiOutput["inzichten"][number]["niveau"], { label: string; className: string }> = {
  bewezen: { label: "Bewezen", className: "bg-good/15 text-good" },
  mogelijke_verklaring: { label: "Mogelijke verklaring", className: "bg-warn/15 text-warn" },
  hypothese: { label: "Hypothese", className: "bg-muted text-muted-foreground" },
};
const SELECT = "id, client_id, kind, question, output, model, data_until, input_tokens, output_tokens, created_at, clients(name), profiles(full_name, email)";
const PRIORITY = { hoog: "1", normaal: "2", laag: "3" } as const;

type Row = {
  id: string; client_id: string | null; kind: AiKind; question: string | null; output: unknown; model: string;
  data_until: string; input_tokens: number | null; output_tokens: number | null; created_at: string;
  clients: { name: string } | null; profiles: { full_name: string | null; email: string } | null;
};

function asText(o: AiOutput): string {
  return [
    o.samenvatting,
    "",
    ...o.inzichten.map((i) => `• [${LEVEL[i.niveau].label}] ${i.tekst} (${i.onderbouwing})`),
    "",
    ...o.acties.map((a) => `→ ${a.tekst} (${a.prioriteit}): ${a.waarom}`),
    "",
    ...o.onderdelen.flatMap((p) => [p.titel, p.inhoud, ""]),
    o.ontbrekende_data.length ? `Ontbrekende data: ${o.ontbrekende_data.join("; ")}` : "",
  ].join("\n").trim();
}

export default async function AiPage({ searchParams }: PageProps<"/ai">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const supabase = await createClient();
  const configured = aiConfigured();
  const [{ data: clients }, { data: history }] = await Promise.all([
    supabase.from("clients").select("id, name").eq("is_demo", false).in("status", ["actief", "onboarding", "gepauzeerd"]).order("name"),
    supabase
      .from("ai_outputs")
      .select(SELECT)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);
  const rows = (history ?? []) as unknown as Row[];
  const chosenId = typeof sp.resultaat === "string" ? sp.resultaat : rows[0]?.id;
  // An older result (outside the list) is fetched on its own; RLS decides whether it may be read.
  let chosen = rows.find((r) => r.id === chosenId) ?? null;
  if (!chosen && chosenId && /^[0-9a-f-]{36}$/i.test(chosenId)) {
    const { data: one } = await supabase.from("ai_outputs").select(SELECT).eq("id", chosenId).maybeSingle();
    chosen = (one as unknown as Row | null) ?? null;
  }
  const parsed = chosen ? AiOutput.safeParse(chosen.output) : null;
  const out = parsed?.success ? parsed.data : null;
  const preKlant = typeof sp.klant === "string" && (clients ?? []).some((c) => c.id === sp.klant) ? sp.klant : "";
  const preKind = typeof sp.soort === "string" && sp.soort in AI_KINDS ? sp.soort : "account_analyse";
  const canWrite = viewer.role !== "sales";

  return (
    <>
      <PageHeader
        title="Fitly AI"
        description="Analyses, briefings en plannen op basis van de echte data in FITLY OS. Elk inzicht krijgt een bewijsniveau. Fitly AI adviseert alleen: het wijzigt niets in Meta of GHL en stuurt niets naar klanten."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {configured ? (
            <Panel title="Nieuwe aanvraag" description={`Duurt meestal 30 tot 90 seconden, maximaal ${AI_DAILY_LIMIT} aanvragen per persoon per dag. De AI krijgt geaggregeerde cijfers en de teksten uit klantnotities, logboek, taken en learnings; geen leadgegevens uit GHL. Zet daarom geen namen of contactgegevens van leads in die vrije teksten.`}>
              <ActionForm action={runAiAction} reset={false} submit="Laat Fitly AI werken">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Wat wil je?" htmlFor="kind">
                    <Select id="kind" name="kind" defaultValue={preKind}>
                      {(Object.keys(AI_KINDS) as AiKind[]).map((k) => <option key={k} value={k}>{AI_KINDS[k].label}</option>)}
                    </Select>
                  </Field>
                  <Field label="Klant" htmlFor="client_id" hint="Verplicht, behalve bij een algemene vraag (dan kijkt de AI over alle klanten).">
                    <Select id="client_id" name="client_id" defaultValue={preKlant}>
                      <option value="">Alle klanten (alleen bij een vraag)</option>
                      {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </Select>
                  </Field>
                </div>
                <Field label="Vraag of extra opdracht" htmlFor="question" hint="Verplicht bij 'Vraag aan Fitly AI'. Bij de andere opties optioneel, bijv. 'focus op de nieuwe EMS-campagne'.">
                  <Textarea id="question" name="question" rows={3} maxLength={2000} placeholder="Bijv. Welke hooks werken het best bij personal trainers, en waarom?" />
                </Field>
              </ActionForm>
            </Panel>
          ) : (
            <Card className="flex gap-4 p-5">
              <KeyRound className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
              <div className="text-sm">
                <p className="font-semibold">Fitly AI is nog niet ingesteld</p>
                <p className="mt-1 text-muted-foreground">
                  Er staat nog geen Anthropic API-sleutel op de server. Een manager zet <code className="rounded bg-muted px-1">ANTHROPIC_API_KEY</code> in
                  Vercel → Project → Settings → Environment Variables en start een nieuwe deploy. Daarna verschijnt hier het aanvraagformulier.
                  De sleutel blijft alleen op de server. Model: {AI_MODEL}.
                </p>
              </div>
            </Card>
          )}

          {chosen && out ? (
            <Card className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{AI_KINDS[chosen.kind].label}</p>
                  <h2 className="mt-1 text-lg font-semibold">{chosen.clients?.name ?? "Alle klanten"}</h2>
                  {chosen.question ? <p className="mt-1 text-sm text-muted-foreground">“{chosen.question}”</p> : null}
                </div>
                <CopyButton text={asText(out)} label="Kopieer tekst" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Bron: FITLY OS-data t/m {formatDate(chosen.data_until)} · {chosen.model} · gemaakt {new Date(chosen.created_at).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", dateStyle: "short", timeStyle: "short" })} door {chosen.profiles?.full_name ?? chosen.profiles?.email ?? "onbekend"}.
                Controleer cijfers in het Command Center voordat je ze deelt.
              </p>

              <p className="mt-4 text-sm leading-relaxed">{out.samenvatting}</p>

              {out.inzichten.length ? (
                <section className="mt-6">
                  <h3 className="text-sm font-semibold">Inzichten</h3>
                  <ul className="mt-2 space-y-3">
                    {out.inzichten.map((i, n) => (
                      <li key={n} className="rounded-md border border-border p-3 text-sm">
                        <span className={cn("mr-2 rounded px-1.5 py-0.5 text-xs font-medium", LEVEL[i.niveau].className)}>{LEVEL[i.niveau].label}</span>
                        {i.tekst}
                        <p className="mt-1 text-xs text-muted-foreground">Onderbouwing: {i.onderbouwing}</p>
                        {canWrite ? (
                          <details className="mt-2 text-xs">
                            <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Bewaar als learning</summary>
                            <ActionForm action={addKnowledgeAction} submit="Opslaan in Knowledge Hub" className="mt-2 space-y-2">
                              <input type="hidden" name="kind" value="learning" />
                              <input type="hidden" name="client_id" value={chosen.client_id ?? ""} />
                              <input type="hidden" name="title" value={i.tekst.slice(0, 140)} />
                              <input type="hidden" name="body" value={`${i.tekst}\n\nOnderbouwing: ${i.onderbouwing}\n\nVoorgesteld door Fitly AI (${formatDate(chosen.data_until)}), gecontroleerd door het team.`} />
                              <input type="hidden" name="url" value="" />
                              <input type="hidden" name="tags" value="fitly-ai" />
                              <Field label="Bewijsniveau (controleer zelf)" htmlFor={`ev-${n}`}>
                                <Select id={`ev-${n}`} name="evidence" defaultValue={i.niveau}>
                                  <option value="bewezen">Bewezen met data</option>
                                  <option value="mogelijke_verklaring">Mogelijke verklaring</option>
                                  <option value="hypothese">Hypothese</option>
                                </Select>
                              </Field>
                            </ActionForm>
                          </details>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {out.acties.length ? (
                <section className="mt-6">
                  <h3 className="text-sm font-semibold">Aanbevolen acties</h3>
                  <p className="text-xs text-muted-foreground">Voorstellen: het team beslist. Maak er een taak van om het op te volgen.</p>
                  <ul className="mt-2 space-y-3">
                    {out.acties.map((a, n) => (
                      <li key={n} className="rounded-md border border-border p-3 text-sm">
                        <p><span className={cn("mr-2 rounded px-1.5 py-0.5 text-xs font-medium", a.prioriteit === "hoog" ? "bg-bad/15 text-bad" : "bg-muted text-muted-foreground")}>{a.prioriteit}</span>{a.tekst}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{a.waarom}</p>
                        <ActionForm action={addTaskAction} submit="Maak taak" className="mt-2 flex flex-wrap items-center gap-3">
                          <input type="hidden" name="title" value={a.tekst.slice(0, 200)} />
                          <input type="hidden" name="details" value={`Uit Fitly AI (${AI_KINDS[chosen.kind].label}, ${formatDate(chosen.data_until)}): ${a.waarom}`} />
                          <input type="hidden" name="client_id" value={chosen.client_id ?? ""} />
                          <input type="hidden" name="priority" value={PRIORITY[a.prioriteit]} />
                          <input type="hidden" name="assignee" value={viewer.userId} />
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {out.onderdelen.map((p, n) => (
                <section key={n} className="mt-6">
                  <h3 className="text-sm font-semibold">{p.titel}</h3>
                  <div className="mt-2 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm leading-relaxed">{p.inhoud}</div>
                </section>
              ))}

              {out.ontbrekende_data.length ? (
                <section className="mt-6">
                  <h3 className="text-sm font-semibold">Datagaten</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {out.ontbrekende_data.map((d, n) => <li key={n}>{d}</li>)}
                  </ul>
                </section>
              ) : null}
            </Card>
          ) : chosen ? (
            <Card className="p-5 text-sm text-bad">Dit resultaat kon niet worden gelezen.</Card>
          ) : (
            <EmptyState title="Nog geen resultaten" reason={configured ? "Doe hierboven een eerste aanvraag." : "Zodra Fitly AI is ingesteld, verschijnen de resultaten hier."} />
          )}
        </div>

        <Panel title="Eerdere resultaten" description="Alles wordt bewaard met datum en model, zodat advies later te toetsen is.">
          {rows.length ? (
            <ul className="-mx-2 space-y-1">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/ai?resultaat=${r.id}`} className={cn("flex items-start gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted", r.id === chosen?.id && "bg-muted")}>
                    <Bot className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{AI_KINDS[r.kind]?.label ?? r.kind} · {r.clients?.name ?? "Alle klanten"}</span>
                      <span className="block text-xs text-muted-foreground">{formatDate(r.created_at.slice(0, 10))}{r.question ? ` · ${r.question.slice(0, 60)}` : ""}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nog niets.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
