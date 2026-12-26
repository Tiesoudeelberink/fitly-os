import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PERIODS, buildClientDoc } from "@/lib/dashboard-export";

export const maxDuration = 300;

export async function GET(request: Request) {
  const viewer = await getViewer();
  if (viewer?.role !== "manager") return Response.json({ error: "Alleen managers" }, { status: 403 });
  const only = new URL(request.url).searchParams.get("klant");
  const supabase = await createClient();
  let q = supabase.from("clients").select("slug").eq("is_demo", false).order("name");
  if (only) q = q.eq("slug", only);
  const { data: clients, error } = await q;
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const out = [];
  // One client and period after another: the aggregates are heavy and hit the statement timeout in parallel.
  for (const { slug } of clients ?? []) {
    const doc = await buildClientDoc(supabase, slug, PERIODS);
    if (doc) out.push(doc);
  }
  return Response.json({ generatedAt: new Date().toISOString(), clients: out });
}
