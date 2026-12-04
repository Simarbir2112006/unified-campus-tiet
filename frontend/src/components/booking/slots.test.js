import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDays, dayKey, groupSlots, slotClash, slotLength } from "./slots.js";

// 2026-12-07 is a Monday; 03:30Z = 09:00 IST.
const MON_9 = "2026-12-07T03:30:00Z";
const MON_915 = "2026-12-07T03:45:00Z";
const TUE_14 = "2026-12-08T08:30:00Z";

test("dayKey uses IST, not UTC", () => assert.equal(dayKey("2026-12-07T19:00:00Z"), "2026-12-08"));

test("groupSlots buckets by IST hour and drops empty groups", () => {
  const g = groupSlots([MON_9, "2026-12-07T08:30:00Z", "2026-12-07T12:00:00Z"]);
  assert.deepEqual(g.map((x) => [x.label, x.slots.length]), [["Morning", 1], ["Afternoon", 1], ["Evening", 1]]);
  assert.deepEqual(groupSlots([MON_9]).map((x) => x.label), ["Morning"]);
});

test("buildDays counts per IST day and gives disabled days a reason", () => {
  const now = Date.parse("2026-12-07T02:00:00Z"); // Monday 07:30 IST
  const days = buildDays([MON_9, MON_915, TUE_14], now, [{ date: "2026-12-09", reason: "Conference" }]);
  assert.equal(days.length, 14);
  assert.deepEqual(days.slice(0, 3).map((d) => [d.key, d.count, d.disabled]), [
    ["2026-12-07", 2, false],
    ["2026-12-08", 1, false],
    ["2026-12-09", 0, true],
  ]);
  assert.equal(days[2].reason, "Unavailable: Conference");
  assert.equal(days[3].reason, "No open slots");
  assert.equal(days[5].reason, "Weekend"); // Saturday 12 Dec
});

test("slotLength is the smallest same-day gap", () => {
  assert.equal(slotLength([MON_9, MON_915, TUE_14]), 15);
  assert.equal(slotLength([MON_9, TUE_14]), null);
});

test("slotClash marks an overlapping class and ignores others", () => {
  const entries = [{ weekday: 0, start_time: "08:50:00", end_time: "09:40:00", course_code: "UCS301" }];
  assert.equal(slotClash(MON_9, entries), "UCS301");
  assert.equal(slotClash("2026-12-07T04:30:00Z", entries), null);
  assert.equal(slotClash(TUE_14, entries), null);
});
