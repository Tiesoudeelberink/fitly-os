"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STATUSES, TYPES, slugify } from "@/lib/clients";

export type FormState = { error?: string; ok?: boolean };

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v));
const optionalNumber = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const n = Number(v.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "Ongeldig bedrag" });
      return z.NEVER;
    }
    return n;
  });
const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Ongeldige datum");

const clientSchema = z.object({
  name: z.string().trim().min(2, "Naam is verplicht"),
  type: z.enum(TYPES).or(z.literal("").transform(() => null)),
  status: z.enum(STATUSES),
  city: optionalText,
  meta_ad_account_id: optionalText.refine((v) => v === null || /^\d{6,}$/.test(v), "Meta-account-ID bestaat uit cijfers (zonder act_)"),
  ghl_location_id: optionalText,
  drive_folder_url: optionalText.refine((v) => v === null || /^https:\/\//.test(v), "Drive-link moet met https:// beginnen"),
  notes: optionalText,
});

function friendly(error: { code?: string; message: string }): string {
  if (error.code === "23505") {
    if (error.message.includes("meta_ad_account_id")) return "Dit Meta-account hoort al bij een andere klant.";
    if (error.message.includes("ghl_location_id")) return "Dit GHL-subaccount hoort al bij een andere klant.";
    if (error.message.includes("slug")) return "Er bestaat al een klant met deze naam.";
    if (error.message.includes("start_date")) return "Er bestaat al een contract met deze startdatum.";
    return "Dit bestaat al.";
  }
  return "Opslaan lukte niet. Probeer het opnieuw.";
}

function read(form: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(form.get(k) ?? "")]));
}

export async function createClientAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireManager();
  const parsed = clientSchema.safeParse(read(form, Object.keys(clientSchema.shape)));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const slug = slugify(parsed.data.name);
  const supabase = await createClient();
  const { error } = await supabase.from("clients").insert({ ...parsed.data, slug });
  if (error) return { error: friendly(error) };
  revalidatePath("/klanten");
  redirect(`/klanten/${slug}`);
}

export async function updateClientAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireManager();
  const id = z.string().uuid().parse(form.get("id"));
  const parsed = clientSchema.safeParse(read(form, Object.keys(clientSchema.shape)));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { error } = await supabase
    .from("clients")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: friendly(error) };
  revalidatePath("/klanten", "layout");
  return { ok: true };
}

const contractBase = z.object({
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Startdatum is verplicht"),
    end_date: optionalDate,
    contract_value: optionalNumber,
    ad_budget: optionalNumber,
    standard_deal_value: optionalNumber,
    guarantee_type: optionalText,
    guarantee_target: optionalNumber,
    offer: optionalText,
  });
const contractSchema = contractBase.refine(
  (c) => c.end_date === null || c.end_date >= c.start_date,
  "Einddatum ligt vóór de startdatum",
);

export async function addContractAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireManager();
  const clientId = z.string().uuid().parse(form.get("client_id"));
  const parsed = contractSchema.safeParse(read(form, Object.keys(contractBase.shape)));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { error } = await supabase.from("contracts").insert({ ...parsed.data, client_id: clientId });
  if (error) return { error: friendly(error) };
  revalidatePath("/klanten", "layout");
  return { ok: true };
}

export async function deleteContractAction(form: FormData): Promise<void> {
  await requireManager();
  const id = z.string().uuid().parse(form.get("id"));
  const supabase = await createClient();
  await supabase.from("contracts").delete().eq("id", id);
  revalidatePath("/klanten", "layout");
}

export async function setAssignmentAction(form: FormData): Promise<void> {
  await requireManager();
  const clientId = z.string().uuid().parse(form.get("client_id"));
  const profileId = z.string().uuid().parse(form.get("profile_id"));
  const assign = form.get("assign") === "1";
  const supabase = await createClient();
  if (assign) await supabase.from("client_assignments").upsert({ client_id: clientId, profile_id: profileId });
  else await supabase.from("client_assignments").delete().eq("client_id", clientId).eq("profile_id", profileId);
  revalidatePath("/klanten", "layout");
}

/** The manager confirms that the automatic GHL stage translation for this client is right. */
export async function confirmStageMappingsAction(form: FormData): Promise<void> {
  await requireManager();
  const clientId = z.string().uuid().parse(form.get("client_id"));
  const supabase = await createClient();
  await supabase.from("stage_mappings").update({ confirmed: true }).eq("client_id", clientId);
  revalidatePath("/klanten", "layout");
  revalidatePath("/datakwaliteit");
}
