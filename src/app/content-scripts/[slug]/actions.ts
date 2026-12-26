"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer, type Viewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayAmsterdam } from "@/lib/period";
import { CONTENT } from "./kinds";

/**
 * Content & Scripts: film days, scripts with their version history, the backlog status of Drive videos,
 * the test plan and learnings. Written in FITLY OS only; nothing changes in Meta, Drive or GoHighLevel.
 */

type R<T> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : "Mislukt." });

async function writer() {
  const viewer = await requireViewer();
  if (viewer.role === "sales") throw new Error("Alleen het Fitly-team kan content beheren.");
  return { viewer, supabase: await createClient() };
}
const who = (v: Viewer) => v.name?.trim() || v.email || "onbekend";
const opt = (v: string | null | undefined) => (v === undefined ? undefined : v === null || v.trim() === "" ? null : v.trim());
const nlDate = (iso: string) => iso.split("-").reverse().join("-");
const done = () => revalidatePath("/content-scripts", "layout");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const id = z.string().uuid();

const filmdagIn = z.object({
  id: id.nullable(), klantId: id, naam: z.string().trim().min(1).max(120), sleutel: z.string().trim().max(60).nullable(), datum: day,
  locatie: z.string().max(300), sprekers: z.string().max(300), aanbod: z.string().max(300), doelgroep: z.string().max(300),
  doel: z.string().max(4000), status: z.enum(CONTENT.filmdagStatus), driveLink: z.string().max(500), notities: z.string().max(4000),
});

