import { createAdminClient } from "@/lib/supabase/server";
import { draftUpdate, weekPeriod } from "@/lib/updates";
import { todayAmsterdam } from "@/lib/period";

export const maxDuration = 300;

/**
 * Monday morning (Vercel Cron, see vercel.json): a draft weekly update for every active client,
 * built from stored data only. Drafts stay "concept": nothing is sent to clients. An existing
 * update for that week (draft or sent) is never overwritten.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Niet toegestaan" }, { status: 401 });
  }
  const admin = createAdminClient();
  const [start, end] = weekPeriod(todayAmsterdam());
  const { data: clients, error } = await admin.from("clients").select("id, name").eq("status", "actief").eq("is_demo", false);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const { data: existing } = await admin.from("client_updates").select("client_id").eq("kind", "week").eq("period_start", start);
  const done = new Set((existing ?? []).map((e) => e.client_id));
  const results: { client: string; status: string }[] = [];
  for (const c of clients ?? []) {
    if (done.has(c.id)) {
      results.push({ client: c.name, status: "bestond al" });
      continue;
    }
    try {
      const body = await draftUpdate(c.id, "week", start, end, { system: true });
      const { error: e } = await admin
        .from("client_updates")
        .upsert({ client_id: c.id, kind: "week", period_start: start, period_end: end, body, status: "concept", created_by: null }, { onConflict: "client_id,kind,period_start", ignoreDuplicates: true });
      results.push({ client: c.name, status: e ? `fout: ${e.message}` : "concept gemaakt" });
    } catch (e) {
      results.push({ client: c.name, status: `fout: ${e instanceof Error ? e.message : String(e)}` });
    }
  }
  return Response.json({ ok: results.every((r) => !r.status.startsWith("fout")), week: [start, end], results });
}
