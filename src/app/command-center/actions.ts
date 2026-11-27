"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const DECISIONS = ["behouden", "monitoren", "opschalen", "onderzoeken", "pauzeren"] as const;
const KINDS = ["activiteit", "campagnewijziging", "beslissing", "klantcontact"] as const;

const logSchema = z.object({
  client_id: z.string().uuid(),
  slug: z.string().optional(),
  kind: z.enum(KINDS),
  ad_id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  decision: z.enum(DECISIONS).optional().or(z.literal("").transform(() => undefined)),
  title: z.string().trim().min(2, "Vul een korte omschrijving in."),
  details: z.string().trim().optional(),
  happened_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  back: z.string().optional(),
});

export type LogState = { error?: string; ok?: boolean };

/**
 * Logs what a media buyer did or decided. FITLY OS itself changes nothing in Meta or GHL:
 * this is the record of changes made there by a person.
 */
export async function addLogAction(_: LogState, form: FormData): Promise<LogState> {
  const viewer = await requireViewer();
  if (viewer.role === "sales") return { error: "Sales kan het logboek alleen lezen." };
  const parsed = logSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.kind === "beslissing" && !v.decision) return { error: "Kies een beslissing." };
  const supabase = await createClient();
  const { error } = await supabase.from("activity_log").insert({
    client_id: v.client_id,
    ad_id: v.ad_id ?? null,
    kind: v.kind,
    decision: v.kind === "beslissing" ? v.decision : null,
    title: v.title,
    details: v.details || null,
    happened_on: v.happened_on,
    created_by: viewer.userId,
  });
  if (error) return { error: "Opslaan mislukt: " + error.message };
  if (v.slug) {
    revalidatePath(`/command-center/${v.slug}`);
    revalidatePath(`/klanten/${v.slug}`);
  }
  revalidatePath("/logboek");
  return { ok: true };
}
