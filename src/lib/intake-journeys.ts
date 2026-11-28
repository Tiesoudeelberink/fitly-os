/**
 * Intake journeys per unique lead: telephone intakes, location intakes and won clients, from the GHL
 * calendars (appointments), the pipeline history (stage events) and logged calls. One place for these
 * definitions, used by the dashboard and the Softr export. Pure: no database access, so it is testable.
 *
 * Rules:
 * - Everything is counted per unique lead in the cohort (leads created in the period), never per
 *   appointment, so cancellations, rebookings and double appointments do not inflate counts.
 * - Unknown stays unknown (null), never 0: GHL calendars here carry no "showed"/"no-show" status, so
 *   whether a telephone intake took place is unknown unless an appointment status says so.
 * - Booking routes come from the per-client calendar mapping. An unverified mapping is reported as such;
 *   the regular calendar is not assumed to be a direct campaign booking.
 */
import { ratio } from "@/lib/kpi";

export type JLead = { id: string; lead_date: string; stage: string | null; client_date: string | null; deal_value: number | null; meta_ad_id: string | null };
export type JAppt = { lead_id: string; calendar_kind: string; status: string; starts_at: string; booked_at: string | null };
export type JStage = { lead_id: string; to_stage: string; happened_at: string };
export type JCall = { lead_id: string; kind: string; mode: string; happened_at: string; reached: boolean | null };
export type JCalendar = { calendar_kind: string; name: string; intake_type: string; route: string; verified: boolean };
export type Route = "campagne" | "opvolglink" | "overig" | "onbekend";

/** Pipeline stage names → step. Generic Dutch names; per-client names map onto these. */
export function stageKind(name: string): "noshow" | "show" | "tel" | "loc" | "afgemeld" | "klant" | null {
  const t = name.toLowerCase();
  if (/no.?show/.test(t)) return "noshow";
  if (/^show\b|\bshow\b/.test(t)) return "show";
  if (/telefon/.test(t) && /(intake|kennismak|gesprek)/.test(t)) return "tel";
  if (/(intake|proef)/.test(t) && /(locatie|ingepland|gepland)/.test(t)) return "loc";
  if (/afgemeld|geannuleerd/.test(t)) return "afgemeld";
  if (/klant/.test(t) && !/(potenti|geen klant)/.test(t)) return "klant";
  return null;
}

/** Without a mapping row: derive the intake type from the calendar kind (generic fallback). */
function calendarOf(kind: string, map: JCalendar[]): { intake: "telefonisch" | "locatie" | "overig"; route: Route; verified: boolean; name: string } {
  const m = map.find((c) => c.calendar_kind === kind);
  if (m) return { intake: m.intake_type as "telefonisch" | "locatie" | "overig", route: m.route as Route, verified: m.verified, name: m.name };
  const intake = /kennismak|telefon/.test(kind) ? "telefonisch" : /proef|locatie|intake/.test(kind) ? "locatie" : "overig";
  return { intake, route: "onbekend", verified: false, name: kind };
}

export const ROUTE_LABEL: Record<Route | "alleen_fase", string> = {
  campagne: "Direct vanuit campagne",
  opvolglink: "Via Fitly-opvolglink",
  overig: "Overige bevestigde route",
  onbekend: "Onbekende route",
  alleen_fase: "Onbekend (alleen pipelinefase)",
};

