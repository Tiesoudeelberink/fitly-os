import "server-only";
import { createClient } from "@/lib/supabase/server";
import { buildClientDoc } from "@/lib/dashboard-export";
import { TRIAL_SLUGS } from "@/lib/performance-overview";
import { DONE } from "@/lib/content-scripts";

/** Content Intelligence overview: every client with its content state, from its content analysis. */

export type ContentRow = {
  slug: string
  name: string
  type: string | null
  status: string | null
  mediaBuyer: string | null
  hasData: boolean
  lastFilmDay: string | null
  filmed: number | null
  tested: number | null
  backlog: number | null
  backlogUpper: boolean
  winners: number | null
  advice: string | null
  urgency: string | null
  nextAction: string | null
  plannedFilmDays: number
  openScripts: number
}

type CiLite = {
  counts: {
    filmed: number
    tested: number
    backlog: number
    backlogReady?: number
    backlogIsUpperBound: boolean
    winners: number
    plannedFilmDays: number
  }
  advice: { kind: string; urgency: string; nextAction: string }
  lastFilmDay: string | null
}

export async function loadContentOverview(): Promise<ContentRow[]> {
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").in("slug", TRIAL_SLUGS);
  const rows = await Promise.all(
    (clients ?? []).map(async (c): Promise<ContentRow> => {
      const [doc, { data: scripts }] = await Promise.all([
        buildClientDoc(supabase, c.slug, ["lifetime"], { lastWeek: false }),
        supabase.from("content_scripts").select("status").eq("client_id", c.id),
      ]);
      const d = (doc ?? {}) as { type?: string | null; status?: string | null; mediaBuyer?: string | null; contentIntel?: CiLite };
      const ci = d.contentIntel;
      return {
        slug: c.slug, name: c.name, type: d.type ?? null, status: d.status ?? null, mediaBuyer: d.mediaBuyer ?? null,
        hasData: ci !== undefined, lastFilmDay: ci?.lastFilmDay ?? null, filmed: ci?.counts.filmed ?? null, tested: ci?.counts.tested ?? null,
        backlog: ci ? (ci.counts.backlogReady ?? ci.counts.backlog) : null, backlogUpper: ci?.counts.backlogIsUpperBound ?? false,
        winners: ci?.counts.winners ?? null, advice: ci?.advice.kind ?? null, urgency: ci?.advice.urgency ?? null,
        nextAction: ci?.advice.nextAction ?? null, plannedFilmDays: ci?.counts.plannedFilmDays ?? 0,
        openScripts: (scripts ?? []).filter((s) => !DONE.test(s.status)).length,
      };
    }),
  );
  const rank = (x: ContentRow) => (x.urgency === "hoog" ? 0 : x.urgency === "midden" ? 1 : x.hasData ? 2 : 3);
  return rows.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "nl"));
}
