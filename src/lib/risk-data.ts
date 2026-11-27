import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, todayAmsterdam } from "@/lib/period";
import { fullyCovers, getCommandCenter, type ClientSummary } from "@/lib/performance";
import { assessRisk, type Risk, type Window } from "@/lib/risk";

export type ClientRisk = { summary: ClientSummary; prev: ClientSummary | null; risk: Risk };

/** Risk per active, onboarding or paused client the viewer may see (demo clients excluded). */
export async function getClientRisks(): Promise<ClientRisk[]> {
  const supabase = await createClient();
  const today = todayAmsterdam();
  // Whole days only (today is still running): the last 30 full days and the 30 before.
  const d30 = { key: "eigen" as const, label: "30 dagen", since: addDays(today, -30), until: addDays(today, -1) };
  const p30 = { key: "eigen" as const, label: "30 dagen ervoor", since: addDays(today, -60), until: addDays(today, -31) };
  const [now, prev, { data: checkins }, { data: updates }, { data: tasks }] = await Promise.all([
    getCommandCenter(d30),
    getCommandCenter(p30),
    supabase.from("client_checkins").select("client_id, checked_on, score").order("checked_on", { ascending: false }).limit(1000),
    supabase.from("client_updates").select("client_id, sent_at").eq("status", "verstuurd").order("sent_at", { ascending: false }).limit(1000),
    supabase.from("tasks").select("client_id").eq("status", "open").lt("due_date", today).not("client_id", "is", null).limit(1000),
  ]);
  const firstBy = <T extends { client_id: string | null }>(rows: T[] | null) => {
    const m = new Map<string, T>();
    for (const r of rows ?? []) if (r.client_id && !m.has(r.client_id)) m.set(r.client_id, r);
    return m;
  };
  const lastCheck = firstBy(checkins), lastSent = firstBy(updates);
  const overdue = new Map<string, number>();
  for (const t of tasks ?? []) overdue.set(t.client_id!, (overdue.get(t.client_id!) ?? 0) + 1);
  // A window counts only when the stored data covers all of it; a partial window would look like a drop.
  const win = (s: ClientSummary | undefined, p: { since: string; until: string }): Window | null =>
    s?.meta && fullyCovers(s.metaSync, p)
      ? { spend: s.meta.spend, metaLeads: s.meta.metaLeads, clients: s.ghl && fullyCovers(s.ghlSync, p) ? s.ghl.clients : null }
      : null;

  return now
    .filter((s) => !s.client.is_demo && ["actief", "onboarding", "gepauzeerd"].includes(s.client.status))
    .map((s) => {
      const p = prev.find((x) => x.client.id === s.client.id) ?? null;
      const c = lastCheck.get(s.client.id);
      const risk = assessRisk({
        today,
        contractEnd: s.contract?.end_date ?? null,
        renewal: s.contract?.renewal_status ?? null,
        lastCheckin: c ? { date: c.checked_on, score: c.score } : null,
        lastUpdateSent: lastSent.get(s.client.id)?.sent_at?.slice(0, 10) ?? null,
        overdueTasks: overdue.get(s.client.id) ?? 0,
        now: win(s, d30),
        prev: win(p ?? undefined, p30),
        ghlKnown: Boolean(s.ghl && p?.ghl && fullyCovers(s.ghlSync, p30)),
        // Contract alerts are already counted under retention; keep the other urgent signals.
        highAlerts: s.alerts.filter((a) => a.level === "hoog" && !/^(Contract liep af|Waarschijnlijk gestopt)/.test(a.text)).map((a) => a.text),
      });
      return { summary: s, prev: p, risk };
    })
    .sort((a, b) => b.risk.score - a.risk.score || a.summary.client.name.localeCompare(b.summary.client.name));
}
