"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager, requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { OFFBOARDING_STEPS, ONBOARDING_STEPS } from "@/lib/ops";

/** Server actions for phase 3 (daily operations and client management). RLS does the access checks. */

export type ActionState = { error?: string; ok?: boolean; message?: string };

const uuid = z.string().uuid();
const optUuid = z.string().uuid().optional().or(z.literal("").transform(() => undefined));
const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined));
const optText = z.string().trim().optional().transform((v) => (v ? v : null));


/**
 * For forms without a result message: a write that fails, or that row-level security silently
 * skips (0 rows), must not look like it worked.
 */
async function must(op: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>, what: string) {
  const { data, error } = await op;
  if (error) throw new Error(`${what} mislukt: ${error.message}`);
  if (!data || data.length === 0) throw new Error(`${what} mislukt: geen rechten of niet gevonden.`);
}

function fail(e: { message: string } | null): ActionState | null {
  return e ? { error: "Opslaan mislukt: " + e.message } : null;
}
function refresh(...paths: string[]) {
  for (const p of paths) revalidatePath(p);
}
async function writer() {
  const viewer = await requireViewer();
  if (viewer.role === "sales") throw new Error("Sales kan dit alleen bekijken.");
  return viewer;
}

// Tasks ------------------------------------------------------------------------------------------

const taskSchema = z.object({
  title: z.string().trim().min(2, "Vul een taak in."),
  details: optText,
  client_id: optUuid,
  due_date: optDate,
  priority: z.coerce.number().int().min(1).max(3).default(2),
  assignee: optUuid,
});

export async function addTaskAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = taskSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    title: v.title, details: v.details, client_id: v.client_id ?? null, due_date: v.due_date ?? null,
    priority: v.priority, assignee: v.assignee ?? null, created_by: viewer.userId,
  });
  if (error) return fail(error)!;
  refresh("/taken", "/vandaag");
  return { ok: true };
}

export async function toggleTaskAction(form: FormData) {
  await requireViewer();
  const id = uuid.parse(form.get("id"));
  const done = form.get("done") === "1";
  const supabase = await createClient();
  await must(supabase.from("tasks").update({ status: done ? "klaar" : "open", done_at: done ? new Date().toISOString() : null }).eq("id", id).select("id"), "Taak bijwerken");
  refresh("/taken", "/vandaag");
}

export async function deleteTaskAction(form: FormData) {
  await requireViewer();
  const supabase = await createClient();
  await must(supabase.from("tasks").delete().eq("id", uuid.parse(form.get("id"))).select("id"), "Taak verwijderen");
  refresh("/taken", "/vandaag");
}

// Client updates ---------------------------------------------------------------------------------

const updateSchema = z.object({
  client_id: uuid,
  kind: z.enum(["week", "maand"]),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  body: z.string().trim().min(10, "De update is leeg."),
});

export async function saveUpdateAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await writer();
  const parsed = updateSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const sent = form.get("sent") === "1";
  const supabase = await createClient();
  // A sent update stays recorded as sent: saving the text again never resets that.
  const { data: existing } = await supabase
    .from("client_updates")
    .select("status, sent_at")
    .eq("client_id", parsed.data.client_id)
    .eq("kind", parsed.data.kind)
    .eq("period_start", parsed.data.period_start)
    .maybeSingle();
  const alreadySent = existing?.status === "verstuurd";
  const { error } = await supabase.from("client_updates").upsert(
    {
      ...parsed.data,
      created_by: viewer.userId,
      status: sent || alreadySent ? "verstuurd" : "concept",
      sent_at: alreadySent ? existing!.sent_at : sent ? new Date().toISOString() : null,
    },
    { onConflict: "client_id,kind,period_start" },
  );
  if (error) return fail(error)!;
  refresh("/updates", "/vandaag");
  return { ok: true, message: sent ? "Gemarkeerd als verstuurd." : alreadySent ? "Tekst opgeslagen (blijft verstuurd)." : "Concept opgeslagen." };
}

// Check-ins and renewals -------------------------------------------------------------------------

