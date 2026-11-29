/**
 * Content Intelligence: what was filmed, what was tested, what brought clients, what is still on the
 * shelf, and whether a new film day is needed. Pure and testable; used by the Softr export.
 *
 * Rules:
 * - A creative is judged on won clients first, then on cost per client; a low CPL alone proves nothing.
 * - One video can run in several ads ("V1 B1 - TOE", "V1 B1 - TOE - new (okt)"): its ads are added up
 *   per creative code, never counted twice.
 * - A Drive file counts as tested only through a confirmed video ↔ ad link. Without confirmed links the
 *   untested stock is an upper bound and the advice says so.
 * - Thresholds are per client (defaults: €75 spend, 7 days live).
 */

export type CiAsset = { id: string; file_name: string; folder_path: string | null; drive_url: string | null; status: string | null; drive_file_id?: string };
export type CiShootDay = { id: string; shoot_date: string; notes: string | null; drive_folder_url: string | null };
export type CiLink = { asset_id: string; match_status: string };
export type CiCreative = {
  name: string; live: boolean; spend: number; metaLeads: number; intakes: number | null; clients: number | null;
  startedOn: string | null; thumbAdId: string | null;
  /** A confirmed Drive file: its ads are one creative, kept apart from a same-named file of another film day. */
  groupKey?: string; label?: string;
  /** How many ads this row adds up (a confirmed file can run in several ads). Default 1. */
  adCount?: number;
  /** The confirmed Drive file behind the ads: its film day and links. */
  filmDay?: string | null; driveUrl?: string | null; driveFileId?: string | null; metaAdIds?: string[];
};
export type CiSettings = { minSpend: number; minDays: number; backlogTestMin: number; filmDayMax: number };
export const DEFAULT_SETTINGS: CiSettings = { minSpend: 75, minDays: 7, backlogTestMin: 8, filmDayMax: 4 };

export type Verdict = "Winnaar" | "Potentiële winnaar" | "Verliezer" | "Te weinig data" | "Te vroeg" | "Onbewezen";

/** "V7 B1 - TOE - new (okt)" → { code: "V7 B1", hook: "V7", body: "B1" }; null when the name has no code. */
export function creativeCode(name: string): { code: string; hook: string; body: string } | null {
  const m = /^\s*([VHA]\d+)\s*(B\d+)\b/i.exec(name);
  return m ? { code: `${m[1].toUpperCase()} ${m[2].toUpperCase()}`, hook: m[1].toUpperCase(), body: m[2].toUpperCase() } : null;
}

/** A Drive clip name: "H7 B1" (finished video), "H7" / "V2" / "Hook 1" (hook clip), "Body 2" (body clip), "One take 1". */
export function parseClip(name: string): { kind: "combo" | "hook" | "body" | "onetake" | "video"; hook: string | null; body: string | null } {
  const n = name.trim();
  let m = /^([HVD])\s*(\d+)\s*B\s*(\d+)\b/i.exec(n);
  if (m) return { kind: "combo", hook: `${m[1].toUpperCase()}${m[2]}`, body: `B${m[3]}` };
  m = /^(?:Hook\s*(\d+)|([HVD])\s*(\d+))$/i.exec(n);
  if (m) return { kind: "hook", hook: m[1] ? `H${m[1]}` : `${m[2].toUpperCase()}${m[3]}`, body: null };
  m = /^Body\s*(\d+)$/i.exec(n);
  if (m) return { kind: "body", hook: null, body: `B${m[1]}` };
  if (/^one\s*take/i.test(n)) return { kind: "onetake", hook: null, body: null };
  return { kind: "video", hook: null, body: null };
}
const codeSort = (a: string, b: string) => a[0].localeCompare(b[0]) || Number(a.slice(1)) - Number(b.slice(1));

