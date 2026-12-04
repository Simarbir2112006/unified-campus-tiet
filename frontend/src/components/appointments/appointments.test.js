import test from "node:test";
import assert from "node:assert/strict";
import { appointmentTab, formatWhen } from "./appointments.js";

test("appointmentTab sorts statuses into the three tabs", () => {
  assert.equal(appointmentTab("reschedule_proposed"), "action-needed");
  assert.equal(appointmentTab("pending"), "upcoming");
  assert.equal(appointmentTab("confirmed"), "upcoming");
  for (const s of ["declined", "cancelled", "expired", "completed", "no_show"]) assert.equal(appointmentTab(s), "history");
});

test("formatWhen shows the IST weekday, date and time", () => {
  assert.equal(formatWhen("2026-12-04T18:00:00Z"), "Fri 4 Dec, 11:30 PM");
});
