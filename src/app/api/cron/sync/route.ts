import { syncableClients, syncClient, syncConfigured } from "@/lib/sync";

// Reading one client's accounts can take a while; every client gets its own invocation.
export const maxDuration = 300;

/**
 * Daily sync, called by Vercel Cron (see vercel.json). Vercel sends the CRON_SECRET as a bearer
 * token; without that secret configured the route refuses every call.
 *
 * Without `?client=` this fans out: it calls itself once per client, so one slow client can't make
 * the others miss their sync. With `?client=<id>` it syncs that client.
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
  const url = new URL(request.url);
  const clients = await syncableClients();
  const one = url.searchParams.get("client");
  if (one) {
    const client = clients.find((c) => c.id === one);
    if (!client) return Response.json({ error: "Onbekende of niet-actieve klant" }, { status: 404 });
    const results = await syncClient(client);
    return Response.json({ ok: results.every((r) => r.status === "ok"), results });
  }
  const settled = await Promise.allSettled(
    clients.map(async (c) => {
      const res = await fetch(`${url.origin}${url.pathname}?client=${c.id}`, {
        headers: { authorization: `Bearer ${secret}` },
        cache: "no-store",
      });
      return { client: c.name, status: res.status, body: await res.json().catch(() => null) };
    }),
  );
  return Response.json({
    ok: settled.every((s) => s.status === "fulfilled" && s.value.status === 200 && s.value.body?.ok),
    clients: settled.map((s, i) => (s.status === "fulfilled" ? s.value : { client: clients[i].name, error: String(s.reason) })),
  });
}
