"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireManager } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { METRICS, overlaps, parseNumber, type Metrics } from "@/lib/archive";

export type ImportResult = {
  error?: string;
  imported?: number;
  duplicates?: number;
  conflicts?: string[];
};

const metricKeys = METRICS.map((m) => m.key) as [string, ...string[]];
const rowSchema = z.object({
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  metrics: z.record(z.enum(metricKeys), z.number().nonnegative()),
});

/** Existing snapshots of other sources that overlap a period: importing would count it twice. */
async function conflictsFor(clientId: string, source: string, scope: "month" | "total", periods: { start: string; end: string }[]) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("report_snapshots")
    .select("period_start, period_end, source")
    .eq("client_id", clientId)
    .eq("scope", scope);
  const others = (data ?? []).filter((s) => s.source !== source);
  return periods.filter((p) => others.some((o) => overlaps(p, { start: o.period_start, end: o.period_end })));
}

export async function importCsvAction(input: {
  clientId: string;
  fileName: string;
  rows: { start: string; end: string; metrics: Metrics }[];
}): Promise<ImportResult> {
  const viewer = await requireManager();
  const clientId = z.string().uuid().parse(input.clientId);
  const parsed = z.array(rowSchema).min(1).max(500).safeParse(input.rows);
  if (!parsed.success) return { error: "De rijen zijn ongeldig. Controleer periode en getallen." };
  const rows = parsed.data;

  const blocked = await conflictsFor(clientId, "csv", "month", rows);
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("report_snapshots")
    .select("period_start, period_end")
    .eq("client_id", clientId)
    .eq("source", "csv")
    .eq("scope", "month");
  const seen = new Set((existing ?? []).map((e) => `${e.period_start}|${e.period_end}`));
  const toInsert = [];
  let duplicates = 0;
  for (const r of rows) {
    const key = `${r.start}|${r.end}`;
    if (blocked.some((b) => b.start === r.start && b.end === r.end)) continue;
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    toInsert.push({
      client_id: clientId,
      period_start: r.start,
      period_end: r.end,
      source: "csv",
      scope: "month",
      metrics: r.metrics,
      confirmed_by: viewer.userId,
      confirmed_at: new Date().toISOString(),
    });
  }
  if (toInsert.length > 0) {
    const { error } = await supabase.from("report_snapshots").insert(toInsert);
    if (error) return { error: "Opslaan lukte niet: " + error.message };
  }
  await supabase.from("imports").insert({
    client_id: clientId,
    kind: "csv_snapshots",
    file_name: input.fileName.slice(0, 200),
    rows_total: rows.length,
    rows_imported: toInsert.length,
    rows_duplicate: duplicates,
    errors: blocked.length ? { overlap: blocked } : null,
    created_by: viewer.userId,
  });
  revalidatePath("/archief");
  return {
    imported: toInsert.length,
    duplicates,
    conflicts: blocked.map((b) => `${b.start} t/m ${b.end}`),
  };
}

export type PdfState = { error?: string; ok?: boolean };

export async function savePdfSnapshotAction(_prev: PdfState, form: FormData): Promise<PdfState> {
  const viewer = await requireManager();
  const clientId = z.string().uuid().safeParse(form.get("client_id"));
  if (!clientId.success) return { error: "Kies een klant." };
  const start = String(form.get("period_start") ?? "");
  const end = String(form.get("period_end") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start)
    return { error: "Vul een geldige periode in." };
  const metrics: Metrics = {};
  for (const m of METRICS) {
    const raw = String(form.get(m.key) ?? "");
    if (raw.trim() === "") continue;
    const n = parseNumber(raw);
    if (n === null || n < 0) return { error: `${m.label}: ongeldig getal.` };
    metrics[m.key] = n;
  }
  if (Object.keys(metrics).length === 0) return { error: "Vul minstens één cijfer uit het rapport in." };

  const blocked = await conflictsFor(clientId.data, "performance_report_pdf", "total", [{ start, end }]);
  if (blocked.length) return { error: "Voor deze periode staat al data uit een andere bron. Dat zou dubbel tellen." };

  let filePath: string | null = null;
  const file = form.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.type !== "application/pdf") return { error: "Alleen PDF-bestanden." };
    if (file.size > 4 * 1024 * 1024) return { error: "PDF is groter dan 4 MB." };
    filePath = `${clientId.data}/${start}_${end}_${crypto.randomUUID()}.pdf`;
    const admin = createAdminClient();
    const { error } = await admin.storage.from("reports").upload(filePath, file, { contentType: "application/pdf" });
    if (error) return { error: "Uploaden lukte niet: " + error.message };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("report_snapshots").insert({
    client_id: clientId.data,
    period_start: start,
    period_end: end,
    source: "performance_report_pdf",
    scope: "total",
    file_path: filePath,
    metrics,
    confirmed_by: viewer.userId,
    confirmed_at: new Date().toISOString(),
  });
  if (error) {
    if (filePath) await createAdminClient().storage.from("reports").remove([filePath]);
    return { error: error.code === "23505" ? "Dit rapport voor deze periode staat er al." : "Opslaan lukte niet." };
  }
  revalidatePath("/archief");
  return { ok: true };
}

export type AttachState = { error?: string; ok?: boolean };

/** Adds the PDF file to a report snapshot that has none yet. */
export async function attachReportPdfAction(_prev: AttachState, form: FormData): Promise<AttachState> {
  await requireManager();
  const id = z.string().uuid().safeParse(form.get("id"));
  const file = form.get("file");
  if (!id.success) return { error: "Onbekend rapport." };
  if (!(file instanceof File) || file.size === 0) return { error: "Kies een PDF." };
  if (file.type !== "application/pdf") return { error: "Alleen PDF-bestanden." };
  if (file.size > 4 * 1024 * 1024) return { error: "PDF is groter dan 4 MB." };
  const supabase = await createClient();
  const { data: snap } = await supabase
    .from("report_snapshots")
    .select("client_id, period_start, period_end, file_path")
    .eq("id", id.data)
    .maybeSingle();
  if (!snap) return { error: "Rapport niet gevonden." };
  if (snap.file_path) return { error: "Dit rapport heeft al een PDF." };
  const path = `${snap.client_id}/${snap.period_start}_${snap.period_end}_${crypto.randomUUID()}.pdf`;
  const admin = createAdminClient();
  const { error: upErr } = await admin.storage.from("reports").upload(path, file, { contentType: "application/pdf" });
  if (upErr) return { error: "Uploaden lukte niet: " + upErr.message };
  const { error } = await supabase.from("report_snapshots").update({ file_path: path }).eq("id", id.data);
  if (error) {
    await admin.storage.from("reports").remove([path]);
    return { error: "Opslaan lukte niet." };
  }
  revalidatePath("/archief");
  return { ok: true };
}
