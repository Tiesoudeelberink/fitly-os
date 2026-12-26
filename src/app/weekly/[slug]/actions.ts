"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer, type Viewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildClientDoc } from "@/lib/dashboard-export";
import { todayAmsterdam } from "@/lib/period";
import { CLOSING, adviseFormat, checkUpdate, compose, nlDate, weekFacts, withoutFocus, type Doc, type Week } from "@/lib/weekupdate";
import { writeWeekupdate, type TaskProposal } from "@/lib/weekupdate-ai";
import { NOTE_SOORTEN, NOTE_TYPES } from "./note-kinds";

/**
 * Weekly Intelligence: the week update generator, the week plan tasks and the team's notes. Everything
 * is written in FITLY OS only. The app never sends anything to the client: the media buyer copies the
 * text to WhatsApp and marks it as sent here.
 */

type R<T> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : "Mislukt." });

async function team(slug: string) {
  const viewer = await requireViewer();
  if (viewer.role === "sales") throw new Error("Alleen het Fitly-team kan dit.");
  const supabase = await createClient();
  const { data } = await supabase.from("clients").select("id, name").eq("slug", slug).maybeSingle();
  if (!data) throw new Error("Klant niet gevonden.");
  return { viewer, supabase, clientId: data.id as string, name: data.name as string };
}
const editorOf = (v: Viewer) => v.name?.trim() || v.email || "onbekend";

export type Version = {
  id: string;
  version: number;
  status: "concept" | "te_controleren" | "goedgekeurd" | "verstuurd";
  format: "Basic" | "Plus";
  text: string;
  aiText: string;
  edited: boolean;
  kpis: string;
  sources: string;
  input: string;
  clientActions: string;
  tasks: string;
  mediaBuyer: string;
  approvedOn: string | null;
  sentOn: string | null;
  created: string | null;
};

type Supa = Awaited<ReturnType<typeof createClient>>;
async function versionsOf(supabase: Supa, clientId: string, week: number): Promise<Version[]> {
  const { data } = await supabase
    .from("weekupdate_versions")
    .select("id, version, status, format, body, ai_body, kpis, sources, input, client_actions, tasks_text, media_buyer, approved_at, sent_at, created_at")
    .eq("client_id", clientId).eq("week_number", week).order("version", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id, version: r.version, status: r.status, format: r.format, text: r.body, aiText: r.ai_body ?? "",
    edited: !!r.ai_body && r.ai_body !== r.body, kpis: r.kpis ?? "", sources: r.sources ?? "", input: r.input ?? "",
    clientActions: r.client_actions ?? "", tasks: r.tasks_text ?? "", mediaBuyer: r.media_buyer ?? "",
    approvedOn: r.approved_at?.slice(0, 10) ?? null, sentOn: r.sent_at?.slice(0, 10) ?? null, created: r.created_at?.slice(0, 10) ?? null,
  }));
}

/** Earlier versions of a week's update and the people a task can be given to. */
export async function loadWeekVersionsAction(input: { slug: string; week: number }): Promise<R<{ versions: Version[]; users: { id: string; name: string }[] }>> {
  try {
    const { slug, week } = z.object({ slug: z.string().min(1), week: z.number().int().min(1) }).parse(input);
    const viewer = await requireViewer();
    const supabase = await createClient();
    const { data: c } = await supabase.from("clients").select("id").eq("slug", slug).maybeSingle();
    if (!c) throw new Error("Klant niet gevonden.");
    const [versions, { data: users }] = await Promise.all([
      versionsOf(supabase, c.id, week),
      viewer.role === "sales" ? Promise.resolve({ data: [] }) : supabase.from("profiles").select("user_id, full_name, email").in("role", ["manager", "media_buyer"]),
    ]);
    return {
      ok: true, versions,
      users: ((users ?? []) as { user_id: string; full_name: string | null; email: string | null }[]).map((u) => ({ id: u.user_id, name: u.full_name || u.email || "Onbekend" })),
    };
  } catch (e) {
    return fail(e);
  }
}

type FullDoc = Doc & { contentIntel?: { advice?: { kind: string; nextAction: string } } };

const genIn = z.object({
  slug: z.string().min(1),
  week: z.number().int().min(1),
  format: z.enum(["Basic", "Plus"]),
  focus: z.boolean(),
  input: z.string().max(8000),
  mode: z.enum(["nieuw", "korter", "persoonlijker", "focus_toevoegen", "focus_verwijderen"]),
  baseText: z.string().max(8000).nullable(),
});

export async function generateWeekupdateAction(raw: z.input<typeof genIn>): Promise<
  R<{ id: string; version: number; text: string; issues: string[]; deviations: string[]; tasks: TaskProposal[] }>
