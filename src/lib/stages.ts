export type FitlyStage =
  | "nieuwe_lead" | "follow_up" | "intake_gepland" | "show" | "klant" | "no_show" | "niet_geinteresseerd";

/**
 * Translates a GHL pipeline stage (by name and opportunity status) to a Fitly stage. Every account
 * names its stages a little differently, so the result is stored per account and confirmed by a manager.
 */
export function mapStage(name: string | null | undefined, status: string | null | undefined): FitlyStage {
  const n = (name ?? "").toLowerCase();
  if (status === "won") return "klant";
  if (n.includes("no show") || n.includes("no-show") || n.includes("afgemeld")) return "no_show";
  // "Show (nog geen klant)" and "Potentiële klanten" mention "klant" but are not clients.
  if (n.includes("show")) return "show";
  if (n.includes("potenti") || n.includes("geen klant")) return "follow_up";
  if (n.includes("klant")) return "klant";
  if (n.includes("intake") || n.includes("bevestig") || n.includes("afspraak")) return "intake_gepland";
  if (
    status === "lost" || status === "abandoned" ||
    ["niet gekwal", "niet geïnter", "niet geinter", "geen interesse", "nurture", "stop", "geen gegevens"].some((w) => n.includes(w))
  )
    return "niet_geinteresseerd";
  if (n.includes("nieuw")) return "nieuwe_lead";
  return "follow_up";
}

/** The Meta ad ID a GHL opportunity came from, if its attribution holds one. */
export function metaAdIdOf(attributions: { utmAdId?: string | null }[] | null | undefined): string | null {
  const id = (attributions ?? []).find((a) => a.utmAdId)?.utmAdId ?? null;
  return id && /^\d{15,}$/.test(id) ? id : null;
}