const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function contentIntel(input: {
  assets: CiAsset[];
  shootDays: CiShootDay[];
  links: CiLink[];
  creatives: CiCreative[];
  dataEnd: string;
  accountCostPerClient: number | null;
  accountLeadToClient: number | null;
  settings?: Partial<CiSettings>;
  /** A new offer without matching content (e.g. a launch date): forces "new content" when set. */
  newOfferWithoutContent?: boolean;
}) {
  const s = { ...DEFAULT_SETTINGS, ...input.settings };
  const { dataEnd } = input;

  // Tested creatives: ads added up per creative code (one video, several ads).
  const byCode = new Map<string, { code: string; hook: string; body: string; ads: number; live: boolean; spend: number; leads: number; intakes: number | null; clients: number | null; startedOn: string | null; names: string[]; thumbAdId: string | null; filmDay: string | null; driveUrl: string | null; driveFileId: string | null; metaAdIds: string[] }>();
  const uncoded: CiCreative[] = [];
  for (const c of input.creatives) {
    // Ads without a V/H code (e.g. "#6 - TOE") are their own creative, under their own name.
    const parsed = creativeCode(c.name) ?? { code: c.name.replace(/\s*-\s*TOE.*$/i, "").trim() || c.name, hook: "", body: "" };
    const k = c.label ? { ...parsed, code: c.label } : parsed;
    if (!creativeCode(c.name)) uncoded.push(c);
    const gk = c.groupKey ?? k.code;
    const e = byCode.get(gk) ?? { ...k, ads: 0, live: false, spend: 0, leads: 0, intakes: 0, clients: 0, startedOn: null, names: [], thumbAdId: null, filmDay: c.filmDay ?? null, driveUrl: c.driveUrl ?? null, driveFileId: c.driveFileId ?? null, metaAdIds: [] as string[] };
    e.metaAdIds.push(...(c.metaAdIds ?? []));
    e.ads += c.adCount ?? 1;
    e.live ||= c.live;
    e.spend += c.spend;
    e.leads += c.metaLeads;
    e.intakes = e.intakes === null || c.intakes === null ? null : e.intakes + c.intakes;
    e.clients = e.clients === null || c.clients === null ? null : e.clients + c.clients;
    e.startedOn = [e.startedOn, c.startedOn].filter((x): x is string => !!x).sort()[0] ?? null;
    e.names.push(c.name);
    e.thumbAdId ??= c.thumbAdId;
    byCode.set(gk, e);
  }
  const tested = [...byCode.values()].map((e) => {
    const daysLive = e.startedOn ? days(e.startedOn, dataEnd) : null;
    const cpl = e.leads ? e.spend / e.leads : null;
    const cpc = e.clients ? e.spend / e.clients : null;
    let verdict: Verdict;
    if (e.spend < s.minSpend) verdict = "Te weinig data";
    else if (daysLive !== null && daysLive < s.minDays) verdict = "Te vroeg";
    else if (e.clients === null) verdict = "Onbewezen";
    else if (e.clients >= 2 && (input.accountCostPerClient === null || (cpc ?? Infinity) <= input.accountCostPerClient * 1.25)) verdict = "Winnaar";
    else if (e.clients >= 1) verdict = "Potentiële winnaar";
    // No clients: only a loser when the leads had time to convert (4 weeks live) and spend was real.
    else if ((daysLive ?? 0) >= 28 && e.spend >= s.minSpend * 2) verdict = "Verliezer";
    else verdict = "Onbewezen";
    const lowCplFewClients = cpl !== null && e.leads >= 8 && input.accountLeadToClient !== null && e.clients !== null
      && e.clients / e.leads < input.accountLeadToClient / 2;
    return { ...e, daysLive, cpl, costPerClient: cpc, verdict, lowCplFewClients };
  }).sort((a, b) => (b.clients ?? -1) - (a.clients ?? -1) || (a.costPerClient ?? Infinity) - (b.costPerClient ?? Infinity));

  // Film days and their Drive files, by the first part of the folder ("Filmdag 1 / Body 2").
  const linked = new Set(input.links.filter((l) => l.match_status === "bevestigd").map((l) => l.asset_id));
  const proposed = new Set(input.links.filter((l) => l.match_status === "voorgesteld").map((l) => l.asset_id));
  const dayKey = (a: CiAsset) => (a.folder_path ?? "Zonder map").split("/")[0].trim();
  const sortedDays = [...input.shootDays].sort((a, b) => a.shoot_date.localeCompare(b.shoot_date));
  const filmDays = sortedDays.map((d, i) => {
    const name = `Filmdag ${i + 1}`;
    const files = input.assets.filter((a) => dayKey(a) === name);
    const groups = new Map<string, number>();
    for (const f of files) {
      const g = (f.folder_path ?? "").split("/").slice(1).join("/").trim() || "Overig";
      groups.set(g, (groups.get(g) ?? 0) + 1);
    }
    return {
      name, date: d.shoot_date, notes: d.notes, driveUrl: d.drive_folder_url,
      files: files.length, confirmedTested: files.filter((f) => linked.has(f.id)).length,
      proposedLinks: files.filter((f) => proposed.has(f.id)).length,
      groups: [...groups.entries()].map(([group, count]) => ({ group, count })),
    };
  });

  // Backlog: files without a confirmed ad link, per folder. An upper bound while links are unconfirmed.
  const backlogGroups = new Map<string, { group: string; count: number; examples: string[]; driveUrl: string | null }>();
  for (const a of input.assets) {
    if (linked.has(a.id) || a.status === "gearchiveerd") continue;
    const g = a.folder_path ?? "Zonder map";
    const e = backlogGroups.get(g) ?? { group: g, count: 0, examples: [], driveUrl: a.drive_url };
    e.count += 1;
    if (e.examples.length < 4) e.examples.push(a.file_name.replace(/\.[a-z0-9]+$/i, ""));
    backlogGroups.set(g, e);
  }
  const backlog = [...backlogGroups.values()].sort((a, b) => a.group.localeCompare(b.group, "nl"));
  const backlogCount = backlog.reduce((t, g) => t + g.count, 0);
  const linksConfirmed = linked.size > 0;

  // Winning hooks and the bodies they were (not) tested with, from the codes and the body folders.
  const winners = tested.filter((t) => t.verdict === "Winnaar");
  const bodiesFilmed = new Set(input.assets.map((a) => /\bBody\s*(\d+)/i.exec(a.folder_path ?? "")?.[1]).filter(Boolean).map((n) => `B${n}`));
  const untestedBodiesForWinner = winners.map((w) => ({
    code: w.code,
    untested: w.hook ? [...bodiesFilmed].filter((b) => !tested.some((t) => t.hook === w.hook && t.body === b)).sort() : [],
  })).filter((x) => x.untested.length > 0);

  // Every Drive file on its own: what it is (a finished video, or a raw hook or body clip), whether it ran in an
  // ad, and for an untested finished video how promising it looks. Raw clips are material, not creatives:
  // they are kept apart so a hook clip and the finished video made from it are never counted twice.
  const testedFiles = new Set(tested.map((t) => t.driveFileId).filter(Boolean));
  const winnerOf = (day: string, part: "hook" | "body", code: string) =>
    tested.find((t) => t.filmDay === day && (t.verdict === "Winnaar" || t.verdict === "Potentiële winnaar") && t[part] === code);
  const items = input.assets.map((a) => {
    const base = a.file_name.replace(/\.[a-z0-9]+$/i, "").trim();
    const day = dayKey(a);
    const p = parseClip(base);
    const isTested = linked.has(a.id) || (a.drive_file_id ? testedFiles.has(a.drive_file_id) : false);
    const ready = p.kind === "combo" || p.kind === "onetake" || p.kind === "video";
    let potential: "Hoog" | "Midden" | "Laag" | null = null;
    let why: string | null = null;
    if (!isTested && ready) {
      const sameHook = p.hook ? winnerOf(day, "hook", p.hook) : undefined;
      const sameBody = p.body ? winnerOf(day, "body", p.body) : undefined;
      if (sameHook) { potential = "Hoog"; why = `Zelfde hook als ${sameHook.code.split(" (")[0]} (${sameHook.clients ?? 0} klanten), andere body: één variabele anders.`; }
      else if (sameBody) { potential = "Hoog"; why = `Zelfde body als ${sameBody.code.split(" (")[0]} (${sameBody.clients ?? 0} klanten), nieuwe hook: één variabele anders.`; }
      else if (p.kind === "combo") { potential = "Midden"; why = `Body ${p.body} is nog niet getest; nieuwe variatie zonder bewijs.`; }
      else if (p.kind === "video") { potential = "Midden"; why = "Gemonteerde video, nog niet in een advertentie gebruikt."; }
      else { potential = "Laag"; why = "One take zonder koppeling aan een getest onderdeel."; }
    }
    return {
      id: a.drive_file_id ?? a.id, name: base, filmDay: day, folder: (a.folder_path ?? "").split("/").slice(1).join("/").trim() || null,
      kind: p.kind, hook: p.hook, body: p.body, driveUrl: a.drive_url, tested: isTested,
      availability: isTested ? "Getest" : ready ? "Gemonteerd, klaar voor gebruik" : "Gefilmd, nog niet gemonteerd",
      potential, why, archived: a.status === "gearchiveerd",
    };
  });
  const readyBacklog = items.filter((i) => !i.tested && !i.archived && i.availability === "Gemonteerd, klaar voor gebruik");
  const rawClips = items.filter((i) => i.kind === "hook" || i.kind === "body");

  // Hooks and bodies per film day (from the clip names), and the combinations a winner still allows: a winning
  // hook with a body of the same day that has no finished video yet. Not counted as backlog: they are ideas.
  const components = filmDays.map((f) => {
    const dayItems = items.filter((i) => i.filmDay === f.name);
    const hooks = [...new Set(dayItems.map((i) => i.hook).filter((x): x is string => !!x))].sort(codeSort);
    const bodies = [...new Set(dayItems.map((i) => i.body).filter((x): x is string => !!x))].sort(codeSort);
    const cell = (h: string, b: string) => {
      const t = tested.find((x) => x.filmDay === f.name && x.hook === h && x.body === b);
      if (t) return { status: t.verdict, clients: t.clients, spend: t.spend };
      const file = dayItems.find((i) => i.hook === h && i.body === b && i.kind === "combo");
      if (file) return { status: "Gemonteerd, ongetest", clients: null, spend: null };
      const raw = dayItems.some((i) => i.kind === "hook" && i.hook === h) && dayItems.some((i) => i.kind === "body" && i.body === b);
      return { status: raw ? "Montage mogelijk" : "Nieuwe opname nodig", clients: null, spend: null };
    };
    return { filmDay: f.name, hooks, bodies, matrix: hooks.map((h) => ({ hook: h, cells: bodies.map((b) => ({ body: b, ...cell(h, b) })) })) };
  });
  const combos = components.flatMap((c) => c.matrix.flatMap((row) => row.cells
    .filter((cell) => (cell.status === "Montage mogelijk") && tested.some((t) => t.filmDay === c.filmDay && t.hook === row.hook && t.verdict === "Winnaar"))
    .map((cell) => ({ filmDay: c.filmDay, hook: row.hook, body: cell.body, availability: "Montage nodig (materiaal aanwezig)", potential: "Hoog" as const,
      why: `Winnende hook ${row.hook} met body ${cell.body}: alleen de body verandert.` }))));
  const filmDayStats = filmDays.map((f) => {
    const di = items.filter((i) => i.filmDay === f.name);
    const dt = tested.filter((t) => t.filmDay === f.name);
    return {
      name: f.name, hooks: components.find((c) => c.filmDay === f.name)?.hooks.length ?? 0, bodies: components.find((c) => c.filmDay === f.name)?.bodies.length ?? 0,
      edited: di.filter((i) => i.kind !== "hook" && i.kind !== "body").length, tested: di.filter((i) => i.tested).length,
      untestedReady: di.filter((i) => !i.tested && i.availability === "Gemonteerd, klaar voor gebruik").length,
      winners: dt.filter((t) => t.verdict === "Winnaar").length,
      clients: dt.some((t) => t.clients === null) ? null : dt.reduce((t, x) => t + (x.clients ?? 0), 0),
    };
  });

  // The advice: the table from the brief, in this order; the first rule that applies wins.
  type Advice = { kind: "Eerst backlog testen" | "Backlog testen en filmdag voorbereiden" | "Nieuwe filmdag plannen" | "Nieuwe content maken" | "Voldoende content" | "Onvoldoende data"; chance: "hoog" | "midden" | "laag"; urgency: "hoog" | "midden" | "laag"; why: string[]; nextAction: string; changesWhen: string; rule: string; caveat: string | null };
  const caveat = linksConfirmed ? null : `De koppeling tussen Drive-video's en advertenties is nog niet bevestigd: de ${backlogCount} video's zonder koppeling zijn een bovengrens voor de ongeteste voorraad.`;
  let advice: Advice;
  if (tested.length === 0 && input.assets.length === 0) {
    advice = { kind: "Onvoldoende data", chance: "laag", urgency: "midden", why: ["Er zijn nog geen video's of geteste advertenties vastgelegd."], nextAction: "Filmdagen en Drive-map vastleggen.", changesWhen: "Zodra video's of advertenties bekend zijn.", rule: "Onvoldoende of onbetrouwbare data", caveat: null };
  } else if (input.newOfferWithoutContent) {
    advice = { kind: "Nieuwe content maken", chance: "hoog", urgency: "hoog", why: ["Er is een nieuw aanbod zonder passende video's."], nextAction: "Scripts voor het nieuwe aanbod schrijven en een filmdag plannen.", changesWhen: "Als bestaande video's toch bij het aanbod passen.", rule: "Nieuw aanbod zonder passende content", caveat };
  } else if (untestedBodiesForWinner.length > 0) {
    const w = untestedBodiesForWinner[0];
    advice = {
      kind: "Eerst backlog testen", chance: "hoog", urgency: "midden",
      why: [
        `Winnaar ${w.code} is alleen getest met ${w.code.split(" ")[1]}; met ${w.untested.join(" en ")} nog niet, terwijl die bodies wel gefilmd zijn.`,
        `${tested.length} creatives getest, ${winners.length} winnaar(s); ${readyBacklog.length} gemonteerde video's nog niet getest, plus ${rawClips.length} losse hook- en bodyclips.`,
      ],
      nextAction: `Varianten van ${w.code.split(" ")[0]} met ${w.untested.join(" / ")} monteren en testen, één variabele tegelijk.`,
      changesWhen: `Nieuwe filmdag plannen als de varianten na het testplan geen tweede winnaar opleveren, of als er minder dan ${s.filmDayMax} bruikbare ongeteste video's over zijn.`,
      rule: "Winnende hook met ongeteste bodies", caveat,
    };
  } else if (linksConfirmed && readyBacklog.length >= s.backlogTestMin) {
    advice = { kind: "Eerst backlog testen", chance: "midden", urgency: "midden", why: [`${readyBacklog.length} bruikbare ongeteste video's beschikbaar.`], nextAction: "De beste backlog-video's in het testplan zetten.", changesWhen: `Minder dan ${s.filmDayMax} bruikbare video's over.`, rule: `Minimaal ${s.backlogTestMin} bruikbare ongeteste creatives`, caveat };
  } else if (linksConfirmed && readyBacklog.length >= s.filmDayMax) {
    advice = { kind: "Backlog testen en filmdag voorbereiden", chance: "midden", urgency: "midden", why: [`${readyBacklog.length} bruikbare ongeteste video's: genoeg voor enkele weken.`], nextAction: "Backlog testen en alvast scripts voor een filmdag voorbereiden.", changesWhen: `Minder dan ${s.filmDayMax} video's over.`, rule: `${s.filmDayMax}–${s.backlogTestMin - 1} bruikbare ongeteste creatives`, caveat };
  } else if (linksConfirmed) {
    advice = { kind: "Nieuwe filmdag plannen", chance: "hoog", urgency: "hoog", why: [`Minder dan ${s.filmDayMax} bruikbare ongeteste video's over.`], nextAction: "Filmdag plannen op basis van de winnaars.", changesWhen: "Als er alsnog bruikbare video's blijken te zijn.", rule: `Minder dan ${s.filmDayMax} bruikbare ongeteste creatives`, caveat };
  } else {
    advice = { kind: "Onvoldoende data", chance: "laag", urgency: "midden", why: [`${tested.length} creatives getest; welke van de ${backlogCount} video's al gebruikt zijn, is nog niet bevestigd.`], nextAction: "Video ↔ advertentie-koppelingen bevestigen in FITLY OS.", changesWhen: "Zodra de koppelingen bevestigd zijn.", rule: "Onvoldoende of onbetrouwbare data", caveat };
  }

  return {
    settings: s,
    counts: {
      filmed: input.assets.length,
      tested: tested.length,
      testedAds: tested.reduce((t, x) => t + x.ads, 0),
      uncodedAds: uncoded.length,
      backlog: backlogCount,
      backlogReady: readyBacklog.length,
      rawClips: rawClips.length,
      possibleCombos: combos.length,
      backlogIsUpperBound: !linksConfirmed,
      live: tested.filter((t) => t.live).length,
      liveAds: input.creatives.filter((c) => c.live).length,
      winners: winners.length,
      losers: tested.filter((t) => t.verdict === "Verliezer").length,
      tooLittleData: tested.filter((t) => t.verdict === "Te weinig data" || t.verdict === "Te vroeg" || t.verdict === "Onbewezen").length,
      filmDays: filmDays.length,
      plannedFilmDays: input.shootDays.filter((d) => d.shoot_date > dataEnd).length,
    },
    advice, filmDays, tested, backlog, untestedBodiesForWinner, items, components, combos, filmDayStats,
    lastFilmDay: sortedDays.at(-1)?.shoot_date ?? null,
  };
}

export type ContentIntel = ReturnType<typeof contentIntel>;
