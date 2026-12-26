import "server-only";
import { createClient } from "@/lib/supabase/server";
import { buildClientDoc } from "@/lib/dashboard-export";
import { TRIAL_SLUGS } from "@/lib/performance-overview";

/**
 * Content & Scripts: what the team manages per client (film days, scripts, tests, backlog status,
 * learnings) next to the content analysis of the client document (lib/content-intel). Row shapes are the
 * ones the pages used in Softr, so the screens stayed the same.
 */

export type ScriptRow = {
  id: string; title: string; status: string | null; hook: string; angle: string; script: string; filmDate: string | null;
  driveLink: string; filmdagId: string | null; filmdag: string | null; hypothesis: string; audience: string; offer: string;
  cta: string; author: string; version: number | null; created: string | null;
};
export type LearningRow = {
  id: string; title: string; text: string; evidence: string | null; kind: string | null; created: string | null;
  history: string; creatives: string; lastEvaluation: string | null; relevance: string;
};
export type FilmdagRow = {
  id: string; name: string; key: string; date: string | null; location: string; speakers: string; offer: string;
  audience: string; goal: string; status: string | null; driveLink: string; notes: string;
};
export type TestRow = {
  id: string; title: string; start: string | null; creative: string; file: string; hypothesis: string; variable: string | null;
  why: string; potential: string | null; priority: string | null; budget: number | null; criterion: string;
  evaluationDate: string | null; owner: string; status: string | null; outcome: string; confirmed: string | null;
  learning: string | null; created: string | null;
};
export type BacklogStatusRow = { id: string; fileId: string; priority: string | null; status: string | null; note: string };

/** A script still to film or edit: anything not yet filmed, live or archived. */
export const DONE = /gefilmd|live|gearchiveerd|afgerond|gemonteerd|geëvalueerd/i;

type Supa = Awaited<ReturnType<typeof createClient>>;
const s = (v: string | null | undefined) => v ?? "";
const d = (v: string | null | undefined) => (v ? v.slice(0, 10) : null);

/** The team's content records of one client. */
export async function loadContentRecords(supabase: Supa, clientId: string) {
  const [scripts, learnings, filmdagen, tests, backlog] = await Promise.all([
    supabase.from("content_scripts").select("*, filmday:content_filmdays(name)").eq("client_id", clientId).order("created_at").limit(200),
    supabase.from("content_learnings").select("*").eq("client_id", clientId).order("created_at", { ascending: false }).limit(100),
    supabase.from("content_filmdays").select("*").eq("client_id", clientId).limit(50),
    supabase.from("content_tests").select("*, learning:content_learnings(title)").eq("client_id", clientId).order("created_at", { ascending: false }).limit(100),
    supabase.from("content_backlog").select("*").eq("client_id", clientId).limit(500),
  ]);
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
  return {
    scripts: (scripts.data ?? []).map((r): ScriptRow => ({
      id: r.id, title: r.title, status: r.status, hook: s(r.hook), angle: s(r.angle), script: s(r.script), filmDate: d(r.film_date),
      driveLink: s(r.drive_link), filmdagId: r.filmday_id, filmdag: one(r.filmday as { name: string } | null)?.name ?? null,
      hypothesis: s(r.hypothesis), audience: s(r.audience), offer: s(r.offer), cta: s(r.cta), author: s(r.author), version: r.version, created: d(r.created_at),
    })),
    learnings: (learnings.data ?? []).map((r): LearningRow => ({
      id: r.id, title: r.title, text: s(r.text), evidence: r.evidence, kind: r.kind, created: d(r.created_at), history: s(r.history),
      creatives: s(r.creatives), lastEvaluation: d(r.last_evaluation), relevance: s(r.relevance),
    })),
    filmdagen: (filmdagen.data ?? []).map((r): FilmdagRow => ({
      id: r.id, name: r.name, key: r.key, date: d(r.shoot_date), location: s(r.location), speakers: s(r.speakers), offer: s(r.offer),
      audience: s(r.audience), goal: s(r.goal), status: r.status, driveLink: s(r.drive_link), notes: s(r.notes),
    })).sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999")),
    tests: (tests.data ?? []).map((r): TestRow => ({
      id: r.id, title: r.title, start: d(r.start_date), creative: s(r.creative), file: s(r.file), hypothesis: s(r.hypothesis),
      variable: r.variable, why: s(r.why), potential: r.potential, priority: r.priority, budget: r.budget === null ? null : Number(r.budget),
      criterion: s(r.criterion), evaluationDate: d(r.evaluation_date), owner: s(r.owner), status: r.status, outcome: s(r.outcome),
      confirmed: r.confirmed, learning: one(r.learning as { title: string } | null)?.title ?? null, created: d(r.created_at),
    })),
    backlogStatus: (backlog.data ?? []).map((r): BacklogStatusRow => ({ id: r.id, fileId: r.file_id, priority: r.priority, status: r.status, note: s(r.note) })),
  };
}

/** One client's content dashboard: the content analysis plus the team's records. */
export async function loadContentClient(slug: string) {
  if (!TRIAL_SLUGS.includes(slug)) return null;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id, name").eq("slug", slug).maybeSingle();
  if (!client) return null;
  const [doc, records] = await Promise.all([
    buildClientDoc(supabase, slug, ["lifetime"], { lastWeek: false }),
    loadContentRecords(supabase, client.id),
  ]);
  if (!doc) return null;
  const head = doc as unknown as { name?: string; type?: string | null; dataEnd?: string | null; contentIntel?: unknown };
  return {
    klantId: client.id as string,
    slug,
    name: head.name ?? client.name,
    type: head.type ?? null,
    dataEnd: head.dataEnd ?? null,
    content: head.contentIntel === undefined ? null : JSON.stringify(head.contentIntel),
    ...records,
  };
}
export type ContentClient = NonNullable<Awaited<ReturnType<typeof loadContentClient>>>;
