import { Check } from "lucide-react";
import { EmptyState, Panel } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/form";
import { TaskList } from "@/components/task-list";
import { addRoadmapAction, setRoadmapStatusAction, startChecklistAction, toggleChecklistAction } from "@/app/ops-actions";
import { createClient } from "@/lib/supabase/server";
import { getTasks } from "@/lib/tasks";
import { cn } from "@/lib/utils";

const ROADMAP_STATUS: Record<string, string> = { gepland: "Gepland", bezig: "Bezig", klaar: "Klaar", vervallen: "Vervallen" };
const HORIZONS = [
  { h: 3, title: "Komende 3 maanden", hint: "Concreet: campagnes, tests, filmdagen" },
  { h: 6, title: "Komende 6 maanden", hint: "Richting: nieuwe aanbiedingen, doelgroepen, funnel" },
  { h: 12, title: "Komende 12 maanden", hint: "Ambitie: groei, verlenging, nieuwe locaties" },
];

function monthLabel(d: string | null) {
  if (!d) return null;
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("nl-NL", { month: "long", year: "numeric" });
}

export async function RoadmapSection({ clientId, slug, canWrite }: { clientId: string; slug: string; canWrite: boolean }) {
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("roadmap_items")
    .select("id, horizon, target_month, title, details, status")
    .eq("client_id", clientId)
    .order("target_month", { ascending: true, nullsFirst: false });
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {HORIZONS.map(({ h, title, hint }) => {
          const list = (items ?? []).filter((i) => i.horizon === h);
          return (
            <Panel key={h} title={title} description={hint}>
              {list.length ? (
                <ul className="divide-y divide-border">
                  {list.map((i) => (
                    <li key={i.id} className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className={cn("font-medium", i.status === "vervallen" && "text-muted-foreground line-through")}>{i.title}</p>
                        <p className="text-xs text-muted-foreground">{[monthLabel(i.target_month), i.details].filter(Boolean).join(" · ")}</p>
                      </div>
                      {canWrite ? (
                        <form action={setRoadmapStatusAction} className="flex shrink-0 gap-1">
                          <input type="hidden" name="id" value={i.id} />
                          <input type="hidden" name="slug" value={slug} />
                          <select name="status" defaultValue={i.status} aria-label="Status" className="h-8 rounded-md border border-border bg-card px-2 text-xs">
                            {Object.entries(ROADMAP_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                          <button type="submit" className="h-8 rounded-md border border-border px-2 text-xs hover:bg-muted">Opslaan</button>
                        </form>
                      ) : <span className="text-xs">{ROADMAP_STATUS[i.status]}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Nog niets gepland.</p>
              )}
            </Panel>
          );
        })}
      </div>
      {canWrite ? (
        <Panel title="Toevoegen aan roadmap" className="h-fit">
          <ActionForm action={addRoadmapAction} submit="Toevoegen">
            <input type="hidden" name="client_id" value={clientId} />
            <input type="hidden" name="slug" value={slug} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Termijn" htmlFor="horizon">
                <Select id="horizon" name="horizon" defaultValue="3">
                  <option value="3">3 maanden</option><option value="6">6 maanden</option><option value="12">12 maanden</option>
                </Select>
              </Field>
              <Field label="Maand" htmlFor="target_month"><Input id="target_month" name="target_month" type="month" /></Field>
            </div>
            <Field label="Doel of actie" htmlFor="rm_title"><Input id="rm_title" name="title" required placeholder="Bijv. nieuwe angle testen: afvallen na zwangerschap" /></Field>
            <Field label="Toelichting" hint="Waarom, en op welke data is het gebaseerd?" htmlFor="rm_details"><Textarea id="rm_details" name="details" rows={3} /></Field>
          </ActionForm>
        </Panel>
      ) : null}
    </div>
  );
}

export async function ChecklistSection({ clientId, slug, canWrite, today, viewerId, isManager }: { clientId: string; slug: string; canWrite: boolean; today: string; viewerId: string; isManager: boolean }) {
  const supabase = await createClient();
  const [{ data: items }, tasks] = await Promise.all([
    supabase.from("checklist_items").select("id, kind, position, title, done, done_at").eq("client_id", clientId).order("position"),
    getTasks({ status: "open", clientId }),
  ]);
  const lists = (["onboarding", "offboarding"] as const).map((kind) => ({ kind, list: (items ?? []).filter((i) => i.kind === kind) }));
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {lists.map(({ kind, list }) => {
        const done = list.filter((i) => i.done).length;
        return (
          <Panel key={kind} title={kind === "onboarding" ? "Onboarding" : "Offboarding"} description={list.length ? `${done} van ${list.length} stappen klaar` : kind === "onboarding" ? "Vaste stappen voor een nieuwe klant." : "Vaste stappen als een klant stopt."}>
            {list.length ? (
              <ul className="space-y-2">
                {list.map((i) => (
                  <li key={i.id} className="flex items-start gap-2.5 text-sm">
                    {canWrite ? (
                      <form action={toggleChecklistAction}>
                        <input type="hidden" name="id" value={i.id} />
                        <input type="hidden" name="slug" value={slug} />
                        <input type="hidden" name="done" value={i.done ? "0" : "1"} />
                        <button type="submit" aria-label={i.done ? "Zet terug" : "Markeer als klaar"} className={cn("mt-0.5 flex size-5 items-center justify-center rounded border", i.done ? "border-good bg-good text-white" : "border-border hover:border-foreground")}>
                          {i.done ? <Check className="size-3.5" aria-hidden /> : null}
                        </button>
                      </form>
                    ) : null}
                    <span className={cn(i.done && "text-muted-foreground line-through")}>{i.title}</span>
                  </li>
                ))}
              </ul>
            ) : canWrite ? (
              <form action={startChecklistAction}>
                <input type="hidden" name="client_id" value={clientId} />
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="kind" value={kind} />
                <button type="submit" className="h-9 rounded-md border border-border px-3 text-sm hover:bg-muted">{kind === "onboarding" ? "Onboarding starten" : "Offboarding starten"}</button>
              </form>
            ) : (
              <p className="text-sm text-muted-foreground">Niet gestart.</p>
            )}
          </Panel>
        );
      })}
      <Panel title="Open taken voor deze klant">
        {tasks.length ? <TaskList tasks={tasks} today={today} showClient={false} viewerId={viewerId} isManager={isManager} /> : <EmptyState title="Geen open taken" reason="Taken voeg je toe op de pagina Taken." />}
      </Panel>
    </div>
  );
}