> {
  try {
    const data = genIn.parse(raw);
    const { viewer, supabase, clientId, name } = await team(data.slug);
    const doc = (await buildClientDoc(supabase, data.slug, ["30d", "lifetime"], { lastWeek: false })) as unknown as FullDoc | null;
    if (!doc) throw new Error("Klant niet gevonden of nog geen data.");
    const weeks = (doc.weekly?.weeks ?? []) as Week[];
    const i = weeks.findIndex((x) => x.n === data.week);
    const w = weeks[i];
    if (!w) throw new Error(`Rapportageweek ${data.week} niet gevonden.`);
    const prev = weeks[i - 1] ?? null;
    const facts = weekFacts(w, prev, doc.guarantee ?? null);
    const advice = adviseFormat(w, prev, doc);
    const versions = await versionsOf(supabase, clientId, w.n);

    let text: string;
    let tasks: TaskProposal[] = [];
    let deviations: string[] = [];
    if (data.mode === "focus_verwijderen") {
      if (!data.baseText) throw new Error("Geen tekst om aan te passen.");
      text = withoutFocus(data.baseText);
    } else {
      const history = weeks.filter((x) => x.update?.body && (x.update as { status?: string }).status === "verstuurd" && x.n < w.n).slice(-4).map((x) => `--- Weekupdate #${x.n} ---\n${x.update?.body ?? ""}`).join("\n\n");
      const { data: notes } = await supabase
        .from("activity_log").select("title, details, happened_on").eq("client_id", clientId).neq("kind", "beslissing")
        .gte("happened_on", w.since).order("happened_on", { ascending: false }).limit(15);
      const recentNotes = (notes ?? []).map((n) => `- ${nlDate(n.happened_on)} ${n.title}: ${(n.details ?? "").slice(0, 300)}`).join("\n");
      const changes = w.changes.map((c) => `- ${nlDate(c.date)} ${c.kind}: ${c.title}`).join("\n");
      const ca = doc.contentIntel?.advice;
      const ctxText = [
        `KLANT: ${name} (${doc.type ?? "type N/B"}${doc.city ? `, ${doc.city}` : ""})`,
        `RAPPORTAGEWEEK: weekupdate #${w.n}, maandag ${nlDate(w.since)} t/m zondag ${nlDate(w.until)}${w.complete ? "" : " (week nog niet compleet: cijfers voorlopig)"}. De update gaat over deze week en plant de week erna.`,
        `CIJFERS (alleen ter info, niet herhalen in optimalisaties): spend ${w.spend ?? "N/B"}, leads ${w.metaLeads ?? "N/B"}, intakes ingepland ${w.activity.telBooked + w.activity.locBooked}, nieuwe klanten ${w.activity.won} (waarvan ${w.activity.wonFromEarlierWeeks} uit leads van eerdere weken). Vorige week: spend ${prev?.spend ?? "N/B"}, leads ${prev?.metaLeads ?? "N/B"}.`,
        `WIJZIGINGEN IN DE CAMPAGNE (logboek):\n${changes || "geen vastgelegd"}`,
        `NOTITIES VAN HET TEAM:\n${recentNotes || "geen"}`,
        `CONTENT: ${ca ? `${ca.kind}: ${ca.nextAction}` : "N/B"}`,
        `MOGELIJKE FOCUSPUNTEN (data): ${advice.focus.join(" ") || "geen"}`,
        `EERDERE WEEKUPDATES (schrijfstijl; de cijfers daarin horen bij die weken):\n${history || "geen"}`,
      ].join("\n\n");
      const task =
        data.mode === "korter" ? `Maak de vrije delen van deze update korter, zelfde inhoud en toon. Laat taken en afwijkingen leeg:\n${data.baseText ?? ""}`
        : data.mode === "persoonlijker" ? `Maak de vrije delen van deze update persoonlijker en natuurlijker, alsof de media buyer hem zelf typte. Laat taken en afwijkingen leeg:\n${data.baseText ?? ""}`
        : data.mode === "focus_toevoegen" ? `Schrijf voor deze update een "Focus vanuit jullie" (één of twee actiepunten, onderbouwd met de data); houd optimalisaties gelijk aan:\n${data.baseText ?? ""}`
        : "Schrijf de vrije delen van een nieuwe weekupdate.";
      const o = await writeWeekupdate(
        `${ctxText}\n\nFORMAT: ${data.format}${data.format === "Plus" ? " (extra_resultaten: hooguit één korte zin die de toegestane extra cijfers duidt, zonder nieuwe cijfers; mag leeg)" : " (extra_resultaten leeg)"}\nFOCUS VANUIT JULLIE: ${data.focus || data.mode === "focus_toevoegen" ? "gevraagd" : "niet gevraagd (leeg laten)"}\n\nPERSOONLIJKE INPUT VAN DE MEDIA BUYER (intern):\n${data.input.trim() || "geen"}\n\nOPDRACHT: ${task}\nafsluiting: één zin zoals in eerdere updates, standaard "${CLOSING}".`,
      );
      text = compose({
        format: data.format, facts, extra: o.extra_resultaten, optimalisaties: o.optimalisaties,
        focus: data.focus || data.mode === "focus_toevoegen" ? o.focus : "", closing: o.afsluiting,
      });
      tasks = o.taken.filter((t) => t.titel.trim());
      deviations = o.afwijkingen.filter((x) => x.trim());
    }
    const issues = checkUpdate(text, data.format, w.activity.won, facts);
    const kpis = [
      facts.find((f) => f.key === "basis")?.usable ? "spend, leads, CPL" : "spend/leads N/B",
      ...(data.format === "Plus" ? facts.filter((f) => f.plusOnly && f.usable).map((f) => f.key) : []),
    ].join(", ");
    const version = Math.max(0, ...versions.map((v) => v.version)) + 1;
    const focusMatch = /🤝 Focus vanuit jullie:\n([\s\S]*?)(?:\n\n|$)/u.exec(text);
    const { data: created, error } = await supabase
      .from("weekupdate_versions")
      .insert({
        client_id: clientId, week_number: w.n, period_start: w.since, period_end: w.until, version,
        status: issues.length || deviations.length ? "te_controleren" : "concept", format: data.format,
        body: text, ai_body: text, input: data.input.trim() || null, kpis,
        sources: `Meta Ads t/m ${doc.dataEnd ?? "N/B"}; GoHighLevel; eerdere weekupdates; logboek en notities; contentadvies${data.input.trim() ? "; persoonlijke input media buyer" : ""}`,
        client_actions: focusMatch?.[1]?.trim() ?? null, media_buyer: editorOf(viewer), created_by: viewer.userId,
      })
      .select("id").single();
    if (error) throw new Error(`Opslaan mislukt: ${error.message}`);
    revalidatePath(`/weekly/${data.slug}`);
    return { ok: true, id: created.id, version, text, issues, deviations, tasks };
  } catch (e) {
    return fail(e);
  }
}

