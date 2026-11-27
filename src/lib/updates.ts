import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/period";
import { DECISION_LABEL, type Decision } from "@/lib/advice";

/** Last full Monday–Sunday week before `today`, or the week starting at `from`. */
export function weekPeriod(today: string, from?: string): [string, string] {
  if (from) return [from, addDays(from, 6)];
  const d = new Date(`${today}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Monday
  const thisMonday = addDays(today, -dow);
  return [addDays(thisMonday, -7), addDays(thisMonday, -1)];
}

/** Previous calendar month, or the month starting at `from`. */
export function monthPeriod(today: string, from?: string): [string, string] {
  const base = from ? from.slice(0, 7) : (() => {
    const [y, m] = today.split("-").map(Number);
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  })();
  const [y, m] = base.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [`${base}-01`, `${base}-${String(last).padStart(2, "0")}`];
}

const euro = (v: number) => `€${Math.round(v).toLocaleString("nl-NL")}`;
const d = (s: string) => `${Number(s.slice(8))}-${Number(s.slice(5, 7))}`;
const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

/**
 * Drafts a WhatsApp update from stored data only. Where the app knows nothing, it leaves a clear
 * placeholder in [brackets] for the media buyer to fill in; it never invents results or work.
 */
export async function draftUpdate(clientId: string, kind: "week" | "maand", start: string, end: string) {
  const supabase = await createClient();
  const [{ data: client }, { data: stats }, { data: funnel }, { data: log }, { data: tasks }] = await Promise.all([
    supabase.from("clients").select("name, ghl_location_id, meta_ad_account_id").eq("id", clientId).single(),
    supabase.rpc("ad_period_stats", { p_since: start, p_until: end }),
    supabase.rpc("lead_period_funnel", { p_since: start, p_until: end }),
    supabase
      .from("activity_log")
      .select("kind, decision, title, ads(name)")
      .eq("client_id", clientId)
      .gte("happened_on", start)
      .lte("happened_on", end)
      .neq("kind", "klantcontact")
      .order("happened_on"),
    supabase
      .from("tasks")
      .select("title, due_date")
      .eq("client_id", clientId)
      .eq("status", "open")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(5),
  ]);
  const own = <T extends { client_id: string }>(rows: T[] | null) => (rows ?? []).filter((r) => r.client_id === clientId);
  const st = own(stats as { client_id: string; spend: number; meta_leads: number }[] | null);
  const fu = own(funnel as { client_id: string; leads: number; intakes: number; shows: number; clients: number }[] | null);
  const spend = st.reduce((t, r) => t + n(r.spend), 0);
  const metaLeads = st.reduce((t, r) => t + n(r.meta_leads), 0);
  const hasGhl = Boolean(client?.ghl_location_id);
  const leads = hasGhl ? fu.reduce((t, r) => t + n(r.leads), 0) : metaLeads;
  const intakes = fu.reduce((t, r) => t + n(r.intakes), 0);
  const shows = fu.reduce((t, r) => t + n(r.shows), 0);
  const clients = fu.reduce((t, r) => t + n(r.clients), 0);

  const lines: string[] = [];
  lines.push(`*${kind === "week" ? "Weekupdate" : "Maandupdate"} ${client?.name ?? ""}* (${d(start)} t/m ${d(end)})`, "");
  lines.push("📊 *Resultaten*");
  if (!client?.meta_ad_account_id) {
    lines.push("• [Resultaten aanvullen: geen Meta-account gekoppeld in FITLY OS]");
  } else {
    lines.push(`• Advertentiebudget besteed: ${euro(spend)}`);
    lines.push(`• Nieuwe aanmeldingen: ${leads}${leads > 0 && spend > 0 ? ` (${euro(spend / leads)} per aanmelding)` : ""}`);
    if (hasGhl) {
      lines.push(`• Intakes ingepland: ${intakes}`);
      if (shows) lines.push(`• Intakes langs geweest: ${shows}`);
      lines.push(`• Nieuwe klanten uit deze aanmeldingen: ${clients}${clients ? "" : " (aanmeldingen van deze periode lopen nog in het salestraject)"}`);
    }
  }
  lines.push("", "✅ *Wat we hebben gedaan*");
  const done = (log ?? []).map((l) => {
    const ad = (l.ads as unknown as { name: string } | null)?.name;
    if (l.kind === "beslissing" && l.decision) return `• ${DECISION_LABEL[l.decision as Decision]}${ad ? ` – ${ad}` : ""}: ${l.title}`;
    return `• ${l.title}`;
  });
  lines.push(...(done.length ? done : ["• [Aanvullen: wat is er deze periode gedaan?]"]));
  lines.push("", "➡️ *Volgende stappen*");
  const next = (tasks ?? []).map((t) => `• ${t.title}`);
  lines.push(...(next.length ? next : ["• [Aanvullen: wat gaan we de komende periode doen?]"]));
  lines.push("", "Vragen of input? Laat het gerust weten!");
  return lines.join("\n");
}
