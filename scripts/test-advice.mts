// Checks the decision rules and the period parser. Run: npm run test:advice
import { adviseAd } from "../src/lib/advice.ts";
import { parsePeriod, addDays, daysBetween, amsterdamDate } from "../src/lib/period.ts";
import { reconcile } from "../src/lib/reconcile.ts";
import { mapStage } from "../src/lib/stages.ts";

let failed = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  console.log(`${ok ? "OK  " : "FOUT"} ${name}${ok ? "" : ` → ${JSON.stringify(detail)}`}`);
  if (!ok) failed++;
}

const account = { costPerClient: 100, cpl: 15 };
const base = { impressions: 10000, clicks: 150, frequency: 1.5 };

let a = adviseAd({ ...base, spend: 40, metaLeads: 3, ghl: { leads: 3, intakes: 0, clients: 0, openLeads: 3 } }, account);
check("onder testdrempel → monitoren", a.decision === "monitoren", a);

a = adviseAd({ ...base, spend: 300, metaLeads: 20, ghl: { leads: 20, intakes: 5, clients: 5, openLeads: 4 } }, account);
check("goedkope klanten + lage frequentie → opschalen", a.decision === "opschalen", a);

a = adviseAd({ ...base, frequency: 3.4, spend: 300, metaLeads: 20, ghl: { leads: 20, intakes: 5, clients: 5, openLeads: 4 } }, account);
check("goedkoop maar hoge frequentie → niet opschalen", a.decision !== "opschalen", a);

a = adviseAd({ ...base, spend: 200, metaLeads: 12, ghl: { leads: 12, intakes: 3, clients: 0, openLeads: 6 } }, account);
check("geen klant, wel open trajecten → monitoren (conversievertraging)", a.decision === "monitoren", a);

a = adviseAd({ ...base, spend: 200, metaLeads: 12, ghl: { leads: 12, intakes: 3, clients: 0, openLeads: 0 } }, account);
check("geen klant, niets open, 2× kosten per klant → pauzeren", a.decision === "pauzeren", a);

a = adviseAd({ ...base, spend: 200, metaLeads: 12, ghl: { leads: 12, intakes: 0, clients: 0, openLeads: 12 } }, account);
check("veel leads, geen intake → onderzoeken", a.decision === "onderzoeken", a);

a = adviseAd({ ...base, spend: 200, metaLeads: 12, ghl: { leads: 0, intakes: 0, clients: 0, openLeads: 0 } }, account);
check("Meta-leads zonder GHL-leads → onderzoeken (tracking)", a.decision === "onderzoeken" && a.reasons[0].includes("koppeling"), a);

a = adviseAd({ ...base, spend: 500, metaLeads: 10, ghl: null }, account);
check("zonder GHL nooit pauzeren of opschalen", a.decision !== "pauzeren" && a.decision !== "opschalen", a);

a = adviseAd({ ...base, spend: 50, metaLeads: 1, ghl: null }, { costPerClient: null, cpl: null });
check("lage CPL alleen is geen reden om op te schalen", a.decision !== "opschalen", a);

const today = "2026-11-27";
let p = parsePeriod({ periode: "7d" }, today);
check("7 dagen incl. vandaag", p.since === "2026-11-21" && p.until === today, p);
p = parsePeriod({ periode: "lifetime" }, today);
check("lifetime zonder begindatum", p.since === null, p);
p = parsePeriod({ periode: "eigen", van: "2026-09-01", tot: "2026-09-30" }, today);
check("eigen periode", p.since === "2026-09-01" && p.until === "2026-09-30", p);
p = parsePeriod({ periode: "eigen", van: "onzin" }, today);
check("ongeldige eigen periode → 30 dagen", p.key === "30d", p);
p = parsePeriod({ periode: "vandaag" }, today);
check("vandaag", p.since === today, p);
check("addDays over maandgrens", addDays("2026-11-30", 1) === "2026-12-01");
check("daysBetween", daysBetween("2026-11-01", "2026-11-27") === 26);

const acc = [{ date: "2026-11-01", spend: 20, impressions: 1000, leads: 2 }, { date: "2026-11-02", spend: 15, impressions: 800, leads: 1 }];
check("sync: complete advertentiecijfers kloppen met account", reconcile([{ date: "2026-11-01", spend: 12.5, leads: 1 }, { date: "2026-11-01", spend: 7.5, leads: 1 }, { date: "2026-11-02", spend: 15, leads: 1 }], acc).length === 0);
check("sync: ontbrekende advertentie wordt gezien (niets opslaan)", reconcile([{ date: "2026-11-01", spend: 12.5, leads: 1 }, { date: "2026-11-02", spend: 15, leads: 1 }], acc).length === 1);
check("sync: ontbrekende dag wordt gezien", reconcile([{ date: "2026-11-01", spend: 20, leads: 2 }], acc).length === 1);
check("GHL-tijd 22:30 UTC is volgende dag in Amsterdam", amsterdamDate("2026-11-26T23:30:00Z") === "2026-11-27");