const checkinSchema = z.object({
  client_id: uuid,
  score: z.coerce.number().int().min(1).max(10),
  notes: optText,
  checked_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function addCheckinAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await writer();
  const parsed = checkinSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Geef een score van 1 tot 10." };
  const supabase = await createClient();
  const { error } = await supabase.from("client_checkins").insert({ ...parsed.data, created_by: viewer.userId });
  if (error) return fail(error)!;
  refresh("/garanties");
  return { ok: true };
}

export async function setRenewalAction(form: FormData) {
  await requireManager();
  const id = uuid.parse(form.get("contract_id"));
  const status = z.enum(["nog_niet_besproken", "in_gesprek", "verlengd", "stopt"]).parse(form.get("renewal_status"));
  const supabase = await createClient();
  await must(supabase.from("contracts").update({ renewal_status: status }).eq("id", id).select("id"), "Verlenging opslaan");
  refresh("/garanties", "/vandaag");
}

export async function setClientStatusAction(form: FormData) {
  await requireManager();
  const id = uuid.parse(form.get("client_id"));
  const status = z.enum(["onboarding", "actief", "gepauzeerd", "gestopt"]).parse(form.get("status"));
  const supabase = await createClient();
  await must(supabase.from("clients").update({ status, updated_at: new Date().toISOString() }).eq("id", id).select("id"), "Klantstatus opslaan");
  refresh("/garanties", "/command-center", "/klanten", "/vandaag");
}

// Content and film days --------------------------------------------------------------------------

const contentSchema = z.object({
  client_id: uuid,
  title: z.string().trim().min(2, "Geef de content een titel."),
  format: z.enum(["video", "static", "carrousel"]),
  status: z.enum(["idee", "script", "gefilmd", "gemonteerd", "live"]),
  shoot_day_id: optUuid,
  drive_url: z.string().trim().url("Geen geldige link.").optional().or(z.literal("").transform(() => undefined)),
  notes: optText,
});

export async function addContentAction(_: ActionState, form: FormData): Promise<ActionState> {
  await writer();
  const parsed = contentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const v = parsed.data;
  const { error } = await supabase.from("content_items").insert({ ...v, shoot_day_id: v.shoot_day_id ?? null, drive_url: v.drive_url ?? null });
  if (error) return fail(error)!;
  refresh("/content");
  return { ok: true };
}

export async function setContentStatusAction(form: FormData) {
  await writer();
  const id = uuid.parse(form.get("id"));
  const status = z.enum(["idee", "script", "gefilmd", "gemonteerd", "live"]).parse(form.get("status"));
  const supabase = await createClient();
  await must(supabase.from("content_items").update({ status, updated_at: new Date().toISOString() }).eq("id", id).select("id"), "Contentstatus opslaan");
  refresh("/content");
}

const shootSchema = z.object({
  client_id: uuid,
  shoot_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Kies een datum."),
  location: optText,
  notes: optText,
});

export async function addShootDayAction(_: ActionState, form: FormData): Promise<ActionState> {
  await writer();
  const parsed = shootSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("shoot_days").insert(parsed.data);
  if (error) return fail(error)!;
  refresh("/content", "/vandaag");
  return { ok: true };
}

// Roadmaps and checklists ------------------------------------------------------------------------

const roadmapSchema = z.object({
  client_id: uuid,
  slug: z.string(),
  horizon: z.coerce.number().refine((h) => [3, 6, 12].includes(h)),
  target_month: z.string().regex(/^\d{4}-\d{2}$/).optional().or(z.literal("").transform(() => undefined)),
  title: z.string().trim().min(2, "Vul een doel of actie in."),
  details: optText,
});

export async function addRoadmapAction(_: ActionState, form: FormData): Promise<ActionState> {
  await writer();
  const parsed = roadmapSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug, target_month, ...v } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("roadmap_items").insert({ ...v, target_month: target_month ? `${target_month}-01` : null });
  if (error) return fail(error)!;
  refresh(`/klanten/${slug}`);
  return { ok: true };
}

export async function setRoadmapStatusAction(form: FormData) {
  await writer();
  const id = uuid.parse(form.get("id"));
  const status = z.enum(["gepland", "bezig", "klaar", "vervallen"]).parse(form.get("status"));
  const supabase = await createClient();
  await must(supabase.from("roadmap_items").update({ status }).eq("id", id).select("id"), "Roadmapstatus opslaan");
  refresh(`/klanten/${String(form.get("slug"))}`);
}

export async function startChecklistAction(form: FormData) {
  await writer();
  const clientId = uuid.parse(form.get("client_id"));
  const kind = z.enum(["onboarding", "offboarding"]).parse(form.get("kind"));
  const steps = kind === "onboarding" ? ONBOARDING_STEPS : OFFBOARDING_STEPS;
  const supabase = await createClient();
  await supabase.from("checklist_items").upsert(
    steps.map((title, i) => ({ client_id: clientId, kind, position: i + 1, title })),
    { onConflict: "client_id,kind,position", ignoreDuplicates: true },
  );
  refresh(`/klanten/${String(form.get("slug"))}`);
}

export async function toggleChecklistAction(form: FormData) {
  const viewer = await writer();
  const id = uuid.parse(form.get("id"));
  const done = form.get("done") === "1";
  const supabase = await createClient();
  await must(supabase.from("checklist_items").update({ done, done_at: done ? new Date().toISOString() : null, done_by: done ? viewer.userId : null }).eq("id", id).select("id"), "Checklist bijwerken");
  refresh(`/klanten/${String(form.get("slug"))}`);
}

// Team -------------------------------------------------------------------------------------------

const evalSchema = z.object({
  profile_id: uuid,
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  score: z.coerce.number().int().min(1).max(10).optional().or(z.literal("").transform(() => undefined)),
  strengths: optText,
  improvements: optText,
  agreements: optText,
});

export async function addEvaluationAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireManager();
  const parsed = evalSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("employee_evaluations").insert({ ...parsed.data, score: parsed.data.score ?? null, created_by: viewer.userId });
  if (error) return fail(error)!;
  refresh("/team");
  return { ok: true };
}

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Geen geldig e-mailadres."),
  full_name: optText,
  role: z.enum(["manager", "media_buyer", "sales"]),
});

/** Adds an invite. The person can then log in with a magic link; their role comes from here. */
export async function inviteAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireManager();
  const parsed = inviteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("invites").upsert({ ...parsed.data, invited_by: viewer.userId }, { onConflict: "email" });
  if (error) return fail(error)!;
  refresh("/team");
  return { ok: true, message: `${parsed.data.email} kan nu inloggen via de inlogpagina.` };
}
