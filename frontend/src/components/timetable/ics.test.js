import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs, escapeText, istParts } from "./ics.js";

// Friday 4 Dec 2026, 10:15 IST (04:45 UTC).
const NOW = new Date("2026-12-04T04:45:00Z");

const lecture = {
  weekday: 4,
  start_time: "08:00:00",
  end_time: "08:50:00",
  course_code: "UCS503L",
  course_name: "Software Engineering, Part 1; core",
  kind: "lecture",
  rooms: ["LT102"],
  faculty: ["ABC"],
};
const lab = { ...lecture, weekday: 0, start_time: "15:30:00", end_time: "17:10:00", course_code: "UCS534P", course_name: null, kind: "practical", rooms: ["L408"], faculty: [] };

test("istParts reads the IST clock", () => {
  assert.deepEqual(istParts(NOW), { weekday: 4, minutes: 10 * 60 + 15, ymd: "2026-12-04" });
  // 20:00 UTC Sunday is already 01:30 Monday in IST.
  assert.deepEqual(istParts(new Date("2026-12-06T20:00:00Z")), { weekday: 0, minutes: 90, ymd: "2026-12-07" });
});

test("escapeText escapes RFC 5545 specials", () => {
  assert.equal(escapeText("a\\b;c,d\ne"), "a\\\\b\\;c\\,d\\ne");
});

test("buildIcs writes weekly IST events with CRLF line endings", () => {
  const ics = buildIcs([lecture, lab], { group: "3C11", now: NOW });
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal(ics.replace(/\r\n/g, "").includes("\n"), false, "every line ends in CRLF");
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(ics, /BEGIN:VTIMEZONE\r\nTZID:Asia\/Kolkata/);
  // Friday entry starts today; the Monday lab starts on the next Monday.
  assert.match(ics, /DTSTART;TZID=Asia\/Kolkata:20261204T080000\r\nDTEND;TZID=Asia\/Kolkata:20261204T085000\r\nRRULE:FREQ=WEEKLY;BYDAY=FR/);
  assert.match(ics, /DTSTART;TZID=Asia\/Kolkata:20261207T153000\r\nDTEND;TZID=Asia\/Kolkata:20261207T171000\r\nRRULE:FREQ=WEEKLY;BYDAY=MO/);
  assert.match(ics, /SUMMARY:Software Engineering\\, Part 1\\; core\r\n/);
  assert.match(ics, /SUMMARY:UCS534P\r\nLOCATION:L408\r\n/);
  assert.match(ics, /DTSTAMP:20261204T044500Z/);
});

test("buildIcs folds long lines and lists elective options", () => {
  const options = [
    { ...lab, course_code: "UCS668P", rooms: ["L004"], faculty: ["JHB"] },
    { ...lab, course_code: "UCS550P", rooms: ["L102"], faculty: ["SAL"] },
  ];
  const placeholder = { ...options[0], isElectivePlaceholder: true, electiveOptions: options, course_name: "x".repeat(100) };
  const ics = buildIcs([placeholder], { group: "3C11", now: NOW });
  assert.match(ics, /SUMMARY:Elective \(not chosen\): UCS668P or UCS550P/);
  assert.match(ics, /LOCATION:L004\\, L102/);
  for (const line of ics.split("\r\n")) assert.ok(line.length <= 75, `line too long: ${line}`);
  const long = buildIcs([{ ...lecture, course_name: "y".repeat(120) }], { group: "3C11", now: NOW });
  assert.match(long, /SUMMARY:y{67}\r\n y{53}\r\n/);
});
