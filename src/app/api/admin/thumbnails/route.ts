import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { storeThumbnail } from "@/lib/thumbnails";

export const maxDuration = 300;

const body = z.object({
  items: z.array(z.object({ ad_id: z.string().uuid(), url: z.string().url() })).min(1).max(100),
});

/**
 * Stores creative thumbnails from Meta (managers only). The daily sync does the same with its own
 * key; this route lets a manager store thumbnails that were fetched another way (read-only Meta).
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (viewer?.role !== "manager") return Response.json({ error: "Alleen managers" }, { status: 403 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const results = [];
  for (const item of parsed.data.items) {
    try {
      results.push({ ad_id: item.ad_id, path: await storeThumbnail(item.ad_id, item.url) });
    } catch (e) {
      results.push({ ad_id: item.ad_id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return Response.json({ stored: results.filter((r) => "path" in r).length, results });
}
