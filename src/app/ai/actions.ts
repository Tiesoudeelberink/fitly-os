"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AI_DAILY_LIMIT, AI_KINDS, aiConfigured, runAi, type AiKind } from "@/lib/ai";
import { agencyContext, clientContext } from "@/lib/ai-context";
import { todayAmsterdam } from "@/lib/period";
import type { ActionState } from "@/app/ops-actions";

const schema = z
  .object({
    kind: z.enum(Object.keys(AI_KINDS) as [AiKind, ...AiKind[]]),
    client_id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
    question: z.string().trim().max(2000).optional().transform((v) => (v ? v : undefined)),
  })
  .refine((v) => v.kind === "vraag" || v.client_id, { message: "Kies een klant voor deze analyse." })
  .refine((v) => v.kind !== "vraag" || (v.question && v.question.length >= 5), { message: "Stel een vraag (minstens een paar woorden)." });

/**
 * Runs one Fitly AI request on the data the signed-in user may see, stores the result with its
 * model and data date, and opens it. Nothing is changed in Meta or GHL and nothing is sent out.
 */
export async function runAiAction(_: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  if (!aiConfigured()) return { error: "Fitly AI is nog niet ingesteld (ANTHROPIC_API_KEY ontbreekt in Vercel)." };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { kind, client_id, question } = parsed.data;
  const supabase = await createClient();
  const { count } = await supabase
    .from("ai_outputs")
    .select("id", { count: "exact", head: true })
    .eq("created_by", viewer.userId)
    .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString());
  if ((count ?? 0) >= AI_DAILY_LIMIT) return { error: `Je hebt de limiet van ${AI_DAILY_LIMIT} aanvragen per 24 uur bereikt. Probeer het later opnieuw.` };
  if (client_id) {
    // Row-level security: a client the viewer may not see is simply not found.
    const { data } = await supabase.from("clients").select("id").eq("id", client_id).maybeSingle();
    if (!data) return { error: "Klant niet gevonden of geen toegang." };
  }
  let id: string;
  try {
    const context = client_id ? await clientContext(client_id) : await agencyContext();
    const run = await runAi(kind, context, question);
    const { data, error } = await supabase
      .from("ai_outputs")
      .insert({
        client_id: client_id ?? null, kind, question: question ?? null, output: run.output, model: run.model,
        data_until: todayAmsterdam(), input_tokens: run.inputTokens, output_tokens: run.outputTokens, created_by: viewer.userId,
      })
      .select("id")
      .single();
    if (error || !data) return { error: `Opslaan mislukt: ${error?.message ?? "geen rechten"}` };
    id = data.id;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Fitly AI gaf een fout." };
  }
  revalidatePath("/ai");
  redirect(`/ai?resultaat=${id}`);
}
