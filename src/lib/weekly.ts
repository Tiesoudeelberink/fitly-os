/**
 * Weekly Intelligence: the reporting weeks of a collaboration, with per week what happened (activity)
 * and what the leads of that week led to (cohort). Pure, testable; used by the Softr export.
 *
 * Week numbering: week 1 runs from the start of the collaboration to the first Sunday at least 7 days
 * later; after that every week runs Monday to Sunday. Week N is reported in week update #N, sent on the
 * Monday after, and that update plans week N + 1. This matches how Fitly numbered its updates; the client
 * dashboard's "week" counts 7-day blocks from the start date instead, which is shown next to it.
 */
import { addDays } from "@/lib/period";
import { cpl } from "@/lib/kpi";
import { stageKind, type JAppt, type JCalendar, type JLead, type JStage } from "@/lib/intake-journeys";

export type Daily = { date: string; spend: number | null; meta_leads: number | null };

const dow = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay(); // 0 = Sunday

/** The reporting weeks from `start` up to and including the week that holds `end`. */
export function reportWeeks(start: string, end: string): { n: number; since: string; until: string }[] {
  let firstEnd = addDays(start, 7);
  while (dow(firstEnd) !== 0) firstEnd = addDays(firstEnd, 1);
  const out = [{ n: 1, since: start, until: firstEnd }];
  while (out[out.length - 1].until < end) {
    const prev = out[out.length - 1];
    out.push({ n: prev.n + 1, since: addDays(prev.until, 1), until: addDays(prev.until, 7) });
  }
  return out;
}

export function weeklySeries(input: {
  start: string;
  end: string; // last day with data
  daily: Daily[];
  leads: JLead[];
  appts: JAppt[];
  stages: JStage[];
  calendars: JCalendar[];
}) {
  const { daily, leads, calendars, end } = input;
  const appts = input.appts.filter((a) => a.status !== "invalid");
  const intakeOf = (kind: string) => {
    const m = calendars.find((c) => c.calendar_kind === kind);
    if (m) return m.intake_type;
    return /kennismak|telefon/.test(kind) ? "telefonisch" : /proef|locatie|intake/.test(kind) ? "locatie" : "overig";
  };
  const stages = input.stages.map((e) => ({ ...e, kind: stageKind(e.to_stage), day: e.happened_at.slice(0, 10) }));
  const inW = (d: string | null | undefined, w: { since: string; until: string }) => !!d && d >= w.since && d <= w.until;
  const uniq = (xs: string[]) => new Set(xs).size;

  return reportWeeks(input.start, end).map((w) => {
    const days = daily.filter((d) => inW(d.date, w));
    const hasMeta = days.length > 0;
    const spend = hasMeta ? days.reduce((t, d) => t + Number(d.spend ?? 0), 0) : null;
    const metaLeads = hasMeta ? days.reduce((t, d) => t + Number(d.meta_leads ?? 0), 0) : null;
    const cohort = leads.filter((l) => inW(l.lead_date, w));
    const cohortIds = new Set(cohort.map((l) => l.id));
    const booked = (intake: string) => uniq([
      ...appts.filter((a) => intakeOf(a.calendar_kind) === intake && inW((a.booked_at ?? a.starts_at).slice(0, 10), w)).map((a) => a.lead_id),
      ...stages.filter((e) => e.kind === (intake === "telefonisch" ? "tel" : "loc") && inW(e.day, w)).map((e) => e.lead_id),
    ]);
    const cohortBooked = (intake: string) => uniq([
      ...appts.filter((a) => cohortIds.has(a.lead_id) && intakeOf(a.calendar_kind) === intake).map((a) => a.lead_id),
      ...stages.filter((e) => cohortIds.has(e.lead_id) && e.kind === (intake === "telefonisch" ? "tel" : "loc")).map((e) => e.lead_id),
    ]);
    const won = leads.filter((l) => l.stage === "klant" && inW(l.client_date, w));
    return {
      n: w.n, since: w.since, until: w.until, complete: w.until <= end,
      // Plan week: the week after, which the update of this week sets out.
      planSince: addDays(w.until, 1), planUntil: addDays(w.until, 7),
      spend, metaLeads, cpl: cpl(spend, metaLeads),
      // What happened in this week, whichever week the lead came from.
      activity: {
        newLeads: cohort.length,
        telBooked: booked("telefonisch"),
        locBooked: booked("locatie"),
        shows: uniq(stages.filter((e) => e.kind === "show" && inW(e.day, w)).map((e) => e.lead_id)),
        noShows: uniq(stages.filter((e) => e.kind === "noshow" && inW(e.day, w)).map((e) => e.lead_id)),
        won: won.length,
        wonFromEarlierWeeks: won.filter((l) => l.lead_date < w.since).length,
        dealValue: won.reduce((t, l) => t + Number(l.deal_value ?? 0), 0),
      },
      // What the leads of this week led to so far (they may still convert).
      cohort: {
        leads: cohort.length,
        telIntakes: cohortBooked("telefonisch"),
        locIntakes: cohortBooked("locatie"),
        clients: cohort.filter((l) => l.stage === "klant").length,
      },
    };
  });
}

export type WeekRow = ReturnType<typeof weeklySeries>[number];
