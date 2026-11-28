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
