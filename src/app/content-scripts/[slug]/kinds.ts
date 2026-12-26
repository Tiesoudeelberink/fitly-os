/** The choice lists of Content & Scripts (the same labels as in Softr; stored as text). */
export const CONTENT = {
  scriptStatus: ["Idee", "Concept", "Script", "Goedgekeurd", "Filmdag gepland", "Gefilmd", "In montage", "Gemonteerd", "Live", "Geëvalueerd", "Gearchiveerd"],
  versionKind: ["Oorspronkelijk AI-script", "Handmatig aangepast", "Definitief gefilmd", "Definitief gemonteerd", "Geïmporteerd"],
  filmdagStatus: ["Concept", "In voorbereiding", "Gepland", "Gefilmd", "In montage", "Afgerond", "Geëvalueerd"],
  testStatus: ["Voorgesteld", "Goedgekeurd", "Gepland", "In montage", "Live", "Wacht op resultaten", "Geëvalueerd", "Afgerond"],
  testVariable: ["Hook", "Body", "CTA", "Angle", "Aanbod", "Spreker", "Format", "Anders"],
  level: ["Hoog", "Midden", "Laag"],
  confirmed: ["Ja", "Nee", "Deels", "Onbeslist"],
  backlogStatus: ["Actief", "Verouderd aanbod", "Nieuwe opname nodig", "Gearchiveerd"],
  evidence: ["Bevestigd", "Aannemelijk", "Voorlopig", "Onbewezen", "Weerlegd"],
} as const;
/** The Softr pages used `{ label: id }` objects for these lists; the same shape with label = value. */
const asMap = <T extends readonly string[]>(xs: T) => Object.fromEntries(xs.map((x) => [x, x])) as { [K in T[number]]: K };
export const SCRIPT_STATUS = asMap(CONTENT.scriptStatus);
export const FILMDAG_STATUS = asMap(CONTENT.filmdagStatus);
export const TEST_STATUS = asMap(CONTENT.testStatus);
export const TEST_VARIABELE = asMap(CONTENT.testVariable);
export const BACKLOG_STATUS = asMap(CONTENT.backlogStatus);
export const EVIDENCE = asMap(CONTENT.evidence);