export function computeJourneys(input: {
  leads: JLead[]; // the cohort
  appts: JAppt[];
  stages: JStage[];
  calls: JCall[];
  calendars: JCalendar[];
  dataEnd: string; // last day with data (YYYY-MM-DD); appointments after it are "future"
}) {
  const { leads, calendars, dataEnd } = input;
  const ids = new Set(leads.map((l) => l.id));
  const byId = new Map(leads.map((l) => [l.id, l]));
  const appts = input.appts.filter((a) => ids.has(a.lead_id) && a.status !== "invalid");
  const stages = input.stages.filter((e) => ids.has(e.lead_id)).map((e) => ({ ...e, kind: stageKind(e.to_stage) }));
  const calls = input.calls.filter((c) => ids.has(c.lead_id) && c.kind === "belpoging");
  const endTs = `${dataEnd}T23:59:59Z`;
  const known = appts.length > 0 || stages.length > 0;

  const apptsOf = (id: string, intake: string) => appts.filter((a) => a.lead_id === id && calendarOf(a.calendar_kind, calendars).intake === intake);
  const stageAt = (id: string, kind: string) => stages.filter((e) => e.lead_id === id && e.kind === kind).map((e) => e.happened_at).sort()[0] ?? null;
  const won = new Set(leads.filter((l) => l.stage === "klant").map((l) => l.id));
  const showMarked = new Set(stages.filter((e) => e.kind === "show").map((e) => e.lead_id).concat(appts.filter((a) => a.status === "showed").map((a) => a.lead_id)));
  const shows = new Set([...showMarked, ...won]); // a client came to the studio
  const noShows = new Set([...stages.filter((e) => e.kind === "noshow").map((e) => e.lead_id), ...appts.filter((a) => a.status === "noshow").map((a) => a.lead_id)].filter((id) => !shows.has(id)));
  const called = new Set(calls.map((c) => c.lead_id));

  // Telephone intakes: a telephone calendar appointment or the telephone-intake stage.
  const telLeads = new Set(leads.filter((l) => apptsOf(l.id, "telefonisch").length > 0 || stageAt(l.id, "tel")).map((l) => l.id));
  // Location intakes: a location calendar appointment or the location-intake stage.
  const locLeads = new Set(leads.filter((l) => apptsOf(l.id, "locatie").length > 0 || stageAt(l.id, "loc")).map((l) => l.id));

  // The booking route of a lead's location intake: the first appointment that was not cancelled (else
  // the first one), by booking time; a lead with only the stage has an unknown route.
  const routeOf = (id: string): Route | "alleen_fase" | null => {
    const la = apptsOf(id, "locatie");
    if (la.length === 0) return locLeads.has(id) ? "alleen_fase" : null;
    const kept = la.filter((a) => a.status !== "cancelled");
    const first = [...(kept.length ? kept : la)].sort((a, b) => (a.booked_at ?? a.starts_at).localeCompare(b.booked_at ?? b.starts_at))[0];
    return calendarOf(first.calendar_kind, calendars).route;
  };
  const routeVerified = (r: Route | "alleen_fase") => r !== "alleen_fase" && calendars.some((c) => c.route === r && c.intake_type === "locatie" && c.verified);

  // Per lead appointment state for one intake type: future, cancelled only, or past (status unknown).
  const stateOf = (id: string, intake: string) => {
    const a = apptsOf(id, intake);
    if (a.length === 0) return "fase" as const;
    if (a.some((x) => x.status !== "cancelled" && x.starts_at > endTs)) return "toekomstig" as const;
    if (a.every((x) => x.status === "cancelled")) return "geannuleerd" as const;
    return "verstreken" as const;
  };

  // ── Telephone intakes ──
  const telIds = [...telLeads];
  const telState = telIds.map((id) => stateOf(id, "telefonisch"));
  const firstTel = (id: string) => [apptsOf(id, "telefonisch").map((a) => a.booked_at ?? a.starts_at).sort()[0], stageAt(id, "tel")].filter(Boolean).sort()[0] ?? null;
  const locAfterTel = telIds.filter((id) => {
    if (!locLeads.has(id)) return false;
    const t = firstTel(id);
    const locAt = [apptsOf(id, "locatie").map((a) => a.booked_at ?? a.starts_at).sort()[0], stageAt(id, "loc")].filter(Boolean).sort()[0] ?? null;
    return t === null || locAt === null || locAt >= t;
  });
  const telStatusMarked = appts.some((a) => calendarOf(a.calendar_kind, calendars).intake === "telefonisch" && (a.status === "showed" || a.status === "noshow"));
  const telShowedAppt = new Set(appts.filter((a) => calendarOf(a.calendar_kind, calendars).intake === "telefonisch" && a.status === "showed").map((a) => a.lead_id));
  const telWon = telIds.filter((id) => won.has(id));
  const locAfterTelRoutes = count(locAfterTel.map((id) => routeOf(id) ?? "onbekend"));
  const openTel = telIds.filter((id) => !locLeads.has(id) && !won.has(id));
  const phone = known ? {
    booked: telIds.length,
    viaCalendar: telIds.filter((id) => apptsOf(id, "telefonisch").length > 0).length,
    viaStageOnly: telIds.filter((id) => apptsOf(id, "telefonisch").length === 0).length,
    performed: telStatusMarked ? telShowedAppt.size : null,
    noShows: telStatusMarked ? telIds.filter((id) => appts.some((a) => a.lead_id === id && a.status === "noshow" && calendarOf(a.calendar_kind, calendars).intake === "telefonisch")).length : null,
    pastNotCancelled: telState.filter((s) => s === "verstreken").length,
    cancelledOnly: telState.filter((s) => s === "geannuleerd").length,
    future: telState.filter((s) => s === "toekomstig").length,
    stageOnly: telState.filter((s) => s === "fase").length,
    locationBooked: locAfterTel.length,
    locationShowed: locAfterTel.filter((id) => shows.has(id)).length,
    won: telWon.length,
    dealValue: telWon.reduce((t, id) => t + Number(byId.get(id)?.deal_value ?? 0), 0),
    toLocation: ratio(locAfterTel.length, telIds.length),
    toClient: ratio(telWon.length, telIds.length),
    locRoutes: locAfterTelRoutes,
    openWithoutNextStep: openTel.length,
  } : null;

  // ── Location intakes ──
  const locIds = [...locLeads];
  const locState = locIds.map((id) => ({ id, s: stateOf(id, "locatie") }));
  const locShows = locIds.filter((id) => shows.has(id));
  const locNoShows = locIds.filter((id) => noShows.has(id));
  const cancelled = locState.filter((x) => x.s === "geannuleerd" && !shows.has(x.id) && !noShows.has(x.id)).length;
  const future = locState.filter((x) => x.s === "toekomstig" && !shows.has(x.id) && !noShows.has(x.id)).length;
  const unknownOutcome = locIds.length - locShows.length - locNoShows.length - cancelled - future;
  const decided = locShows.length + locNoShows.length;
  const coverage = ratio(decided, decided + Math.max(0, unknownOutcome));
  const reliable = coverage !== null && coverage >= 0.8;
  const locWon = locIds.filter((id) => won.has(id));
  const routeKeys: (Route | "alleen_fase")[] = ["campagne", "opvolglink", "overig", "onbekend", "alleen_fase"];
  const routes = routeKeys.map((r) => {
    const g = locIds.filter((id) => routeOf(id) === r);
    const s = g.filter((id) => shows.has(id)).length;
    const n = g.filter((id) => noShows.has(id)).length;
    const unk = g.filter((id) => !shows.has(id) && !noShows.has(id) && stateOf(id, "locatie") === "verstreken").length;
    const cov = ratio(s + n, s + n + unk);
    const w = g.filter((id) => won.has(id));
    return {
      route: r, label: ROUTE_LABEL[r], verified: routeVerified(r),
      calendars: r === "alleen_fase" ? [] : calendars.filter((c) => c.route === r && c.intake_type === "locatie").map((c) => c.name),
      intakes: g.length, shows: s, noShows: n, unknown: unk,
      showRate: cov !== null && cov >= 0.8 ? ratio(s, s + n) : null, coverage: cov,
      won: w.length, intakeToClient: ratio(w.length, g.length),
      dealValue: w.reduce((t, id) => t + Number(byId.get(id)?.deal_value ?? 0), 0),
    };
  }).filter((r) => r.intakes > 0);
  const location = known ? {
    booked: locIds.length,
    shows: locShows.length,
    showsMinimum: !reliable,
    noShows: locNoShows.length,
    cancelled,
    future,
    unknown: Math.max(0, unknownOutcome),
    coverage,
    showRate: reliable ? ratio(locShows.length, decided) : null,
    won: locWon.length,
    closingRate: reliable ? ratio(locWon.length, locShows.length) : null,
    intakeToClient: ratio(locWon.length, locIds.length),
    afterPhone: locIds.filter((id) => telLeads.has(id)).length,
    withoutPhone: locIds.filter((id) => !telLeads.has(id)).length,
    routes,
    mappingVerified: calendars.length > 0 && calendars.every((c) => c.verified),
  } : null;

  // ── Won clients ──
  const wonIds = leads.filter((l) => won.has(l.id)).sort((a, b) => (a.client_date ?? "").localeCompare(b.client_date ?? "")).map((l) => l.id);
  const journeyOf = (id: string) => {
    const r = routeOf(id);
    return r === null ? "zonder_locatie" : r;
  };
  const clients = {
    won: wonIds.length,
    dealValue: wonIds.reduce((t, id) => t + Number(byId.get(id)?.deal_value ?? 0), 0),
    leadToClient: ratio(wonIds.length, leads.length),
    journeys: count(wonIds.map(journeyOf)),
    withPhoneIntake: wonIds.filter((id) => telLeads.has(id)).length,
    personallyCalled: wonIds.filter((id) => called.has(id)).length,
    viaFollowUpLink: wonIds.filter((id) => routeOf(id) === "opvolglink").length,
    rows: wonIds.map((id) => {
      const l = byId.get(id)!;
      const r = routeOf(id);
      return {
        lead: id, clientDate: l.client_date, metaAdId: l.meta_ad_id,
        phoneIntake: telLeads.has(id), called: called.has(id),
        route: r ?? "zonder_locatie", followUpLink: r === null || r === "alleen_fase" ? null : r === "opvolglink",
        showMarked: showMarked.has(id), dealValue: l.deal_value === null ? null : Number(l.deal_value),
      };
    }),
  };
  return { known, phone, location, clients: known ? clients : null };
}

