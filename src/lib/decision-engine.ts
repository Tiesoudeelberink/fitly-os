/**
 * The account briefing: rules over stored figures, built so the same rules run on live data later.
 * It separates facts (measured), hypotheses (a likely explanation to check) and advice (an action with
 * an evaluation date). It never acts in Meta or GHL. "Niets veranderen" is a valid outcome: when the
 * account is healthy, or when there is too little data to justify a change.
 */
import { MIN_BASE, change, enoughData, ratio } from "@/lib/kpi";
import { addDays } from "@/lib/period";

export type BriefingKind = "feit" | "hypothese" | "advies";
export type BriefingItem = { kind: BriefingKind; title: string; why: string; action?: string; evaluateOn?: string; tone: "good" | "warn" | "bad" | "neutral" };
export type Bottleneck = { key: string; label: string; detail: string; tone: "good" | "warn" | "bad" | "neutral" };

export type EngineInput = {
  today: string;
  periodEnd: string;
  /** No live sync: the header says so; kept for rules that should not run on old data. */
  historical: boolean;
  spend: number | null;
  metaLeads: number | null;
  cpl: number | null;
  prevCpl: number | null;
  prevKnown: boolean;
  accountCpl: number | null;
  ghl: { leads: number; intakes: number; shows: number; noShows: number; clients: number } | null;
  bench: { bookingRate: number | null; cpl: number | null; costPerClient: number | null };
  costPerClient: number | null;
  guarantee: { target: number | null; revenue: number | null; recovery: boolean; end: string | null; daysLeft: number | null };
  tiredAds: number;
  /** Best paused creative by cost per client, when it has at least 2 clients. */
  pausedWinner: { name: string; costPerClient: number; clients: number } | null;
  lastShootDay: string | null;
  unusedAssets: number;
  callDataKnown: boolean;
  /** Calls in the lead cohort from GHL conversations; null when unknown. */
  followUp: { callRate: number | null; medianFirstCallMinutes: number | null; calledLeads: number; leads: number } | null;
  /** GHL stage counts known to be incomplete: no funnel conclusions from them. */
  intakesIncomplete: boolean;
  showsUnseparated: boolean;
};

