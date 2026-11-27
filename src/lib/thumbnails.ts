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

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/**
 * Downloads a creative thumbnail from Meta and stores it privately, so it keeps working after
 * Meta's link expires. Returns the storage path saved on the ad.
 */
export async function storeThumbnail(adId: string, url: string): Promise<string> {
  if (!isMetaImageUrl(url)) throw new Error("Geen Meta-afbeelding");
  const res = await fetch(url, { cache: "no-store", redirect: "error" });
  if (!res.ok) throw new Error(`Meta gaf ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  const ext = TYPES[type];
  if (!ext) throw new Error(`Onverwacht bestandstype ${type || "onbekend"}`);
  const body = new Uint8Array(await res.arrayBuffer());
  if (body.byteLength > 2 * 1024 * 1024) throw new Error("Afbeelding groter dan 2 MB");
  const path = `${adId}.${ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage.from("creatives").upload(path, body, { contentType: type, upsert: true });
  if (error) throw new Error(`Opslaan mislukt: ${error.message}`);
  const { error: e2 } = await admin.from("ads").update({ thumbnail_path: path }).eq("id", adId);
  if (e2) throw new Error(e2.message);
  return path;
}
