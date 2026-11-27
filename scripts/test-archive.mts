// Checks how the archive import reads numbers, periods and CSV files.
import { parseCsv, parseNumber, parsePeriod } from "../src/lib/archive.ts";

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${ok ? "" : ` → ${JSON.stringify(got)}`}`);
  if (!ok) failed++;
};
eq("€ 1.234,56", parseNumber("€ 1.234,56"), 1234.56);
eq("1,234.56", parseNumber("1,234.56"), 1234.56);
eq("1.234 (duizendtal)", parseNumber("1.234"), 1234);
eq("12,5", parseNumber("12,5"), 12.5);
eq("leeg blijft onbekend", parseNumber(""), null);
eq("N/B blijft onbekend", parseNumber("N/B"), null);
eq("tekst blijft onbekend", parseNumber("abc"), null);
eq("2026-11", parsePeriod("2026-11"), { start: "2026-11-01", end: "2026-11-30" });
eq("feb 2027 (schrikkel nee)", parsePeriod("feb 2027"), { start: "2027-02-01", end: "2027-02-28" });
eq("Oktober 2026", parsePeriod("Oktober 2026"), { start: "2026-10-01", end: "2026-10-31" });
eq("1-11-2026", parsePeriod("1-11-2026"), { start: "2026-11-01", end: "2026-11-01" });
eq("onzin", parsePeriod("Q4"), null);
eq("CSV met ; en quotes", parseCsv('Maand;Spend\n2026-10;"1.234,50"\n'), [["Maand", "Spend"], ["2026-10", "1.234,50"]]);
eq("CSV met komma", parseCsv("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
console.log(failed === 0 ? "\nAlle archief-tests geslaagd." : `\n${failed} test(s) mislukt.`);
process.exit(failed === 0 ? 0 : 1);