/** Create or change a film day. A new one starts as a plan; its files appear once FITLY OS sees the Drive folder. */
export async function saveFilmdagAction(raw: z.input<typeof filmdagIn>): Promise<R<{ id: string }>> {
  try {
    const data = filmdagIn.parse(raw);
    const { supabase } = await writer();
    if (data.driveLink && !/^https:\/\/(drive|docs)\.google\.com\//.test(data.driveLink)) throw new Error("De Drive-link moet een Google Drive-adres zijn.");
    const values = {
      client_id: data.klantId, name: data.naam, key: opt(data.sleutel) ?? data.naam, shoot_date: data.datum, location: opt(data.locatie),
      speakers: opt(data.sprekers), offer: opt(data.aanbod), audience: opt(data.doelgroep), goal: opt(data.doel), status: data.status,
      drive_link: opt(data.driveLink), notes: opt(data.notities),
    };
    const q = data.id
      ? supabase.from("content_filmdays").update(values).eq("id", data.id).select("id").single()
      : supabase.from("content_filmdays").insert(values).select("id").single();
    const { data: row, error } = await q;
    if (error) throw new Error(error.code === "23505" ? "Er bestaat al een filmdag met deze sleutel." : error.message);
    done();
    return { ok: true, id: row.id };
  } catch (e) {
    return fail(e);
  }
}

const scriptIn = z.object({
  id: id.nullable(), klantId: id, titel: z.string().trim().min(1).max(200), status: z.enum(CONTENT.scriptStatus),
  hook: z.string().max(4000), angle: z.string().max(200), script: z.string().max(30000), cta: z.string().max(500),
  doelgroep: z.string().max(300), aanbod: z.string().max(300), hypothese: z.string().max(4000), filmdagId: id.nullable(),
  soort: z.enum(CONTENT.versionKind), toelichting: z.string().max(300),
});

/**
 * Save a script. A change to the text or the hook becomes a new version; the previous text stays in the
 * version history (a script from before the history existed gets its original saved as version 1 first).
 */
export async function saveScriptAction(raw: z.input<typeof scriptIn>): Promise<R<{ id: string; version: number }>> {
  try {
    const data = scriptIn.parse(raw);
    const { supabase, viewer } = await writer();
    const editor = who(viewer);
    const meta = {
      client_id: data.klantId, title: data.titel, status: data.status, angle: opt(data.angle), cta: opt(data.cta),
      audience: opt(data.doelgroep), offer: opt(data.aanbod), hypothesis: opt(data.hypothese), filmday_id: data.filmdagId,
    };
    if (!data.id) {
      const { data: created, error } = await supabase.from("content_scripts")
        .insert({ ...meta, hook: opt(data.hook), script: opt(data.script), author: editor, version: 1 }).select("id").single();
      if (error) throw new Error(error.message);
      const { error: e2 } = await supabase.from("content_script_versions").insert({
        script_id: created.id, version: 1, kind: data.soort, text: opt(data.script), hook: opt(data.hook), by_name: editor,
        note: opt(data.toelichting) ?? "Eerste versie",
      });
      if (e2) throw new Error(e2.message);
      done();
      return { ok: true, id: created.id, version: 1 };
    }
    const { data: cur } = await supabase.from("content_scripts").select("title, script, hook, author, version").eq("id", data.id).maybeSingle();
    if (!cur) throw new Error("Script niet gevonden.");
    const changed = (cur.script ?? "") !== data.script.trim() || (cur.hook ?? "") !== data.hook.trim();
    let version: number = cur.version ?? 1;
    if (changed) {
      const { data: versions } = await supabase.from("content_script_versions").select("version").eq("script_id", data.id);
      if (!versions?.length)
        await supabase.from("content_script_versions").insert({
          script_id: data.id, version, kind: "Geïmporteerd", text: cur.script, hook: cur.hook, by_name: cur.author || "onbekend",
          note: "Versie van vóór de versiegeschiedenis",
        });
      version = Math.max(version, ...(versions ?? []).map((v) => v.version)) + 1;
      const { error: e2 } = await supabase.from("content_script_versions").insert({
        script_id: data.id, version, kind: data.soort, text: opt(data.script), hook: opt(data.hook), by_name: editor, note: opt(data.toelichting),
      });
      if (e2) throw new Error(e2.message);
    }
    const { error } = await supabase.from("content_scripts")
      .update({ ...meta, ...(changed ? { hook: opt(data.hook), script: opt(data.script), version } : {}) }).eq("id", data.id);
    if (error) throw new Error(error.message);
    done();
    return { ok: true, id: data.id, version };
  } catch (e) {
    return fail(e);
  }
}

/** Move a script to another step of its life cycle (approve, archive, ...). */
export async function setScriptStatusAction(raw: { id: string; status: string }): Promise<R<object>> {
  try {
    const data = z.object({ id, status: z.enum(CONTENT.scriptStatus) }).parse(raw);
    const { supabase } = await writer();
    const { error } = await supabase.from("content_scripts").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    done();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** A copy of a script as a new concept (version 1 of its own), for a variant. */
export async function duplicateScriptAction(raw: { id: string }): Promise<R<{ id: string }>> {
  try {
    const data = z.object({ id }).parse(raw);
    const { supabase, viewer } = await writer();
    const { data: src } = await supabase.from("content_scripts").select("*").eq("id", data.id).maybeSingle();
    if (!src) throw new Error("Script niet gevonden.");
    const title = `${src.title} (kopie)`.slice(0, 200);
    const { data: created, error } = await supabase.from("content_scripts").insert({
      client_id: src.client_id, title, status: "Concept", hook: src.hook, angle: src.angle, script: src.script, cta: src.cta,
      audience: src.audience, offer: src.offer, hypothesis: src.hypothesis, author: who(viewer), version: 1,
    }).select("id").single();
    if (error) throw new Error(error.message);
    await supabase.from("content_script_versions").insert({
      script_id: created.id, version: 1, kind: "Handmatig aangepast", text: src.script, hook: src.hook, by_name: who(viewer), note: `Kopie van ${src.title}`,
    });
    done();
    return { ok: true, id: created.id };
  } catch (e) {
    return fail(e);
  }
}

export type ScriptVersion = { id: string; version: number | null; kind: string | null; text: string; hook: string; by: string; note: string; created: string | null };

/** The version history of one script, newest first. */
export async function loadScriptVersionsAction(raw: { id: string }): Promise<R<{ versions: ScriptVersion[] }>> {
  try {
    const data = z.object({ id }).parse(raw);
    await requireViewer();
    const supabase = await createClient();
    const { data: rows, error } = await supabase.from("content_script_versions").select("*").eq("script_id", data.id).order("version", { ascending: false });
    if (error) throw new Error(error.message);
    return {
      ok: true,
      versions: (rows ?? []).map((v) => ({
        id: v.id, version: v.version, kind: v.kind, text: v.text ?? "", hook: v.hook ?? "", by: v.by_name ?? "", note: v.note ?? "", created: v.created_at?.slice(0, 10) ?? null,
      })),
    };
  } catch (e) {
    return fail(e);
  }
}

const backlogIn = z.object({
  klantId: id, fileId: z.string().min(5).max(100), bestand: z.string().max(200),
  prioriteit: z.enum(CONTENT.level).nullable().optional(), status: z.enum(CONTENT.backlogStatus).optional(), notitie: z.string().max(2000).optional(),
});

/** Priority, archive or a note for one Drive video. What is in Drive and what ran stays FITLY OS data. */
export async function setBacklogStatusAction(raw: z.input<typeof backlogIn>): Promise<R<{ id: string }>> {
  try {
    const data = backlogIn.parse(raw);
    const { supabase } = await writer();
    const values = {
      ...(data.prioriteit !== undefined ? { priority: data.prioriteit } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.notitie !== undefined ? { note: opt(data.notitie) } : {}),
    };
    const { data: row, error } = await supabase.from("content_backlog")
      .upsert({ client_id: data.klantId, file_id: data.fileId, file_name: data.bestand, ...values }, { onConflict: "client_id,file_id" })
      .select("id").single();
    if (error) throw new Error(error.message);
    done();
    return { ok: true, id: row.id };
  } catch (e) {
    return fail(e);
  }
}

const testIn = z.object({
  id: id.nullable(), klantId: id, titel: z.string().trim().min(1).max(200), startdatum: day, creative: z.string().max(200),
  bestand: z.string().max(100), hypothese: z.string().max(4000), variabele: z.enum(CONTENT.testVariable).nullable(),
  waarom: z.string().max(4000), potentie: z.enum(CONTENT.level).nullable(), prioriteit: z.enum(CONTENT.level).nullable(),
  budget: z.number().min(0).max(100000).nullable(), criterium: z.string().max(2000), evaluatiedatum: day,
  verantwoordelijke: z.string().max(120), status: z.enum(CONTENT.testStatus),
});

/** Add a test to the plan (by hand, from the backlog or a creative) or change it. */
export async function saveTestAction(raw: z.input<typeof testIn>): Promise<R<{ id: string; existing: boolean }>> {
  try {
    const data = testIn.parse(raw);
    const { supabase } = await writer();
    const values = {
      client_id: data.klantId, title: data.titel, start_date: data.startdatum, creative: opt(data.creative), file: opt(data.bestand),
      hypothesis: opt(data.hypothese), variable: data.variabele, why: opt(data.waarom), potential: data.potentie, priority: data.prioriteit,
      budget: data.budget, criterion: opt(data.criterium), evaluation_date: data.evaluatiedatum, owner: opt(data.verantwoordelijke), status: data.status,
    };
    if (data.id) {
      const { error } = await supabase.from("content_tests").update(values).eq("id", data.id);
      if (error) throw new Error(error.message);
      done();
      return { ok: true, id: data.id, existing: false };
    }
    // The same creative with the same hypothesis is one test, not two.
    const { data: same } = await supabase.from("content_tests").select("id, status").eq("client_id", data.klantId).eq("title", data.titel).limit(5);
    const open = (same ?? []).find((r) => !/Afgerond|Geëvalueerd/.test(r.status));
    if (open) return { ok: true, id: open.id, existing: true };
    const { data: row, error } = await supabase.from("content_tests").insert(values).select("id").single();
    if (error) throw new Error(error.message);
    done();
    return { ok: true, id: row.id, existing: false };
  } catch (e) {
    return fail(e);
  }
}

export async function setTestStatusAction(raw: { id: string; status: string }): Promise<R<object>> {
  try {
    const data = z.object({ id, status: z.enum(CONTENT.testStatus) }).parse(raw);
    const { supabase } = await writer();
    const { error } = await supabase.from("content_tests").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    done();
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const evalIn = z.object({
  id, klantId: id, titel: z.string().max(200), creative: z.string().max(200), uitkomst: z.string().trim().min(1).max(4000),
  bevestigd: z.enum(CONTENT.confirmed), data: z.string().trim().min(1).max(4000), learning: z.string().trim().min(1).max(300),
  bewijs: z.enum(CONTENT.evidence), volgendeStap: z.string().max(2000),
});

/**
 * Close a test: outcome, whether the hypothesis held, the data behind it, the learning and the next step.
 * The learning is saved in Learnings, linked to the test, so the next advice can use it.
 */
export async function evaluateTestAction(raw: z.input<typeof evalIn>): Promise<R<{ learningId: string }>> {
  try {
    const data = evalIn.parse(raw);
    const { supabase, viewer } = await writer();
    const today = todayAmsterdam();
    const { data: l, error } = await supabase.from("content_learnings").insert({
      client_id: data.klantId, title: data.learning, kind: "Creative", evidence: data.bewijs,
      text: `Test: ${data.titel}\nUitkomst: ${data.uitkomst}\nHypothese bevestigd: ${data.bevestigd}\nData: ${data.data}${data.volgendeStap ? `\nVolgende stap: ${data.volgendeStap}` : ""}`,
      creatives: opt(data.creative), last_evaluation: today,
      history: `${nlDate(today)} · ${who(viewer)}: vastgelegd uit test "${data.titel}" als ${data.bewijs}.`,
    }).select("id").single();
    if (error) throw new Error(error.message);
    const { error: e2 } = await supabase.from("content_tests").update({
      status: "Afgerond", outcome: `${data.uitkomst}\n\nData: ${data.data}${data.volgendeStap ? `\n\nVolgende stap: ${data.volgendeStap}` : ""}`,
      confirmed: data.bevestigd, learning_id: l.id, evaluation_date: today,
    }).eq("id", data.id);
    if (e2) throw new Error(e2.message);
    done();
    return { ok: true, learningId: l.id };
  } catch (e) {
    return fail(e);
  }
}

const learningIn = z.object({
  id: id.nullable(), klantId: id, titel: z.string().trim().min(1).max(300), tekst: z.string().max(6000),
  bewijs: z.enum(CONTENT.evidence), creatives: z.string().max(300), relevantie: z.string().max(2000),
});

/**
 * Add a learning, or change one. A change never erases the old conclusion: the previous label and text are
 * added to the history with the date, so how a learning grew stays visible.
 */
export async function saveLearningAction(raw: z.input<typeof learningIn>): Promise<R<{ id: string }>> {
  try {
    const data = learningIn.parse(raw);
    const { supabase, viewer } = await writer();
    const today = todayAmsterdam();
    const editor = who(viewer);
    if (!data.id) {
      const { data: row, error } = await supabase.from("content_learnings").insert({
        client_id: data.klantId, title: data.titel, kind: "Creative", evidence: data.bewijs, text: opt(data.tekst),
        creatives: opt(data.creatives), relevance: opt(data.relevantie), last_evaluation: today,
        history: `${nlDate(today)} · ${editor}: aangemaakt als ${data.bewijs}.`,
      }).select("id").single();
      if (error) throw new Error(error.message);
      done();
      return { ok: true, id: row.id };
    }
    const { data: cur } = await supabase.from("content_learnings").select("title, text, evidence, history").eq("id", data.id).maybeSingle();
    if (!cur) throw new Error("Learning niet gevonden.");
    const notes: string[] = [];
    if (cur.evidence !== data.bewijs) notes.push(`bewijs ${cur.evidence ?? "zonder label"} → ${data.bewijs}`);
    if (cur.title !== data.titel) notes.push(`was: "${cur.title}"`);
    if ((cur.text ?? "") !== data.tekst.trim()) notes.push(`vorige tekst: "${(cur.text ?? "").slice(0, 600)}"`);
    const { error } = await supabase.from("content_learnings").update({
      title: data.titel, evidence: data.bewijs, text: opt(data.tekst), creatives: opt(data.creatives), relevance: opt(data.relevantie),
      last_evaluation: today,
      history: notes.length ? `${cur.history ? `${cur.history}\n` : ""}${nlDate(today)} · ${editor}: ${notes.join("; ")}` : cur.history,
    }).eq("id", data.id);
    if (error) throw new Error(error.message);
    done();
    return { ok: true, id: data.id };
  } catch (e) {
    return fail(e);
  }
}
