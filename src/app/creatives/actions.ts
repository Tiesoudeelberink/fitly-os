"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/app/ops-actions";

const labelSchema = z.object({
  ad_id: z.string().uuid(),
  tags: z.string().max(400).optional().default(""),
  drive_url: z.string().trim().url("Geen geldige link.").optional().or(z.literal("")),
});

/** Tags (angle, offer, doelgroep…) and the Drive link of a creative. Nothing changes in Meta. */
export async function saveLabelsAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (viewer.role === "sales") return { error: "Sales kan creatives alleen bekijken." };
  const parsed = labelSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const tags = parsed.data.tags.split(",").map((t) => t.trim()).filter(Boolean);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_creative_labels", { p_ad: parsed.data.ad_id, p_tags: tags, p_drive_url: parsed.data.drive_url ?? "" });
  if (error) return { error: "Opslaan mislukt: " + error.message };
  if (!data) return { error: "Geen rechten voor deze creative." };
  revalidatePath(`/creatives/${parsed.data.ad_id}`);
  revalidatePath("/creatives");
  return { ok: true, message: "Opgeslagen." };
}

const battleSchema = z.object({
  title: z.string().trim().min(3, "Geef de battle een naam."),
  hypothesis: z.string().trim().optional(),
  ad_ids: z.array(z.string().uuid()).min(2, "Kies minstens 2 creatives.").max(6, "Maximaal 6 creatives."),
});

export async function createBattleAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (viewer.role === "sales") return { error: "Sales kan battles alleen bekijken." };
  const parsed = battleSchema.safeParse({
    title: form.get("title"),
    hypothesis: form.get("hypothesis") ?? undefined,
    ad_ids: [...new Set(form.getAll("ad_ids").map(String).filter(Boolean))],
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("creative_battles")
    .insert({ ...parsed.data, hypothesis: parsed.data.hypothesis || null, created_by: viewer.userId })
    .select("id")
    .single();
  if (error) return { error: "Opslaan mislukt: " + error.message };
  revalidatePath("/creatives/battles");
  return { ok: true, message: `/creatives/battles/${data.id}` };
}

const conclusionSchema = z.object({
  id: z.string().uuid(),
  conclusion: z.string().trim().min(3, "Schrijf de conclusie op."),
  evidence: z.enum(["bewezen", "mogelijke_verklaring", "hypothese", "datagat"]),
});

export async function concludeBattleAction(_: ActionState, form: FormData): Promise<ActionState> {
  await requireViewer();
  const parsed = conclusionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("creative_battles")
    .update({ conclusion: parsed.data.conclusion, evidence: parsed.data.evidence })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return { error: "Opslaan mislukt: " + error.message };
  if (!data?.length) return { error: "Alleen de maker of een manager kan de conclusie vastleggen." };
  revalidatePath(`/creatives/battles/${parsed.data.id}`);
  revalidatePath("/creatives/battles");
  return { ok: true, message: "Conclusie opgeslagen." };
}

const scriptSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  client_id: z.string().uuid("Kies een klant."),
  title: z.string().trim().min(2, "Geef het script een titel."),
  hook: z.string().trim().optional(),
  angle: z.string().trim().optional(),
  script: z.string().trim().optional(),
  status: z.enum(["idee", "script", "gefilmd", "gemonteerd", "live"]),
  ad_id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
});

/** Adds or updates a script in the testing matrix (a content item with script text). */
export async function saveScriptAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (viewer.role === "sales") return { error: "Sales kan scripts alleen bekijken." };
  const parsed = scriptSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { id, ...v } = parsed.data;
  const row = {
    client_id: v.client_id, title: v.title, hook: v.hook || null, angle: v.angle || null, script: v.script || null,
    status: v.status, ad_id: v.ad_id ?? null, format: "video" as const, updated_at: new Date().toISOString(),
  };
  const supabase = await createClient();
  // An ad can only be linked when it belongs to the same client.
  if (row.ad_id) {
    const { data: ad } = await supabase.from("ads").select("client_id").eq("id", row.ad_id).maybeSingle();
    if (ad?.client_id !== row.client_id) return { error: "Die advertentie hoort niet bij deze klant." };
  }
  const res = id
    ? await supabase.from("content_items").update(row).eq("id", id).select("id")
    : await supabase.from("content_items").insert(row).select("id");
  if (res.error) return { error: "Opslaan mislukt: " + res.error.message };
  if (!res.data?.length) return { error: "Geen rechten voor deze klant." };
  revalidatePath("/creatives/scripts");
  revalidatePath("/content");
  return { ok: true, message: "Opgeslagen." };
}
