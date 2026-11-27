"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { EVIDENCE, KINDS } from "@/lib/knowledge";

export type KnowledgeState = { error?: string; ok?: boolean };

const schema = z.object({
  kind: z.enum(KINDS),
  client_id: z.string().uuid().or(z.literal("").transform(() => null)),
  title: z.string().trim().min(3, "Geef een titel van minstens 3 tekens."),
  body: z.string().trim().transform((v) => (v === "" ? null : v)),
  url: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || /^https:\/\//.test(v), "Link moet met https:// beginnen."),
  tags: z
    .string()
    .transform((v) => [...new Set(v.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 12)),
  evidence: z.enum(EVIDENCE).or(z.literal("").transform(() => null)),
});

export async function addKnowledgeAction(_prev: KnowledgeState, form: FormData): Promise<KnowledgeState> {
  const viewer = await requireViewer();
  if (viewer.role === "sales") return { error: "Sales kan de kennisbank alleen bekijken." };
  const parsed = schema.safeParse(
    Object.fromEntries(["kind", "client_id", "title", "body", "url", "tags", "evidence"].map((k) => [k, String(form.get(k) ?? "")])),
  );
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (parsed.data.kind === "learning" && parsed.data.evidence === null)
    return { error: "Geef bij een learning aan hoe sterk het bewijs is." };
  const supabase = await createClient();
  const { error } = await supabase.from("knowledge_items").insert({ ...parsed.data, created_by: viewer.userId });
  if (error) return { error: "Opslaan lukte niet. Mag je bij deze klant iets toevoegen?" };
  revalidatePath("/kennisbank");
  return { ok: true };
}
