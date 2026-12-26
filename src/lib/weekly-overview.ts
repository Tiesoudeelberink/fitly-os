import "server-only";
import { createClient } from "@/lib/supabase/server";
import { buildClientDoc } from "@/lib/dashboard-export";
import { TRIAL_SLUGS } from "@/lib/performance-overview";

/**
 * Weekly Command Center: every client for the Monday review, with this week's figures (last 7 days with
 * data), the decision rules' advice, the week update status of the last complete reporting week and the
 * open tasks. Most urgent first, by the decision rules, not by CPL alone.
 */

type N = number | null
type DocLite = {
  name?: string
  mediaBuyer?: string | null
  week?: N
  historical?: boolean
  dataEnd?: string | null
  contract?: { end: string | null } | null
  dataQuality?: { level: string }
  periods?: {
    key: string
    kpi?: {
      spend: N
      metaLeads: N
      cpl: N
      shows: N
      clients: N
      costPerClient: N
      telIntakes?: N
      locIntakes?: N
    }
    decision?: {
      decision: string
      label: string
      basis: string
      diagnosis: string
      actions: { title: string }[]
    }
  }[]
  weekly?: {
    weeks: {
      n: number
      since: string
      until: string
      complete: boolean
      update: { status: string } | null
    }[]
  } | null
}

export type WeeklyRow = {
  slug: string
  name: string
  mediaBuyer: string | null
  week: N
  weeksLeft: N
  historical: boolean
  dataEnd: string | null
  quality: string | null
  spend: N
  metaLeads: N
  cpl: N
  telIntakes: N
  locIntakes: N
  shows: N
  clients: N
  costPerClient: N
  decision: string | null
  decisionLabel: string | null
  basis: string | null
  insight: string | null
  recommendation: string | null
  urgency: number
  reportWeek: number | null
  updateStatus: 'Verstuurd' | 'Concept' | 'Nog niet gegenereerd' | 'Onbekend'
  openTasks: number
}

const URGENCY: Record<string, number> = {
  recovery: 4,
  optimaliseren: 3,
  monitoren: 2,
  onvoldoende_data: 1,
  behouden: 0,
  opschaling_onderzoeken: 0,
}

export async function loadWeeklyOverview(): Promise<WeeklyRow[]> {
  const supabase = await createClient();
  const { data: clients } = await supabase.from("clients").select("id, slug, name").in("slug", TRIAL_SLUGS);
  const rows = await Promise.all(
    (clients ?? []).map(async (c): Promise<WeeklyRow> => {
      const [doc, { count: openTasks }, { data: versions }] = await Promise.all([
        buildClientDoc(supabase, c.slug, ["7d", "lifetime"], { lastWeek: false }) as Promise<DocLite | null>,
        supabase.from("tasks").select("id", { count: "exact", head: true }).eq("client_id", c.id).eq("status", "open"),
        supabase.from("weekupdate_versions").select("week_number, status").eq("client_id", c.id),
      ]);
      const d: DocLite = doc ?? {};
      const p = d.periods?.find((x) => x.key === "7d");
      const k = p?.kpi;
      const dc = p?.decision;
      const weeks = d.weekly?.weeks ?? [];
      const report = [...weeks].reverse().find((w) => w.complete) ?? null;
      const mine = (versions ?? []).filter((v) => report && v.week_number === report.n);
      const updateStatus: WeeklyRow["updateStatus"] = !report
        ? "Onbekend"
        : report.update?.status === "verstuurd" || mine.some((v) => v.status === "verstuurd")
          ? "Verstuurd"
          : mine.length || report.update
            ? "Concept"
            : "Nog niet gegenereerd";
      const end = d.contract?.end ?? null;
      const ref = d.dataEnd ?? null;
      const weeksLeft = end && ref ? Math.max(0, Math.ceil((Date.parse(end) - Date.parse(ref)) / (7 * 86_400_000))) : null;
      return {
        slug: c.slug, name: d.name ?? c.name, mediaBuyer: d.mediaBuyer ?? null, week: d.week ?? null, weeksLeft,
        historical: d.historical ?? true, dataEnd: d.dataEnd ?? null, quality: d.dataQuality?.level ?? null,
        spend: k?.spend ?? null, metaLeads: k?.metaLeads ?? null, cpl: k?.cpl ?? null, telIntakes: k?.telIntakes ?? null,
        locIntakes: k?.locIntakes ?? null, shows: k?.shows ?? null, clients: k?.clients ?? null, costPerClient: k?.costPerClient ?? null,
        decision: dc?.decision ?? null, decisionLabel: dc?.label ?? null, basis: dc?.basis ?? null, insight: dc?.diagnosis ?? null,
        recommendation: dc?.actions[0]?.title ?? null, urgency: dc ? (URGENCY[dc.decision] ?? 1) : -1,
        reportWeek: report?.n ?? null, updateStatus, openTasks: openTasks ?? 0,
      };
    }),
  );
  return rows.sort((a, b) => b.urgency - a.urgency || a.name.localeCompare(b.name, "nl"));
}
