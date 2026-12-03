import assert from "node:assert/strict";
import { test } from "node:test";
import { buildingCode, findLocation } from "./rooms.js";
import { isoDate, parseIsoDate } from "./dates.js";
import { computeToday } from "./timetable.js";

test("buildingCode handles cabins, rooms and bracketed aliases", () => {
  assert.equal(buildingCode("322, Block C"), "C");
  assert.equal(buildingCode("Campus, Block DERABASSI"), "DERABASSI");
  assert.equal(buildingCode("L102"), "L");
  assert.equal(buildingCode("LT101"), "LT");
  assert.equal(buildingCode("LP108"), "LP");
  assert.equal(buildingCode("NA1(G201)"), "G");
  assert.equal(buildingCode("TA1"), "TA");
  assert.equal(buildingCode("LAB"), null);
  assert.equal(buildingCode("NA"), null);
  assert.equal(buildingCode(""), null);
  assert.equal(buildingCode(null), null);
});

test("findLocation only links when a location has that code", () => {
  const locations = [{ id: 1, code: "C" }, { id: 2, code: "LT" }, { id: 3, code: null }];
  assert.equal(findLocation(locations, "C221").id, 1);
  assert.equal(findLocation(locations, "LT301").id, 2);
  assert.equal(findLocation(locations, "TA1"), null);
  assert.equal(findLocation(locations, "LAB"), null);
});

test("isoDate and parseIsoDate round-trip in local time", () => {
  assert.equal(isoDate(parseIsoDate("2026-12-07")), "2026-12-07");
  assert.equal(isoDate(new Date(2026, 0, 31)), "2026-01-31");
});

test("computeToday finds the current, later-today, or next-day class", () => {
  const e = (weekday, start, end) => ({ weekday, start_time: start, end_time: end, rooms: [] });
  const entries = [e(0, "09:00:00", "09:50:00"), e(0, "11:00:00", "11:50:00"), e(2, "10:00:00", "10:50:00")];
  const monday = (h, m) => new Date(2026, 11, 7, h, m); // 7 Dec 2026 is a Monday

  assert.equal(computeToday(entries, monday(9, 10)).nextClass.when, "Now");
  assert.equal(computeToday(entries, monday(10, 0)).nextClass.entry.start_time, "11:00:00");
  assert.equal(computeToday(entries, monday(10, 0)).todaysClasses.length, 2);
  const evening = computeToday(entries, monday(18, 0)).nextClass;
  assert.equal(evening.when, "Wednesday");
  assert.equal(computeToday(entries, new Date(2026, 11, 8, 8, 0)).nextClass.when, "Tomorrow");
  assert.equal(computeToday([], monday(9, 0)).nextClass, null);
});
