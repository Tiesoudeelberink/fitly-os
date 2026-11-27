import { createAdminClient, createClient } from "@/lib/supabase/server";

/** Serves a stored thumbnail, only to someone who may see the ad (row-level security decides). */
export async function GET(_request: Request, ctx: RouteContext<"/api/creatives/[id]/thumbnail">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data: ad } = await supabase.from("ads").select("thumbnail_path").eq("id", id).maybeSingle();
  if (!ad?.thumbnail_path) return new Response("Niet gevonden", { status: 404 });
  const { data, error } = await createAdminClient().storage.from("creatives").createSignedUrl(ad.thumbnail_path, 3600);
  if (error || !data) return new Response("Niet beschikbaar", { status: 404 });
  return Response.redirect(data.signedUrl, 302);
}
