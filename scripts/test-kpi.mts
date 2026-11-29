// Central KPI rules: unknown stays unknown, no division by zero, same results as before.
import assert from "node:assert/strict";
import { bookingRate, callRate, change, closingRate, costPerClient, cpl, guaranteeProgress, ratio, showRate } from "../src/lib/kpi.ts";

assert.equal(ratio(1, 0), null);
assert.equal(ratio(null, 4), null);
assert.equal(cpl(1538.81, 138)?.toFixed(2), "11.15");
assert.equal(cpl(100, 0), null);
assert.equal(costPerClient(0, 3), null, "no spend: no cost per client, not €0");
assert.equal(costPerClient(1434.37, 20)?.toFixed(2), "71.72");
assert.equal(costPerClient(500, 0), null);
assert.equal(bookingRate(58, 129)?.toFixed(3), "0.450");
assert.equal(showRate(21, 0), 1);
assert.equal(showRate(8, 2), 0.8);
assert.equal(showRate(null, 2), null);
assert.equal(closingRate(21, 35)?.toFixed(2), "0.60");
assert.equal(callRate(null, 100), null, "no call data: unknown");
assert.equal(guaranteeProgress(15732, 7000)?.toFixed(3), "2.247");
assert.equal(change(110, 100)?.toFixed(2), "0.10");
assert.equal(change(5, 0), null);
console.log("kpi: alle tests geslaagd");

// Bottleneck from call data: few leads called is a follow-up problem, whatever the booking rate says.
const { bottleneck, briefing, decisionCenter, duration } = await import("../src/lib/decision-engine.ts");
const base = {
  today: "2026-11-28", periodEnd: "2026-11-27", historical: true, spend: 1434, metaLeads: 133, cpl: 10.78, prevCpl: null, prevKnown: false,
  accountCpl: 11.15, ghl: { leads: 131, intakes: 25, shows: 21, noShows: 0, clients: 21 }, bench: { bookingRate: 0.41, cpl: 13.65, costPerClient: 125 },
  costPerClient: 68, guarantee: { target: 7000, revenue: 15732, recovery: false, end: "2026-11-20", daysLeft: 0 }, tiredAds: 0, pausedWinner: null,
  lastShootDay: "2026-09-29", unusedAssets: 75, callDataKnown: true, intakesIncomplete: true, showsUnseparated: true,
};
assert.equal(bottleneck({ ...base, followUp: { callRate: 0.43, medianFirstCallMinutes: 2137, calledLeads: 56, leads: 131 } }).key, "opvolging");
assert.equal(bottleneck({ ...base, followUp: null }).key, "geen", "without call data and with incomplete stages: no follow-up verdict");
assert.equal(duration(45), "45 min");
assert.equal(duration(2137), "35,6 uur");
assert.equal(duration(5000), "3 dagen");
console.log("beslisregels opvolging: geslaagd");

// Decision Center: one decision, at most three actions, standing decisions kept without new evidence.
{
  const i = { ...base, followUp: { callRate: 0.43, medianFirstCallMinutes: 2137, calledLeads: 56, leads: 131 } };
  const b = bottleneck(i);
  assert.match(b.detail, /56 van 131/);
  assert.match(b.detail, /35,6 uur/);
  const dc = decisionCenter(i, b, briefing(i, b), "Ties");
  assert.equal(dc.decision, "optimaliseren");
  assert.ok(dc.actions.length <= 3 && dc.actions.length > 0);
  assert.equal(dc.actions[0].owner, "Ties");
  const kept = decisionCenter(i, b, briefing(i, b), null, { decision: "monitoren", basis: "opvolging", decidedOn: "2026-11-01", evaluateOn: "2099-01-01" });
  assert.equal(kept.decision, "monitoren", "same evidence, evaluation open: keep the recorded decision");
  const moved = decisionCenter(i, b, briefing(i, b), null, { decision: "behouden", basis: "geen", decidedOn: "2026-11-01", evaluateOn: "2099-01-01" });
  assert.equal(moved.decision, "optimaliseren", "new evidence: a different decision, with the reason");
  assert.ok(moved.standing && !moved.standing.kept);
}
console.log("decision center ok");

