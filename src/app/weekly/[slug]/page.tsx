import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildClientDoc } from "@/lib/dashboard-export";
import { TRIAL_SLUGS } from "@/lib/performance-overview";
import type { Pulse } from "@/components/weekly/ContentPulse";
import { WeeklyView, type WeeklyDoc, type WeeklyDraft, type WeeklyNote, type WeeklyTask } from "./weekly-view";

/**
 * Client Intelligence › Weekly: one reporting week at a time, its figures, what changed, the week update
 * (archive, or the generator for the current week), the week plan as tasks and the team's notes.
 */
export default async function WeeklyClientPage({ params }: PageProps<"/weekly/[slug]">) {
  const viewer = await requireViewer();
  const { slug } = await params;
  if (!TRIAL_SLUGS.includes(slug)) notFound();
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id").eq("slug", slug).maybeSingle();
  if (!client) notFound();
  const [doc, { data: tasks }, { data: drafts }, { data: notes }] = await Promise.all([
    buildClientDoc(supabase, slug, ["7d", "30d", "lifetime"], { lastWeek: false }),
    supabase.from("tasks").select("id, title, details, status, due_date, assignee:profiles!tasks_assignee_fkey(full_name, email)")
      .eq("client_id", client.id).order("due_date", { ascending: true, nullsFirst: false }).limit(100),
    supabase.from("client_updates").select("id, update_number, status, period_start, period_end, body, sent_at")
      .eq("client_id", client.id).eq("kind", "week").order("period_start", { ascending: false }).limit(60),
    supabase.from("activity_log").select("id, kind, title, details, happened_on, author:profiles!activity_log_created_by_fkey(full_name, email)")
      .eq("client_id", client.id).neq("kind", "beslissing").order("happened_on", { ascending: false }).limit(100),
  ]);
  if (!doc) notFound();

  const name = (p: unknown) => {
    const r = (Array.isArray(p) ? p[0] : p) as { full_name: string | null; email: string } | null;
    return r ? r.full_name || r.email : null;
  };
  const SOORT: Record<string, string> = { klantcontact: "Klantcontact", activiteit: "Activiteit", campagnewijziging: "Campagnewijziging" };
  const ci = (doc as { contentIntel?: { advice?: { kind: string; nextAction: string }; tested?: { live: boolean; verdict: string }[] } }).contentIntel;
  const pulse: Pulse = ci
    ? {
        advice: ci.advice ? { kind: ci.advice.kind, nextAction: ci.advice.nextAction } : null,
        tested: ci.tested?.length ?? 0,
        live: ci.tested?.filter((t) => t.live).length ?? 0,
        winners: ci.tested?.filter((t) => t.verdict === "Winnaar").length ?? 0,
        toEvaluate: ci.tested?.filter((t) => t.verdict === "Te vroeg").length ?? 0,
      }
    : null;

  return (
    <WeeklyView
      d={JSON.parse(JSON.stringify(doc)) as WeeklyDoc}
      canWrite={viewer.role !== "sales"}
      pulse={pulse}
      tasks={(tasks ?? []).map((t): WeeklyTask => ({
        id: t.id, title: t.title, details: t.details ?? "", open: t.status === "open", deadline: t.due_date, owner: name(t.assignee),
      }))}
      drafts={(drafts ?? []).map((u): WeeklyDraft => ({
        id: u.id, title: u.update_number ? `Weekupdate #${u.update_number}` : "Weekupdate", sent: u.status === "verstuurd",
        since: u.period_start, until: u.period_end, text: u.body, sentOn: u.sent_at?.slice(0, 10) ?? null,
      }))}
      notes={(notes ?? []).map((n): WeeklyNote => {
        const m = /^\[(Bevestigd feit|Observatie|Hypothese)\]\s*/.exec(n.details ?? "");
        return {
          id: n.id, title: n.title, details: m ? (n.details ?? "").slice(m[0].length) : n.details ?? "", date: n.happened_on,
          soort: SOORT[n.kind] ?? n.kind, type: m?.[1] ?? null, by: name(n.author),
        };
      })}
    />
  );
}
