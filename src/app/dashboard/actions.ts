"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const linkSchema = z.object({
  asset_id: z.string().uuid(),
  ad_id: z.string().uuid(),
  slug: z.string().min(1),
  status: z.enum(["bevestigd", "afgewezen", "voorgesteld"]),
});

/**
 * A person confirms or rejects a proposed video ↔ ad match. Only confirmed matches count in the
 * creative ranking; row-level security limits this to managers and the client's media buyers.
 */
export async function setCreativeLinkAction(form: FormData): Promise<void> {
  const viewer = await requireViewer();
  if (viewer.role === "sales") throw new Error("Alleen managers en media buyers mogen koppelingen bevestigen.");
  const v = linkSchema.parse(Object.fromEntries(form));
  const supabase = await createClient();
  const { error } = await supabase
    .from("creative_ad_links")
    .update({
      match_status: v.status,
      confirmed_by: v.status === "voorgesteld" ? null : viewer.userId,
      confirmed_at: v.status === "voorgesteld" ? null : new Date().toISOString(),
    })
    .eq("asset_id", v.asset_id)
    .eq("ad_id", v.ad_id);
  if (error) throw new Error(error.message);
  revalidatePath(`/dashboard/${v.slug}`);
}

const planSchema = z.object({
  client_id: z.string().uuid(),
  slug: z.string().min(1),
  kind: z.enum(["strategie_30d", "volgende_test"]),
  title: z.string().trim().min(3, "Vul een korte titel in."),
  details: z.string().trim().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined)),
});

/** Records an item of the 30-day strategy or the next test. Managers and the client's media buyers. */
export async function addPlanAction(_: { error?: string; ok?: boolean; message?: string }, form: FormData) {
  const viewer = await requireViewer();
  if (viewer.role === "sales") return { error: "Alleen managers en media buyers mogen de planning invullen." };
  const parsed = planSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Controleer de invoer." };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("client_plans").insert({
    client_id: v.client_id, kind: v.kind, title: v.title, details: v.details || null, due_date: v.due_date ?? null, created_by: viewer.userId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/${v.slug}`);
  return { ok: true, message: "Vastgelegd." };
}

const planStatusSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  status: z.enum(["gepland", "loopt", "klaar", "vervallen"]),
});

/** Moves a plan item along (gepland → loopt → klaar) or retires it (vervallen). Nothing is deleted. */
export async function setPlanStatusAction(form: FormData): Promise<void> {
  const viewer = await requireViewer();
  if (viewer.role === "sales") throw new Error("Alleen managers en media buyers mogen de planning wijzigen.");
  const v = planStatusSchema.parse(Object.fromEntries(form));
  const supabase = await createClient();
  const { error } = await supabase.from("client_plans").update({ status: v.status }).eq("id", v.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/dashboard/${v.slug}`);
}