// Intake journeys: per unique lead, unknown stays unknown, routes from the calendar mapping.
{
  const { computeJourneys } = await import("../src/lib/intake-journeys.ts");
  const leads = [
    { id: "a", lead_date: "2026-09-01", stage: "klant", client_date: "2026-09-10", deal_value: 800, meta_ad_id: "m1" },
    { id: "b", lead_date: "2026-09-02", stage: "open", client_date: null, deal_value: null, meta_ad_id: "m1" },
    { id: "c", lead_date: "2026-09-03", stage: "klant", client_date: "2026-09-12", deal_value: 600, meta_ad_id: null },
    { id: "d", lead_date: "2026-09-04", stage: "open", client_date: null, deal_value: null, meta_ad_id: null },
  ];
  const appts = [
    { lead_id: "a", calendar_kind: "kennismaking", status: "confirmed", starts_at: "2026-09-02T10:00:00Z", booked_at: "2026-09-01T10:00:00Z" },
    { lead_id: "a", calendar_kind: "proef_opvolging", status: "confirmed", starts_at: "2026-09-05T10:00:00Z", booked_at: "2026-09-02T11:00:00Z" },
    { lead_id: "b", calendar_kind: "proefsessie", status: "cancelled", starts_at: "2026-09-06T10:00:00Z", booked_at: "2026-09-02T12:00:00Z" },
    { lead_id: "b", calendar_kind: "proefsessie", status: "confirmed", starts_at: "2026-09-08T10:00:00Z", booked_at: "2026-09-06T12:00:00Z" },
    { lead_id: "d", calendar_kind: "proefsessie", status: "confirmed", starts_at: "2026-12-08T10:00:00Z", booked_at: "2026-09-06T12:00:00Z" },
  ];
  const stages = [{ lead_id: "b", to_stage: "No Show", happened_at: "2026-09-08T12:00:00Z" }];
  const calendars = [
    { calendar_kind: "kennismaking", name: "Tel", intake_type: "telefonisch", route: "onbekend", verified: false },
    { calendar_kind: "proef_opvolging", name: "Opvolg", intake_type: "locatie", route: "opvolglink", verified: false },
    { calendar_kind: "proefsessie", name: "Regulier", intake_type: "locatie", route: "onbekend", verified: false },
  ];
  const j = computeJourneys({ leads, appts, stages, calls: [], calendars, dataEnd: "2026-11-27" });
  assert.equal(j.phone?.booked, 1);
  assert.equal(j.phone?.performed, null, "no appointment status: performed is unknown, not 0");
  assert.equal(j.phone?.locationBooked, 1);
  assert.equal(j.location?.booked, 3, "b counted once despite a cancelled and a new appointment");
  assert.equal(j.location?.future, 1);
  assert.equal(j.location?.noShows, 1);
  assert.equal(j.location?.routes.find((r) => r.route === "opvolglink")?.won, 1);
  assert.equal(j.clients?.won, 2);
  assert.equal(j.clients?.journeys.zonder_locatie, 1, "c won without a location intake");
  assert.equal(j.clients?.dealValue, 1400);
}
console.log("intake journeys ok");

// Weekly Intelligence: week 1 runs to the first Sunday at least 7 days after the start, then Mon–Sun.
{
  const { reportWeeks, weeklySeries } = await import("../src/lib/weekly.ts");
  const w = reportWeeks("2026-08-21", "2026-11-27");
  assert.deepEqual(w[0], { n: 1, since: "2026-08-21", until: "2026-08-30" });
  assert.deepEqual(w[12], { n: 13, since: "2026-11-16", until: "2026-11-22" }, "update #13 reported 16–22 Nov");
  assert.equal(w[13].since, "2026-11-23");
  const s = weeklySeries({
    start: "2026-08-21", end: "2026-09-06",
    daily: [{ date: "2026-08-31", spend: 10, meta_leads: 2 }],
    leads: [
      { id: "a", lead_date: "2026-08-25", stage: "klant", client_date: "2026-09-02", deal_value: 500, meta_ad_id: null },
      { id: "b", lead_date: "2026-09-01", stage: "open", client_date: null, deal_value: null, meta_ad_id: null },
    ],
    appts: [], stages: [], calendars: [],
  });
  assert.equal(s[0].spend, null, "no Meta days in week 1 here: unknown, not 0");
  assert.equal(s[1].spend, 10);
  assert.equal(s[1].activity.won, 1);
  assert.equal(s[1].activity.wonFromEarlierWeeks, 1, "won this week, lead from an earlier week");
  assert.equal(s[1].cohort.clients, 0);
  assert.equal(s[0].cohort.clients, 1);
}
console.log("weekly ok");

// Content Intelligence: ads per creative code added up once, judged on clients, unconfirmed links flagged.
{
  const { contentIntel, creativeCode } = await import("../src/lib/content-intel.ts");
  assert.deepEqual(creativeCode("V7 B1 - TOE - new (okt)"), { code: "V7 B1", hook: "V7", body: "B1" });
  assert.equal(creativeCode("#6 - TOE"), null);
  const ci = contentIntel({
    assets: [
      { id: "a1", file_name: "V7 B1.mp4", folder_path: "Filmdag 1 / Body 1", drive_url: null, status: null },
      { id: "a2", file_name: "Body 2.mov", folder_path: "Filmdag 1 / Body 2", drive_url: null, status: null },
    ],
    shootDays: [{ id: "s1", shoot_date: "2026-08-05", notes: null, drive_folder_url: null }],
    links: [],
    creatives: [
      { name: "V7 B1 - TOE", live: false, spend: 300, metaLeads: 40, intakes: 12, clients: 8, startedOn: "2026-08-21", thumbAdId: null },
      { name: "V7 B1 - TOE - new (nov)", live: true, spend: 80, metaLeads: 7, intakes: 2, clients: 2, startedOn: "2026-11-12", thumbAdId: null },
      { name: "V5 B1 - TOE", live: false, spend: 60, metaLeads: 30, intakes: 1, clients: 0, startedOn: "2026-08-21", thumbAdId: null },
    ],
    dataEnd: "2026-11-27", accountCostPerClient: 73, accountLeadToClient: 0.16,
  });
  const v7 = ci.tested.find((t) => t.code === "V7 B1");
  assert.equal(v7?.ads, 2);
  assert.equal(v7?.clients, 10, "two ads of one video: clients added up once each");
  assert.equal(v7?.verdict, "Winnaar");
  assert.equal(ci.tested[0].code, "V7 B1", "sorted on clients first");
  assert.equal(ci.tested.find((t) => t.code === "V5 B1")?.verdict, "Te weinig data", "€60 spend: under the €75 threshold");
  assert.equal(ci.counts.backlogIsUpperBound, true);
  assert.equal(ci.advice.kind, "Eerst backlog testen", "winning hook with an untested filmed body");
  assert.match(ci.advice.why[0], /B2/);
}
console.log("content intel ok");

