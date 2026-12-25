"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/app/ops-actions";

const num = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? Number(v.replace(",", ".")) : null);

const schema = z.object({
  id: z.string().uuid().optional(),
  client_id: z.string().uuid(),
  naam: z.string().trim().min(1).max(80),
  soort: z.enum(["eerste", "verlenging"]),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maanden: z.number().int().min(1).max(24),
  budget_per_maand: z.number().positive().max(100000),
  garantie: z.number().min(0).max(1000000).nullable(),
  notitie: z.string().trim().max(1000).transform((v) => v || null),
});

/** Adds or changes one traject (managers only; RLS checks it again). */
export async function saveTrajectAction(_: ActionState, form: FormData): Promise<ActionState> {
  await requireManager();
  const parsed = schema.safeParse({
    id: form.get("id") || undefined,
    client_id: form.get("client_id"),
    naam: form.get("naam"),
    soort: form.get("soort"),
    start_date: form.get("start_date"),
    maanden: num(form.get("maanden")),
    budget_per_maand: num(form.get("budget_per_maand")),
    garantie: num(form.get("garantie")),
    notitie: form.get("notitie") ?? "",
  });
  if (!parsed.success) return { error: "Vul een naam, startdatum, maanden (1–24) en adbudget per maand in; garantie is een bedrag of leeg." };
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const q = id
    ? supabase.from("trajecten").update({ ...values, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : supabase.from("trajecten").insert(values).select("id");
  const { data, error } = await q;
  if (error) return { error: error.code === "23505" ? "Er is al een traject met deze startdatum." : `Opslaan mislukt: ${error.message}` };
  if (!data?.length) return { error: "Opslaan mislukt: geen rechten." };
  revalidatePath("/performance");
  return { ok: true, message: "Traject opgeslagen." };
}

export async function deleteTrajectAction(form: FormData) {
  await requireManager();
  const id = z.string().uuid().parse(form.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.from("trajecten").delete().eq("id", id);
  if (error) throw new Error(`Verwijderen mislukt: ${error.message}`);
  revalidatePath("/performance");
}
