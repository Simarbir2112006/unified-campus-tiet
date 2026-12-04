import { test } from "node:test";
import assert from "node:assert/strict";
import { formatWhen, summarizeAppointments } from "./admin2-utils.js";

test("summarizeAppointments counts by status", () => {
  const rows = ["pending", "reschedule_proposed", "confirmed", "confirmed", "completed", "cancelled"].map((status) => ({ status }));
  assert.deepEqual(summarizeAppointments(rows), { total: 6, awaiting: 2, confirmed: 2, completed: 1 });
  assert.deepEqual(summarizeAppointments([]), { total: 0, awaiting: 0, confirmed: 0, completed: 0 });
});

test("formatWhen shows IST with an upper-case meridiem", () => {
  assert.match(formatWhen("2026-12-07T08:45:00Z"), /^Mon 7 Dec 2026, 2:15 PM$/);
});
