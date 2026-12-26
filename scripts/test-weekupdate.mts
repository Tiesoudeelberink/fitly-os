import assert from "node:assert/strict";
import { HEADER, adviseFormat, checkUpdate, compose, weekFacts, withoutFocus, type Week } from "@/lib/weekupdate";

// Weekupdate rules: which numbers may appear in Basic and Plus, and the checks after writing.
const week = (o: Partial<Week> = {}): Week => ({
  n: 6, since: "2026-11-02", until: "2026-11-08", complete: true, spend: 120, metaLeads: 12, cpl: 10,
  activity: { telBooked: 3, locBooked: 2, shows: 1, noShows: 0, won: 1, wonFromEarlierWeeks: 1, dealValue: 900 },
  cohort: { leads: 12, telIntakes: 3, locIntakes: 1, clients: 0 },
  update: null, changes: [], ...o,
});
const facts = weekFacts(week(), null, null);
assert.equal(facts[0].key, "basis");
assert.ok(facts[0].sentence.includes("€120,00") && facts[0].sentence.includes("12 leads") && facts[0].sentence.includes("€10,00"));
assert.equal(facts.find((f) => f.key === "klanten")?.usable, false, "fewer than 3 clients stays internal");
assert.equal(facts.find((f) => f.key === "boekingspercentage")?.usable, true);
const unknown = weekFacts(week({ spend: null }), null, null);
assert.equal(unknown[0].usable, false, "unknown spend is N/B, not 0");

const basic = compose({ format: "Basic", facts, extra: "", optimalisaties: "We hebben de hooks vernieuwd.", focus: "", closing: "" });
assert.ok(basic.startsWith(HEADER) && !basic.includes("intakes bijgekomen"));
assert.deepEqual(checkUpdate(basic, "Basic", 1, facts), []);
const plus = compose({ format: "Plus", facts, extra: "", optimalisaties: "x", focus: "Leads opnieuw bellen.", closing: "" });
assert.ok(plus.includes("5 intakes bijgekomen") && plus.includes("🤝 Focus vanuit jullie"));
assert.ok(checkUpdate(plus, "Basic", 1, facts).length > 0, "Plus numbers in a Basic update are flagged");
assert.ok(!withoutFocus(plus).includes("Focus vanuit jullie"));
assert.equal(adviseFormat(week({ activity: { ...week().activity, won: 3 } }), null, {}).format, "Plus");
console.log("weekupdate rules ok");
