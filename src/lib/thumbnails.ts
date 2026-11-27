import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

/** Only Meta's own image servers: anything else is refused (no fetching of arbitrary URLs). */
export function isMetaImageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && (u.hostname.endsWith(".fbcdn.net") || u.hostname === "fbcdn.net");
  } catch {
    return false;
  }
}

const MAX = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * Downloads a creative thumbnail from Meta and stores it privately, so it keeps working after
 * Meta's link expires. Returns the storage path saved on the ad.
 */
export async function storeThumbnail(adId: string, url: string, creativeId?: string | null): Promise<string> {
  if (!isMetaImageUrl(url)) throw new Error("Geen Meta-afbeelding");
  const res = await fetch(url, { cache: "no-store", redirect: "error" });
  if (!res.ok) throw new Error(`Meta gaf ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  const ext = TYPES[type];
  if (!ext) throw new Error(`Onverwacht bestandstype ${type || "onbekend"}`);
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX) throw new Error("Afbeelding groter dan 2 MB");
  const body = new Uint8Array(await res.arrayBuffer());
  if (body.byteLength > MAX) throw new Error("Afbeelding groter dan 2 MB");
  const path = `${adId}.${ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage.from("creatives").upload(path, body, { contentType: type, upsert: true });
  if (error) throw new Error(`Opslaan mislukt: ${error.message}`);
  // Remember which creative the image belongs to, so a new creative on the same ad is refetched.
  let cid = creativeId;
  if (cid === undefined) {
    const { data } = await admin.from("ads").select("creative_id").eq("id", adId).maybeSingle();
    cid = data?.creative_id ?? null;
  }
  const { error: e2 } = await admin.from("ads").update({ thumbnail_path: path, thumbnail_creative_id: cid }).eq("id", adId);
  if (e2) throw new Error(e2.message);
  return path;
}
