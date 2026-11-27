"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { testMetaAccount } from "@/lib/integrations/meta";
import { testGhlLocation } from "@/lib/integrations/ghl";
import { syncAll, syncConfigured } from "@/lib/sync";

export type TestState = { results?: { client: string; meta: string; ghl: string }[]; error?: string };

/** Reads one harmless thing per account to prove the keys work. Changes nothing anywhere. */
export async function testConnectionsAction(): Promise<TestState> {
  await requireManager();
  const can = syncConfigured();
  if (!can.meta && !can.ghl) return { error: "Er zijn nog geen Meta- of GHL-sleutels ingesteld." };
  const supabase = await createClient();
  const { data: clients } = await supabase
    .from("clients")
    .select("name, meta_ad_account_id, ghl_location_id")
    .in("status", ["actief", "onboarding"])
    .order("name");
  const results = [];
  for (const c of clients ?? []) {
    const meta = !c.meta_ad_account_id
      ? "niet gekoppeld"
      : !can.meta
        ? "geen sleutel"
        : await testMetaAccount(c.meta_ad_account_id).then((n) => `ok (${n})`, (e: Error) => `fout: ${e.message}`);
    const ghl = !c.ghl_location_id
      ? "niet gekoppeld"
      : !can.ghl
        ? "geen sleutel"
        : await testGhlLocation(c.ghl_location_id).then((n) => `ok (${n})`, (e: Error) => `fout: ${e.message}`);
    results.push({ client: c.name, meta, ghl });
  }
  return { results };
}

export type SyncState = { message?: string; error?: string };

export async function syncNowAction(): Promise<SyncState> {
  await requireManager();
  const can = syncConfigured();
  if (!can.meta && !can.ghl) return { error: "Er zijn nog geen Meta- of GHL-sleutels ingesteld." };
  const results = await syncAll();
  revalidatePath("/");
  const failed = results.filter((r) => r.status === "error");
  return failed.length
    ? { error: `${failed.length} van ${results.length} mislukt: ${failed.map((f) => `${f.client} (${f.source}): ${f.error}`).join("; ")}` }
    : { message: `${results.length} syncs gelukt, ${results.reduce((t, r) => t + r.rows, 0)} rijen bijgewerkt.` };
}
