import { test } from "node:test";
import assert from "node:assert/strict";
import process from "node:process";
import { emptyReport, formatReportDate, today, validateReport } from "./report.js";

const ok = { ...emptyReport("FOUND"), name: "A", roll: "1", contact: "9876543210", item: "Wallet", location: "Library", date: "2026-09-14", description: "Black" };

test("a complete report has no errors", () => assert.deepEqual(validateReport(ok, "2026-12-04"), {}));
test("blank fields are required", () => {
  const e = validateReport(emptyReport(), "2026-12-04");
  for (const f of ["name", "roll", "contact", "item", "location", "description"]) assert.ok(e[f], f);
  assert.equal(validateReport({ ...ok, name: "   " }, "2026-12-04").name, "Enter your name.");
});
test("contact must be 10 digits", () => {
  assert.ok(validateReport({ ...ok, contact: "12345" }, "2026-12-04").contact);
  assert.ok(validateReport({ ...ok, contact: "98765432101" }, "2026-12-04").contact);
});
test("date cannot be in the future", () => assert.ok(validateReport({ ...ok, date: "2026-12-05" }, "2026-12-04").date));
test("dates format as weekday day month year", () => {
  assert.equal(formatReportDate("2026-09-14"), "Mon 14 Sep 2026");
  assert.equal(formatReportDate("junk"), "junk");
});

test("today is the local calendar day, not the UTC day", (t) => {
  const zone = process.env.TZ;
  process.env.TZ = "Asia/Kolkata";
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-09-01T20:00:00Z") }); // 1:30 AM IST on the 2nd
  assert.equal(today(), "2026-09-02");
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});
