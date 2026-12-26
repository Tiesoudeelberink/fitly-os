"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayAmsterdam } from "@/lib/period";

/**
 * The two buttons of the Client Intelligence page. They write in FITLY OS only (a task or a log line);
 * nothing changes in Meta or GoHighLevel. Sales can only read.
 */

type Result = { id?: string; existing?: boolean; error?: string };

async function writerAndClient(slug: string) {
  const viewer = await requireViewer();
  if (viewer.role === "sales") throw new Error("Sales kan dit alleen bekijken.");
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id").eq("slug", slug).maybeSingle();
  if (!data) throw new Error("Klant niet gevonden.");
  return { viewer, supabase, clientId: data.id as string };
}

const taskIn = z.object({
  slug: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  details: z.string().max(4000),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/** Advice → an open task, owned by whoever clicks; the same open task twice is not made twice. */
export async function createTaskFromAdviceAction(input: { data: z.input<typeof taskIn> }): Promise<Result> {
  try {
    const data = taskIn.parse(input.data);
    const { viewer, supabase, clientId } = await writerAndClient(data.slug);
    const { data: open } = await supabase.from("tasks").select("id").eq("client_id", clientId).eq("status", "open").eq("title", data.title).limit(1);
    if (open?.[0]) return { id: open[0].id, existing: true };
    const { data: created, error } = await supabase
      .from("tasks")
      .insert({ client_id: clientId, title: data.title, details: data.details, due_date: data.deadline, evaluation_date: data.deadline, assignee: viewer.userId, created_by: viewer.userId })
      .select("id")
      .single();
    if (error) return { error: `Taak aanmaken mislukt: ${error.message}` };
    revalidatePath("/taken");
    revalidatePath("/vandaag");
    return { id: created.id, existing: false };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Taak aanmaken mislukt." };
  }
}

const decisionIn = z.object({
  slug: z.string().min(1),
  decision: z.enum(["behouden", "monitoren", "optimaliseren", "opschaling_onderzoeken", "recovery", "onvoldoende_data"]),
  label: z.string().min(1).max(60),
  basis: z.string().regex(/^[a-z_]+$/),
  diagnosis: z.string().max(1000),
  evaluateOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/** Records the primary decision in the logbook (kind beslissing), with its evidence and evaluation date. */
export async function recordDecisionAction(input: { data: z.input<typeof decisionIn> }): Promise<Result> {
  try {
    const data = decisionIn.parse(input.data);
    const { viewer, supabase, clientId } = await writerAndClient(data.slug);
    const { data: created, error } = await supabase
      .from("activity_log")
      .insert({
        client_id: clientId, kind: "beslissing", title: `Beslissing: ${data.label}`,
        details: `${data.diagnosis}\n[beslissing ${data.decision} basis=${data.basis} evaluatie=${data.evaluateOn ?? "geen"}]`,
        happened_on: todayAmsterdam(), created_by: viewer.userId,
      })
      .select("id")
      .single();
    if (error) return { error: `Vastleggen mislukt: ${error.message}` };
    revalidatePath(`/klantdashboard/${data.slug}`);
    revalidatePath("/logboek");
    return { id: created.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Vastleggen mislukt." };
  }
}
