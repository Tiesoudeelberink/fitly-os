import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";

/** Opens a stored report PDF for viewers who may see that client (checked through row-level security). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/archief/bestand/[id]">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data } = await supabase.from("report_snapshots").select("file_path").eq("id", id).maybeSingle();
  if (!data?.file_path) return new NextResponse("Niet gevonden", { status: 404 });
  const { data: signed } = await createAdminClient().storage.from("reports").createSignedUrl(data.file_path, 60);
  if (!signed?.signedUrl) return new NextResponse("Niet beschikbaar", { status: 404 });
  return NextResponse.redirect(signed.signedUrl);
}