async function editable(supabase: Supa, id: string) {
  const { data } = await supabase.from("weekupdate_versions").select("id, status, client_id, week_number, period_start, period_end, body").eq("id", id).maybeSingle();
  if (!data) throw new Error("Weekupdate niet gevonden.");
  if (data.status === "verstuurd") throw new Error("Deze weekupdate is verstuurd en blijft ongewijzigd in het archief.");
  return data;
}

/** Save a hand-edited text on the same version; the AI concept stays as it was. */
export async function saveWeekupdateTextAction(input: { slug: string; id: string; text: string }): Promise<R<object>> {
  try {
    const d = z.object({ slug: z.string().min(1), id: z.string().uuid(), text: z.string().trim().min(1).max(8000) }).parse(input);
    const { supabase } = await team(d.slug);
    await editable(supabase, d.id);
    const { error } = await supabase.from("weekupdate_versions").update({ body: d.text }).eq("id", d.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function approveWeekupdateAction(input: { slug: string; id: string }): Promise<R<object>> {
  try {
    const d = z.object({ slug: z.string().min(1), id: z.string().uuid() }).parse(input);
    const { supabase, viewer } = await team(d.slug);
    await editable(supabase, d.id);
    const { error } = await supabase.from("weekupdate_versions").update({ status: "goedgekeurd", approved_at: new Date().toISOString(), media_buyer: editorOf(viewer) }).eq("id", d.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** The media buyer sent it on WhatsApp; the version goes to the archive (client_updates) as sent. */
export async function markWeekupdateSentAction(input: { slug: string; id: string }): Promise<R<object>> {
  try {
    const d = z.object({ slug: z.string().min(1), id: z.string().uuid() }).parse(input);
    const { supabase, viewer, clientId } = await team(d.slug);
    const v = await editable(supabase, d.id);
    if (v.status !== "goedgekeurd") throw new Error("Keur de weekupdate eerst goed.");
    const now = new Date().toISOString();
    const { data: existing } = await supabase.from("client_updates").select("id, status").eq("client_id", clientId).eq("kind", "week").eq("period_start", v.period_start).maybeSingle();
    if (existing?.status === "verstuurd") throw new Error("Voor deze week staat al een verstuurde update in het archief.");
    const row = { body: v.body, status: "verstuurd", sent_at: now, update_number: v.week_number, period_end: v.period_end, source: "app" };
    const { error: e1 } = existing
      ? await supabase.from("client_updates").update(row).eq("id", existing.id)
      : await supabase.from("client_updates").insert({ ...row, client_id: clientId, kind: "week", period_start: v.period_start, created_by: viewer.userId });
    if (e1) throw new Error(`Archief bijwerken mislukt: ${e1.message}`);
    const { error } = await supabase.from("weekupdate_versions").update({ status: "verstuurd", sent_at: now }).eq("id", d.id);
    if (error) throw new Error(error.message);
    revalidatePath(`/weekly/${d.slug}`);
    revalidatePath("/vandaag");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** An old concept in the archive (written on the Klantupdates page) marked as sent. */
export async function markDraftSentAction(input: { slug: string; id: string }): Promise<R<object>> {
  try {
    const d = z.object({ slug: z.string().min(1), id: z.string().uuid() }).parse(input);
    const { supabase, clientId } = await team(d.slug);
    const { error } = await supabase.from("client_updates").update({ status: "verstuurd", sent_at: new Date().toISOString() }).eq("id", d.id).eq("client_id", clientId);
    if (error) throw new Error(error.message);
    revalidatePath(`/weekly/${d.slug}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const weekTaskIn = z.object({
  slug: z.string().min(1),
  updateId: z.string().uuid().nullable(),
  title: z.string().trim().min(1).max(200),
  owner: z.enum(["Fitly", "Klant"]),
  details: z.string().max(2000),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  assigneeId: z.string().uuid().nullable(),
});

/** An approved task proposal into the central task list, once (same open title for the client: no duplicate). */
export async function addWeekTaskAction(raw: z.input<typeof weekTaskIn>): Promise<R<{ id: string; existing: boolean }>> {
  try {
    const d = weekTaskIn.parse(raw);
    const { supabase, viewer, clientId } = await team(d.slug);
    const title = d.owner === "Klant" ? `[Klant] ${d.title}`.slice(0, 200) : d.title;
    const { data: open } = await supabase.from("tasks").select("id, title").eq("client_id", clientId).eq("status", "open");
    const same = (open ?? []).find((r) => r.title.trim().toLowerCase() === title.toLowerCase());
    if (same) return { ok: true, id: same.id, existing: true };
    const { data: created, error } = await supabase
      .from("tasks")
      .insert({
        client_id: clientId, title, created_by: viewer.userId, assignee: d.assigneeId ?? viewer.userId, due_date: d.deadline,
        details: `${d.owner === "Klant" ? "Actiepunt vanuit de klant (opvolgen door Fitly)." : "Werkzaamheid vanuit Fitly."} Uit de weekupdate.\n${d.details}`.trim(),
      })
      .select("id").single();
    if (error) throw new Error(`Taak aanmaken mislukt: ${error.message}`);
    if (d.updateId) {
      const { data: v } = await supabase.from("weekupdate_versions").select("tasks_text").eq("id", d.updateId).maybeSingle();
      if (v) {
        const line = `${title}${d.deadline ? ` (deadline ${nlDate(d.deadline)})` : ""}`;
        await supabase.from("weekupdate_versions").update({ tasks_text: v.tasks_text ? `${v.tasks_text}\n${line}` : line }).eq("id", d.updateId);
      }
    }
    revalidatePath("/taken");
    return { ok: true, id: created.id, existing: false };
  } catch (e) {
    return fail(e);
  }
}

const KIND = { Klantcontact: "klantcontact", Activiteit: "activiteit", Campagnewijziging: "campagnewijziging" } as const;

/** A note in the client's log: what the team knows that Meta and GoHighLevel do not. */
export async function addWeeklyNoteAction(input: { slug: string; title: string; details: string; soort: string; type: string }): Promise<R<{ id: string }>> {
  try {
    const d = z.object({
      slug: z.string().min(1), title: z.string().trim().min(1).max(200), details: z.string().max(4000),
      soort: z.enum(NOTE_SOORTEN), type: z.enum(NOTE_TYPES),
    }).parse(input);
    const { supabase, viewer, clientId } = await team(d.slug);
    const { data, error } = await supabase
      .from("activity_log")
      .insert({ client_id: clientId, kind: KIND[d.soort], title: d.title, details: `[${d.type}] ${d.details}`.trim(), happened_on: todayAmsterdam(), created_by: viewer.userId })
      .select("id").single();
    if (error) throw new Error(`Notitie opslaan mislukt: ${error.message}`);
    revalidatePath(`/weekly/${d.slug}`);
    return { ok: true, id: data.id };
  } catch (e) {
    return fail(e);
  }
}
