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
