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