function count<T extends string>(xs: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of xs) out[x] = (out[x] ?? 0) + 1;
  return out;
}

export type Journeys = ReturnType<typeof computeJourneys>;

export type Insight = { kind: "feit" | "hypothese" | "advies"; text: string };
export type DrawerInsight = { headline: string; items: Insight[]; task: { title: string; details: string } | null };

const pct = (v: number | null) => (v === null ? "N/B" : `${Math.round(v * 100)}%`);

/** Betsy per drawer: one finding, the evidence, one next step. Only from measured numbers; gaps stay gaps. */
export function journeyInsights(j: Journeys): { phone: DrawerInsight | null; location: DrawerInsight | null; clients: DrawerInsight | null } {
  const p = j.phone, l = j.location, c = j.clients;
  const phone: DrawerInsight | null = p && p.booked > 0 ? {
    headline: `${p.locationBooked} van ${p.booked} telefonische intakes (${pct(p.toLocation)}) kregen daarna een locatie-intake; ${p.won} werden klant (${pct(p.toClient)}).`,
    items: [
      { kind: "feit", text: `${p.openWithoutNextStep} lead(s) met een telefonische intake hebben (nog) geen locatie-intake en zijn geen klant.` },
      ...(p.performed === null ? [{ kind: "feit" as const, text: "Of een telefonische intake echt plaatsvond, wordt in GHL niet geregistreerd (geen status uitgevoerd/no-show); uitgevoerd en no-show zijn daarom onbekend." }] : []),
      { kind: "hypothese", text: "Telefonische intakes zonder vervolgafspraak kunnen gemiste locatieboekingen zijn, maar ook leads die niet geschikt bleken; dat is uit de data niet te onderscheiden." },
      { kind: "advies", text: "Na elke telefonische intake direct een locatie-intake inplannen via de opvolglink, en de uitkomst van het gesprek in GHL vastleggen." },
    ],
    task: { title: "Telefonische intakes opvolgen naar locatie", details: `${p.openWithoutNextStep} leads met een telefonische intake zonder locatie-intake nalopen; voortaan na het gesprek direct via de opvolglink inplannen en de uitkomst vastleggen.` },
  } : null;
  const link = l?.routes.find((r) => r.route === "opvolglink");
  const location: DrawerInsight | null = l && l.booked > 0 ? {
    headline: l.showRate !== null
      ? `Show-up rate ${pct(l.showRate)} op ${l.booked} locatie-intakes.`
      : `${l.booked} locatie-intakes; show-up rate onbekend omdat ${l.unknown} verstreken intakes niet als show of no-show zijn gemarkeerd (${pct(l.coverage)} gemarkeerd).`,
    items: [
      ...(link ? [{ kind: "feit" as const, text: `${link.intakes} van ${l.booked} locatie-intakes (${pct(link.intakes / l.booked)}) liepen via de opvolg-agenda; daarvan werden er ${link.won} klant (${pct(link.intakeToClient)}).` }] : []),
      { kind: "feit", text: `Intake → klant: ${pct(l.intakeToClient)} (${l.won} van ${l.booked}).` },
      ...(l.mappingVerified ? [] : [{ kind: "hypothese" as const, text: "De indeling van de agenda's in boekingsroutes is nog niet bevestigd; de reguliere agenda kan zowel directe campagneboekingen als handmatige boekingen bevatten." }]),
      { kind: "advies", text: l.showRate === null ? "Na iedere locatie-intake in GHL de fase Show of No Show zetten, zodat show-up en closing per route meetbaar worden." : "Show-up per boekingsroute vergelijken en de best presterende route standaard maken." },
    ],
    task: l.showRate === null
      ? { title: "Show/no-show registreren na locatie-intakes", details: `Met de studio afspreken dat na elke locatie-intake de fase Show of No Show wordt gezet in GHL; nu is ${pct(l.coverage)} gemarkeerd.` }
      : null,
  } : null;
  const clients: DrawerInsight | null = c && c.won > 0 ? {
    headline: `${c.won} nieuwe klanten; ${c.viaFollowUpLink} via de opvolg-agenda, ${c.withPhoneIntake} na een telefonische intake, ${c.personallyCalled} persoonlijk gebeld.`,
    items: [
      { kind: "feit", text: `Lead → klant: ${pct(c.leadToClient)}.` },
      { kind: "hypothese", text: "Kenmerken als telefonische intake en persoonlijk bellen overlappen; ze tonen samenhang, geen oorzaak." },
      { kind: "advies", text: "Bevestig de video-koppelingen, zodat per video zichtbaar wordt welke klantreis de meeste klanten oplevert." },
    ],
    task: null,
  } : null;
  return { phone, location, clients };
}
