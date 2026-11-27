import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Task = {
  id: string;
  title: string;
  details: string | null;
  due_date: string | null;
  priority: number;
  status: "open" | "klaar";
  assignee: string | null;
  client_id: string | null;
  created_by: string | null;
  done_at: string | null;
  clients: { name: string; slug: string } | null;
  assignee_profile: { full_name: string | null; email: string } | null;
};

export const PRIORITY_LABEL: Record<number, string> = { 1: "Hoog", 2: "Normaal", 3: "Laag" };

export async function getTasks(opts: { status: "open" | "klaar"; assignee?: string; clientId?: string; limit?: number }) {
  const supabase = await createClient();
  let q = supabase
    .from("tasks")
    .select("id, title, details, due_date, priority, status, assignee, client_id, created_by, done_at, clients(name, slug), assignee_profile:profiles!tasks_assignee_fkey(full_name, email)")
    .eq("status", opts.status);
  if (opts.assignee) q = q.or(`assignee.eq.${opts.assignee},assignee.is.null`);
  if (opts.clientId) q = q.eq("client_id", opts.clientId);
  q = opts.status === "open"
    ? q.order("due_date", { ascending: true, nullsFirst: false }).order("priority")
    : q.order("done_at", { ascending: false });
  const { data, error } = await q.limit(opts.limit ?? 300);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Task[];
}

/** Profiles the viewer may see (managers see everyone, others only themselves). */
export async function getTeam() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("user_id, full_name, email, role").order("full_name");
  return data ?? [];
}