/** Minutes as words: 45 min, 3,5 uur, 2 dagen. */
export function duration(min: number): string {
  if (min < 90) return `${Math.round(min)} min`;
  if (min < 48 * 60) return `${(min / 60).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} uur`;
  return `${Math.round(min / 1440)} dagen`;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const eur = (v: number) => `€${v.toLocaleString("nl-NL", { maximumFractionDigits: v < 100 ? 2 : 0 })}`;

/** Which step of the funnel holds the account back most, with the numbers behind it. */
export function bottleneck(i: EngineInput): Bottleneck {
  if (i.spend === null || i.metaLeads === null) return { key: "geen_data", label: "Onbekend", detail: "Geen Meta-cijfers voor deze periode.", tone: "neutral" };
  if (!enoughData(i.spend, MIN_BASE.spend)) return { key: "te_weinig", label: "Te weinig data", detail: `Spend ${eur(i.spend)} in deze periode; pas vanaf ${eur(MIN_BASE.spend)} is een knelpunt aan te wijzen.`, tone: "neutral" };
  const g = i.ghl;
  if (g && enoughData(g.leads, MIN_BASE.leads) && !i.intakesIncomplete) {
    const booking = ratio(g.intakes, g.leads);
    const benchBooking = i.bench.bookingRate ?? 0.3;
    if (booking !== null && booking < benchBooking * 0.8) {
      return { key: "opvolging", label: "Opvolging", detail: `Booking rate ${pct(booking)} (${g.intakes} van ${g.leads} leads), onder de norm van ${pct(benchBooking)}.`, tone: "bad" };
    }
    const closing = ratio(g.clients, g.shows);
    if (!i.showsUnseparated && enoughData(g.shows, MIN_BASE.shows) && closing !== null && closing < 0.4) {
      return { key: "sales", label: "Closing", detail: `Closing rate ${pct(closing)} (${g.clients} klanten uit ${g.shows} shows).`, tone: "warn" };
    }
    const show = !i.showsUnseparated && g.noShows > 0 ? ratio(g.shows, g.shows + g.noShows) : null;
    if (show !== null && enoughData(g.shows + g.noShows, MIN_BASE.shows) && show < 0.6) {
      return { key: "show", label: "Show-up", detail: `Show-up rate ${pct(show)} (${g.noShows} no-shows).`, tone: "warn" };
    }
  }
  const f = i.followUp;
  if (f && enoughData(f.leads, MIN_BASE.leads) && f.callRate !== null && f.callRate < 0.6) {
    return { key: "opvolging", label: "Opvolging", detail: `${pct(f.callRate)} van de leads is gebeld (${f.calledLeads} van ${f.leads}); opvolging via WhatsApp/sms telt hier nog niet mee.`, tone: "bad" };
  }
  if (f && enoughData(f.leads, MIN_BASE.leads) && f.medianFirstCallMinutes !== null && f.medianFirstCallMinutes > 60) {
    return { key: "opvolging", label: "Opvolgsnelheid", detail: `Eerste belpoging na mediaan ${duration(f.medianFirstCallMinutes)}; WhatsApp/sms telt nog niet mee.`, tone: "warn" };
  }
  const up = change(i.cpl, i.accountCpl);
  if (i.cpl !== null && up !== null && up > 0.3 && enoughData(i.metaLeads, MIN_BASE.leads)) {
    return { key: "leadkosten", label: "Leadkosten", detail: `CPL ${eur(i.cpl)}, ${pct(up)} boven het accountgemiddelde van ${eur(i.accountCpl!)}.`, tone: "warn" };
  }
  if (i.tiredAds > 0) return { key: "creative", label: "Creative-moeheid", detail: `${i.tiredAds} advertentie(s) met hoge frequentie.`, tone: "warn" };
  return {
    key: "geen", label: "Geen duidelijk knelpunt",
    detail: i.intakesIncomplete ? "Leadkosten binnen de norm; opvolging niet te beoordelen (GHL-fasen onvolledig)." : "Leadkosten en opvolging liggen binnen de norm.",
    tone: "good",
  };
}

/** At most three briefing items, most important first. */
export function briefing(i: EngineInput, b: Bottleneck): BriefingItem[] {
  const out: BriefingItem[] = [];
  const evalIn = (days: number) => addDays(i.today, days);

  if (i.intakesIncomplete) {
    out.push({ kind: "hypothese", title: "GHL-fasen onvolledig", why: "De intake-fasen in GoHighLevel tellen duidelijk minder intakes dan het rapport; booking rate en knelpunt in de opvolging zijn daarom niet te bepalen.", action: "Fase-vlaggen in GHL controleren bij de live koppeling.", tone: "warn" });
  }
  if (i.guarantee.recovery) {
    out.push({ kind: "advies", title: "Recovery Plan opstellen", why: `Garantietermijn voorbij met ${eur(i.guarantee.revenue ?? 0)} van ${eur(i.guarantee.target ?? 0)}.`, action: "Contractvoorwaarden voor doorwerken controleren en een herstelplan met de klant afspreken.", evaluateOn: evalIn(7), tone: "bad" });
  } else if (i.guarantee.target !== null && i.guarantee.revenue !== null && i.guarantee.revenue >= i.guarantee.target) {
    out.push({ kind: "feit", title: "Omzetgarantie behaald", why: `${eur(i.guarantee.revenue)} van ${eur(i.guarantee.target)} (${pct(i.guarantee.revenue / i.guarantee.target)}).`, tone: "good" });
  }

  switch (b.key) {
    case "opvolging":
      out.push({ kind: "advies", title: "Leadopvolging verbeteren", why: b.detail + (i.callDataKnown ? "" : " Belgegevens ontbreken, dus de oorzaak (niet gebeld of niet bereikt) is onbekend."), action: "Binnen 5 minuten persoonlijk bellen, belscript en tweede belpoging na 24 uur afspreken met de klant.", evaluateOn: evalIn(14), tone: "bad" });
      break;
    case "sales":
      out.push({ kind: "advies", title: "Salesproces evalueren", why: b.detail, action: "Intakegesprek doorlopen met de klant: aanbod, prijsuitleg en afsluitvraag.", evaluateOn: evalIn(21), tone: "warn" });
      break;
    case "show":
      out.push({ kind: "advies", title: "Show-up verhogen", why: b.detail, action: "Herinneringen 24 uur en 2 uur vooraf, bevestiging per WhatsApp.", evaluateOn: evalIn(14), tone: "warn" });
      break;
    case "leadkosten":
      out.push({ kind: "hypothese", title: "Leadkosten lopen op", why: b.detail, action: "Controleer frequentie en de best presterende ads voordat het budget verandert.", evaluateOn: evalIn(7), tone: "warn" });
      break;
    case "creative":
      out.push({ kind: "advies", title: "Creative vervangen", why: b.detail, action: "Nieuwe hook testen in plaats van de vermoeide advertentie.", evaluateOn: evalIn(7), tone: "warn" });
      break;
  }

  if (out.filter((x) => x.kind !== "feit").length === 0 && i.pausedWinner && out.length < 3) {
    out.push({ kind: "hypothese", title: `Historische winnaar opnieuw testen: ${i.pausedWinner.name}`, why: `${i.pausedWinner.clients} klanten tegen ${eur(i.pausedWinner.costPerClient)} per klant, staat nu uit.`, action: "Opnieuw live zetten naast de huidige ads, met hetzelfde budget per advertentie.", evaluateOn: evalIn(14), tone: "neutral" });
  }
  const daysSinceShoot = i.lastShootDay ? Math.round((Date.parse(i.today) - Date.parse(i.lastShootDay)) / 86_400_000) : null;
  if (out.length < 3 && (daysSinceShoot === null || daysSinceShoot > 60) && i.unusedAssets < 3) {
    out.push({ kind: "advies", title: "Nieuwe filmdag plannen", why: daysSinceShoot === null ? "Geen filmdag geregistreerd." : `Laatste filmdag ${daysSinceShoot} dagen geleden, ${i.unusedAssets} ongebruikte video's over.`, action: "Filmdag binnen 1–2 weken inplannen met 3 nieuwe hooks.", evaluateOn: evalIn(14), tone: "neutral" });
  }
  if (out.filter((x) => x.kind === "advies").length === 0) {
    const tooLittle = b.key === "te_weinig" || b.key === "geen_data";
    out.push({ kind: "advies", title: tooLittle ? "Niets veranderen: te weinig data" : "Niets veranderen", why: tooLittle ? b.detail : "Geen knelpunt boven de drempel; een wijziging zou de leerfase onnodig resetten.", action: "Budget en ads zo laten, volgende week opnieuw beoordelen.", evaluateOn: evalIn(7), tone: tooLittle ? "neutral" : "good" });
  }
  // The decision first: advice, then hypotheses, then facts. Historical mode is shown in the header.
  const order = { advies: 0, hypothese: 1, feit: 2 } as const;
  return [...out].sort((x, y) => order[x.kind] - order[y.kind]).slice(0, 3);
}
