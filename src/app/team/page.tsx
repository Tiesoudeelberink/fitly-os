import { redirect } from "next/navigation";
import { Card, PageHeader, Panel } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/form";
import { addEvaluationAction, inviteAction } from "@/app/ops-actions";
import { requireViewer, ROLE_LABEL, type Role } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { formatDate } from "@/lib/clients";
import { addDays, amsterdamDate, todayAmsterdam } from "@/lib/period";

export default async function TeamPage() {
  const viewer = await requireViewer();
  if (viewer.role !== "manager") redirect("/vandaag");
  const today = todayAmsterdam();
  const since = addDays(today, -29);
  const supabase = await createClient();
  const [{ data: profiles }, { data: invites }, { data: assignments }, { data: log }, { data: tasks }, { data: evals }] = await Promise.all([
    supabase.from("profiles").select("user_id, full_name, email, role").order("full_name"),
    supabase.from("invites").select("email, full_name, role, created_at").order("created_at", { ascending: false }),
    supabase.from("client_assignments").select("profile_id, clients(name, status)"),
    fetchAll<{ created_by: string | null; kind: string }>((from, to) =>
      supabase.from("activity_log").select("created_by, kind").gte("happened_on", since).order("id").range(from, to)).then((data) => ({ data })),
    fetchAll<{ assignee: string | null; status: string; due_date: string | null; done_at: string | null }>((from, to) =>
      supabase.from("tasks").select("assignee, status, due_date, done_at").order("id").range(from, to)).then((data) => ({ data })),
    supabase.from("employee_evaluations").select("id, profile_id, period_start, period_end, score, strengths, improvements, agreements, created_at").order("period_end", { ascending: false }),
  ]);
  const members = profiles ?? [];
  const pending = (invites ?? []).filter((i) => !members.some((m) => m.email === i.email));
  const nameOf = new Map(members.map((m) => [m.user_id, m.full_name ?? m.email]));

  return (
    <>
      <PageHeader title="Team" description="Wie werkt aan welke klanten, wat er de laatste 30 dagen is vastgelegd, uitnodigingen en evaluaties. Alleen zichtbaar voor managers." />
      <Card className="mb-6 overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-5 py-3 font-medium">Teamlid</th>
              <th className="px-3 py-3 font-medium">Rol</th>
              <th className="px-3 py-3 font-medium">Klanten</th>
              <th className="px-3 py-3 text-right font-medium">Logregels (30 d)</th>
              <th className="px-3 py-3 text-right font-medium">Taken klaar (30 d)</th>
              <th className="px-5 py-3 text-right font-medium">Open / te laat</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const own = (assignments ?? []).filter((a) => a.profile_id === m.user_id).map((a) => a.clients as unknown as { name: string; status: string } | null).filter((c) => c && c.status !== "gestopt");
              const logs = (log ?? []).filter((l) => l.created_by === m.user_id).length;
              const myTasks = (tasks ?? []).filter((t) => t.assignee === m.user_id);
              const doneRecent = myTasks.filter((t) => t.status === "klaar" && t.done_at && amsterdamDate(t.done_at) >= since).length;
              const open = myTasks.filter((t) => t.status === "open");
              const late = open.filter((t) => t.due_date && t.due_date < today).length;
              return (
                <tr key={m.user_id} className="border-b border-border align-top last:border-0">
                  <td className="px-5 py-3"><p className="font-medium">{m.full_name ?? m.email}</p><p className="text-xs text-muted-foreground">{m.email}</p></td>
                  <td className="px-3 py-3">{ROLE_LABEL[m.role as Role]}</td>
                  <td className="px-3 py-3 text-xs">{own.length ? own.map((c) => c!.name).join(", ") : <span className="text-muted-foreground">Geen toegewezen (toewijzen op het klantprofiel)</span>}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{logs}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{doneRecent}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{open.length}{late ? <span className="text-bad"> / {late}</span> : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Teamlid uitnodigen" description="Alleen uitgenodigde e-mailadressen kunnen inloggen. De rol bepaalt wat iemand ziet: media buyers alleen hun eigen klanten.">
          <ActionForm action={inviteAction} submit="Uitnodigen">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="E-mailadres" htmlFor="email"><Input id="email" name="email" type="email" required /></Field>
              <Field label="Naam" htmlFor="full_name"><Input id="full_name" name="full_name" /></Field>
              <Field label="Rol" htmlFor="role">
                <Select id="role" name="role" defaultValue="media_buyer">
                  <option value="media_buyer">Media buyer</option><option value="sales">Sales</option><option value="manager">Manager</option>
                </Select>
              </Field>
            </div>
          </ActionForm>
          {pending.length ? (
            <div className="mt-5">
              <p className="text-xs font-medium text-muted-foreground">Uitgenodigd, nog niet ingelogd</p>
              <ul className="mt-2 space-y-1 text-sm">
                {pending.map((i) => <li key={i.email}>{i.full_name ? `${i.full_name} · ` : ""}{i.email} <span className="text-muted-foreground">· {ROLE_LABEL[i.role as Role]}</span></li>)}
              </ul>
            </div>
          ) : null}
        </Panel>
        <Panel title="Evaluatie vastleggen" description="Alleen managers zien en schrijven evaluaties.">
          <ActionForm action={addEvaluationAction} submit="Evaluatie opslaan">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Teamlid" htmlFor="profile_id">
                <Select id="profile_id" name="profile_id" required defaultValue="">
                  <option value="" disabled>Kies…</option>
                  {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.full_name ?? m.email}</option>)}
                </Select>
              </Field>
              <Field label="Van" htmlFor="period_start"><Input id="period_start" name="period_start" type="date" required defaultValue={addDays(today, -89)} /></Field>
              <Field label="Tot" htmlFor="period_end"><Input id="period_end" name="period_end" type="date" required defaultValue={today} /></Field>
            </div>
            <Field label="Score (1–10, optioneel)" htmlFor="ev_score"><Input id="ev_score" name="score" type="number" min={1} max={10} className="w-28" /></Field>
            <Field label="Sterke punten" htmlFor="strengths"><Textarea id="strengths" name="strengths" rows={2} /></Field>
            <Field label="Verbeterpunten" htmlFor="improvements"><Textarea id="improvements" name="improvements" rows={2} /></Field>
            <Field label="Afspraken" htmlFor="agreements"><Textarea id="agreements" name="agreements" rows={2} /></Field>
          </ActionForm>
        </Panel>
      </div>

      {(evals ?? []).length ? (
        <Panel title="Evaluaties" className="mt-6">
          <ul className="divide-y divide-border">
            {(evals ?? []).map((e) => (
              <li key={e.id} className="py-3 text-sm first:pt-0 last:pb-0">
                <p className="font-medium">{nameOf.get(e.profile_id)} <span className="font-normal text-muted-foreground">· {formatDate(e.period_start)} – {formatDate(e.period_end)}{e.score ? ` · ${e.score}/10` : ""}</span></p>
                {e.strengths ? <p className="mt-1"><span className="text-muted-foreground">Sterk: </span>{e.strengths}</p> : null}
                {e.improvements ? <p><span className="text-muted-foreground">Verbeteren: </span>{e.improvements}</p> : null}
                {e.agreements ? <p><span className="text-muted-foreground">Afspraken: </span>{e.agreements}</p> : null}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}
