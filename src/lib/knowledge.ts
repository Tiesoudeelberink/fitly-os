export const KINDS = ["learning", "script", "creative", "campagne", "funnel"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = {
  learning: "Learning",
  script: "Script",
  creative: "Creative",
  campagne: "Campagne",
  funnel: "Funnel",
};

export const EVIDENCE = ["bewezen", "mogelijke_verklaring", "hypothese", "datagat"] as const;
export type Evidence = (typeof EVIDENCE)[number];
export const EVIDENCE_LABEL: Record<Evidence, string> = {
  bewezen: "Bewezen met data",
  mogelijke_verklaring: "Mogelijke verklaring",
  hypothese: "Hypothese",
  datagat: "Datagat",
};

/** First line of an ad text, used to group ads that carry the same message. */
export function opening(body: string | null): string {
  return (body ?? "").split("\n").find((l) => l.trim() !== "")?.trim() ?? "";
}
