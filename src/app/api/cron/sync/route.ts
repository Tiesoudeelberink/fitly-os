import { syncAll, syncConfigured } from "@/lib/sync";

// Reading a few accounts per client can take a while.
export const maxDuration = 300;

/**
 * Daily sync, called by Vercel Cron (see vercel.json). Vercel sends the CRON_SECRET as a bearer
 * token; without that secret configured the route refuses every call.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Niet toegestaan" }, { status: 401 });
  }
  const can = syncConfigured();
  if (!can.meta && !can.ghl) {
    return Response.json({ ok: false, message: "Geen Meta- of GHL-sleutel ingesteld; niets gesynchroniseerd." });
  }
  const results = await syncAll();
  return Response.json({
    ok: results.every((r) => r.status === "ok"),
    results: results.map(({ client, source, status, rows, error }) => ({ client, source, status, rows, error })),
  });
}
