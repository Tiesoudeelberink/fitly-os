import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/form";
import { TaskList } from "@/components/task-list";
import { addTaskAction } from "@/app/ops-actions";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayAmsterdam } from "@/lib/period";
import { getTasks, getTeam, type Task } from "@/lib/tasks";
import { cn } from "@/lib/utils";

export default async function TasksPage({ searchParams }: PageProps<"/taken">) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const done = sp.toon === "klaar";
  const mine = sp.wie !== "alle";
  const today = todayAmsterdam();
  const supabase = await createClient();
  const [tasks, team, { data: clients }] = await Promise.all([
    getTasks({ status: done ? "klaar" : "open", assignee: mine ? viewer.userId : undefined, limit: done ? 100 : 300 }),
    getTeam(),
    supabase.from("clients").select("id, name").in("status", ["actief", "onboarding", "gepauzeerd"]).order("name"),
  ]);

  const weekEnd = addDays(today, 7);
  const groups: [string, Task[]][] = done
    ? [["Afgerond", tasks]]
    : [
        ["Te laat", tasks.filter((t) => t.due_date && t.due_date < today)],
        ["Vandaag", tasks.filter((t) => t.due_date === today)],
        ["Komende 7 dagen", tasks.filter((t) => t.due_date && t.due_date > today && t.due_date <= weekEnd)],
        ["Later", tasks.filter((t) => t.due_date && t.due_date > weekEnd)],
        ["Zonder datum", tasks.filter((t) => !t.due_date)],
      ];
  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} className={cn("rounded-md px-3 py-1.5 text-sm", active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")}>
      {label}
    </Link>
  );
  const q = (o: { toon?: string; wie?: string }) => {
    const p = new URLSearchParams();
    if ((o.toon ?? (done ? "klaar" : "")) === "klaar") p.set("toon", "klaar");
    if ((o.wie ?? (mine ? "" : "alle")) === "alle") p.set("wie", "alle");
    return `/taken${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Taken" description="Actiepunten en deadlines van het team, per klant of algemeen." />
      <div className="mb-5 flex flex-wrap gap-2">
        <nav className="flex gap-1">
          {tab(q({ toon: "" }), "Open", !done)}
          {tab(q({ toon: "klaar" }), "Afgerond", done)}
        </nav>
        <span className="mx-1 w-px bg-border" />
        <nav className="flex gap-1">
          {tab(q({ wie: "" }), "Mijn taken", mine)}
          {tab(q({ wie: "alle" }), "Hele team", !mine)}
        </nav>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {tasks.length === 0 ? (
            <EmptyState title={done ? "Nog niets afgerond" : "Geen open taken"} reason={mine ? "Taken die aan jou of aan niemand zijn toegewezen staan hier." : "Voeg rechts een taak toe."} />
          ) : (
            groups
              .filter(([, list]) => list.length)
              .map(([title, list]) => (
                <Panel key={title} title={`${title} (${list.length})`}>
                  <TaskList tasks={list} today={today} viewerId={viewer.userId} isManager={viewer.role === "manager"} />
                </Panel>
              ))
          )}
        </div>
        <Panel title="Nieuwe taak" className="h-fit lg:col-span-2">
          <ActionForm action={addTaskAction} submit="Taak toevoegen">
            <Field label="Taak" htmlFor="title"><Input id="title" name="title" required placeholder="Bijv. nieuwe hooks schrijven voor Samson" /></Field>
            <Field label="Toelichting" htmlFor="details"><Textarea id="details" name="details" rows={2} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Klant" htmlFor="client_id">
                <Select id="client_id" name="client_id" defaultValue="">
                  <option value="">Algemeen</option>
                  {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Deadline" htmlFor="due_date"><Input id="due_date" name="due_date" type="date" /></Field>
              <Field label="Prioriteit" htmlFor="priority">
                <Select id="priority" name="priority" defaultValue="2">
                  <option value="1">Hoog</option><option value="2">Normaal</option><option value="3">Laag</option>
                </Select>
              </Field>
              <Field label="Voor" htmlFor="assignee">
                <Select id="assignee" name="assignee" defaultValue={viewer.userId}>
                  <option value="">Niemand (team)</option>
                  {team.map((p) => <option key={p.user_id} value={p.user_id}>{p.full_name ?? p.email}</option>)}
                </Select>
              </Field>
            </div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
