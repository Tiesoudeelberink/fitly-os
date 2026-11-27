/**
 * Rule-based risk signals per client (phase 5). Every point comes with a reason built from stored
 * data, so the team can check it. Unknown data adds no points but is reported as a gap: a client
 * without data is not "safe", just unknown.
 */

export type RiskInput = {
  today: string;
  contractEnd: string | null;
  renewal: string | null;
  lastCheckin: { date: string; score: number | null } | null;
  lastUpdateSent: string | null;
  overdueTasks: number;
  /** Last 30 days and the 30 days before; null = unknown (no data covering the period). */
  now: Window | null;
  prev: Window | null;
  ghlKnown: boolean;
  highAlerts: string[];
};
export type Window = { spend: number; metaLeads: number; clients: number | null };
export type RiskReason = { kind: "behoud" | "performance" | "operatie"; points: number; text: string };
export type Risk = { score: number; level: "hoog" | "middel" | "laag" | "geen"; reasons: RiskReason[]; gaps: string[] };

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
const eur = (v: number) => `€${Math.round(v).toLocaleString("nl-NL")}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

export function assessRisk(i: RiskInput): Risk {
  const reasons: RiskReason[] = [];
  const gaps: string[] = [];
  const add = (kind: RiskReason["kind"], points: number, text: string) => reasons.push({ kind, points, text });

  // Retention -------------------------------------------------------------------------------------
  if (i.renewal === "stopt") add("behoud", 3, "Verlenging staat op 'stopt'.");
  else if (i.contractEnd && i.renewal !== "verlengd") {
    const left = days(i.today, i.contractEnd);
    if (left < 0) add("behoud", 3, `Contract liep ${-left} dagen geleden af zonder vastgelegde verlenging.`);
    else if (left <= 30) add("behoud", 3, `Contract loopt over ${left} dagen af; verlenging ${i.renewal === "in_gesprek" ? "is in gesprek" : "nog niet besproken"}.`);
    else if (left <= 60 && i.renewal !== "in_gesprek") add("behoud", 1, `Contract loopt over ${left} dagen af; verlengingsgesprek nog niet gestart.`);
  } else if (!i.contractEnd) gaps.push("Geen contract met einddatum vastgelegd.");

  if (!i.lastCheckin) gaps.push("Nog geen tevredenheidscheck vastgelegd.");
  else {
    if (i.lastCheckin.score !== null && i.lastCheckin.score <= 6) add("behoud", 2, `Laatste tevredenheidsscore ${i.lastCheckin.score}/10 (${i.lastCheckin.date}).`);
    else if (i.lastCheckin.score === 7) add("behoud", 1, `Laatste tevredenheidsscore 7/10 (${i.lastCheckin.date}).`);
    if (days(i.lastCheckin.date, i.today) > 45) add("behoud", 1, `Laatste tevredenheidscheck is ${days(i.lastCheckin.date, i.today)} dagen oud.`);
  }

  // Operations ------------------------------------------------------------------------------------
  if (!i.lastUpdateSent) add("operatie", 1, "Nog nooit een klantupdate als verstuurd gemarkeerd.");
  else if (days(i.lastUpdateSent, i.today) > 14) add("operatie", 1, `Laatste klantupdate ${days(i.lastUpdateSent, i.today)} dagen geleden verstuurd.`);
  if (i.overdueTasks) add("operatie", i.overdueTasks >= 3 ? 2 : 1, `${i.overdueTasks} taak/taken over de deadline.`);

  // Performance (last 30 days vs the 30 days before; only above the test threshold) -----------------
  if (!i.now || !i.prev) gaps.push("Meta-cijfers van de laatste 60 volle dagen niet volledig opgeslagen: performance-risico onbekend.");
  else {
    const { now, prev } = i;
    if (prev.metaLeads >= 8 && now.metaLeads < prev.metaLeads * 0.6)
      add("performance", 2, `Meta-leads gedaald van ${prev.metaLeads} naar ${now.metaLeads} (30 dagen t.o.v. de 30 dagen ervoor).`);
    const cplNow = now.metaLeads ? now.spend / now.metaLeads : null, cplPrev = prev.metaLeads ? prev.spend / prev.metaLeads : null;
    if (cplNow !== null && cplPrev !== null && now.metaLeads >= 8 && prev.metaLeads >= 8 && cplNow > cplPrev * 1.3)
      add("performance", 1, `CPL gestegen van ${eur(cplPrev)} naar ${eur(cplNow)} (+${pct(cplNow / cplPrev - 1)}).`);
    if (!i.ghlKnown) gaps.push("GHL-data onbekend: kosten per klant niet te beoordelen.");
    else if (now.clients !== null && prev.clients !== null) {
      if (now.spend >= 300 && now.clients === 0 && prev.clients > 0)
        add("performance", 2, `${eur(now.spend)} besteed in 30 dagen en nog geen klant uit deze leads (de 30 dagen ervoor: ${prev.clients}). Recente leads kunnen nog klant worden.`);
      // Cost per client is not compared between the two windows: leads from the last 30 days have
      // had less time to become a client, so that comparison would always look worse (cohort lag).
    }
  }
  for (const a of i.highAlerts.slice(0, 2)) add("operatie", 2, a);

  const score = reasons.reduce((t, r) => t + r.points, 0);
  return { score, level: score >= 5 ? "hoog" : score >= 3 ? "middel" : score >= 1 ? "laag" : "geen", reasons: reasons.sort((a, b) => b.points - a.points), gaps };
}

/** Before/after comparison of a logged decision (14 days each). Correlation only, never proof. */
export function evaluateDecision(b: { spend: number; metaLeads: number }, a: { spend: number; metaLeads: number }) {
  const cplB = b.metaLeads ? b.spend / b.metaLeads : null, cplA = a.metaLeads ? a.spend / a.metaLeads : null;
  if (b.metaLeads < 8 && a.metaLeads < 8 && b.spend < 100 && a.spend < 100) return { verdict: "te_weinig_data" as const, cplB, cplA };
  if (cplB === null || cplA === null) return { verdict: "geen_vergelijking" as const, cplB, cplA };
  const change = cplA / cplB - 1;
  return { verdict: change <= -0.15 ? ("beter" as const) : change >= 0.15 ? ("slechter" as const) : ("gelijk" as const), cplB, cplA, change };
}