// Every GHL stage name in use at Fitly's clients (27-11-2026) and its expected Fitly stage.
const STAGES: [string, string][] = [
  ["Show (nog geen klant)", "show"],
  ["Klant 💸", "klant"],
  ["🙏 Potentiële klanten (In de toekomst)", "follow_up"],
  ["Potentiële klanten 🙏", "follow_up"],
  ["Nieuwe Leads 📨", "nieuwe_lead"],
  ["Check Reactie & Opvolgen?", "follow_up"],
  ["Dag 0 (10 uur): follow-up 📞", "follow_up"],
  ["Dag 1: follow-up 📞", "follow_up"],
  ["Dag 2: follow-up📞", "follow_up"],
  ["Geen reactie/ Menselijk Contact", "follow_up"],
  ["Handmatige Follow-up 👤", "follow_up"],
  ["In gesprek 💬🤖", "follow_up"],
  ["Later Opvolgen 🙏", "follow_up"],
  ["Startersactie", "follow_up"],
  ["Vandaag bevestigen📲", "intake_gepland"],
  ["Intake op locatie ingepland ✅", "intake_gepland"],
  ["Intake ingepland ✅", "intake_gepland"],
  ["Telefonische intake ingepland ☎️", "intake_gepland"],
  ["No Show", "no_show"],
  ["Afgemeld (opnieuw plannen)", "no_show"],
  ["Niet gekwalificeerd / geïnteresseerd (long term nurture)", "niet_geinteresseerd"],
];
for (const [name, want] of STAGES) check(`fase "${name}" → ${want}`, mapStage(name, "open") === want, mapStage(name, "open"));
check("status gewonnen → klant, ook in een andere fase", mapStage("Niet gekwalificeerd", "won") === "klant");

// proportionTest lives in a server module; test the same formula through a small copy-free import.
const { proportionTest } = await import("../src/lib/stats.ts");
const pBig = proportionTest(30, 100, 10, 100);
check("battle: 30% vs 10% bij 100 leads is significant", pBig !== null && pBig < 0.05, pBig);
const pSmall = proportionTest(3, 10, 1, 10);
check("battle: 3/10 vs 1/10 is niet significant", pSmall !== null && pSmall > 0.05, pSmall);
check("battle: zonder data geen oordeel", proportionTest(0, 0, 1, 10) === null);

// Risk signals and decision evaluation (phase 5).
const { assessRisk, evaluateDecision } = await import("../src/lib/risk.ts");
const rb = { today: "2026-11-27", contractEnd: "2027-06-01", renewal: null, lastCheckin: { date: "2026-11-20", score: 9 }, lastUpdateSent: "2026-11-24", overdueTasks: 0, now: { spend: 900, metaLeads: 40, clients: 4 }, prev: { spend: 900, metaLeads: 40, clients: 4 }, ghlKnown: true, highAlerts: [] };
check("risico: gezonde klant heeft geen risico", assessRisk(rb).level === "geen", assessRisk(rb));
check("risico: contract over 20 dagen zonder verlenging telt", assessRisk({ ...rb, contractEnd: "2026-12-17" }).score === 3);
check("risico: verlengd contract telt niet", assessRisk({ ...rb, contractEnd: "2026-12-17", renewal: "verlengd" }).score === 0);
check("risico: lage score + leaddaling = hoog", assessRisk({ ...rb, lastCheckin: { date: "2026-11-20", score: 5 }, now: { spend: 900, metaLeads: 15, clients: 2 } }).level === "hoog");
check("risico: onbekende Meta-data geeft een datagat, geen punten", (() => { const r = assessRisk({ ...rb, now: null }); return r.score === 0 && r.gaps.length === 1; })());
check("risico: weinig leads = geen CPL-signaal", assessRisk({ ...rb, now: { spend: 300, metaLeads: 3, clients: 0 }, prev: { spend: 100, metaLeads: 4, clients: 0 } }).reasons.every((r) => r.kind !== "performance"));
check("beslissing: te weinig data", evaluateDecision({ spend: 40, metaLeads: 2 }, { spend: 50, metaLeads: 3 }).verdict === "te_weinig_data");
check("beslissing: CPL 20 → 12 is beter", evaluateDecision({ spend: 400, metaLeads: 20 }, { spend: 360, metaLeads: 30 }).verdict === "beter");
check("beslissing: CPL 20 → 30 is slechter", evaluateDecision({ spend: 400, metaLeads: 20 }, { spend: 450, metaLeads: 15 }).verdict === "slechter");

if (failed) {
  console.error(`\n${failed} test(s) mislukt.`);
  process.exit(1);
}
console.log("\nAlle advies- en periode-tests geslaagd.");