// Content items: a confirmed file per film day, raw clips apart from finished videos, matrix and combinations.
{
  const { contentIntel, parseClip } = await import("../src/lib/content-intel.ts");
  assert.deepEqual(parseClip("H7 B1"), { kind: "combo", hook: "H7", body: "B1" });
  assert.deepEqual(parseClip("Hook 1"), { kind: "hook", hook: "H1", body: null });
  assert.deepEqual(parseClip("Body 2"), { kind: "body", hook: null, body: "B2" });
  assert.equal(parseClip("One take 3").kind, "onetake");
  assert.equal(parseClip("Balans_06_Infrarood_Winter").kind, "video");
  const asset = (id: string, file: string, folder: string) => ({ id, drive_file_id: `d${id}`, file_name: file, folder_path: folder, drive_url: null, status: null });
  const ci = contentIntel({
    assets: [
      asset("1", "H7 B1.mov", "Filmdag 1 / Body 1"), asset("2", "H11 B1.mov", "Filmdag 1 / Body 1"),
      asset("3", "H2 B2.mov", "Filmdag 1 / Body 2"), asset("4", "H7.mov", "Filmdag 1 / Hooks en bodys"),
      asset("5", "Body 2.mov", "Filmdag 1 / Hooks en bodys"), asset("6", "H7 B1.mov", "Filmdag 2 / Body 1"),
    ],
    shootDays: [{ id: "s1", shoot_date: "2026-08-05", notes: null, drive_folder_url: null }, { id: "s2", shoot_date: "2026-09-29", notes: null, drive_folder_url: null }],
    links: [{ asset_id: "1", match_status: "bevestigd" }],
    creatives: [{ name: "H7 B1", live: false, spend: 380, metaLeads: 47, intakes: 10, clients: 10, startedOn: "2026-08-21", thumbAdId: null,
      groupKey: "a1", label: "H7 B1 (Filmdag 1)", filmDay: "Filmdag 1", driveFileId: "d1", adCount: 2 }],
    dataEnd: "2026-11-27", accountCostPerClient: 73, accountLeadToClient: 0.16,
  });
  assert.equal(ci.tested[0].ads, 2, "ads of one file counted by the ads, not by the row");
  assert.equal(ci.counts.backlogReady, 3, "H11 B1, H2 B2 and the same-named file of film day 2; raw clips not counted");
  assert.equal(ci.counts.rawClips, 2);
  assert.equal(ci.items.find((i) => i.name === "H11 B1")?.potential, "Hoog", "same body as the winner, new hook");
  assert.equal(ci.items.filter((i) => i.tested).length, 1, "the film day 2 file with the same name is not tested");
  assert.deepEqual(ci.combos.map((c) => `${c.hook} ${c.body}`), ["H7 B2"], "winning hook + filmed body without a finished video");
  assert.equal(ci.components[0].matrix.find((r) => r.hook === "H7")?.cells.find((c) => c.body === "B1")?.status, "Winnaar");
}
console.log("content items ok");

// Creative weeks: ads of one video added up per Monday week; GHL leads by lead week through the Meta ad ID.
{
  const { creativeWeeks, mondayOf } = await import("../src/lib/creative-series.ts");
  assert.equal(mondayOf("2026-11-29"), "2026-11-23");
  const w = creativeWeeks({
    adIds: ["a1", "a2"], metaAdIds: ["m1", "m2"],
    daily: [
      { ad_id: "a1", date: "2026-11-23", spend: 10, leads: 2 },
      { ad_id: "a2", date: "2026-11-25", spend: "5.5", leads: 1 },
      { ad_id: "x", date: "2026-11-25", spend: 99, leads: 9 },
    ],
    leads: [
      { meta_ad_id: "m1", lead_date: "2026-11-24", reached_intake: true, stage: "klant" },
      { meta_ad_id: "m2", lead_date: "2026-11-26", reached_intake: false, stage: "nieuw" },
      { meta_ad_id: "m1", lead_date: "2026-10-01", reached_intake: true, stage: "klant" },
    ],
  });
  assert.deepEqual(w, [["2026-11-23", 15.5, 3, 1, 1]], "other ads ignored; a lead in a week without Meta rows left out");
}
console.log("creative weeks ok");
